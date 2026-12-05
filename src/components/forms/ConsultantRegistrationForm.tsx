"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RegistrationClosedNotice } from "@/components/forms/RegistrationClosedNotice";
import { useRegistrationClosed } from "@/hooks/useRegistrationClosed";
import {
  isRegistrationClosed,
  REGISTRATION_CLOSED_MESSAGE,
} from "@/lib/registration-deadline";
import {
  Briefcase,
  Users,
  Building2,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Plus,
  Trash2,
  Send,
  Printer,
  ExternalLink,
  ShieldCheck,
  Award,
  FileText,
  Calendar,
  Clock,
  Lock,
  ArrowRight,
  Info,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  Save,
  Download,
} from "lucide-react";
import {
  generateSingleConsultantPdfHtml,
  openPdfWindow,
} from "@/lib/registry-pdf-helpers";

const CONSULTANCY_DOMAINS = [
  "Highway & Geometric Design",
  "Bridge, Structural & Tunnel Engineering",
  "Geotechnical Investigation & Slope Stability",
  "Hydrology, Hydraulic Modeling & Drainage Design",
  "Traffic Engineering, Transport Planning & Road Safety",
  "Environmental & Social Impact Assessments (ESIA / EMP / SIA)",
  "Quantity Surveying, Cost Estimation & BOQ Preparation",
  "Construction Supervision & Quality Assurance",
  "Contract Management, FIDIC & Claims Administration",
  "Feasibility Studies & Economic / Financial Appraisal",
  "Other",
] as const;

export default function ConsultantRegistrationForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [showWorkshopInfo, setShowWorkshopInfo] = useState(false);

  // Form State
  const [organizationName, setOrganizationName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [email, setEmail] = useState("");
  const [willParticipate, setWillParticipate] = useState<"Yes" | "No">("Yes");

  // Section 2: Representative Details
  const [rep1Name, setRep1Name] = useState("");
  const [rep1Designation, setRep1Designation] = useState("");
  const [rep1Mobile, setRep1Mobile] = useState("");
  const [rep1Email, setRep1Email] = useState("");

  // Section 3: Specialization
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [specialtyOther, setSpecialtyOther] = useState("");
  const [professionalBodies, setProfessionalBodies] = useState("");

  // Section 5: Discussion matters
  const [matters, setMatters] = useState<string[]>([""]);

  // Section 6: Declaration
  const [declarantName, setDeclarantName] = useState("");
  const [declarantDesignation, setDeclarantDesignation] = useState("");
  const [declaredAgreed, setDeclaredAgreed] = useState(false);

  // Field validation error markers
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailUniqueError, setEmailUniqueError] = useState<string | null>(null);

  // Admin Live Edit Mode state (verified server-side via officer session)
  const registrationClosed = useRegistrationClosed();
  const [isAdminUrlParam, setIsAdminUrlParam] = useState<boolean>(false);
  const [isAdminEditMode, setIsAdminEditMode] = useState<boolean>(false);
  const [isEmbedMode, setIsEmbedMode] = useState<boolean>(false);
  const [adminTargetRef, setAdminTargetRef] = useState<string>("");
  const [submissionStatus, setSubmissionStatus] = useState<string>("Draft");
  const [adminSaving, setAdminSaving] = useState<boolean>(false);
  const [adminSaveSuccess, setAdminSaveSuccess] = useState<string | null>(null);
  const [loadingInitialRecord, setLoadingInitialRecord] = useState<boolean>(false);

  // Draft auto-save state & refs
  const [draftToken, setDraftToken] = useState<string>("");
  const [draftRef, setDraftRef] = useState<string>("");
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);
  const draftTokenRef = useRef<string>("");
  const draftRefRef = useRef<string>("");
  const isSavingRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const isRestoringRef = useRef<boolean>(false);
  const lastSavedJsonRef = useRef<string>("");
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const storageKey = "rda_form3_draft_consultant";

  // Restore active draft or Admin Edit record from URL or localStorage on mount
  useEffect(() => {
    const restoreDraft = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlToken = (params.get("token") || params.get("ref") || params.get("reference") || "").trim();
        const embedParam = params.get("embed") === "true";
        setIsAdminUrlParam(params.get("admin") === "true" || params.get("mode") === "admin");
        setIsEmbedMode(embedParam);

        const storedRaw = window.localStorage.getItem(storageKey);
        const storedParsed = storedRaw ? JSON.parse(storedRaw) : null;
        const resumeCandidate = urlToken || storedParsed?.token || "";
        if (!resumeCandidate) return;

        isRestoringRef.current = true;
        if (urlToken) setLoadingInitialRecord(true);
        const res = await fetch(`/api/public/draft?token=${encodeURIComponent(resumeCandidate)}`);
        const data = await res.json();
        const adminVerified = Boolean(data?.draft?.isAdminVerified);
        if (res.ok && data.success && data.draft && (adminVerified || data.draft.status === "Draft")) {
          const dq = data.draft.questionnaireData || {};
          const restoredOrg = dq.organizationName || data.draft.contractor?.businessName || "";
          const restoredPhone = dq.contactNumber || data.draft.contractor?.contactOfficer?.phone || "";
          const restoredEmail = dq.email || data.draft.contractor?.contactOfficer?.email || "";
          const restoredWill = dq.willParticipate === "No" ? "No" : "Yes";
          const p1 = dq.participant1 || {};
          const restoredRepName = p1.fullName || "";
          const restoredRepDesig = p1.designation || "";
          const restoredRepMobile = p1.mobileNumber || "";
          const restoredRepEmail = p1.email || "";
          const restoredSpecs = Array.isArray(dq.areasOfSpecialty) ? dq.areasOfSpecialty : [];
          const restoredSpecOther = dq.specialtyOther || "";
          const restoredBodies = dq.professionalAffiliations || "";
          const restoredMatters =
            Array.isArray(dq.mattersForDiscussionList) && dq.mattersForDiscussionList.length > 0
              ? dq.mattersForDiscussionList
              : [""];
          const dec = dq.declaration || {};
          const restoredDecName = dec.declarantName || "";
          const restoredDecDesig = dec.declarantDesignation || "";
          const restoredDecAgreed = Boolean(dec.declaredAgreed);

          lastSavedJsonRef.current = JSON.stringify({
            organizationName: restoredOrg,
            contactNumber: restoredPhone,
            email: restoredEmail,
            willParticipate: restoredWill,
            rep1Name: restoredRepName,
            rep1Designation: restoredRepDesig,
            rep1Mobile: restoredRepMobile,
            rep1Email: restoredRepEmail,
            selectedSpecialties: restoredSpecs,
            specialtyOther: restoredSpecOther,
            professionalBodies: restoredBodies,
            matters: restoredMatters,
            declarantName: restoredDecName,
            declarantDesignation: restoredDecDesig,
            declaredAgreed: restoredDecAgreed,
          });

          setOrganizationName(restoredOrg);
          setContactNumber(restoredPhone);
          setEmail(restoredEmail);
          setWillParticipate(restoredWill);
          setRep1Name(restoredRepName);
          setRep1Designation(restoredRepDesig);
          setRep1Mobile(restoredRepMobile);
          setRep1Email(restoredRepEmail);
          setSelectedSpecialties(restoredSpecs);
          setSpecialtyOther(restoredSpecOther);
          setProfessionalBodies(restoredBodies);
          setMatters(restoredMatters);
          setDeclarantName(restoredDecName);
          setDeclarantDesignation(restoredDecDesig);
          setDeclaredAgreed(restoredDecAgreed);

          const tok = data.draft.resumeToken || (adminVerified ? "" : resumeCandidate);
          const ref = data.draft.submissionReference || urlToken || "";
          draftTokenRef.current = tok;
          draftRefRef.current = ref;
          setDraftToken(tok);
          setDraftRef(ref);
          setSubmissionStatus(data.draft.status || "Draft");

          if (adminVerified) {
            setIsAdminEditMode(true);
            setAdminTargetRef(ref);
            setAutoSaveStatus("idle");
          } else {
            setAutoSaveStatus("saved");
            setLastSavedTime(new Date());
          }
        } else if (storedRaw && !urlToken) {
          window.localStorage.removeItem(storageKey);
        }
      } catch {
        // Ignore restore errors
      } finally {
        setLoadingInitialRecord(false);
        setTimeout(() => {
          isRestoringRef.current = false;
        }, 300);
      }
    };
    restoreDraft();
  }, []);

  const buildConsultantPayload = useCallback(() => {
    const filteredMatters = matters.map((m) => m.trim()).filter(Boolean);
    const cleanOrg = organizationName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = contactNumber.trim();
    const cleanRepEmail = rep1Email.trim().toLowerCase();

    return {
      formId: "RDA-CONSULTANT-Q",
      formSlug: "consultant",
      businessName: cleanOrg,
      email: cleanEmail || undefined,
      province: "Western Province",
      district: "",
      participantCategory: "Consultant",
      contactOfficer: {
        name: rep1Name.trim() || cleanOrg || "Authorized Representative",
        designation: rep1Designation.trim() || "Consultant",
        phone: rep1Mobile.trim() || cleanPhone,
        email: cleanEmail || cleanRepEmail,
      },
      questionnaireData: {
        organizationName: cleanOrg,
        contactNumber: cleanPhone,
        email: cleanEmail,
        willParticipate,
        province: "",
        district: "",
        officeAddress: "",
        participantCategory: "Consultant",
        participant1: {
          fullName: rep1Name.trim() || cleanOrg,
          designation: rep1Designation.trim() || "Consultant",
          mobileNumber: rep1Mobile.trim() || cleanPhone,
          email: cleanRepEmail || cleanEmail,
        },
        areasOfSpecialty: selectedSpecialties,
        specialtyOther: selectedSpecialties.includes("Other") ? specialtyOther.trim() : "",
        professionalAffiliations: professionalBodies.trim(),
        mattersForDiscussionList: filteredMatters,
        declaration: {
          declarantName: declarantName.trim() || cleanOrg,
          declarantDesignation: declarantDesignation.trim() || "Authorized Signatory",
          declaredAgreed: Boolean(declaredAgreed),
          declaredAt: declaredAgreed ? new Date().toISOString() : "",
        },
      },
    };
  }, [
    organizationName,
    contactNumber,
    email,
    willParticipate,
    rep1Name,
    rep1Designation,
    rep1Mobile,
    rep1Email,
    selectedSpecialties,
    specialtyOther,
    professionalBodies,
    matters,
    declarantName,
    declarantDesignation,
    declaredAgreed,
  ]);

  const performDraftSave = useCallback(async () => {
    if (isAdminEditMode || isSubmittingRef.current || isRestoringRef.current || submittedRef || isRegistrationClosed()) return;
    const cleanOrg = organizationName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

    if (cleanOrg.length < 2 && !hasValidEmail && !draftTokenRef.current) return;
    if (emailUniqueError) return;
    if (isSavingRef.current) return;

    isSavingRef.current = true;
    setAutoSaveStatus("saving");

    try {
      const payload: Record<string, unknown> = buildConsultantPayload();
      if (draftTokenRef.current) {
        payload.resumeToken = draftTokenRef.current;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (draftTokenRef.current) {
        headers["X-Resume-Token"] = draftTokenRef.current;
      }

      const res = await fetch("/api/public/draft", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (isSubmittingRef.current) return;

      if (res.ok && data.success && data.token) {
        draftTokenRef.current = data.token;
        setDraftToken(data.token);
        const assignedRef = data.submissionReference || draftRefRef.current || "";
        if (assignedRef) {
          draftRefRef.current = assignedRef;
          setDraftRef(assignedRef);
        }
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ token: data.token, reference: assignedRef })
          );
        } catch {}
        lastSavedJsonRef.current = JSON.stringify({
          organizationName,
          contactNumber,
          email,
          willParticipate,
          rep1Name,
          rep1Designation,
          rep1Mobile,
          rep1Email,
          selectedSpecialties,
          specialtyOther,
          professionalBodies,
          matters,
          declarantName,
          declarantDesignation,
          declaredAgreed,
        });
        setAutoSaveStatus("saved");
        setLastSavedTime(new Date());
      } else {
        setAutoSaveStatus("error");
        if (data.message && data.message.toLowerCase().includes("already been used")) {
          setEmailUniqueError(data.message);
          setFieldErrors((prev) => ({ ...prev, email: data.message }));
          draftTokenRef.current = "";
          draftRefRef.current = "";
          setDraftToken("");
          setDraftRef("");
          try {
            window.localStorage.removeItem(storageKey);
          } catch {}
        }
      }
    } catch {
      if (!isSubmittingRef.current) setAutoSaveStatus("error");
    } finally {
      isSavingRef.current = false;
    }
  }, [
    organizationName,
    contactNumber,
    email,
    willParticipate,
    rep1Name,
    rep1Designation,
    rep1Mobile,
    rep1Email,
    selectedSpecialties,
    specialtyOther,
    professionalBodies,
    matters,
    declarantName,
    declarantDesignation,
    declaredAgreed,
    emailUniqueError,
    submittedRef,
    isAdminEditMode,
    buildConsultantPayload,
  ]);

  // Debounced auto-save when user starts filling Form 3 (disabled in Admin Edit Mode)
  useEffect(() => {
    if (isAdminEditMode || submittedRef || isRestoringRef.current || isSubmittingRef.current) return;

    const cleanOrg = organizationName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    if (cleanOrg.length < 2 && !hasValidEmail && !draftTokenRef.current) return;

    const snapshot = JSON.stringify({
      organizationName,
      contactNumber,
      email,
      willParticipate,
      rep1Name,
      rep1Designation,
      rep1Mobile,
      rep1Email,
      selectedSpecialties,
      specialtyOther,
      professionalBodies,
      matters,
      declarantName,
      declarantDesignation,
      declaredAgreed,
    });
    if (snapshot === lastSavedJsonRef.current) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setAutoSaveStatus("saving");
    debounceTimerRef.current = setTimeout(() => {
      if (isSavingRef.current) {
        debounceTimerRef.current = setTimeout(() => {
          performDraftSave();
        }, 800);
        return;
      }
      performDraftSave();
    }, 1500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    organizationName,
    contactNumber,
    email,
    willParticipate,
    rep1Name,
    rep1Designation,
    rep1Mobile,
    rep1Email,
    selectedSpecialties,
    specialtyOther,
    professionalBodies,
    matters,
    declarantName,
    declarantDesignation,
    declaredAgreed,
    submittedRef,
    isAdminEditMode,
    performDraftSave,
  ]);

  const handleEmailBlur = async () => {
    if (isAdminEditMode) return;
    const rawEmail = email.trim().toLowerCase();
    if (!rawEmail) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      setFieldErrors((prev) => ({ ...prev, email: "Please enter a valid email address." }));
      return;
    }

    setCheckingEmail(true);
    try {
      const tokenParam = draftTokenRef.current ? `&token=${encodeURIComponent(draftTokenRef.current)}` : "";
      const res = await fetch(`/api/public/check-email?email=${encodeURIComponent(rawEmail)}&slug=consultant${tokenParam}`);
      const data = await res.json();
      if (!data.available) {
        setEmailUniqueError(data.message || "This email address has already been used for an official consultant registration.");
      } else {
        setEmailUniqueError(null);
      }
    } catch {
      // Ignore network error on check
    } finally {
      setCheckingEmail(false);
    }
  };

  const handleSpecialtyToggle = (domain: string) => {
    setSelectedSpecialties((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  };

  const handleMatterChange = (index: number, val: string) => {
    const updated = [...matters];
    updated[index] = val;
    setMatters(updated);
  };

  const addMatter = () => {
    if (matters.length < 10) {
      setMatters([...matters, ""]);
    }
  };

  const removeMatter = (index: number) => {
    if (matters.length > 1) {
      setMatters(matters.filter((_, i) => i !== index));
    } else {
      setMatters([""]);
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!organizationName.trim()) {
      errs.organizationName = "Consultancy firm or consultant name is required.";
    }

    if (!contactNumber.trim()) {
      errs.contactNumber = "Official contact number is required.";
    } else if (!/^[0-9+() -]{9,15}$/.test(contactNumber.trim())) {
      errs.contactNumber = "Please enter a valid telephone/mobile number.";
    }

    if (!email.trim()) {
      errs.email = "Official email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    } else if (emailUniqueError) {
      errs.email = emailUniqueError;
    }

    // If selecting "No" (Non-Attendee), no additional fields are required. Just submit!
    if (willParticipate === "No") {
      setFieldErrors(errs);
      return Object.keys(errs).length === 0;
    }

    // Participant 1 (Required only if attending)
    if (!rep1Name.trim()) {
      errs.rep1Name = "Lead consultant / attendee name is required.";
    }
    if (!rep1Designation.trim()) {
      errs.rep1Designation = "Designation is required.";
    }
    if (!rep1Mobile.trim()) {
      errs.rep1Mobile = "Mobile number is required.";
    }
    if (!rep1Email.trim()) {
      errs.rep1Email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rep1Email.trim())) {
      errs.rep1Email = "Please enter a valid email address.";
    }

    // Specialization
    if (selectedSpecialties.length === 0) {
      errs.specialties = "Please select at least one area of consultancy expertise.";
    }

    if (selectedSpecialties.includes("Other") && !specialtyOther.trim()) {
      errs.specialtyOther = "Please specify your other area of expertise.";
    }

    // Declaration
    if (!declarantName.trim()) {
      errs.declarantName = "Signatory full name is required.";
    }
    if (!declarantDesignation.trim()) {
      errs.declarantDesignation = "Signatory designation is required.";
    }
    if (!declaredAgreed) {
      errs.declaredAgreed = "You must acknowledge and agree to the declaration statement.";
    }

    setFieldErrors(errs);

    if (Object.keys(errs).length > 0 || emailUniqueError) {
      const firstErrKey = Object.keys(errs)[0] || "email";
      const el = document.getElementById(`field-${firstErrKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }

    return true;
  };

  const handleAdminSave = async () => {
    setErrorMsg(null);
    setAdminSaveSuccess(null);

    if (!validate()) {
      return;
    }

    setAdminSaving(true);
    try {
      const built = buildConsultantPayload();
      const targetRef = adminTargetRef || draftRefRef.current;
      if (!targetRef) {
        throw new Error("Missing submission reference number for admin update.");
      }

      const res = await fetch("/api/submissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: targetRef,
          updates: {
            organizationName: built.businessName,
            contactNumber: built.questionnaireData.contactNumber,
            email: built.questionnaireData.email,
            willParticipate: built.questionnaireData.willParticipate,
            participantCategory: "Consultant",
            participant1: built.questionnaireData.participant1,
            mattersForDiscussion: (built.questionnaireData.mattersForDiscussionList || []).join("\n"),
            questionnaireData: built.questionnaireData,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to update consultant registration.");
      }

      setAdminSaveSuccess(
        `Changes saved to official Consultant Registry successfully! Reference: ${targetRef}.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save consultant changes.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setAdminSaving(false);
    }
  };

  const handleDownloadAdminPdf = () => {
    const built = buildConsultantPayload();
    const html = generateSingleConsultantPdfHtml({
      id: adminTargetRef || "consultant",
      ref: adminTargetRef || draftRefRef.current || "Consultant-Form",
      contractor: built.businessName || "Consultant",
      regNo: "N/A",
      grade: "Consultant",
      submissionType: "Annual_Capacity_Declaration",
      provincialOffice: "Western Province",
      status: submissionStatus,
      category: "Consultant",
      questionnaireData: built.questionnaireData as any,
    });
    openPdfWindow(html, `RDA_Consultant_${adminTargetRef || "Form"}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminEditMode) {
      await handleAdminSave();
      return;
    }
    if (isRegistrationClosed()) {
      setErrorMsg(REGISTRATION_CLOSED_MESSAGE);
      return;
    }
    setErrorMsg(null);

    if (!validate()) {
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      // Wait briefly if an auto-save is currently in-flight so we attach its resumeToken
      let waitMs = 0;
      while (isSavingRef.current && waitMs < 1500) {
        await new Promise((r) => setTimeout(r, 50));
        waitMs += 50;
      }

      const built = buildConsultantPayload();
      const payload: Record<string, unknown> = {
        ...built,
        questionnaireData: {
          ...built.questionnaireData,
          declaration: {
            ...built.questionnaireData.declaration,
            declaredAgreed: true,
            declaredAt: new Date().toISOString(),
          },
        },
      };

      if (draftTokenRef.current) {
        payload.resumeToken = draftTokenRef.current;
      }
      if (draftRefRef.current) {
        payload.submissionReference = draftRefRef.current;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (draftTokenRef.current) {
        headers["X-Resume-Token"] = draftTokenRef.current;
      }

      const res = await fetch("/api/public/submit", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to submit consultant registration.");
      }

      draftTokenRef.current = "";
      draftRefRef.current = "";
      setDraftToken("");
      setDraftRef("");
      setAutoSaveStatus("idle");
      try {
        window.localStorage.removeItem(storageKey);
      } catch {}

      const generatedRef = data.submissionReference || data.reference || "Consultant-Registered";
      setSubmittedRef(generatedRef);
      // Stay on the public confirmation receipt page with full reference, print, copy and download options.
      // Do NOT redirect external public consultants to the internal admin portal.
    } catch (err: any) {
      isSubmittingRef.current = false;
      console.error("Submission failed:", err);
      const msg = err.message || "An unexpected error occurred during submission. Please try again.";
      if (msg.toLowerCase().includes("email")) {
        setEmailUniqueError(msg);
        setFieldErrors((prev) => ({ ...prev, email: msg }));
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // If successfully submitted - show official public confirmation receipt
  if (submittedRef) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4 flex items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 text-center space-y-6 animate-in fade-in zoom-in-95 duration-300">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-1">
            <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 text-[11px] font-bold rounded-full mb-1 border border-emerald-200 uppercase tracking-wider">
              FORM 03 &bull; REGISTRATION RECORDED SUCCESSFULLY
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Consultant Registration Complete
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              Your questionnaire data has been officially filed in the Road Development Authority repository for the Early Market Engagement Workshop.
            </p>
          </div>

          {/* Official Reference Box */}
          <div className="p-4 sm:p-5 bg-slate-50 rounded-2xl border border-slate-200 text-left space-y-2.5">
            <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>Official Submission Reference</span>
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Government Filing
              </span>
            </div>
            <div className="font-mono text-lg sm:text-xl font-black text-blue-950 bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between select-all">
              <span>{submittedRef}</span>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    navigator.clipboard.writeText(submittedRef);
                    setCopiedRef(true);
                    setTimeout(() => setCopiedRef(false), 2500);
                  }
                }}
                className="p-1.5 text-slate-500 hover:text-blue-950 rounded-lg hover:bg-slate-100 transition-colors"
                title="Copy Reference"
              >
                {copiedRef ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-600 border-t border-slate-200/80">
              <div>
                <span className="text-slate-400 block text-[10.5px]">Consultancy Entity</span>
                <span className="font-bold text-slate-800">{organizationName || "Consultancy Firm"}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10.5px]">Workshop Attendance</span>
                <span className="font-bold text-slate-800">{willParticipate === "Yes" ? "Attending (07 Dec 2026)" : "Not Attending"}</span>
              </div>
              <div className="sm:col-span-2 pt-1 border-t border-slate-200/60 flex items-center justify-between gap-2">
                <span className="text-slate-400 text-[10.5px]">Workshop Venue Location</span>
                <a
                  href="https://maps.app.goo.gl/iEHFAifNB32YrfqP6?g_st=aw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-bold underline"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>Grand Monarch, Thalawathugoda (View Map)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 shadow-xs transition-all inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print Official Receipt</span>
            </button>

            <button
              type="button"
              onClick={() => {
                isSubmittingRef.current = false;
                draftTokenRef.current = "";
                draftRefRef.current = "";
                setDraftToken("");
                setDraftRef("");
                setAutoSaveStatus("idle");
                setEmailUniqueError(null);
                lastSavedJsonRef.current = "";
                try {
                  window.localStorage.removeItem(storageKey);
                } catch {}
                setSubmittedRef(null);
                setOrganizationName("");
                setContactNumber("");
                setEmail("");
                setWillParticipate("Yes");
                setRep1Name("");
                setRep1Designation("");
                setRep1Mobile("");
                setRep1Email("");
                setSelectedSpecialties([]);
                setSpecialtyOther("");
                setProfessionalBodies("");
                setMatters([""]);
                setDeclarantName("");
                setDeclarantDesignation("");
                setDeclaredAgreed(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-white bg-blue-950 hover:bg-blue-900 rounded-xl shadow-xs transition-all inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Submit Another Registration</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            For inquiries regarding your registration: <span className="font-semibold text-slate-600">icdprda@gmail.com</span>
          </p>
        </div>
      </div>
    );
  }

  if (registrationClosed && !isAdminEditMode && !loadingInitialRecord && !isAdminUrlParam) {
    return <RegistrationClosedNotice formLabel="Form 03 — Consultancy Firms & Specialists" />;
  }

  return (
    <div className={`min-h-screen bg-slate-50 ${isEmbedMode ? "py-4 px-3 sm:px-5" : "py-6 sm:py-10 px-3 sm:px-6"} font-sans antialiased text-slate-800`}>
      <div className={`${isEmbedMode ? "max-w-5xl" : "max-w-4xl"} mx-auto space-y-6`}>
        {/* Administrator Edit Mode Top Action Bar */}
        {isAdminEditMode && (
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-3.5 sm:p-4 rounded-2xl shadow-lg border border-blue-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-blue-950 flex items-center justify-center font-bold shrink-0 shadow-xs">
                <ShieldCheck className="w-5 h-5 text-blue-950" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-sm sm:text-base text-white">
                    Administrator Edit Mode
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-400 text-blue-950">
                    Form 03 &bull; Consultant
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-white/10 text-blue-200 border border-white/20">
                    Status: {submissionStatus}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-400/20 text-amber-200 border border-amber-400/30">
                    Manual Save Only
                  </span>
                </div>
                <p className="text-xs text-blue-200 truncate">
                  Editing official Consultant record: <strong className="font-mono text-white">{adminTargetRef || draftRef || "Filing"}</strong> &bull; Changes save directly to the official Consultant Registry.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadAdminPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleAdminSave}
                disabled={adminSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-blue-950 font-extrabold text-xs shadow-md transition-all disabled:opacity-50 cursor-pointer"
              >
                {adminSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{adminSaving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>
        )}

        {loadingInitialRecord && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs flex items-center gap-2.5 shadow-sm font-semibold">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-800 shrink-0" />
            <span>Loading official Consultant registration details...</span>
          </div>
        )}

        {adminSaveSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-start gap-2.5 shadow-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{adminSaveSuccess}</span>
          </div>
        )}
        {/* ========================================================= */}
        {/* TOP GOVERNMENT BANNER - CLEAN FORM 1 STYLE WITH ACCORDION */}
        {/* ========================================================= */}
        <div className="bg-gradient-to-br from-[#07162c] via-[#0b1f3a] to-[#0f294d] text-white p-4 pl-3 sm:p-6 sm:pl-4 lg:p-7 lg:pl-4.5 rounded-2xl shadow-xl border border-white/10 relative overflow-hidden">
          {/* Left Vibrant Green Accent Bar (Matching Form 1) */}
          <div className="absolute left-0 top-0 bottom-0 w-1 sm:w-1.25 bg-gradient-to-b from-emerald-400 via-green-400 to-emerald-500 shadow-[0_0_12px_rgba(34,197,94,0.65)] z-20" />

          <div className="absolute -right-16 -top-16 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            {/* Mobile Layout (< sm) */}
            <div className="sm:hidden space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] min-[360px]:text-[11px] font-bold text-amber-400 uppercase tracking-wider block whitespace-nowrap">
                  Road Development Authority &bull; Sri Lanka
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[9px] font-bold tracking-wider uppercase shrink-0">
                  <ShieldCheck className="w-2.5 h-2.5 text-amber-400" />
                  <span>Form 03</span>
                </span>
              </div>

              <h1 className="text-[15px] min-[360px]:text-[17px] font-black tracking-tight text-white leading-snug">
                Early Market Engagement Workshop
              </h1>

              <p className="text-[11.5px] min-[360px]:text-xs text-slate-200 leading-relaxed">
                <span className="text-slate-300 font-normal">Organized by </span>
                <span className="text-amber-300 font-bold tracking-wide">Inclusive Connectivity and Development Project (ICDP)</span>
              </p>

              <div className="pt-0.5 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/10 backdrop-blur-sm border border-white/15 text-[10px] min-[360px]:text-xs font-semibold text-amber-300 shadow-sm shrink-0">
                  <Calendar className="w-3 h-3 min-[360px]:w-3.5 min-[360px]:h-3.5 text-amber-400 shrink-0" />
                  <span>07 December 2026</span>
                </div>

                {/* 3 Logos in official white box */}
                <div className="bg-white rounded-xl px-2 py-1 shadow-md border border-white/40 shrink-0 flex items-center gap-1.5 max-w-[150px]">
                  <img
                    src="/ministry-logo.png"
                    alt="Ministry of Transport, Highways and Urban Development"
                    className="h-3.5 w-auto object-contain"
                  />
                  <div className="h-4 w-px bg-slate-200" />
                  <img
                    src="/rda-logo.png"
                    alt="Road Development Authority Sri Lanka"
                    className="h-4 w-auto object-contain"
                  />
                  <div className="h-4 w-px bg-slate-200" />
                  <img
                    src="/icdp-logo.jpg"
                    alt="ICDP"
                    className="h-3.5 w-auto object-contain rounded-xs"
                  />
                </div>
              </div>
            </div>

            {/* Tablet & Desktop Layout (>= sm) */}
            <div className="hidden sm:flex sm:items-center sm:justify-between sm:gap-6 lg:gap-8">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] lg:text-xs tracking-widest font-bold text-amber-400 uppercase">
                    Road Development Authority &bull; Sri Lanka
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold tracking-wider uppercase">
                    <ShieldCheck className="w-3 h-3 text-amber-400" />
                    <span>Form 03 &bull; Consultant Registration</span>
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl md:text-[25px] lg:text-[28px] font-black tracking-tight text-white leading-tight">
                  Early Market Engagement Workshop
                </h1>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  <span className="text-slate-300 font-normal">Organized by </span>
                  <span className="text-amber-300 font-bold tracking-wide">
                    Inclusive Connectivity and Development Project (ICDP)
                  </span>
                </p>

                <div className="pt-1 flex items-center gap-3">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-amber-300 shadow-sm">
                    <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>07 December 2026</span>
                  </div>
                </div>
              </div>

              {/* Official Logos Card (Ministry, RDA, ICDP) */}
              <div className="shrink-0 flex items-center">
                <div className="bg-white rounded-2xl px-4 py-3 shadow-lg border border-white/40 flex flex-col items-center gap-2 max-w-[240px]">
                  <img
                    src="/ministry-logo.png"
                    alt="Ministry of Transport, Highways and Urban Development"
                    className="h-6 sm:h-7 w-auto object-contain"
                  />
                  <div className="w-full border-t border-slate-200" />
                  <div className="flex items-center justify-center gap-3">
                    <img
                      src="/rda-logo.png"
                      alt="Road Development Authority Sri Lanka"
                      className="h-7 sm:h-8 w-auto object-contain"
                    />
                    <div className="h-6 w-px bg-slate-200" />
                    <img
                      src="/icdp-logo.jpg"
                      alt="Inclusive Connectivity and Development Project (ICDP)"
                      className="h-7 sm:h-8 w-auto object-contain rounded"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Official Workshop Information & Instructions Accordion (Form 1 Style) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setShowWorkshopInfo(!showWorkshopInfo)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowWorkshopInfo(!showWorkshopInfo);
              }
            }}
            className="w-full p-3.5 sm:p-4 bg-slate-50 hover:bg-slate-100/80 transition-colors text-left block cursor-pointer"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Left Column: Icon + Title + Event Details */}
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-100/70 text-blue-900 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <Info className="w-4 h-4 text-blue-900" />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="font-bold text-slate-900 block text-xs sm:text-sm leading-snug">
                    About the Workshop &amp; Registration Instructions
                  </span>
                  <div className="flex items-center gap-2 sm:gap-2.5 text-[11px] sm:text-xs text-slate-600 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                      <span>07 Dec 2026 (8.30 AM)</span>
                    </span>
                    <span className="text-slate-300 hidden sm:inline">&bull;</span>
                    <a
                      href="https://maps.app.goo.gl/iEHFAifNB32YrfqP6?g_st=aw"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-900 underline"
                      title="Open workshop venue in Google Maps"
                    >
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>Grand Monarch, Thalawathugoda (Google Maps)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Column: Deadline Pill + View Details Toggle */}
              <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-1 lg:pt-0 border-t border-slate-200/60 lg:border-t-0 shrink-0">
                <span className="inline-flex items-center gap-1.5 font-bold text-rose-700 bg-rose-50 px-2.5 py-1 sm:px-3 sm:py-1 rounded-lg border border-rose-200/80 text-[11px] sm:text-xs shadow-2xs whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Deadline: Sunday, 06 Dec 2026 (Before 11.00 AM)</span>
                </span>
                <div className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-600 shrink-0">
                  <span className="hidden sm:inline">
                    {showWorkshopInfo ? "Hide Details" : "View Details"}
                  </span>
                  <div className="p-1 rounded-md bg-white border border-slate-200 shadow-2xs">
                    {showWorkshopInfo ? (
                      <ChevronUp className="w-4 h-4 text-slate-700" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-700" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {showWorkshopInfo && (
            <div className="p-3.5 sm:p-6 space-y-4 border-t border-slate-200 bg-white leading-relaxed text-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5">
                {/* Workshop Overview Card */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2">
                  <h3 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-900" />
                    <span>Workshop Overview</span>
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong className="font-bold text-blue-900">
                      Organized by Inclusive Connectivity and Development Project (ICDP)
                    </strong>
                    , Road Development Authority (RDA). This Early Market Engagement Workshop engages consulting engineering firms, independent specialists, and technical advisors in the strategic development and consultancy procurement framework.
                  </p>
                </div>

                {/* Key Milestones & Contacts Card */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2">
                  <h3 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-900" />
                    <span>Key Milestones &amp; Contacts</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-slate-800 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                        <span>07 December 2026 (8.30 AM onwards)</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <a
                        href="https://maps.app.goo.gl/iEHFAifNB32YrfqP6?g_st=aw"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:text-emerald-900 font-bold underline inline-flex items-center gap-1"
                      >
                        <span>Grand Monarch, Thalawathugoda (View on Google Maps)</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                        <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <strong>Deadline:</strong> <strong className="font-black text-rose-900">Sunday, 06 December 2026 (Before 11.00 AM)</strong>
                      </span>
                    </div>
                    <div className="pt-1 text-[11px] text-slate-500 border-t border-slate-200">
                      For inquiries: <span className="font-medium text-slate-700">icdprda@gmail.com</span> &bull; Tel: <span className="font-medium text-slate-700">+94 11 288 8888</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Submission Error</div>
              <div>{errorMsg}</div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ========================================================= */}
          {/* SECTION 1: CONSULTANCY FIRM & BASIC INFORMATION */}
          {/* ========================================================= */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-blue-900" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    Section 1: Consultant & Firm Information
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Primary corporate details of the consultancy practice or independent consultant.
                  </p>
                </div>
              </div>
              {(autoSaveStatus === "saving" || autoSaveStatus === "saved" || draftRef) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0 self-start sm:self-center">
                  {autoSaveStatus === "saving" ? (
                    <>
                      <RefreshCw className="w-3 h-3 text-amber-600 animate-spin" />
                      <span className="text-amber-700">Saving draft...</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-800">
                        Draft Saved{draftRef ? ` (${draftRef})` : ""}
                        {lastSavedTime ? ` • ${lastSavedTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4 text-xs">
              {/* Firm Name */}
              <div id="field-organizationName">
                <label className="block font-semibold text-slate-800 mb-1">
                  Consultancy Firm / Consultant Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Lanka Engineering Consultants (Pvt) Ltd or Eng. J. K. Perera"
                  className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 transition-all ${
                    fieldErrors.organizationName ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                  }`}
                />
                {fieldErrors.organizationName && (
                  <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.organizationName}</p>
                )}
              </div>

              {/* Contact Number & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div id="field-contactNumber">
                  <label className="block font-semibold text-slate-800 mb-1">
                    Official Contact Telephone / Mobile <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+94 11 234 5678 / 077 123 4567"
                      className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 transition-all ${
                        fieldErrors.contactNumber ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                      }`}
                    />
                  </div>
                  {fieldErrors.contactNumber && (
                    <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.contactNumber}</p>
                  )}
                </div>

                <div id="field-email">
                  <label className="block font-semibold text-slate-800 mb-1">
                    Official Email Address (Unique) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailUniqueError) setEmailUniqueError(null);
                        if (fieldErrors.email) {
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.email;
                            return copy;
                          });
                        }
                      }}
                      onBlur={handleEmailBlur}
                      placeholder="consultant@organization.lk"
                      className={`w-full pl-9 pr-9 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 transition-all ${
                        fieldErrors.email || emailUniqueError ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                      }`}
                    />
                    {checkingEmail && (
                      <RefreshCw className="w-4 h-4 text-blue-900 animate-spin absolute right-3 top-3 pointer-events-none" />
                    )}
                  </div>
                  {(emailUniqueError || fieldErrors.email) && (
                    <p className="text-rose-600 text-[11px] mt-1 font-medium">{emailUniqueError || fieldErrors.email}</p>
                  )}
                </div>
              </div>

              {/* Workshop Attendance */}
              <div className="pt-2 pb-1 border-y border-slate-100">
                <label className="block font-semibold text-slate-800 mb-2">
                  Will you be participating in the workshop on 07 December 2026? <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      willParticipate === "Yes"
                        ? "bg-blue-50/80 border-blue-900 text-blue-950 font-bold shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="willParticipate"
                      checked={willParticipate === "Yes"}
                      onChange={() => setWillParticipate("Yes")}
                      className="text-blue-900 focus:ring-blue-900"
                    />
                    <span>Yes, Attending</span>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      willParticipate === "No"
                        ? "bg-slate-100 border-slate-400 text-slate-900 font-bold shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="willParticipate"
                      checked={willParticipate === "No"}
                      onChange={() => setWillParticipate("No")}
                      className="text-blue-900 focus:ring-blue-900"
                    />
                    <span>No, Non-Attendee</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* NON-ATTENDANCE QUICK SUBMIT */}
          {/* ========================================================= */}
          {willParticipate === "No" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Non-Attendance Recorded</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  You have indicated that your practice will not participate in the workshop on 07 December 2026.
                  No additional attendee details or specialization forms are required.
                  Click below to directly submit your record to the RDA Consultant Registry.
                </p>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={submitting || adminSaving}
                  className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-950 via-blue-900 to-blue-950 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg hover:from-blue-900 hover:to-blue-900 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting || adminSaving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{isAdminEditMode ? "Saving Changes..." : "Filing Consultant Registration..."}</span>
                    </>
                  ) : isAdminEditMode ? (
                    <>
                      <Save className="w-4 h-4 text-amber-300" />
                      <span>Save Changes to Consultant Registry</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Registration Now</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-slate-500 mt-2">
                  Your official registration reference number will be generated immediately, and you will be directed to the Consultant Registry.
                </p>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* REMAINING SECTIONS: ONLY IF ATTENDING (willParticipate === "Yes") */}
          {/* ========================================================= */}
          {willParticipate === "Yes" && (
            <>
              {/* ========================================================= */}
              {/* SECTION 2: CONSULTANT PARTICIPANT DETAILS */}
              {/* (Exact layout & clean styling of Government Officer Section 3A) */}
              {/* ========================================================= */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Users className="w-5 h-5 text-blue-900" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Section 2: Consultant Participant Details
                </h2>
                <p className="text-[11px] text-slate-500">
                  Nominate official attendees representing the consultancy firm at the workshop.
                </p>
              </div>
            </div>

            <div className="space-y-5 text-xs">
              {/* Representative Details */}
              <div className="p-4 sm:p-5 bg-slate-50/80 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-900" />
                    <span>Consultant Representative / Attendee Details (Required)</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Official Attendee
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div id="field-rep1Name">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={rep1Name}
                      onChange={(e) => setRep1Name(e.target.value)}
                      placeholder="e.g. Eng. Sunil Perera"
                      className={`w-full px-3 py-2 rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs ${
                        fieldErrors.rep1Name ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                      }`}
                    />
                    {fieldErrors.rep1Name && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{fieldErrors.rep1Name}</p>
                    )}
                  </div>

                  <div id="field-rep1Designation">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Designation <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={rep1Designation}
                      onChange={(e) => setRep1Designation(e.target.value)}
                      placeholder="e.g. Managing Director / Principal"
                      className={`w-full px-3 py-2 rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs ${
                        fieldErrors.rep1Designation ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                      }`}
                    />
                    {fieldErrors.rep1Designation && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{fieldErrors.rep1Designation}</p>
                    )}
                  </div>

                  <div id="field-rep1Mobile">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={rep1Mobile}
                      onChange={(e) => setRep1Mobile(e.target.value)}
                      placeholder="e.g. 0771234567"
                      className={`w-full px-3 py-2 rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs ${
                        fieldErrors.rep1Mobile ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                      }`}
                    />
                    {fieldErrors.rep1Mobile && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{fieldErrors.rep1Mobile}</p>
                    )}
                  </div>

                  <div id="field-rep1Email">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={rep1Email}
                      onChange={(e) => setRep1Email(e.target.value)}
                      placeholder="e.g. sunil@example.com"
                      className={`w-full px-3 py-2 rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs ${
                        fieldErrors.rep1Email ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                      }`}
                    />
                    {fieldErrors.rep1Email && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{fieldErrors.rep1Email}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION 3: AREAS OF CONSULTANCY SPECIALIZATION */}
          {/* ========================================================= */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Award className="w-5 h-5 text-blue-900" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Section 3: Areas of Consultancy & Expertise
                </h2>
                <p className="text-[11px] text-slate-500">
                  Select the key professional services offered by your practice for road & infrastructure projects.
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs" id="field-specialties">
              <div>
                <label className="block font-semibold text-slate-800 mb-2">
                  Select Applicable Consultancy Areas <span className="text-rose-500">*</span> (Multiple allowed)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CONSULTANCY_DOMAINS.map((domain) => {
                    const isChecked = selectedSpecialties.includes(domain);
                    return (
                      <label
                        key={domain}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                          isChecked
                            ? "bg-blue-50/80 border-blue-900 text-blue-950 font-semibold shadow-xs"
                            : "bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/80"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleSpecialtyToggle(domain)}
                          className="mt-0.5 rounded text-blue-900 focus:ring-blue-900"
                        />
                        <span className="text-xs leading-snug">{domain}</span>
                      </label>
                    );
                  })}
                </div>
                {fieldErrors.specialties && (
                  <p className="text-rose-600 text-[11px] mt-1.5 font-medium">{fieldErrors.specialties}</p>
                )}
              </div>

              {/* Other specify */}
              {selectedSpecialties.includes("Other") && (
                <div id="field-specialtyOther" className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5">
                  <label className="block font-semibold text-amber-950">
                    Please specify your other area of specialty <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={specialtyOther}
                    onChange={(e) => setSpecialtyOther(e.target.value)}
                    placeholder="e.g. Intelligent Transport Systems (ITS), Drone Aerial Surveying, Asset Management"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  {fieldErrors.specialtyOther && (
                    <p className="text-rose-600 text-[11px] font-medium">{fieldErrors.specialtyOther}</p>
                  )}
                </div>
              )}

              {/* Professional Affiliations */}
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Professional Memberships & Institutional Accreditations (Optional)
                </label>
                <input
                  type="text"
                  value={professionalBodies}
                  onChange={(e) => setProfessionalBodies(e.target.value)}
                  placeholder="e.g. IESL Corporate Member, FIDIC Adjudicator, IQSSL, CIDA Registered Consultant"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs transition-all"
                />
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION 4: MATTERS FOR DISCUSSION */}
          {/* ========================================================= */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <FileText className="w-5 h-5 text-blue-900" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Section 4: Matters for Discussion
                </h2>
                <p className="text-[11px] text-slate-500">
                  Topics, technical considerations, or procurement queries you wish to discuss during the workshop.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 text-[11px] leading-relaxed">
                You are encouraged to share matters relating to TOR standards, FIDIC conditions, consultant remuneration,
                environmental compliance, or implementation challenges. (Optional)
              </p>

              <div className="space-y-2.5">
                {matters.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-7 h-8 rounded-lg bg-slate-100 text-slate-600 font-bold flex items-center justify-center shrink-0 text-[11px]">
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={m}
                      onChange={(e) => handleMatterChange(idx, e.target.value)}
                      placeholder={`Enter discussion matter, query, or suggestion #${idx + 1}...`}
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs"
                    />
                    {matters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMatter(idx)}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                        title="Remove matter"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {matters.length < 10 && (
                <button
                  type="button"
                  onClick={addMatter}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Matter / Suggestion</span>
                </button>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION 5: DECLARATION & SUBMISSION */}
          {/* ========================================================= */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <ShieldCheck className="w-5 h-5 text-blue-900" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Section 5: Declaration & Submission
                </h2>
                <p className="text-[11px] text-slate-500">
                  Confirmation of information accuracy by the authorized signatory.
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div id="field-declarantName">
                  <label className="block font-semibold text-slate-800 mb-1">
                    Declarant / Signatory Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={declarantName}
                    onChange={(e) => setDeclarantName(e.target.value)}
                    placeholder="e.g. Eng. Sunil Perera"
                    className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs transition-all ${
                      fieldErrors.declarantName ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                    }`}
                  />
                  {fieldErrors.declarantName && (
                    <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.declarantName}</p>
                  )}
                </div>

                <div id="field-declarantDesignation">
                  <label className="block font-semibold text-slate-800 mb-1">
                    Designation / Capacity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={declarantDesignation}
                    onChange={(e) => setDeclarantDesignation(e.target.value)}
                    placeholder="e.g. Managing Partner / Director"
                    className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 text-xs transition-all ${
                      fieldErrors.declarantDesignation ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                    }`}
                  />
                  {fieldErrors.declarantDesignation && (
                    <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.declarantDesignation}</p>
                  )}
                </div>
              </div>

              {/* Agreement checkbox */}
              <div id="field-declaredAgreed" className="pt-2">
                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                    declaredAgreed
                      ? "bg-emerald-50/60 border-emerald-300 text-emerald-950"
                      : fieldErrors.declaredAgreed
                      ? "bg-rose-50/40 border-rose-300 text-rose-900"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={declaredAgreed}
                    onChange={(e) => setDeclaredAgreed(e.target.checked)}
                    className="mt-0.5 rounded text-blue-900 focus:ring-blue-900"
                  />
                  <span className="text-xs leading-relaxed">
                    I hereby declare that the particulars furnished in this registration form are true, accurate,
                    and complete to the best of my knowledge, and that our nominated representatives will attend the
                    scheduled ICDP Early Market Engagement Workshop.
                  </span>
                </label>
                {fieldErrors.declaredAgreed && (
                  <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.declaredAgreed}</p>
                )}
              </div>

              {/* Submit / Admin Save Button */}
              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting || adminSaving}
                  className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-950 via-blue-900 to-blue-950 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg hover:from-blue-900 hover:to-blue-900 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting || adminSaving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{isAdminEditMode ? "Saving Changes..." : "Filing Consultant Registration..."}</span>
                    </>
                  ) : isAdminEditMode ? (
                    <>
                      <Save className="w-4 h-4 text-amber-300" />
                      <span>Save Changes to Consultant Registry</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Form 03 Registration</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-slate-500 mt-2">
                  Once submitted, your official registration reference number will be generated immediately, and you will be directed to the Consultant Registry.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </form>

        {/* Footer */}
        <footer className="text-center text-xs text-slate-500 py-6 border-t border-slate-200 space-y-1">
          <div>© 2026 Road Development Authority (RDA) • Inclusive Connectivity and Development Project (ICDP)</div>
          <div className="text-[11px] text-slate-400">
            Official Government Questionnaire Filing Portal • Form 03 (Consultancy Services)
          </div>
        </footer>
      </div>
    </div>
  );
}

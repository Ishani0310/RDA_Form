"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
} from "lucide-react";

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

    if (Object.keys(errs).length > 0) {
      const firstErrKey = Object.keys(errs)[0];
      const el = document.getElementById(`field-${firstErrKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!validate()) {
      return;
    }

    setSubmitting(true);

    try {
      const filteredMatters = matters.map((m) => m.trim()).filter(Boolean);

      const payload = {
        formId: "RDA-CONSULTANT-Q",
        formSlug: "consultant",
        businessName: organizationName.trim(),
        province: "Western Province",
        district: "",
        participantCategory: "Consultant",
        contactOfficer: {
          name: rep1Name.trim() || organizationName.trim(),
          designation: rep1Designation.trim() || "Consultant",
          phone: rep1Mobile.trim() || contactNumber.trim(),
          email: rep1Email.trim().toLowerCase() || email.trim().toLowerCase(),
        },
        questionnaireData: {
          organizationName: organizationName.trim(),
          contactNumber: contactNumber.trim(),
          email: email.trim().toLowerCase(),
          willParticipate,
          province: "",
          district: "",
          officeAddress: "",
          participantCategory: "Consultant",
          participant1: {
            fullName: rep1Name.trim() || organizationName.trim(),
            designation: rep1Designation.trim() || "Consultant",
            mobileNumber: rep1Mobile.trim() || contactNumber.trim(),
            email: rep1Email.trim().toLowerCase() || email.trim().toLowerCase(),
          },
          areasOfSpecialty: selectedSpecialties,
          specialtyOther: selectedSpecialties.includes("Other") ? specialtyOther.trim() : "",
          professionalAffiliations: professionalBodies.trim(),
          mattersForDiscussionList: filteredMatters,
          declaration: {
            declarantName: declarantName.trim() || organizationName.trim(),
            declarantDesignation: declarantDesignation.trim() || "Authorized Signatory",
            declaredAgreed: true,
            declaredAt: new Date().toISOString(),
          },
        },
      };

      const res = await fetch("/api/public/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to submit consultant registration.");
      }

      const generatedRef = data.submissionReference || data.reference || "Consultant-Registered";
      setSubmittedRef(generatedRef);

      // Redirect immediately to the separate Consultant Registry page as requested:
      // "after submit form need to go that separate page."
      setTimeout(() => {
        router.push(`/consultants?submitted=true&ref=${encodeURIComponent(generatedRef)}`);
      }, 1200);
    } catch (err: any) {
      console.error("Submission failed:", err);
      setErrorMsg(err.message || "An unexpected error occurred during submission. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // If successfully submitted and waiting for redirection
  if (submittedRef) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-emerald-200 p-8 text-center space-y-5 animate-in fade-in zoom-in-95 duration-300">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-full mb-2 border border-emerald-200">
              FORM 03 • REGISTRATION SUCCESSFUL
            </span>
            <h2 className="text-xl font-bold text-slate-900">Registration Complete</h2>
            <p className="text-xs text-slate-500 mt-1">
              Your official consultant registration has been recorded in the Road Development Authority system.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-left space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Official Reference Number
            </div>
            <div className="font-mono text-base font-bold text-blue-950 flex items-center justify-between">
              <span>{submittedRef}</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-[11px] text-slate-500">
              Firm: <strong className="text-slate-800">{organizationName}</strong>
            </div>
          </div>

          <div className="text-xs text-slate-500 flex items-center justify-center gap-2">
            <div className="w-3.5 h-3.5 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" />
            <span>Redirecting to Consultant Registry...</span>
          </div>

          <div className="pt-2">
            <Link
              href={`/consultants?submitted=true&ref=${encodeURIComponent(submittedRef)}`}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-950 text-white rounded-xl text-xs font-bold hover:bg-blue-900 transition-colors shadow-sm"
            >
              <span>Go to Consultant Registry Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 sm:py-10 px-3 sm:px-6 font-sans antialiased text-slate-800">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* ========================================================= */}
        {/* TOP GOVERNMENT HEADER WITH OFFICIAL LOGOS & WORKSHOP DETAILS */}
        {/* ========================================================= */}
        <header className="bg-gradient-to-r from-blue-950 via-slate-900 to-blue-900 text-white rounded-xl p-3.5 sm:p-4 shadow-lg relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 opacity-5 pointer-events-none flex items-center pr-4">
            <Briefcase className="w-32 h-32 text-white" />
          </div>

          <div className="relative z-10 space-y-2.5">
            {/* Top row: Official Logos & Form 03 Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              {/* 3 Official Logos: Ministry, RDA, ICDP (Neat compact horizontal row) */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap">
                <div className="bg-white rounded-md p-1 shadow-xs border border-white/20 shrink-0">
                  <img
                    src="/ministry-logo.png"
                    alt="Ministry of Transport, Highways and Urban Development"
                    className="h-6 sm:h-7.5 w-auto object-contain"
                  />
                </div>
                <div className="bg-white rounded-md p-1 shadow-xs border border-white/20 shrink-0">
                  <img
                    src="/rda-logo.png"
                    alt="Road Development Authority Sri Lanka"
                    className="h-6 sm:h-7.5 w-auto object-contain"
                  />
                </div>
                <div className="bg-white rounded-md p-1 shadow-xs border border-white/20 shrink-0">
                  <img
                    src="/icdp-logo.jpg"
                    alt="Inclusive Connectivity and Development Project (ICDP)"
                    className="h-6 sm:h-7.5 w-auto object-contain rounded-xs"
                  />
                </div>
              </div>

              {/* Form 03 Badge */}
              <div className="flex items-center">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold tracking-wider uppercase shadow-xs">
                  <ShieldCheck className="w-3 h-3 text-amber-400" />
                  <span>FORM 03 • CONSULTANT REGISTRATION</span>
                </span>
              </div>
            </div>

            {/* Institutional Hierarchy & Title */}
            <div className="space-y-0.5">
              <div className="text-amber-400 text-[10px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Government of Sri Lanka • Democratic Socialist Republic of Sri Lanka
              </div>
              <h1 className="text-sm sm:text-base font-black tracking-tight text-white leading-snug">
                Inclusive Connectivity and Development Project (ICDP)
              </h1>
              <div className="text-[10px] sm:text-[11px] text-blue-200 font-medium leading-tight">
                Organized by Inclusive Connectivity and Development Project (ICDP), Road Development Authority (RDA) &bull; Ministry of Transport, Highways and Urban Development
              </div>
              <p className="text-slate-300 text-[10.5px] sm:text-xs pt-0.5 leading-snug max-w-3xl">
                Early Market Engagement Workshop — Consultant &amp; Advisory Specialist Registration Questionnaire (Form 03).
                Tailored for consulting engineering firms, independent design specialists, and technical advisors.
              </p>
            </div>

            {/* Key Event Details: Workshop Date & Time, Venue, and Registration Deadline */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {/* Workshop Date & Time */}
              <div className="p-2 sm:p-2.5 bg-white/10 backdrop-blur-xs rounded-lg border border-white/10 flex items-start gap-2">
                <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[9px] text-slate-300 uppercase tracking-wider font-semibold">
                    Workshop Date &amp; Time
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-white leading-tight mt-0.5">07 December 2026 (8.30 AM)</div>
                </div>
              </div>

              {/* Venue */}
              <div className="p-2 sm:p-2.5 bg-white/10 backdrop-blur-xs rounded-lg border border-white/10 flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[9px] text-slate-300 uppercase tracking-wider font-semibold">
                    Workshop Venue
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-white leading-tight mt-0.5">Waters Edge (The Pavilion), Battaramulla</div>
                </div>
              </div>

              {/* Registration Deadline */}
              <div className="p-2 sm:p-2.5 bg-rose-500/20 backdrop-blur-xs rounded-lg border border-rose-400/40 flex items-start gap-2 shadow-xs">
                <Clock className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[9px] text-rose-300 uppercase tracking-wider font-bold">
                    Registration Deadline
                  </div>
                  <div className="text-[11px] sm:text-xs font-extrabold text-white leading-tight mt-0.5">03 December 2026 (Before 11.00 PM)</div>
                </div>
              </div>
            </div>
          </div>
        </header>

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
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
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
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="consultant@organization.lk"
                      className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border bg-slate-50/50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 transition-all ${
                        fieldErrors.email ? "border-rose-500 bg-rose-50/30" : "border-slate-200"
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-rose-600 text-[11px] mt-1 font-medium">{fieldErrors.email}</p>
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
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-950 via-blue-900 to-blue-950 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg hover:from-blue-900 hover:to-blue-900 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Filing Consultant Registration...</span>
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

              {/* Submit Button */}
              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-950 via-blue-900 to-blue-950 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg hover:from-blue-900 hover:to-blue-900 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Filing Consultant Registration...</span>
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

"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Briefcase,
  Search,
  Phone,
  Mail,
  RefreshCw,
  FileSpreadsheet,
  Printer,
  Calendar,
  Building2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
  Clock,
  ShieldCheck,
  MapPin,
  Users,
  Award,
  Trash2,
  Eye,
  Plus,
  Download,
  FileDown,
  Pencil,
  ArrowLeft,
} from "lucide-react";
import {
  generateSingleConsultantPdfHtml,
  generateAllConsultantsPdfHtml,
  openPdfWindow,
} from "@/lib/registry-pdf-helpers";
import { sortRecordsByOption, type SortOrderOption } from "@/lib/sort-helpers";
import { SortSelectControl } from "@/components/admin/SortSelectControl";

interface ConsultantRecord {
  id: string;
  ref: string;
  contractor: string;
  regNo: string;
  grade: string;
  submissionType: string;
  provincialOffice: string;
  status: string;
  category?: string;
  formId?: string;
  formSlug?: string;
  questionnaireData?: {
    organizationName?: string;
    contactNumber?: string;
    email?: string;
    willParticipate?: "Yes" | "No";
    province?: string;
    district?: string;
    officeAddress?: string;
    participantCategory?: string;
    participant1?: {
      fullName?: string;
      designation?: string;
      mobileNumber?: string;
      email?: string;
    };
    participant2?: {
      fullName?: string;
      designation?: string;
      mobileNumber?: string;
      email?: string;
    };
    areasOfSpecialty?: string[];
    specialtyOther?: string;
    professionalAffiliations?: string;
    mattersForDiscussionList?: string[];
    declaration?: {
      declarantName?: string;
      declarantDesignation?: string;
      declaredAgreed?: boolean;
      declaredAt?: string;
    };
    [key: string]: any;
  };
  createdAt?: string;
  updatedAt?: string;
  submittedAt?: string | null;
}

function formatDisplayDate(val: any): string {
  if (!val) return "—";
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "—") return "—";
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    return trimmed;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  return "—";
}

function ConsultantRegistryContent() {
  const searchParams = useSearchParams();
  const submittedQuery = searchParams.get("submitted");
  const refQuery = searchParams.get("ref");

  const [submissions, setSubmissions] = useState<ConsultantRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedAttendance, setSelectedAttendance] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SUBMITTED" | "DRAFT">("ALL");
  const [sortBy, setSortBy] = useState<SortOrderOption>("name_asc");
  const [selectedRecord, setSelectedRecord] = useState<ConsultantRecord | null>(null);
  const [recordToEdit, setRecordToEdit] = useState<ConsultantRecord | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<ConsultantRecord | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ message: string; ref?: string } | null>(
    submittedQuery === "true"
      ? {
          message: "New Consultant Registration successfully recorded in registry!",
          ref: refQuery || undefined,
        }
      : null
  );

  const fetchRecords = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/submissions?formFilter=consultant&includeDrafts=true&limit=5000");
      if (!res.ok) throw new Error("Failed to load consultant records");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubmissions(json.data);
      }
    } catch (err) {
      console.error("Error fetching consultant records:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
    const interval = setInterval(() => fetchRecords(true), 300000); // Auto-refresh every 5 minutes
    return () => {
      clearInterval(interval);
    };
  }, [fetchRecords]);

  // Base consultant records (before status filter)
  const allConsultantRecords = useMemo(() => {
    return submissions.filter((s) => {
      if (s.ref?.startsWith("DFT-") && s.status === "Draft" && s.formId !== "RDA-CONSULTANT-Q") return false;

      // Filter by Form / Category
      const isConsultant =
        s.formId === "RDA-CONSULTANT-Q" ||
        s.formSlug === "consultant" ||
        s.formSlug === "consultor" ||
        s.formSlug === "form3" ||
        s.category === "Consultant" ||
        s.questionnaireData?.participantCategory === "Consultant" ||
        s.ref?.toLowerCase().startsWith("consultant-");

      return isConsultant;
    });
  }, [submissions]);

  const statusCounts = useMemo(() => {
    let submitted = 0;
    let draft = 0;
    for (const r of allConsultantRecords) {
      if (r.status === "Draft") draft++;
      else submitted++;
    }
    return { all: allConsultantRecords.length, submitted, draft };
  }, [allConsultantRecords]);

  // Filter records
  const filteredRecords = useMemo(() => {
    const filtered = allConsultantRecords.filter((s) => {
      if (statusFilter === "DRAFT" && s.status !== "Draft") return false;
      if (statusFilter === "SUBMITTED" && s.status === "Draft") return false;

      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      const prov = (s.provincialOffice || q.province || "").toLowerCase();
      const attendance = (q.willParticipate || "Yes").toLowerCase();

      // Attendance filter
      if (selectedAttendance !== "ALL") {
        if (selectedAttendance.toLowerCase() !== attendance) return false;
      }

      // Deep multi-field search keyword filter across ALL consultant details
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const phone = (q.contactNumber || q.participant1?.mobileNumber || "").toLowerCase();
        const email = (q.email || q.participant1?.email || "").toLowerCase();
        const ref = (s.ref || "").toLowerCase();
        const p1 = (q.participant1?.fullName || "").toLowerCase();
        const p1Desig = (q.participant1?.designation || "").toLowerCase();
        const specialties = (q.areasOfSpecialty || []).join(" ").toLowerCase();
        const specOther = (q.specialtyOther || "").toLowerCase();
        const bodies = ((q as any).professionalBodies || (q as any).consultantBodies || "").toLowerCase();
        const matters = (q.mattersForDiscussionList || []).join(" ").toLowerCase() + " " + (q.mattersForDiscussion || "").toLowerCase();
        const declarant = ((q as any).declarantName || (q as any).declarantDesignation || "").toLowerCase();
        const regNo = (s.regNo || "").toLowerCase();
        const district = (q.district || "").toLowerCase();
        const address = ((q as any).officeAddress || (q as any).address || "").toLowerCase();

        const match =
          orgName.includes(term) ||
          phone.includes(term) ||
          email.includes(term) ||
          ref.includes(term) ||
          regNo.includes(term) ||
          p1.includes(term) ||
          p1Desig.includes(term) ||
          specialties.includes(term) ||
          specOther.includes(term) ||
          bodies.includes(term) ||
          matters.includes(term) ||
          declarant.includes(term) ||
          prov.includes(term) ||
          district.includes(term) ||
          address.includes(term);

        if (!match) return false;
      }

      return true;
    });
    return sortRecordsByOption(
      filtered,
      sortBy,
      (s) => s.contractor || s.questionnaireData?.organizationName || "",
      (s) => s.ref,
      (s) => s.updatedAt || s.submittedAt || s.createdAt
    );
  }, [allConsultantRecords, statusFilter, searchTerm, selectedAttendance, sortBy]);

  // Metric counts
  const stats = useMemo(() => {
    const total = filteredRecords.length;
    let attending = 0;
    let nonAttending = 0;

    for (const r of filteredRecords) {
      const will = r.questionnaireData?.willParticipate || "Yes";
      if (will === "Yes") attending++;
      else nonAttending++;
    }

    return { total, attending, nonAttending };
  }, [filteredRecords]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredRecords.length === 0) {
      alert("No consultant records available to export.");
      return;
    }

    const headers = [
      "Reference No",
      "Status",
      "Consultancy Firm / Consultant Name",
      "Lead Representative",
      "Designation",
      "Mobile Number",
      "Official Email",
      "Workshop Attendance",
      "Specializations",
      "Submission Date",
    ];

    const rows = filteredRecords.map((s) => {
      const q = s.questionnaireData || {};
      const org = s.contractor || q.organizationName || "—";
      const rep = q.participant1?.fullName || "—";
      const des = q.participant1?.designation || "—";
      const mob = q.participant1?.mobileNumber || q.contactNumber || "—";
      const eml = q.email || q.participant1?.email || "—";
      const att = q.willParticipate || "Yes";
      const specs = (q.areasOfSpecialty || []).join("; ");
      const subDate = formatDisplayDate(s.status === "Draft" ? (s.updatedAt || s.createdAt) : (s.submittedAt || s.createdAt));

      return [
        `"${s.ref.replace(/"/g, '""')}"`,
        `"${s.status || "Submitted"}"`,
        `"${org.replace(/"/g, '""')}"`,
        `"${rep.replace(/"/g, '""')}"`,
        `"${des.replace(/"/g, '""')}"`,
        `"${mob.replace(/"/g, '""')}"`,
        `"${eml.replace(/"/g, '""')}"`,
        `"${att}"`,
        `"${specs.replace(/"/g, '""')}"`,
        `"${subDate}"`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `RDA_Consultant_Registry_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download Individual Consultant Form as PDF
  const handleDownloadSingleConsultantPdf = (record: ConsultantRecord) => {
    const html = generateSingleConsultantPdfHtml(record);
    openPdfWindow(html, `RDA_Consultant_${record.ref || "Form"}`);
  };

  // Download All Consultants as Master PDF Booklet
  const handleDownloadAllConsultantsPdf = () => {
    if (filteredRecords.length === 0) {
      alert("No consultant records available to generate PDF document.");
      return;
    }
    const html = generateAllConsultantsPdfHtml(filteredRecords);
    openPdfWindow(html, "RDA_All_Consultants_Directory");
  };

  // Delete submission
  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/submissions?id=${encodeURIComponent(deleteCandidate.id)}`, {
        method: "DELETE",
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete consultant record");
      }

      setSubmissions((prev) => prev.filter((r) => r.id !== deleteCandidate.id));
      setDeleteCandidate(null);
    } catch (err: any) {
      alert(err.message || "Could not delete record.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* NOTIFICATION BANNER (When redirected after submission) */}
      {/* ========================================================= */}
      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-950">{notification.message}</div>
              {notification.ref && (
                <div className="text-[11px] text-emerald-700">
                  Assigned Reference: <strong className="font-mono">{notification.ref}</strong>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="p-1.5 text-emerald-700 hover:text-emerald-900 rounded-lg hover:bg-emerald-100/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* HEADER & HERO BANNER */}
      {/* ========================================================= */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-xs bg-blue-900">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900 uppercase tracking-widest">
                  FORM 03 • OFFICIAL REGISTRY
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Live Central Database</span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
                Consultant Registry
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Directory of consulting engineering firms, independent specialists, and advisory practitioners registered under ICDP.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/register/consultant"
              target="_blank"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-950 text-white rounded-xl text-xs font-bold hover:bg-blue-900 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Consultant</span>
              <ExternalLink className="w-3 h-3 text-blue-300" />
            </Link>

            <button
              onClick={handleDownloadAllConsultantsPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
              title="Download all registered consultants in a single comprehensive master PDF dossier"
            >
              <Download className="w-4 h-4" />
              <span>Download All Consultants PDF</span>
            </button>

            <button
              onClick={() => fetchRecords()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
              title="Refresh Records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold transition-colors"
              title="Export as CSV/Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
              title="Print Table"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-slate-100">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Total Consultant Filings
              </div>
              <div className="text-xl font-bold text-slate-900 mt-0.5">{statusCounts.all}</div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-900 flex items-center justify-center font-bold">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
                Submitted Consultants
              </div>
              <div className="text-xl font-bold text-emerald-950 mt-0.5">{statusCounts.submitted}</div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-amber-800 uppercase tracking-wider">
                Active Drafts (Started)
              </div>
              <div className="text-xl font-bold text-amber-950 mt-0.5">{statusCounts.draft}</div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Attending / Non-Attendee
              </div>
              <div className="text-xl font-bold text-slate-700 mt-0.5">
                {stats.attending} <span className="text-xs font-medium text-slate-400">/ {stats.nonAttending}</span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* FILTER & SEARCH TOOLBAR */}
      {/* ========================================================= */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === "ALL"
                ? "bg-blue-950 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All ({statusCounts.all})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("SUBMITTED")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === "SUBMITTED"
                ? "bg-emerald-700 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Submitted ({statusCounts.submitted})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("DRAFT")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === "DRAFT"
                ? "bg-amber-700 text-white shadow-xs"
                : "bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Drafts ({statusCounts.draft})</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Keyword Search */}
          <div className="md:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by firm name, lead consultant, ref, email, phone, or specialty..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Attendance Filter & Sort */}
          <div className="md:col-span-4 flex items-center gap-2">
            <select
              value={selectedAttendance}
              onChange={(e) => setSelectedAttendance(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            >
              <option value="ALL">All Attendance</option>
              <option value="Yes">Attending Workshop (Yes)</option>
              <option value="No">Non-Attendee (No)</option>
            </select>
            <SortSelectControl value={sortBy} onChange={setSortBy} />
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* DATA TABLE */}
      {/* ========================================================= */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Reference No</th>
                <th className="py-3.5 px-4">Consultant / Practice Name</th>
                <th className="py-3.5 px-4">Lead Representative</th>
                <th className="py-3.5 px-4">Contact Info</th>
                <th className="py-3.5 px-4">Areas of Specialty</th>
                <th className="py-3.5 px-4">Workshop</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Filing Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" />
                      <span>Loading consultant directory...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <Briefcase className="w-8 h-8 text-slate-300" />
                      <div className="font-semibold text-slate-600 text-sm">No consultant records found</div>
                      <p className="text-[11px] text-slate-400">
                        {searchTerm || selectedAttendance !== "ALL"
                          ? "Try adjusting your search criteria or filters."
                          : "No Form 03 consultant registrations have been submitted yet."}
                      </p>
                      <Link
                        href="/register/consultant"
                        target="_blank"
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-950 text-white rounded-lg text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Register First Consultant</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const q = r.questionnaireData || {};
                  const isDraft = r.status === "Draft";
                  const isHighlighted = refQuery === r.ref;
                  const will = q.willParticipate || (isDraft ? "" : "Yes");
                  const specialties = q.areasOfSpecialty || [];

                  return (
                    <tr
                      key={r.id}
                      className={`transition-colors ${
                        isHighlighted
                          ? "bg-amber-50/60 font-semibold"
                          : isDraft
                          ? "bg-amber-50/25 hover:bg-amber-50/50"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      {/* Ref */}
                      <td className="py-3 px-4 font-mono font-bold text-blue-950 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 text-[11px]">
                          {r.ref}
                        </span>
                      </td>

                      {/* Firm Name */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 max-w-xs truncate">
                          {r.contractor || q.organizationName || (q.email ? `Draft (${q.email})` : "Unknown Practice")}
                        </div>
                        {q.professionalAffiliations && (
                          <div className="text-[10px] text-slate-500 truncate max-w-xs">
                            {q.professionalAffiliations}
                          </div>
                        )}
                      </td>

                      {/* Lead Rep */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">
                          {q.participant1?.fullName || "—"}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {q.participant1?.designation || "Authorized Officer"}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{q.contactNumber || q.participant1?.mobileNumber || "—"}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 text-[10px] mt-0.5">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{q.email || q.participant1?.email || "—"}</span>
                        </div>
                      </td>

                      {/* Specialties */}
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {specialties.slice(0, 2).map((s, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium truncate max-w-[140px]"
                            >
                              {s}
                            </span>
                          ))}
                          {specialties.length > 2 && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-900 text-[10px] font-bold">
                              +{specialties.length - 2}
                            </span>
                          )}
                          {specialties.length === 0 && <span className="text-slate-400">—</span>}
                        </div>
                      </td>

                      {/* Workshop Attendance */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {will === "Yes" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10.5px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            <span>Attending</span>
                          </span>
                        ) : will === "No" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10.5px] font-semibold">
                            <span>Non-Attendee</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10.5px] font-medium">
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      {/* Filing Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isDraft ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                            Draft (Started)
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {r.status === "Verified" ? "Verified" : "Submitted"}
                          </span>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(isDraft ? (r.updatedAt || r.createdAt) : (r.submittedAt || r.createdAt))}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadSingleConsultantPdf(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-900 hover:text-blue-950 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                            title="Download full consultant registration form as PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedRecord(r)}
                            className="p-1.5 text-slate-700 hover:text-blue-950 rounded-lg hover:bg-slate-100 transition-colors"
                            title="Inspect Consultant Record"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setRecordToEdit(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 rounded-lg transition-colors cursor-pointer"
                            title="Edit Consultant Submission in Form 03"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-700" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(r)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                            title="Delete Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
          <div>
            Showing <strong>{filteredRecords.length}</strong> of <strong>{submissions.length}</strong> consultant filings
          </div>
          <div className="text-slate-400">
            Road Development Authority • Inclusive Connectivity and Development Project
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* INSPECT DOSSIER MODAL */}
      {/* ========================================================= */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-blue-950 via-slate-900 to-blue-900 text-white flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold uppercase tracking-wider">
                    FORM 03 • OFFICIAL DOSSIER
                  </span>
                  <span className="font-mono text-xs text-blue-200 font-bold">{selectedRecord.ref}</span>
                  {selectedRecord.status === "Draft" ? (
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold uppercase">
                      Draft (In Progress)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase">
                      {selectedRecord.status || "Submitted"}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-white mt-1">
                  {selectedRecord.contractor || selectedRecord.questionnaireData?.organizationName || "Consultant Record"}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedRecord.status === "Draft"
                    ? `Draft started on ${formatDisplayDate(selectedRecord.createdAt)}`
                    : `Filing submitted on ${formatDisplayDate(selectedRecord.submittedAt || selectedRecord.createdAt)}`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadSingleConsultantPdf(selectedRecord)}
                  className="px-3 py-1.5 bg-blue-800 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Download Official Form as PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="p-2 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                  title="Print Record"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-2 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
              {/* Section 1: Firm Info */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-blue-900 font-bold uppercase text-[11px]">
                  <Building2 className="w-4 h-4" />
                  <span>Consultancy Practice Information</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Firm / Consultant Name</span>
                    <strong className="text-slate-900">
                      {selectedRecord.questionnaireData?.organizationName || selectedRecord.contractor || "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Workshop Participation</span>
                    <span
                      className={`font-bold ${
                        selectedRecord.questionnaireData?.willParticipate === "Yes"
                          ? "text-emerald-700"
                          : "text-slate-600"
                      }`}
                    >
                      {selectedRecord.questionnaireData?.willParticipate === "Yes" ? "Yes, Attending Workshop" : "No, Non-Attendee"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Contact Number</span>
                    <span>{selectedRecord.questionnaireData?.contactNumber || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Official Email</span>
                    <span>{selectedRecord.questionnaireData?.email || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Representatives */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-blue-900 font-bold uppercase text-[11px]">
                  <Users className="w-4 h-4" />
                  <span>Nominated Representative / Attendee</span>
                </div>

                <div className={`grid grid-cols-1 ${selectedRecord.questionnaireData?.participant2?.fullName ? "sm:grid-cols-2" : ""} gap-4`}>
                  {/* Rep 1 */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <span className="text-[10px] font-bold text-blue-900 uppercase">Official Representative</span>
                    <div className="font-bold text-slate-900">
                      {selectedRecord.questionnaireData?.participant1?.fullName || "—"}
                    </div>
                    <div className="text-slate-500">
                      {selectedRecord.questionnaireData?.participant1?.designation || "—"}
                    </div>
                    <div className="text-slate-600 pt-1 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span>{selectedRecord.questionnaireData?.participant1?.mobileNumber || "—"}</span>
                      <span>{selectedRecord.questionnaireData?.participant1?.email || "—"}</span>
                    </div>
                  </div>

                  {/* Rep 2 (if present) */}
                  {selectedRecord.questionnaireData?.participant2?.fullName && (
                    <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Participant 2 (Optional)</span>
                      <div className="font-bold text-slate-900">
                        {selectedRecord.questionnaireData.participant2.fullName}
                      </div>
                      <div className="text-slate-500">
                        {selectedRecord.questionnaireData.participant2.designation || "—"}
                      </div>
                      <div className="text-slate-600 pt-1 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span>{selectedRecord.questionnaireData.participant2.mobileNumber || "—"}</span>
                        <span>{selectedRecord.questionnaireData.participant2.email || "—"}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 3: Specialties */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 text-blue-900 font-bold uppercase text-[11px]">
                  <Award className="w-4 h-4" />
                  <span>Areas of Consultancy Specialization</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedRecord.questionnaireData?.areasOfSpecialty || []).map((s, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-950 font-semibold text-xs"
                    >
                      {s === "Other" && selectedRecord.questionnaireData?.specialtyOther
                        ? `Other (${selectedRecord.questionnaireData.specialtyOther})`
                        : s}
                    </span>
                  ))}
                  {(!selectedRecord.questionnaireData?.areasOfSpecialty ||
                    selectedRecord.questionnaireData.areasOfSpecialty.length === 0) && (
                    <span className="text-slate-400">No specific areas recorded.</span>
                  )}
                </div>

                {selectedRecord.questionnaireData?.professionalAffiliations && (
                  <div className="pt-2 border-t border-slate-200/80 text-[11px]">
                    <span className="text-slate-400 uppercase font-bold text-[10px]">Professional Memberships: </span>
                    <span className="text-slate-800 font-medium">
                      {selectedRecord.questionnaireData.professionalAffiliations}
                    </span>
                  </div>
                )}
              </div>

              {/* Section 4: Discussion Matters */}
              {selectedRecord.questionnaireData?.mattersForDiscussionList &&
                selectedRecord.questionnaireData.mattersForDiscussionList.length > 0 && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 text-blue-900 font-bold uppercase text-[11px]">
                      <FileText className="w-4 h-4" />
                      <span>Matters for Discussion at Workshop</span>
                    </div>
                    <ul className="space-y-1.5 list-disc list-inside text-slate-700">
                      {selectedRecord.questionnaireData.mattersForDiscussionList.map((m, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {m}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Section 5: Declaration */}
              <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-center justify-between text-[11px] text-emerald-950">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    Declared by:{" "}
                    <strong>
                      {selectedRecord.questionnaireData?.declaration?.declarantName || "Authorized Signatory"}
                    </strong>{" "}
                    ({selectedRecord.questionnaireData?.declaration?.declarantDesignation || "Signatory"})
                  </span>
                </div>
                <span className="font-mono text-[10px] text-emerald-700">Verified & Authenticated</span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[11px] text-slate-500 font-mono">
                System Record ID: {selectedRecord.id}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedRecord;
                    setSelectedRecord(null);
                    setRecordToEdit(target);
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit in Form 03</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingleConsultantPdf(selectedRecord)}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Form (PDF)</span>
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition-colors"
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* FULL-PAGE CONSULTANT EDITOR MODAL (routes Form 1 vs Form 3 accurately) */}
      {/* ========================================================= */}
      {recordToEdit && (() => {
        const isForm1Record = Boolean(recordToEdit.ref?.toLowerCase().startsWith("rda-icdp-"));
        const editBasePath = isForm1Record ? "/register" : "/register/consultant";
        const editTabUrl = `${editBasePath}?ref=${encodeURIComponent(recordToEdit.ref)}&admin=true`;
        const editEmbedUrl = `${editTabUrl}&embed=true`;
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col w-screen h-screen animate-fadeIn">
          <div className="bg-[#0b1f3a] border-b border-blue-900/60 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 shrink-0 shadow-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setRecordToEdit(null);
                  fetchRecords();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Consultants</span>
              </button>
              <div className="h-5 w-px bg-white/20 hidden sm:block" />
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-extrabold text-sm sm:text-base text-white truncate">
                  Edit Official Submission: <span className="font-mono text-amber-300">{recordToEdit.ref}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-blue-950">
                  {recordToEdit.contractor || recordToEdit.questionnaireData?.organizationName || "Consultant"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-800 text-blue-100 border border-blue-700">
                  {isForm1Record ? "Public Form 1" : "Form 03 • Consultant"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={editTabUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                title="Open in separate tab"
              >
                <span className="hidden md:inline">Open in Tab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setRecordToEdit(null);
                  fetchRecords();
                }}
                className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                title="Close and Return to Consultants"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 w-full h-full bg-slate-100 relative overflow-hidden">
            <iframe
              src={editEmbedUrl}
              className="w-full h-full border-0"
              title={`Edit Consultant ${recordToEdit.ref}`}
            />
          </div>
        </div>
        );
      })()}

      {/* ========================================================= */}
      {/* DELETE CONFIRMATION MODAL */}
      {/* ========================================================= */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">Delete Consultant Record?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete the registration for{" "}
                <strong className="text-slate-800">
                  {deleteCandidate.contractor || deleteCandidate.questionnaireData?.organizationName}
                </strong>{" "}
                (<span className="font-mono">{deleteCandidate.ref}</span>)? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConsultantRegistryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[400px] flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ConsultantRegistryContent />
    </Suspense>
  );
}

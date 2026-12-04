"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Truck,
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
  Download,
  FileDown,
  Trash2,
  Pencil,
  ArrowLeft,
} from "lucide-react";
import {
  generateSingleSupplierPdfHtml,
  generateAllSuppliersPdfHtml,
  openPdfWindow,
} from "@/lib/registry-pdf-helpers";
import { compareOrganizationNamesAsc, sortRecordsByOption, type SortOrderOption } from "@/lib/sort-helpers";
import { SortSelectControl } from "@/components/admin/SortSelectControl";

interface SupplierSubmissionRecord {
  id: string;
  ref: string;
  contractor: string;
  regNo: string;
  grade: string;
  submissionType: string;
  provincialOffice: string;
  status: string;
  category?: string;
  supplierType?: string;
  formId?: string;
  formSlug?: string;
  questionnaireData?: {
    organizationName?: string;
    contactNumber?: string;
    email?: string;
    supplierType?: string;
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

const isForm1Supplier = (s?: SupplierSubmissionRecord | null): boolean => {
  if (!s) return false;
  const refLower = (s.ref || "").toLowerCase();
  if (refLower.startsWith("rda-icdp-")) return true;
  if (refLower.startsWith("supplier-")) return false;
  const slug = (s.formSlug || "").toLowerCase();
  return s.formId !== "RDA-SUPPLIER-Q" && slug !== "supplier" && slug !== "form2";
};

function SupplierSubmissionsContent() {
  const searchParams = useSearchParams();
  const refQuery = searchParams.get("ref");
  const formQuery = (searchParams.get("form") || "").toLowerCase();

  const [submissions, setSubmissions] = useState<SupplierSubmissionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeFormTab, setActiveFormTab] = useState<"FORM1" | "FORM2">(
    formQuery === "form2" || refQuery?.toLowerCase().startsWith("supplier-") ? "FORM2" : "FORM1"
  );
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SUBMITTED" | "DRAFT">("ALL");
  const [sortBy, setSortBy] = useState<SortOrderOption>("name_asc");
  const [selectedRecord, setSelectedRecord] = useState<SupplierSubmissionRecord | null>(null);
  const [recordToEdit, setRecordToEdit] = useState<SupplierSubmissionRecord | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<SupplierSubmissionRecord | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Fetch all Supplier submissions across both Form 1 (category=Supplier) and Form 2 (RDA-SUPPLIER-Q)
  const fetchRecords = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/submissions?formFilter=supplier&includeDrafts=true&limit=5000");
      if (!res.ok) throw new Error("Failed to load supplier records");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubmissions(json.data);
      }
    } catch (err) {
      console.error("Error fetching supplier submissions:", err);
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

  // All valid supplier records (excluding internal DFT- placeholders and test/dummy records)
  const allSupplierRecords = useMemo(() => {
    return submissions.filter((s) => {
      if (s.ref?.startsWith("DFT-") && s.status === "Draft") return false;
      const q = s.questionnaireData || {};
      const slug = (s.formSlug || "").toLowerCase();
      const orgName = (s.contractor || q.organizationName || q.supplierDetails?.companyName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;

      return Boolean(
        s.formId === "RDA-SUPPLIER-Q" ||
          slug === "supplier" ||
          slug === "form2" ||
          s.category === "Supplier" ||
          q.participantCategory === "Supplier" ||
          s.ref?.toLowerCase().startsWith("supplier-")
      );
    });
  }, [submissions]);

  // Separate buckets: Form 1 Suppliers vs Dedicated Supplier Form (Form 2) Suppliers
  const form1Records = useMemo(() => allSupplierRecords.filter((s) => isForm1Supplier(s)), [allSupplierRecords]);
  const form2Records = useMemo(() => allSupplierRecords.filter((s) => !isForm1Supplier(s)), [allSupplierRecords]);

  const activeTabRecords = activeFormTab === "FORM1" ? form1Records : form2Records;

  const statusCounts = useMemo(() => {
    let submitted = 0;
    let draft = 0;
    for (const r of activeTabRecords) {
      if (r.status === "Draft") draft++;
      else submitted++;
    }
    return { all: activeTabRecords.length, submitted, draft };
  }, [activeTabRecords]);

  // Clean records (filter status + search within selected Form tab)
  const filteredRecords = useMemo(() => {
    const filtered = activeTabRecords.filter((s) => {
      if (statusFilter === "DRAFT" && s.status !== "Draft") return false;
      if (statusFilter === "SUBMITTED" && s.status === "Draft") return false;

      const q = s.questionnaireData || {};
      const sup = q.supplierDetails || {};
      const orgName = (s.contractor || q.organizationName || sup.companyName || "").toLowerCase();

      // Deep multi-field search across all supplier fields
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const phone = (q.contactNumber || sup.contactNumber || q.participant1?.mobileNumber || "").toLowerCase();
        const email = (q.email || sup.email || q.participant1?.email || "").toLowerCase();
        const ref = (s.ref || "").toLowerCase();
        const regNo = (sup.businessRegNumber || q.businessRegistrationNumber || s.regNo || "").toLowerCase();
        const supType = (s.supplierType || sup.supplierType || q.supplierType || "").toLowerCase();
        const materialsList = [
          ...(Array.isArray(sup.materialsSupplied) ? sup.materialsSupplied : []),
          ...(Array.isArray(q.materialsSupplied) ? q.materialsSupplied : []),
        ];
        const materials = (materialsList.join(" ") + " " + (sup.materialsOther || q.materialsOther || "")).toLowerCase();
        const repName = (q.participant1?.fullName || sup.contactPerson || "").toLowerCase();
        const repDesig = (q.participant1?.designation || "").toLowerCase();
        const prov = (s.provincialOffice || sup.province || q.province || "").toLowerCase();
        const district = (sup.district || q.district || "").toLowerCase();
        const address = (sup.locationAddress || q.locationAddress || q.officeAddress || "").toLowerCase();

        const match =
          orgName.includes(term) ||
          phone.includes(term) ||
          email.includes(term) ||
          ref.includes(term) ||
          regNo.includes(term) ||
          supType.includes(term) ||
          materials.includes(term) ||
          repName.includes(term) ||
          repDesig.includes(term) ||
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
      (s) => s.contractor || s.questionnaireData?.organizationName || s.questionnaireData?.supplierDetails?.companyName || "",
      (s) => s.ref,
      (s) => s.updatedAt || s.submittedAt || s.createdAt
    );
  }, [activeTabRecords, statusFilter, searchTerm, sortBy]);

  // Download as Excel (.csv with UTF-8 BOM)
  const handleDownloadExcel = () => {
    if (filteredRecords.length === 0) {
      alert("No supplier records available to export.");
      return;
    }

    const headers = [
      "Form Source",
      "Filing Reference",
      "Organization / Company Name",
      "Supplier Type",
      "Contact Phone",
      "Official Email",
      "Submission Date",
      "Status",
    ];

    const rows = filteredRecords.map((s) => {
      const q = s.questionnaireData || {};
      const sup = q.supplierDetails || {};
      const formSource = isForm1Supplier(s) ? "Form 1" : "Form 2";
      const org = s.contractor || q.organizationName || sup.companyName || "—";
      const supType = s.supplierType || sup.supplierType || q.supplierType || "Material";
      const phone = q.contactNumber || sup.contactNumber || q.participant1?.mobileNumber || "—";
      const email = q.email || sup.email || q.participant1?.email || "—";
      const subDate = formatDisplayDate(s.submittedAt || s.createdAt);

      return [
        `"${formSource}"`,
        `"${s.ref.replace(/"/g, '""')}"`,
        `"${org.replace(/"/g, '""')}"`,
        `"${supType.replace(/"/g, '""')}"`,
        `"${phone.replace(/"/g, '""')}"`,
        `"${email.replace(/"/g, '""')}"`,
        `"${subDate}"`,
        `"${s.status || "Submitted"}"`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const prefix = activeFormTab === "FORM1" ? "RDA_Form1_Suppliers" : "RDA_Form2_Suppliers";
    link.download = `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  // Download Individual Supplier Form as PDF
  const handleDownloadSingleSupplierPdf = (record: SupplierSubmissionRecord) => {
    const html = generateSingleSupplierPdfHtml(record);
    openPdfWindow(html, `RDA_Supplier_${record.ref || "Form"}`);
  };

  // Download All Suppliers as Master PDF Booklet
  const handleDownloadAllSuppliersPdf = () => {
    if (filteredRecords.length === 0) {
      alert("No supplier records available to generate PDF document.");
      return;
    }
    const html = generateAllSuppliersPdfHtml(filteredRecords);
    openPdfWindow(
      html,
      activeFormTab === "FORM1" ? "RDA_Form1_Suppliers_Directory" : "RDA_Form2_Suppliers_Directory"
    );
  };

  // Delete supplier submission record
  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/submissions?id=${encodeURIComponent(deleteCandidate.id)}`, {
        method: "DELETE",
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete supplier record");
      }

      setSubmissions((prev) => prev.filter((r) => r.id !== deleteCandidate.id));
      if (selectedRecord?.id === deleteCandidate.id) setSelectedRecord(null);
      setDeleteCandidate(null);
    } catch (err: any) {
      alert(err.message || "Could not delete record.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Banner & Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-xs bg-purple-600">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Supplier Submissions</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-900 border border-blue-200">
                  FORM 1 ({form1Records.length})
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-200">
                  FORM 2 ({form2Records.length})
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Separated registry showing suppliers submitted via Main Registration Form 1 and the dedicated Supplier Form (Form 2).
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadAllSuppliersPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-purple-900 hover:bg-purple-950 rounded-xl transition-all shadow-xs"
              title="Download all registered suppliers in a single comprehensive master PDF dossier"
            >
              <Download className="w-4 h-4" />
              <span>Download All Suppliers PDF</span>
            </button>
            <button
              type="button"
              onClick={() => fetchRecords()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-purple-600" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-xl transition-all shadow-xs"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-all shadow-xs"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* Form Source Tabs: Form 1 Suppliers vs Supplier Form (Form 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveFormTab("FORM1");
            setStatusFilter("ALL");
          }}
          className={`flex items-center justify-between p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
            activeFormTab === "FORM1"
              ? "bg-blue-950 text-white border-blue-950 shadow-md"
              : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                activeFormTab === "FORM1" ? "bg-blue-800 text-white" : "bg-blue-50 text-blue-900 border border-blue-200"
              }`}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <span>Form 1 Suppliers</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    activeFormTab === "FORM1" ? "bg-blue-800 text-blue-100" : "bg-blue-100 text-blue-900"
                  }`}
                >
                  /register
                </span>
              </div>
              <p className={`text-[11px] mt-0.5 truncate ${activeFormTab === "FORM1" ? "text-blue-200" : "text-slate-500"}`}>
                All Suppliers registered through Public Form 1 (RDA-ICDP)
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-base font-black shrink-0 ${
              activeFormTab === "FORM1" ? "bg-white text-blue-950" : "bg-slate-100 text-slate-800"
            }`}
          >
            {form1Records.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveFormTab("FORM2");
            setStatusFilter("ALL");
          }}
          className={`flex items-center justify-between p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
            activeFormTab === "FORM2"
              ? "bg-purple-900 text-white border-purple-900 shadow-md"
              : "bg-white text-slate-700 border-slate-200 hover:border-purple-300 hover:bg-purple-50/40"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                activeFormTab === "FORM2" ? "bg-purple-700 text-white" : "bg-purple-50 text-purple-900 border border-purple-200"
              }`}
            >
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <span>Supplier Form (Form 2)</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    activeFormTab === "FORM2" ? "bg-purple-700 text-purple-100" : "bg-purple-100 text-purple-900"
                  }`}
                >
                  /register/supplier
                </span>
              </div>
              <p className={`text-[11px] mt-0.5 truncate ${activeFormTab === "FORM2" ? "text-purple-200" : "text-slate-500"}`}>
                Suppliers registered through the dedicated Supplier Questionnaire
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-base font-black shrink-0 ${
              activeFormTab === "FORM2" ? "bg-white text-purple-950" : "bg-slate-100 text-slate-800"
            }`}
          >
            {form2Records.length}
          </span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
            {activeFormTab === "FORM1" ? "Form 1 Supplier Filings" : "Form 2 Supplier Filings"}
          </span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            {statusCounts.all}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {activeFormTab === "FORM1" ? "All Form 1 supplier records" : "All Form 2 supplier records"}
          </span>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider block">
            Submitted Suppliers
          </span>
          <span className="text-2xl font-black text-emerald-950 mt-1 block">
            {statusCounts.submitted}
          </span>
          <span className="text-[11px] text-emerald-700/80 mt-0.5 block">
            Finalized submissions
          </span>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-800 tracking-wider block">
            Active Drafts (Started)
          </span>
          <span className="text-2xl font-black text-amber-950 mt-1 block">
            {statusCounts.draft}
          </span>
          <span className="text-[11px] text-amber-800/80 mt-0.5 block">
            {activeFormTab === "FORM1" ? "Currently filling Form 1" : "Currently filling Form 2"}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
            Public Registration Portal
          </span>
          <Link
            href={activeFormTab === "FORM1" ? "/register" : "/register/supplier"}
            target="_blank"
            className="text-xs font-bold text-purple-700 hover:underline inline-flex items-center gap-1 mt-2"
          >
            <span>{activeFormTab === "FORM1" ? "/register" : "/register/supplier"}</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            Active public registration route
          </span>
        </div>
      </div>

      {/* Status Filter Tabs & Search Input */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === "ALL"
                ? "bg-purple-900 text-white shadow-xs"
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

        <div className="flex items-center gap-2 flex-1 md:justify-end">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by organization name, contact phone, official email, or reference..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all text-slate-800"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
              >
                ×
              </button>
            )}
          </div>
          <SortSelectControl value={sortBy} onChange={setSortBy} />
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                <th className="p-3.5">#</th>
                <th className="p-3.5">Organization / Firm Name</th>
                <th className="p-3.5">Supplier Type</th>
                <th className="p-3.5">Filing Reference</th>
                <th className="p-3.5">Contact Phone</th>
                <th className="p-3.5">Official Email</th>
                <th className="p-3.5">Filing Date</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-purple-600" />
                    <span>Loading verified supplier submissions...</span>
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400 space-y-2">
                    <AlertCircle className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="font-semibold text-slate-600">
                      {activeFormTab === "FORM1"
                        ? "No Form 1 supplier submissions found."
                        : "No Form 2 supplier submissions found."}
                    </p>
                    <p className="text-xs text-slate-400">
                      {activeFormTab === "FORM1"
                        ? "Suppliers registered under Category = Supplier in Form 1 (/register) will appear here."
                        : "Submissions filed via the dedicated Supplier form (/register/supplier) will appear here."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((s, idx) => {
                  const q = s.questionnaireData || {};
                  const sup = q.supplierDetails || {};
                  const isDraft = s.status === "Draft";
                  const isHighlighted = Boolean(refQuery && s.ref?.toLowerCase() === refQuery.toLowerCase());
                  const orgName =
                    s.contractor || q.organizationName || sup.companyName || (q.email ? `Draft (${q.email})` : "—");
                  const supType = s.supplierType || sup.supplierType || q.supplierType || (isDraft ? "In Progress" : "Material");
                  const materials = Array.isArray(q.materialsSupplied) && q.materialsSupplied.length > 0
                    ? q.materialsSupplied
                    : Array.isArray(sup.materialsSupplied)
                    ? sup.materialsSupplied
                    : [];
                  const phone = q.contactNumber || sup.contactNumber || q.participant1?.mobileNumber || "—";
                  const email = q.email || sup.email || q.participant1?.email || "—";
                  const subDate = formatDisplayDate(isDraft ? (s.updatedAt || s.createdAt) : (s.submittedAt || s.createdAt));

                  return (
                    <tr
                      key={s.id || idx}
                      className={`transition-colors ${
                        isHighlighted
                          ? "bg-amber-50/70 font-semibold"
                          : isDraft
                          ? "bg-amber-50/25 hover:bg-amber-50/50"
                          : "hover:bg-purple-50/40"
                      }`}
                    >
                      <td className="p-3.5 font-semibold text-slate-400">{idx + 1}</td>
                      <td className="p-3.5 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          <span>{orgName}</span>
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          supType === "Labour"
                            ? "bg-amber-50 text-amber-900 border-amber-300"
                            : supType === "Equipment"
                            ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                            : "bg-blue-50 text-blue-900 border-blue-300"
                        }`}>
                          {supType}
                        </span>
                        {supType === "Equipment" && q.equipmentList && q.equipmentList.length > 0 ? (
                          <div className="text-[10px] text-emerald-800 font-medium truncate max-w-[140px] mt-0.5" title={q.equipmentList.map((e: any) => e.name).join(", ")}>
                            {q.equipmentList.map((e: any) => e.name).join(", ")}
                          </div>
                        ) : supType === "Labour" && q.labourCategories && q.labourCategories.length > 0 ? (
                          <div className="text-[10px] text-amber-800 font-medium truncate max-w-[140px] mt-0.5" title={q.labourCategories.join(", ")}>
                            {q.labourCategories.join(", ")}
                          </div>
                        ) : materials.length > 0 ? (
                          <div className="text-[10px] text-slate-500 font-medium truncate max-w-[140px] mt-0.5" title={materials.join(", ")}>
                            {materials.join(", ")}
                          </div>
                        ) : null}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] font-bold text-purple-950">
                        {s.ref}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{phone}</span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[180px]" title={email}>
                            {email}
                          </span>
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap text-slate-600">
                        <div className="flex items-center gap-1 text-[11px]">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{subDate}</span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        {isDraft ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                            Draft (Started)
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                            {s.status === "Verified" ? "Verified" : "Submitted"}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap print:hidden">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadSingleSupplierPdf(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors cursor-pointer"
                            title="Download full supplier registration form as PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedRecord(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-purple-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                            title="Inspect Supplier Details"
                          >
                            <span>View</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordToEdit(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 rounded-lg transition-colors cursor-pointer"
                            title={
                              isForm1Supplier(s)
                                ? "Edit Supplier Submission in Form 01"
                                : "Edit Supplier Submission in Form 02"
                            }
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-700" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(s)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Supplier Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </div>

      {/* In-page Record Detail Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Supplier Submission Filing
                </span>
                <span className="font-mono text-base font-black text-purple-950">
                  {selectedRecord.ref}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-purple-50/60 border border-purple-200/80 rounded-xl p-4">
                <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">
                  Organization / Company Name
                </span>
                <span className="text-base font-black text-purple-950 block mt-0.5">
                  {selectedRecord.contractor || selectedRecord.questionnaireData?.organizationName || "—"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Supplier Type
                  </span>
                  <span className="font-bold text-purple-900 block mt-1">
                    {selectedRecord.supplierType || selectedRecord.questionnaireData?.supplierType || "Material"}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Contact Phone Number
                  </span>
                  <span className="font-bold text-slate-800 block mt-1">
                    {selectedRecord.questionnaireData?.contactNumber || "—"}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Official Email
                  </span>
                  <span className="font-bold text-purple-900 block mt-1 break-all">
                    {selectedRecord.questionnaireData?.email || "—"}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Filing Channel
                  </span>
                  <span className="font-semibold text-slate-700 block mt-1">
                    {isForm1Supplier(selectedRecord)
                      ? "Main Registration Form (Form 1)"
                      : "Supplier Registration (Form 2)"}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Filing Status &amp; Timestamp
                  </span>
                  <div className="flex items-center gap-2 mt-1">
                    {selectedRecord.status === "Draft" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        Draft (In Progress)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {selectedRecord.status || "Submitted"}
                      </span>
                    )}
                    <span className="font-semibold text-slate-800">
                      {formatDisplayDate(
                        selectedRecord.status === "Draft"
                          ? (selectedRecord.updatedAt || selectedRecord.createdAt)
                          : (selectedRecord.submittedAt || selectedRecord.createdAt)
                      )}
                    </span>
                  </div>
                </div>

                {/* Location Details (Suppliers Only) */}
                {(selectedRecord.questionnaireData?.supplierDetails?.locationAddress ||
                  selectedRecord.questionnaireData?.supplierDetails?.province ||
                  selectedRecord.questionnaireData?.locationAddress ||
                  selectedRecord.provincialOffice) && (
                  <div className="sm:col-span-2 bg-purple-50/50 border border-purple-200/80 rounded-xl p-3">
                    <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">
                      Physical Location &amp; Operating Facility
                    </span>
                    <span className="font-semibold text-slate-800 block mt-1">
                      {selectedRecord.questionnaireData?.supplierDetails?.locationAddress ||
                        selectedRecord.questionnaireData?.locationAddress ||
                        "—"}
                    </span>
                    {(selectedRecord.questionnaireData?.supplierDetails?.province ||
                      selectedRecord.questionnaireData?.supplierDetails?.district ||
                      selectedRecord.provincialOffice) && (
                      <span className="text-xs text-purple-900 font-medium block mt-0.5">
                        {[
                          selectedRecord.questionnaireData?.supplierDetails?.province || selectedRecord.provincialOffice,
                          selectedRecord.questionnaireData?.supplierDetails?.district,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </span>
                    )}
                  </div>
                )}
                {(() => {
                  const modalMaterials =
                    Array.isArray(selectedRecord.questionnaireData?.materialsSupplied) &&
                    selectedRecord.questionnaireData.materialsSupplied.length > 0
                      ? selectedRecord.questionnaireData.materialsSupplied
                      : Array.isArray(selectedRecord.questionnaireData?.supplierDetails?.materialsSupplied)
                      ? selectedRecord.questionnaireData.supplierDetails.materialsSupplied
                      : [];
                  if (modalMaterials.length === 0) return null;
                  return (
                    <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Materials Supplied
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {modalMaterials.map((m: string) => (
                          <span
                            key={m}
                            className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {selectedRecord.questionnaireData?.labourCategories &&
                  selectedRecord.questionnaireData.labourCategories.length > 0 && (
                  <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Labour Categories Supplied
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRecord.questionnaireData.labourCategories.map((c: string) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {selectedRecord.questionnaireData?.equipmentList &&
                  selectedRecord.questionnaireData.equipmentList.length > 0 && (
                  <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Equipment / Machinery Supplied
                    </span>
                    <div className="space-y-1.5">
                      {selectedRecord.questionnaireData.equipmentList.map((eq: any, idx: number) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-xs p-2 bg-white border border-emerald-200 rounded-lg"
                        >
                          <span className="font-bold text-emerald-950">{eq.name}</span>
                          <div className="flex items-center gap-2 text-slate-600">
                            {eq.capacity && (
                              <span className="font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-slate-800">
                                {eq.capacity}
                              </span>
                            )}
                            {eq.availableCity && (
                              <span className="font-semibold text-emerald-900">
                                {eq.availableCity}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
              <button
                type="button"
                onClick={() => setDeleteCandidate(selectedRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-all"
                title="Delete this supplier record"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Delete Record</span>
              </button>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedRecord;
                    setSelectedRecord(null);
                    setRecordToEdit(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-xl transition-all shadow-xs cursor-pointer"
                  title={
                    isForm1Supplier(selectedRecord)
                      ? "Edit this supplier submission in Form 01"
                      : "Edit this supplier submission in Form 02"
                  }
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>
                    {isForm1Supplier(selectedRecord) ? "Edit in Form 01" : "Edit in Form 02"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingleSupplierPdf(selectedRecord)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 rounded-xl transition-all shadow-xs"
                  title="Download full official supplier form as PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Form (PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page Supplier Editor Modal (routes Form 1 vs Form 2 accurately) */}
      {recordToEdit && (() => {
        const isForm1Record = isForm1Supplier(recordToEdit);
        const editBasePath = isForm1Record ? "/register" : "/register/supplier";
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
                <span>Back to Suppliers</span>
              </button>
              <div className="h-5 w-px bg-white/20 hidden sm:block" />
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-extrabold text-sm sm:text-base text-white truncate">
                  Edit Official Submission: <span className="font-mono text-amber-300">{recordToEdit.ref}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-blue-950">
                  {recordToEdit.contractor || recordToEdit.questionnaireData?.organizationName || "Supplier"}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isForm1Record
                    ? "bg-blue-800 text-blue-100 border-blue-700"
                    : "bg-purple-700 text-purple-100 border-purple-500"
                }`}>
                  {isForm1Record ? "Public Form 1" : "Form 02 • Supplier"}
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
                title="Close and Return to Supplier Submissions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 w-full h-full bg-slate-100 relative overflow-hidden">
            <iframe
              src={editEmbedUrl}
              className="w-full h-full border-0"
              title={`Edit Supplier ${recordToEdit.ref}`}
            />
          </div>
        </div>
        );
      })()}

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">Delete Supplier Record?</h3>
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

export default function SupplierSubmissionsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-purple-600" />
          <span className="text-xs font-medium">Loading Supplier Submissions...</span>
        </div>
      }
    >
      <SupplierSubmissionsContent />
    </Suspense>
  );
}

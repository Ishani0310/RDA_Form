"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  Building2,
  Truck,
  Landmark,
  UserCheck,
  UserX,
  FileSpreadsheet,
  Printer,
  Search,
  Calendar,
  Filter,
  RefreshCw,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  HardHat,
  AlertCircle,
  FileText,
  X,
} from "lucide-react";
import {
  normalizeStakeholderCategory,
  extractWorkshopRowData,
  exportWorkshopCsv,
} from "@/lib/report-helpers";
import { sortRecordsByOption, type SortOrderOption } from "@/lib/sort-helpers";
import { SortSelectControl } from "@/components/admin/SortSelectControl";

export interface FormattedRecord {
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
  questionnaireData?: any;
  createdAt?: string;
  submittedAt?: string | null;
}

interface ReportDirectoryViewProps {
  title: string;
  subtitle: string;
  attendanceFilter: "Yes" | "No" | "all";
  categoryFilter: "Contractor" | "Supplier" | "Government Officer" | "Consultant" | "all";
  parentPath?: string;
  parentLabel?: string;
  currentPath: string;
  activeTabKey: "all" | "contractors" | "suppliers" | "officers" | "consultants";
}

function formatDisplayDate(val: any): string {
  if (!val) return "—";
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "—") return "—";
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toLocaleDateString("en-GB");
    return trimmed;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString("en-GB");
  }
  return "—";
}

const DISTRICTS = [
  "All Districts",
  "Colombo",
  "Gampaha",
  "Kalutara",
  "Kandy",
  "Matale",
  "Nuwara Eliya",
  "Galle",
  "Matara",
  "Hambantota",
  "Jaffna",
  "Kilinochchi",
  "Mannar",
  "Vavuniya",
  "Mullaitivu",
  "Batticaloa",
  "Ampara",
  "Trincomalee",
  "Kurunegala",
  "Puttalam",
  "Anuradhapura",
  "Polonnaruwa",
  "Badulla",
  "Monaragala",
  "Ratnapura",
  "Kegalle",
];

export default function ReportDirectoryView({
  title,
  subtitle,
  attendanceFilter,
  categoryFilter,
  parentPath = "/reports",
  parentLabel = "Analytics & Reports",
  currentPath,
  activeTabKey,
}: ReportDirectoryViewProps) {
  const [submissions, setSubmissions] = useState<FormattedRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusScope, setStatusScope] = useState<"ALL" | "SUBMITTED" | "DRAFT">("ALL");
  const [sortBy, setSortBy] = useState<SortOrderOption>("name_asc");
  const [districtFilter, setDistrictFilter] = useState<string>("All Districts");
  const [datePreset, setDatePreset] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedRecord, setSelectedRecord] = useState<FormattedRecord | null>(null);

  const showLocation = categoryFilter === "Supplier";
  const allowDrafts = attendanceFilter === "Yes";

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const url = allowDrafts
        ? "/api/submissions?page=1&limit=5000&includeDrafts=true"
        : "/api/submissions?page=1&limit=5000&status=submitted";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load records");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubmissions(json.data);
      }
    } catch (err) {
      console.error("Error fetching report data:", err);
    } finally {
      setLoading(false);
    }
  }, [allowDrafts]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  // Overall attendance base filter (Yes vs No vs All)
  const attendanceBaseRecords = useMemo(() => {
    return submissions.filter((s) => {
      // Exclude fake/test entries and internal transient tokens
      if (s.ref?.startsWith("DFT-")) return false;
      if (!allowDrafts && s.status === "Draft") return false;
      if (allowDrafts) {
        if (statusScope === "SUBMITTED" && s.status === "Draft") return false;
        if (statusScope === "DRAFT" && s.status !== "Draft") return false;
      }
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;

      // Exclude standalone supplier records unless explicitly marked attending
      if (s.formId === "RDA-SUPPLIER-Q" && q.willParticipate !== "Yes") return false;

      if (attendanceFilter === "Yes" && q.willParticipate !== "Yes") return false;
      if (attendanceFilter === "No" && q.willParticipate !== "No") return false;

      return true;
    });
  }, [submissions, attendanceFilter, allowDrafts, statusScope]);

  // Counts for tabs
  const tabCounts = useMemo(() => {
    let all = 0;
    let contractors = 0;
    let suppliers = 0;
    let officers = 0;
    let consultants = 0;

    attendanceBaseRecords.forEach((s) => {
      const cat = normalizeStakeholderCategory(s);
      all++;
      if (cat === "Contractor") contractors++;
      else if (cat === "Supplier") suppliers++;
      else if (cat === "Government Officer") officers++;
      else if (cat === "Consultant") consultants++;
    });

    return { all, contractors, suppliers, officers, consultants };
  }, [attendanceBaseRecords]);

  // Filtered dataset according to category, search, district, date
  const filteredRecords = useMemo(() => {
    const filtered = attendanceBaseRecords.filter((s) => {
      const q = s.questionnaireData || {};
      const cat = normalizeStakeholderCategory(s);

      // Category check
      if (categoryFilter === "Contractor" && cat !== "Contractor") return false;
      if (categoryFilter === "Supplier" && cat !== "Supplier") return false;
      if (categoryFilter === "Government Officer" && cat !== "Government Officer") return false;
      if (categoryFilter === "Consultant" && cat !== "Consultant") return false;

      // District check
      if (districtFilter !== "All Districts") {
        const itemDist = (q.district || q.operatingDistrict || "").toLowerCase();
        if (!itemDist.includes(districtFilter.toLowerCase())) return false;
      }

      // Date check
      const recordDateStr = s.submittedAt || s.createdAt;
      if (recordDateStr) {
        const rDate = new Date(recordDateStr);
        if (!isNaN(rDate.getTime())) {
          if (startDate) {
            const sD = new Date(startDate);
            sD.setHours(0, 0, 0, 0);
            if (rDate < sD) return false;
          }
          if (endDate) {
            const eD = new Date(endDate);
            eD.setHours(23, 59, 59, 999);
            if (rDate > eD) return false;
          }
        }
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const row = extractWorkshopRowData(s);
        const match = [
          row.orgName,
          row.p1Name,
          row.p1Phone,
          row.p1Designation,
          row.p1Email,
          row.p2Name,
          row.p2Phone,
          row.p2Email,
          row.orgPhone,
          row.orgEmail,
          row.ref,
          s.regNo || "",
          row.district,
          row.category,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

        if (!match) return false;
      }

      return true;
    });
    return sortRecordsByOption(
      filtered,
      sortBy,
      (s) => extractWorkshopRowData(s).orgName,
      (s) => s.ref,
      (s) => s.submittedAt || s.createdAt
    );
  }, [attendanceBaseRecords, categoryFilter, districtFilter, startDate, endDate, searchTerm, sortBy]);

  // Handle Preset Dates
  const handleDatePreset = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "today") {
      const todayStr = now.toISOString().split("T")[0];
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "7days") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setStartDate(d.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    } else if (preset === "30days") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setStartDate(d.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    } else if (preset === "month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(first.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    }
  };

  // Export to Excel / CSV with BOM
  const handleDownloadExcel = () => {
    const sanitizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, "_");
    exportWorkshopCsv(filteredRecords.map(extractWorkshopRowData), `RDA_Report_${sanitizedTitle}`);
  };

  // Download / Print as PDF
  const handleDownloadPDF = () => {
    window.print();
  };

  // Base navigation prefix for sub-routes
  const routePrefix = attendanceFilter === "Yes"
    ? "/reports/participating"
    : attendanceFilter === "No"
    ? "/reports/not-participating"
    : "/reports";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      {/* Printable Letterhead (Shown only when printing / saving as PDF) */}
      <div className="hidden print:block mb-6 p-4 border-b-2 border-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-wide uppercase">
              Democratic Socialist Republic of Sri Lanka
            </h1>
            <h2 className="text-lg font-bold text-blue-900">Road Development Authority (RDA)</h2>
            <p className="text-xs text-slate-600">
              Inclusive Connectivity & Development Project (ICDP) | Official Registry & Analytics Report
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Report Date: {new Date().toLocaleDateString("en-GB")}</p>
            <p>Classification: OFFICIAL / CONFIDENTIAL</p>
          </div>
        </div>
        <div className="mt-3 py-1 px-2 bg-slate-100 border text-xs font-semibold text-slate-800">
          REPORT: {title.toUpperCase()} ({filteredRecords.length} Official Records Listed)
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Navigation & Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 print:hidden">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Link
              href={parentPath}
              className="flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {parentLabel}
            </Link>
            <ChevronRight className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-800">{title}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchRecords}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
              title="Refresh Records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
              Refresh
            </button>

            {/* Download as Excel */}
            <button
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download as Excel
            </button>

            {/* Download as PDF */}
            <button
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              Download as PDF
            </button>
          </div>
        </div>

        {/* Page Title & Subtitle Banner */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-sm bg-blue-600">
                  {attendanceFilter === "Yes" ? (
                    <UserCheck className="w-6 h-6" />
                  ) : attendanceFilter === "No" ? (
                    <UserX className="w-6 h-6" />
                  ) : (
                    <Users className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
                  <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
                </div>
              </div>
            </div>

            {/* Status Summary Pill */}
            <div className="flex items-center gap-4 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80">
              <div className="text-right">
                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
                  Total Matches
                </span>
                <span className="text-xl font-extrabold text-slate-900">{filteredRecords.length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Search Bar + Optional Status Filter */}
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm mb-5 print:hidden flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by organization name, contact person, phone, email, reference..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-slate-800"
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
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <SortSelectControl value={sortBy} onChange={setSortBy} />
            {allowDrafts && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: "ALL", label: "All (Submitted + Draft)" },
                    { key: "SUBMITTED", label: "Submitted Only" },
                    { key: "DRAFT", label: "Drafts Only" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusScope(opt.key)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      statusScope === opt.key
                        ? "bg-blue-900 text-white border-blue-900"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Records Table */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold text-[10px]">
                  <th className="p-3">#</th>
                  <th className="p-3 whitespace-nowrap">Reference Number</th>
                  <th className="p-3 min-w-[180px]">Organization Name</th>
                  <th className="p-3 whitespace-nowrap">Category</th>
                  <th className="p-3 whitespace-nowrap">Org Phone Number</th>
                  <th className="p-3 whitespace-nowrap">Org Email</th>
                  <th className="p-3 min-w-[140px]">Participant 1 Name</th>
                  <th className="p-3 whitespace-nowrap">Participant 1 Phone</th>
                  <th className="p-3 min-w-[120px]">Participant 1 Designation</th>
                  <th className="p-3 whitespace-nowrap">Participant 1 Email</th>
                  <th className="p-3 min-w-[130px]">Participant 2 Name</th>
                  <th className="p-3 whitespace-nowrap">Participant 2 Phone</th>
                  <th className="p-3 whitespace-nowrap">Participant 2 Email</th>
                  {showLocation && <th className="p-3 whitespace-nowrap">District / Province</th>}
                  <th className="p-3 whitespace-nowrap">Submission Date</th>
                  <th className="p-3 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={showLocation ? 16 : 15} className="p-8 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                      Loading verified records...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={showLocation ? 16 : 15} className="p-8 text-center text-slate-400">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p className="font-semibold text-slate-600">No matching records found.</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Try adjusting your search query, category, or date range.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((s, idx) => {
                    const row = extractWorkshopRowData(s);

                    return (
                      <tr key={s.id || idx} className="hover:bg-blue-50/40 transition-colors">
                        <td className="p-3 font-semibold text-slate-400">{idx + 1}</td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-blue-950">{row.ref}</div>
                          {allowDrafts && (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                                row.status === "Draft"
                                  ? "bg-amber-100 text-amber-900 border-amber-300"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
                              }`}
                            >
                              {row.status === "Draft" ? "Draft" : row.status}
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-bold text-slate-900">{row.orgName}</td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.category === "Contractor"
                                ? "bg-blue-100 text-blue-800"
                                : row.category === "Supplier"
                                ? "bg-purple-100 text-purple-800"
                                : row.category === "Consultant"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {row.category}
                          </span>
                        </td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.orgPhone}</td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.orgEmail}</td>
                        <td className="p-3 font-semibold text-slate-800">{row.p1Name}</td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.p1Phone}</td>
                        <td className="p-3 text-slate-600">{row.p1Designation}</td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.p1Email}</td>
                        <td className="p-3 font-semibold text-slate-800">{row.p2Name}</td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.p2Phone}</td>
                        <td className="p-3 font-mono whitespace-nowrap">{row.p2Email}</td>
                        {showLocation && (
                          <td className="p-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800">{row.district}</div>
                            <div className="text-[10px] text-slate-400">{row.province}</div>
                          </td>
                        )}
                        <td className="p-3 whitespace-nowrap text-slate-600 font-medium">{row.submittedDate}</td>
                        <td className="p-3 text-right whitespace-nowrap print:hidden">
                          <button
                            type="button"
                            onClick={() => setSelectedRecord(s)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold text-xs hover:underline cursor-pointer"
                          >
                            View
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Print Signatory Block (Visible only on print/PDF) */}
        <div className="hidden print:block mt-12 pt-8 border-t border-slate-300">
          <div className="grid grid-cols-3 gap-8 text-center text-xs text-slate-700">
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-2"></div>
              <p className="font-bold">Prepared By</p>
              <p className="text-[10px] text-slate-500">Data Management Officer</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-2"></div>
              <p className="font-bold">Verified By</p>
              <p className="text-[10px] text-slate-500">Project Engineer / ICDP</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-2"></div>
              <p className="font-bold">Approved By</p>
              <p className="text-[10px] text-slate-500">Project Director / Chief Engineer</p>
            </div>
          </div>
        </div>
      </div>

      {/* Record Detail Modal */}
      {selectedRecord && (() => {
        const modalRow = extractWorkshopRowData(selectedRecord);
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Official Record Filing
                </span>
                <span className="font-mono text-base font-black text-blue-950">
                  {modalRow.ref}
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
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Organization / Company Name
                </span>
                <span className="text-base font-bold text-slate-900 block mt-0.5">
                  {modalRow.orgName}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Organization Phone Number
                  </span>
                  <span className="font-semibold text-slate-800 block mt-1">{modalRow.orgPhone}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Organization Email
                  </span>
                  <span className="font-semibold text-blue-900 block mt-1 break-all">{modalRow.orgEmail}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Stakeholder Category
                  </span>
                  <span className="font-bold text-purple-800 block mt-1">{modalRow.category}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Submission Date
                  </span>
                  <span className="font-semibold text-slate-800 block mt-1">{modalRow.submittedDate}</span>
                </div>
                <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">
                    Participant 1
                  </span>
                  <span className="font-bold text-slate-900 block mt-1">{modalRow.p1Name}</span>
                  <span className="text-slate-600 block mt-0.5">Designation: {modalRow.p1Designation}</span>
                  <span className="text-slate-700 font-mono block mt-0.5">Phone: {modalRow.p1Phone}</span>
                  <span className="text-blue-900 font-mono block mt-0.5 break-all">Email: {modalRow.p1Email}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Participant 2
                  </span>
                  <span className="font-bold text-slate-900 block mt-1">{modalRow.p2Name}</span>
                  <span className="text-slate-600 block mt-0.5">Designation: {modalRow.p2Designation}</span>
                  <span className="text-slate-700 font-mono block mt-0.5">Phone: {modalRow.p2Phone}</span>
                  <span className="text-blue-900 font-mono block mt-0.5 break-all">Email: {modalRow.p2Email}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Record</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl transition-all shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}

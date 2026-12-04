"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  FileSpreadsheet,
  Printer,
  Clock,
  Phone,
  Mail,
  AlertCircle,
  Users,
} from "lucide-react";
import {
  SubmissionReportRecord,
  StakeholderCategory,
  WorkshopParticipantRow,
  extractWorkshopRowData,
  exportWorkshopCsv,
} from "@/lib/report-helpers";
import { sortRecordsByOption, type SortOrderOption } from "@/lib/sort-helpers";
import { SortSelectControl } from "@/components/admin/SortSelectControl";

interface ParticipatingDraftsCardProps {
  records: SubmissionReportRecord[];
  loading?: boolean;
  id?: string;
}

const CATEGORY_TABS: Array<{ key: "ALL" | StakeholderCategory; label: string }> = [
  { key: "ALL", label: "All Categories" },
  { key: "Contractor", label: "Contractor" },
  { key: "Supplier", label: "Supplier" },
  { key: "Government Officer", label: "Government Officer" },
  { key: "Consultant", label: "Consultant" },
];

function getCategoryBadgeClasses(category: StakeholderCategory): string {
  switch (category) {
    case "Contractor":
      return "bg-blue-100 text-blue-900 border-blue-200";
    case "Supplier":
      return "bg-purple-100 text-purple-900 border-purple-200";
    case "Government Officer":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "Consultant":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-slate-100 text-slate-800 border-slate-200";
  }
}

export default function ParticipatingDraftsCard({
  records,
  loading = false,
  id,
}: ParticipatingDraftsCardProps) {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | StakeholderCategory>("ALL");
  const [sortBy, setSortBy] = useState<SortOrderOption>("name_asc");
  const [searchTerm, setSearchTerm] = useState("");

  // Extract only Draft filings that confirmed workshop attendance (willParticipate === "Yes")
  const participatingDraftRows = useMemo<WorkshopParticipantRow[]>(() => {
    return records
      .filter((s) => {
        if (s.status !== "Draft") return false;
        if (s.ref?.startsWith("DFT-")) return false;
        const q = s.questionnaireData || {};
        const orgName = (s.contractor || q.organizationName || "").toLowerCase();
        if (orgName.includes("testing") || orgName.includes("dummy")) return false;
        return q.willParticipate === "Yes";
      })
      .map(extractWorkshopRowData);
  }, [records]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: participatingDraftRows.length,
      Contractor: 0,
      Supplier: 0,
      "Government Officer": 0,
      Consultant: 0,
    };
    for (const r of participatingDraftRows) {
      if (r.category in counts) counts[r.category]++;
    }
    return counts;
  }, [participatingDraftRows]);

  const filteredRows = useMemo(() => {
    const filtered = participatingDraftRows.filter((r) => {
      if (selectedCategory !== "ALL" && r.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const haystack = [
          r.ref,
          r.orgName,
          r.category,
          r.orgPhone,
          r.orgEmail,
          r.p1Name,
          r.p1Phone,
          r.p1Designation,
          r.p1Email,
          r.p2Name,
          r.p2Phone,
          r.p2Designation,
          r.p2Email,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
    return sortRecordsByOption(
      filtered,
      sortBy,
      (r) => r.orgName,
      (r) => r.ref,
      (r) => r.raw?.submittedAt || r.raw?.createdAt || r.submittedDate
    );
  }, [participatingDraftRows, selectedCategory, searchTerm, sortBy]);

  const handlePrintPdf = () => {
    if (filteredRows.length === 0) {
      alert("No participating draft records available to print.");
      return;
    }

    const escapeHtml = (str: any) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const rowsHtml = filteredRows
      .map(
        (r, i) => `
      <tr style="background:${i % 2 === 0 ? "#ffffff" : "#fffbeb"};">
        <td style="text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="font-weight:700;">${escapeHtml(r.ref)}</td>
        <td style="font-weight:700;">${escapeHtml(r.orgName)}</td>
        <td><strong>${escapeHtml(r.category)}</strong></td>
        <td>${escapeHtml(r.orgEmail)}</td>
        <td>${escapeHtml(r.orgPhone)}</td>
        <td>${escapeHtml(r.p1Name)}</td>
        <td>${escapeHtml(r.p1Designation)}</td>
        <td>${escapeHtml(r.p1Phone)}</td>
        <td>${escapeHtml(r.p1Email)}</td>
        <td>${escapeHtml(r.p2Name)}</td>
        <td>${escapeHtml(r.p2Designation)}</td>
        <td>${escapeHtml(r.p2Phone)}</td>
        <td>${escapeHtml(r.p2Email)}</td>
      </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Workshop Participating Drafts Directory</title>
  <style>
    @page { size: A4 landscape; margin: 6mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #0f172a; font-size: 6.4pt; }
    .print-bar { background: #78350f; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; }
    .print-btn { background: #d97706; color: #fff; border: none; padding: 7px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    .close-btn { background: rgba(255,255,255,0.2); color: #fff; border: none; padding: 7px 14px; border-radius: 6px; cursor: pointer; margin-left: 8px; }
    .wrap { padding: 12px 14px; }
    h1 { margin: 0; font-size: 12pt; color: #78350f; }
    p { margin: 2px 0 8px 0; color: #475569; font-size: 7.5pt; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th { background: #78350f; color: #fff; padding: 4px 3px; font-size: 5.8pt; text-align: left; text-transform: uppercase; border: 1px solid #92400e; overflow-wrap: break-word; word-break: break-word; white-space: normal; line-height: 1.2; }
    td { border: 1px solid #cbd5e1; padding: 3px 3px; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; white-space: normal; line-height: 1.25; }
    @media print { .print-bar { display: none !important; } .wrap { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>RDA WORKSHOP PARTICIPATING DRAFTS (${filteredRows.length} Drafts &bull; Filter: ${escapeHtml(selectedCategory)})</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Workshop Participating Drafts Directory</h1>
    <p>Category Filter: ${escapeHtml(selectedCategory)} &bull; Total Participating Drafts: ${filteredRows.length} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <colgroup>
        <col style="width:2.2%;" />
        <col style="width:7.2%;" />
        <col style="width:10.5%;" />
        <col style="width:5.3%;" />
        <col style="width:9.5%;" />
        <col style="width:6.3%;" />
        <col style="width:7.5%;" />
        <col style="width:6.2%;" />
        <col style="width:6.0%;" />
        <col style="width:9.5%;" />
        <col style="width:7.5%;" />
        <col style="width:6.2%;" />
        <col style="width:6.0%;" />
        <col style="width:10.1%;" />
      </colgroup>
      <thead>
        <tr>
          <th>#</th>
          <th>Reference No</th>
          <th>Organization Name</th>
          <th>Category</th>
          <th>Org Email</th>
          <th>Org Phone</th>
          <th>Participant 1 Name</th>
          <th>Participant 1 Desig.</th>
          <th>Participant 1 Phone</th>
          <th>Participant 1 Email</th>
          <th>Participant 2 Name</th>
          <th>Participant 2 Desig.</th>
          <th>Participant 2 Phone</th>
          <th>Participant 2 Email</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, "_blank");
    if (!tab) {
      alert("Please allow pop-ups in your browser to open the printable PDF view.");
      URL.revokeObjectURL(url);
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <div id={id} className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-amber-50/70 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Participating Drafts Directory
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                {filteredRows.length} Participating Drafts
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate list of all in-progress Draft registrations marked Attending (&quot;Yes&quot;), showing organization email &amp; phone along with Participant 1 and Participant 2 details.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() =>
              exportWorkshopCsv(
                filteredRows,
                `RDA_Participating_Drafts_${selectedCategory.replace(/\s+/g, "_")}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Drafts Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Drafts PDF</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills & Search */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col xl:flex-row xl:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_TABS.map((tab) => {
            const active = selectedCategory === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedCategory(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                  active
                    ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label} ({categoryCounts[tab.key] ?? 0})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full xl:w-auto">
          <div className="relative flex-1 xl:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search org, email, phone, participant..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 text-slate-800"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 font-bold text-xs"
              >
                ×
              </button>
            )}
          </div>
          <SortSelectControl value={sortBy} onChange={setSortBy} className="bg-white" />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-amber-50/70 border-b border-amber-200/70 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
              <th className="px-3 py-3 text-center">#</th>
              <th className="px-3 py-3 whitespace-nowrap">Reference Number</th>
              <th className="px-3 py-3 min-w-[200px]">Organization Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Category</th>
              <th className="px-3 py-3 whitespace-nowrap">Organization Email</th>
              <th className="px-3 py-3 whitespace-nowrap">Organization Phone</th>
              <th className="px-3 py-3 min-w-[150px]">Participant 1 Name</th>
              <th className="px-3 py-3 min-w-[130px]">Participant 1 Designation</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 1 Phone</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 1 Email</th>
              <th className="px-3 py-3 min-w-[140px]">Participant 2 Name</th>
              <th className="px-3 py-3 min-w-[130px]">Participant 2 Designation</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 2 Phone</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 2 Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={14} className="p-8 text-center text-slate-400">
                  <Users className="w-6 h-6 mx-auto mb-2 animate-pulse text-amber-600" />
                  Loading participating drafts...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={14} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No participating draft records match your filter.</p>
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr key={row.id || `${row.ref}-${idx}`} className="hover:bg-amber-50/40 transition-colors">
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-mono font-bold text-blue-950">{row.ref}</div>
                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase">
                      Draft
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">{row.orgName}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadgeClasses(
                        row.category
                      )}`}
                    >
                      {row.category}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                    {row.orgEmail !== "—" ? (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {row.orgEmail}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                    {row.orgPhone !== "—" ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {row.orgPhone}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{row.p1Name}</td>
                  <td className="px-3 py-2.5 text-slate-600">{row.p1Designation}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p1Phone}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p1Email}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{row.p2Name}</td>
                  <td className="px-3 py-2.5 text-slate-600">{row.p2Designation}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p2Phone}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p2Email}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

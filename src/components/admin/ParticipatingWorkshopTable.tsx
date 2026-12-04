"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  FileSpreadsheet,
  Printer,
  UserCheck,
  Phone,
  Mail,
  Users,
  AlertCircle,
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

interface ParticipatingWorkshopTableProps {
  records: SubmissionReportRecord[];
  loading?: boolean;
  title?: string;
  subtitle?: string;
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

export default function ParticipatingWorkshopTable({
  records,
  loading = false,
  title = "Workshop Participating Entities & Delegates Directory",
  subtitle = "Confirmed attendees showing organization contact details and nominated Participants 1 & 2 across Contractor, Supplier, Government Officer, and Consultant categories.",
}: ParticipatingWorkshopTableProps) {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | StakeholderCategory>("ALL");
  const [statusScope, setStatusScope] = useState<"ALL" | "SUBMITTED" | "DRAFT">("ALL");
  const [sortBy, setSortBy] = useState<SortOrderOption>("name_asc");
  const [searchTerm, setSearchTerm] = useState("");

  const normalizedRows = useMemo<WorkshopParticipantRow[]>(() => {
    return records.map(extractWorkshopRowData);
  }, [records]);

  const statusScopedRows = useMemo(() => {
    return normalizedRows.filter((r) => {
      if (statusScope === "DRAFT") return r.status === "Draft";
      if (statusScope === "SUBMITTED") return r.status !== "Draft";
      return true;
    });
  }, [normalizedRows, statusScope]);

  const statusCounts = useMemo(() => {
    let submitted = 0;
    let draft = 0;
    for (const r of normalizedRows) {
      if (r.status === "Draft") draft++;
      else submitted++;
    }
    return { all: normalizedRows.length, submitted, draft };
  }, [normalizedRows]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: statusScopedRows.length,
      Contractor: 0,
      Supplier: 0,
      "Government Officer": 0,
      Consultant: 0,
    };
    for (const r of statusScopedRows) {
      if (r.category in counts) counts[r.category]++;
    }
    return counts;
  }, [statusScopedRows]);

  const filteredRows = useMemo(() => {
    const filtered = statusScopedRows.filter((r) => {
      if (selectedCategory !== "ALL" && r.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const haystack = [
          r.ref,
          r.status,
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
  }, [statusScopedRows, selectedCategory, searchTerm, sortBy]);

  const handlePrintTablePdf = () => {
    if (filteredRows.length === 0) {
      alert("No participating records available to print.");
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
      <tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"};">
        <td style="text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="font-weight:700;">${escapeHtml(r.ref)}<br/><span style="font-size:5.8pt;color:${r.status === "Draft" ? "#b45309" : "#047857"};">${escapeHtml(r.status)}</span></td>
        <td style="font-weight:700;">${escapeHtml(r.orgName)}</td>
        <td><strong>${escapeHtml(r.category)}</strong></td>
        <td>${escapeHtml(r.orgPhone)}</td>
        <td>${escapeHtml(r.orgEmail)}</td>
        <td>${escapeHtml(r.p1Name)}</td>
        <td>${escapeHtml(r.p1Phone)}</td>
        <td>${escapeHtml(r.p1Designation)}</td>
        <td>${escapeHtml(r.p1Email)}</td>
        <td>${escapeHtml(r.p2Name)}</td>
        <td>${escapeHtml(r.p2Phone)}</td>
        <td>${escapeHtml(r.p2Email)}</td>
      </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Workshop Participating Entities Directory</title>
  <style>
    @page { size: A4 landscape; margin: 6mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #0f172a; font-size: 6.4pt; }
    .print-bar { background: #0b1f3a; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; }
    .print-btn { background: #d97706; color: #fff; border: none; padding: 7px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    .close-btn { background: rgba(255,255,255,0.2); color: #fff; border: none; padding: 7px 14px; border-radius: 6px; cursor: pointer; margin-left: 8px; }
    .wrap { padding: 12px 14px; }
    h1 { margin: 0; font-size: 12pt; color: #0b1f3a; }
    p { margin: 2px 0 8px 0; color: #475569; font-size: 7.5pt; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th { background: #0b1f3a; color: #fff; padding: 4px 3px; font-size: 5.8pt; text-align: left; text-transform: uppercase; border: 1px solid #1e3a8a; overflow-wrap: break-word; word-break: break-word; white-space: normal; line-height: 1.2; }
    td { border: 1px solid #cbd5e1; padding: 3px 3px; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; white-space: normal; line-height: 1.25; }
    @media print { .print-bar { display: none !important; } .wrap { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>RDA WORKSHOP PARTICIPANTS TABLE (${filteredRows.length} Entities &bull; Filter: ${escapeHtml(selectedCategory)})</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Workshop Participating Stakeholders</h1>
    <p>Category Filter: ${escapeHtml(selectedCategory)} &bull; Total Participating Organizations: ${filteredRows.length} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <colgroup>
        <col style="width:2.2%;" />
        <col style="width:7.8%;" />
        <col style="width:11.0%;" />
        <col style="width:5.6%;" />
        <col style="width:6.5%;" />
        <col style="width:10.2%;" />
        <col style="width:8.2%;" />
        <col style="width:6.5%;" />
        <col style="width:7.0%;" />
        <col style="width:10.2%;" />
        <col style="width:8.1%;" />
        <col style="width:6.5%;" />
        <col style="width:10.2%;" />
      </colgroup>
      <thead>
        <tr>
          <th>#</th>
          <th>Reference No</th>
          <th>Organization Name</th>
          <th>Category</th>
          <th>Org Phone</th>
          <th>Org Email</th>
          <th>Participant 1 Name</th>
          <th>Participant 1 Phone</th>
          <th>Participant 1 Designation</th>
          <th>Participant 1 Email</th>
          <th>Participant 2 Name</th>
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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Section Header */}
      <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-blue-50/60 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{title}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
                {filteredRows.length} Participating
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() => exportWorkshopCsv(filteredRows, `RDA_Workshop_Participants_${selectedCategory.replace(/\s+/g, "_")}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Table Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintTablePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Table PDF</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills, Status Scope & Search */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col gap-3 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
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
                      ? "bg-blue-900 text-white border-blue-900 shadow-xs"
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
                placeholder="Search ref, org, participant, phone, email..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-800"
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

        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          <span className="text-[11px] font-bold text-slate-500 mr-1">Filing Status:</span>
          {(
            [
              { key: "ALL", label: `All Participating (${statusCounts.all})` },
              { key: "SUBMITTED", label: `Submitted (${statusCounts.submitted})` },
              { key: "DRAFT", label: `Drafts (${statusCounts.draft})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setStatusScope(opt.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                statusScope === opt.key
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
              <th className="px-3 py-3 text-center">#</th>
              <th className="px-3 py-3 whitespace-nowrap">Reference Number</th>
              <th className="px-3 py-3 min-w-[200px]">Organization Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Category</th>
              <th className="px-3 py-3 whitespace-nowrap">Org Phone Number</th>
              <th className="px-3 py-3 whitespace-nowrap">Org Email</th>
              <th className="px-3 py-3 min-w-[150px]">Participant 1 Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 1 Phone</th>
              <th className="px-3 py-3 min-w-[130px]">Participant 1 Designation</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 1 Email</th>
              <th className="px-3 py-3 min-w-[140px]">Participant 2 Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 2 Phone</th>
              <th className="px-3 py-3 whitespace-nowrap">Participant 2 Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={13} className="p-8 text-center text-slate-400">
                  <Users className="w-6 h-6 mx-auto mb-2 animate-pulse text-blue-600" />
                  Loading workshop participants...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={13} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No participating records match your filter.</p>
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr key={row.id || `${row.ref}-${idx}`} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-mono font-bold text-blue-950">{row.ref}</div>
                    <span
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                        row.status === "Draft"
                          ? "bg-amber-100 text-amber-900 border-amber-300"
                          : "bg-emerald-50 text-emerald-800 border-emerald-200"
                      }`}
                    >
                      {row.status === "Draft" ? "Draft" : row.status}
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
                    {row.orgPhone !== "—" ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {row.orgPhone}
                      </span>
                    ) : (
                      "—"
                    )}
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
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{row.p1Name}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p1Phone}</td>
                  <td className="px-3 py-2.5 text-slate-600">{row.p1Designation}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{row.p1Email}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{row.p2Name}</td>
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

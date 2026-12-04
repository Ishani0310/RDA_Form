"use client";

import React, { useMemo, useState } from "react";
import {
  MessageSquareText,
  Search,
  FileSpreadsheet,
  Printer,
  Phone,
  Mail,
  AlertCircle,
} from "lucide-react";
import {
  SubmissionReportRecord,
  StakeholderCategory,
  WorkshopParticipantRow,
  extractWorkshopRowData,
  exportMattersCsv,
} from "@/lib/report-helpers";
import { compareOrganizationNamesAsc } from "@/lib/sort-helpers";

interface MattersAnalysisCardProps {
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

export default function MattersAnalysisCard({
  records,
  loading = false,
  id = "matters-section",
}: MattersAnalysisCardProps) {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | StakeholderCategory>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  const mattersRows = useMemo<WorkshopParticipantRow[]>(() => {
    return records
      .map(extractWorkshopRowData)
      .filter((r) => r.matters.length > 0)
      .sort((a, b) => compareOrganizationNamesAsc(a.orgName, b.orgName, a.ref, b.ref));
  }, [records]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: mattersRows.length,
      Contractor: 0,
      Supplier: 0,
      "Government Officer": 0,
      Consultant: 0,
    };
    for (const r of mattersRows) {
      if (r.category in counts) counts[r.category]++;
    }
    return counts;
  }, [mattersRows]);

  const filteredRows = useMemo(() => {
    return mattersRows.filter((r) => {
      if (selectedCategory !== "ALL" && r.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const haystack = [
          r.ref,
          r.orgName,
          r.category,
          r.orgPhone,
          r.orgEmail,
          r.mattersText,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [mattersRows, selectedCategory, searchTerm]);

  const totalMatterPoints = useMemo(() => {
    return filteredRows.reduce((acc, r) => acc + r.matters.length, 0);
  }, [filteredRows]);

  const handlePrintMattersPdf = () => {
    if (filteredRows.length === 0) {
      alert("No matters available to print.");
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
      .map((r, i) => {
        const mattersListHtml = r.matters
          .map((m, mIdx) => `<div style="margin-bottom:3px;"><strong>${mIdx + 1}.</strong> ${escapeHtml(m)}</div>`)
          .join("");

        return `
      <tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"};">
        <td style="text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="font-family:monospace;font-weight:bold;white-space:nowrap;">${escapeHtml(r.ref)}</td>
        <td style="font-weight:700;">${escapeHtml(r.orgName)}</td>
        <td><strong>${escapeHtml(r.category)}</strong></td>
        <td style="font-family:monospace;white-space:nowrap;">${escapeHtml(r.orgPhone)}</td>
        <td style="font-family:monospace;">${escapeHtml(r.orgEmail)}</td>
        <td>${mattersListHtml}</td>
      </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Matters for Discussion Analysis Report</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; font-size: 8pt; }
    .print-bar { background: #0b1f3a; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; }
    .print-btn { background: #d97706; color: #fff; border: none; padding: 7px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    .close-btn { background: rgba(255,255,255,0.2); color: #fff; border: none; padding: 7px 14px; border-radius: 6px; cursor: pointer; margin-left: 8px; }
    .wrap { padding: 14px 18px; }
    h1 { margin: 0; font-size: 13pt; color: #0b1f3a; }
    p { margin: 3px 0 10px 0; color: #475569; font-size: 8.5pt; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #0b1f3a; color: #fff; padding: 6px 8px; font-size: 7.5pt; text-align: left; text-transform: uppercase; border: 1px solid #1e3a8a; }
    td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
    @media print { .print-bar { display: none !important; } .wrap { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>RDA MATTERS FOR DISCUSSION ANALYSIS (${filteredRows.length} Organizations &bull; ${totalMatterPoints} Matters)</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Agenda &amp; Matters for Discussion</h1>
    <p>Category Filter: ${escapeHtml(selectedCategory)} &bull; Organizations: ${filteredRows.length} &bull; Total Matters Raised: ${totalMatterPoints} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <thead>
        <tr>
          <th style="width:28px;text-align:center;">#</th>
          <th style="width:125px;">Reference Number</th>
          <th style="width:190px;">Organization Name</th>
          <th style="width:95px;">Category</th>
          <th style="width:105px;">Org Phone</th>
          <th style="width:165px;">Org Email</th>
          <th>Matters for Discussion</th>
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
    <div id={id} className="bg-white rounded-2xl border-2 border-amber-200/80 shadow-sm overflow-hidden">
      {/* Card Header */}
      <div className="p-5 sm:p-6 border-b border-amber-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-amber-50/70 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">Matters</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                {filteredRows.length} Organizations &bull; {totalMatterPoints} Matters
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate analysis of agenda topics and matters submitted for workshop discussion by organizations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() => exportMattersCsv(filteredRows, `RDA_Matters_Analysis_${selectedCategory.replace(/\s+/g, "_")}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Matters Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintMattersPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Matters PDF</span>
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

        <div className="relative w-full xl:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search ref, org, phone, email, matter..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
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
      </div>

      {/* Table Inside Matters Card */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
              <th className="px-3 py-3 text-center w-10">#</th>
              <th className="px-3 py-3 whitespace-nowrap">Reference Number</th>
              <th className="px-3 py-3 min-w-[200px]">Organization Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Category</th>
              <th className="px-3 py-3 whitespace-nowrap">Organization Phone Number</th>
              <th className="px-3 py-3 whitespace-nowrap">Email</th>
              <th className="px-3 py-3 min-w-[340px]">Matters</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  <MessageSquareText className="w-6 h-6 mx-auto mb-2 animate-pulse text-amber-500" />
                  Loading matters submitted by organizations...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No matters found matching your filter.</p>
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr key={row.id || `${row.ref}-${idx}`} className="hover:bg-amber-50/30 transition-colors align-top">
                  <td className="px-3 py-3 text-center font-semibold text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-3 font-mono font-bold text-blue-950 whitespace-nowrap">{row.ref}</td>
                  <td className="px-3 py-3 font-bold text-slate-900">{row.orgName}</td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadgeClasses(
                        row.category
                      )}`}
                    >
                      {row.category}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono whitespace-nowrap">
                    {row.orgPhone !== "—" ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {row.orgPhone}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono whitespace-nowrap">
                    {row.orgEmail !== "—" ? (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {row.orgEmail}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <div className="space-y-1.5">
                      {row.matters.map((matter, mIdx) => (
                        <div
                          key={mIdx}
                          className="text-slate-800 bg-amber-50/50 border border-amber-200/70 rounded-lg px-2.5 py-1.5 leading-relaxed"
                        >
                          {row.matters.length > 1 && (
                            <span className="font-bold text-amber-800 mr-1.5">{mIdx + 1}.</span>
                          )}
                          <span>{matter}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

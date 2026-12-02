"use client";

import React, { useMemo, useState } from "react";
import {
  CopyCheck,
  Search,
  FileSpreadsheet,
  Printer,
  Phone,
  Mail,
  AlertCircle,
} from "lucide-react";
import {
  SubmissionReportRecord,
  DuplicateOrgGroup,
  findDuplicateOrganizations,
  exportDuplicateOrgsCsv,
} from "@/lib/report-helpers";

interface DuplicateOrganizationsCardProps {
  records: SubmissionReportRecord[];
  loading?: boolean;
  id?: string;
}

type StatusScope = "ALL" | "SUBMITTED" | "DRAFT";

export default function DuplicateOrganizationsCard({
  records,
  loading = false,
  id = "duplicate-orgs-section",
}: DuplicateOrganizationsCardProps) {
  const [statusScope, setStatusScope] = useState<StatusScope>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrgKey, setSelectedOrgKey] = useState<string>("ALL");

  const scopedRecords = useMemo(() => {
    return records.filter((s) => {
      const isDraft = s.status === "Draft" || s.ref?.startsWith("DFT-");
      if (statusScope === "SUBMITTED" && isDraft) return false;
      if (statusScope === "DRAFT" && !isDraft) return false;
      return true;
    });
  }, [records, statusScope]);

  const duplicateGroups = useMemo<DuplicateOrgGroup[]>(() => {
    return findDuplicateOrganizations(scopedRecords);
  }, [scopedRecords]);

  const filteredGroups = useMemo(() => {
    return duplicateGroups.filter((g) => {
      if (selectedOrgKey !== "ALL" && g.key !== selectedOrgKey) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const haystack = [
          g.organizationName,
          ...g.rows.flatMap((r) => [
            r.ref,
            r.orgName,
            r.category,
            r.orgPhone,
            r.p1Phone,
            r.orgEmail,
            r.p1Email,
            r.status,
          ]),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [duplicateGroups, selectedOrgKey, searchTerm]);

  const totalDuplicateEntries = useMemo(() => {
    return filteredGroups.reduce((acc, g) => acc + g.count, 0);
  }, [filteredGroups]);

  const handlePrintPdf = () => {
    if (filteredGroups.length === 0) {
      alert("No duplicate organization records available to print.");
      return;
    }

    const escapeHtml = (str: any) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    let rowIndex = 0;
    const rowsHtml = filteredGroups
      .map((g, gIdx) => {
        const bg = gIdx % 2 === 0 ? "#ffffff" : "#fef2f2";
        return g.rows
          .map((r, rIdx) => {
            rowIndex++;
            const phones = Array.from(
              new Set([r.orgPhone, r.p1Phone].filter((p) => p && p !== "—"))
            ).join(" / ") || "—";
            const emails = Array.from(
              new Set([r.orgEmail, r.p1Email].filter((e) => e && e !== "—"))
            ).join(" / ") || "—";

            return `
          <tr style="background:${bg};">
            <td style="text-align:center;font-weight:bold;">${rowIndex}</td>
            ${
              rIdx === 0
                ? `<td rowspan="${g.rows.length}" style="font-weight:800;color:#9f1239;vertical-align:top;background:${bg};border-right:2px solid #fda4af;">
                    <div>${escapeHtml(g.organizationName)}</div>
                    <div style="font-size:7pt;color:#be123c;margin-top:3px;">${g.count} submissions &bull; ${g.uniqueEmailsCount} unique email(s)</div>
                  </td>`
                : ""
            }
            <td style="font-family:monospace;font-weight:bold;white-space:nowrap;">${escapeHtml(r.ref)}</td>
            <td>${escapeHtml(r.category)}</td>
            <td style="font-family:monospace;">${escapeHtml(phones)}</td>
            <td style="font-family:monospace;">${escapeHtml(emails)}</td>
            <td style="text-align:center;font-weight:bold;">${escapeHtml(r.status === "Draft" ? "DRAFT" : "SUBMITTED")}</td>
            <td style="white-space:nowrap;">${escapeHtml(r.submittedDate)}</td>
          </tr>`;
          })
          .join("");
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Same / Duplicate Organization Names Analysis</title>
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
    th { background: #881337; color: #fff; padding: 6px 8px; font-size: 7.5pt; text-align: left; text-transform: uppercase; border: 1px solid #9f1239; }
    td { border: 1px solid #cbd5e1; padding: 5px 8px; vertical-align: top; }
    @media print { .print-bar { display: none !important; } .wrap { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>RDA DUPLICATE / SAME ORGANIZATION NAMES (${filteredGroups.length} Repeated Organizations &bull; ${totalDuplicateEntries} Entries)</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Same / Duplicate Organization Names Analysis</h1>
    <p>Repeated Organization Names: ${filteredGroups.length} &bull; Total Matching Entries: ${totalDuplicateEntries} &bull; Scope: ${escapeHtml(statusScope)} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <thead>
        <tr>
          <th style="width:28px;text-align:center;">#</th>
          <th style="width:210px;">Organization Name (Repeated)</th>
          <th style="width:125px;">Reference Number</th>
          <th style="width:95px;">Category</th>
          <th style="width:140px;">Phone Number(s)</th>
          <th style="width:200px;">Email(s)</th>
          <th style="width:80px;text-align:center;">Status</th>
          <th style="width:80px;">Date</th>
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
    <div id={id} className="bg-white rounded-2xl border-2 border-rose-200/80 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-rose-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-rose-50/70 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <CopyCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Same / Duplicate Organization Names
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-900 border border-rose-200">
                {filteredGroups.length} Organizations &bull; {totalDuplicateEntries} Entries
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Identifies forms submitted or started under the exact same organization name with multiple emails or phone numbers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() =>
              exportDuplicateOrgsCsv(filteredGroups, `RDA_Duplicate_Organizations_${statusScope}`)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Duplicates Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Duplicates PDF</span>
          </button>
        </div>
      </div>

      {/* Scope Filters & Repeated Org Chips */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 space-y-3 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: "ALL", label: "All (Submitted + Drafts)" },
                { key: "SUBMITTED", label: "Submitted Only" },
                { key: "DRAFT", label: "Drafts Only" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusScope(tab.key);
                  setSelectedOrgKey("ALL");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                  statusScope === tab.key
                    ? "bg-rose-700 text-white border-rose-700 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full xl:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search organization name, phone, email..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-800"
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

        {/* Quick Duplicate Organization Filter Chips */}
        {duplicateGroups.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Repeated Orgs:
            </span>
            <button
              type="button"
              onClick={() => setSelectedOrgKey("ALL")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                selectedOrgKey === "ALL"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              All ({duplicateGroups.length})
            </button>
            {duplicateGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setSelectedOrgKey(selectedOrgKey === g.key ? "ALL" : g.key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  selectedOrgKey === g.key
                    ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                    : "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100"
                }`}
              >
                {g.organizationName} ({g.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
              <th className="px-3 py-3 text-center w-10">#</th>
              <th className="px-3 py-3 min-w-[220px]">Organization Name (Same Name Group)</th>
              <th className="px-3 py-3 whitespace-nowrap">Reference Number</th>
              <th className="px-3 py-3 whitespace-nowrap">Category</th>
              <th className="px-3 py-3 whitespace-nowrap">Phone Number(s)</th>
              <th className="px-3 py-3 whitespace-nowrap">Email(s)</th>
              <th className="px-3 py-3 whitespace-nowrap text-center">Status</th>
              <th className="px-3 py-3 whitespace-nowrap">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  <CopyCheck className="w-6 h-6 mx-auto mb-2 animate-pulse text-rose-600" />
                  Scanning submissions for same organization names...
                </td>
              </tr>
            ) : filteredGroups.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">
                    No duplicate / same organization names found for this filter.
                  </p>
                </td>
              </tr>
            ) : (
              (() => {
                let rowCounter = 0;
                return filteredGroups.map((group, gIdx) =>
                  group.rows.map((row, rIdx) => {
                    rowCounter++;
                    const phones = Array.from(
                      new Set([row.orgPhone, row.p1Phone].filter((p) => p && p !== "—"))
                    );
                    const emails = Array.from(
                      new Set([row.orgEmail, row.p1Email].filter((e) => e && e !== "—"))
                    );
                    const isDraft = row.status === "Draft" || row.ref.startsWith("DFT-");
                    const groupBg = gIdx % 2 === 0 ? "bg-white" : "bg-rose-50/25";

                    return (
                      <tr
                        key={row.id || `${group.key}-${row.ref}-${rIdx}`}
                        className={`${groupBg} hover:bg-rose-50/50 transition-colors align-top`}
                      >
                        <td className="px-3 py-3 text-center font-semibold text-slate-400">
                          {rowCounter}
                        </td>
                        {rIdx === 0 && (
                          <td
                            rowSpan={group.rows.length}
                            className={`px-3 py-3 border-r-2 border-rose-200/80 align-top ${groupBg}`}
                          >
                            <div className="font-extrabold text-slate-900">{group.organizationName}</div>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-900 border border-rose-200">
                                {group.count} Same Name Filings
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                {group.uniqueEmailsCount} Email(s)
                              </span>
                            </div>
                          </td>
                        )}
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-blue-950">{row.ref}</div>
                          {row.orgName !== group.organizationName && (
                            <div className="text-[10px] text-slate-500 mt-0.5 font-sans whitespace-normal max-w-[190px]">
                              {row.orgName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                            {row.category}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono whitespace-nowrap">
                          {phones.length > 0 ? (
                            <div className="space-y-0.5">
                              {phones.map((p, pIdx) => (
                                <div key={pIdx} className="flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{p}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono whitespace-nowrap">
                          {emails.length > 0 ? (
                            <div className="space-y-0.5">
                              {emails.map((em, eIdx) => (
                                <div key={eIdx} className="flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{em}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isDraft
                                ? "bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-blue-100 text-blue-900 border-blue-200"
                            }`}
                          >
                            {isDraft ? "DRAFT" : "SUBMITTED"}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 font-medium">
                          {row.submittedDate}
                        </td>
                      </tr>
                    );
                  })
                );
              })()
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

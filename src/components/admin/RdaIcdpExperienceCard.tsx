"use client";

import React, { useMemo, useState } from "react";
import {
  Landmark,
  Search,
  FileSpreadsheet,
  Printer,
  Phone,
  Mail,
  AlertCircle,
} from "lucide-react";
import {
  SubmissionReportRecord,
  RdaIcdpExperienceStatus,
  WorkshopParticipantRow,
  extractWorkshopRowData,
  exportRdaIcdpCsv,
} from "@/lib/report-helpers";
import { compareOrganizationNamesAsc } from "@/lib/sort-helpers";

interface RdaIcdpExperienceCardProps {
  records: SubmissionReportRecord[];
  loading?: boolean;
  id?: string;
}

type FilterTab = "ALL_EXPERIENCED" | "RDA" | "ICDP" | "Both" | "No";

function getExperienceBadge(status: RdaIcdpExperienceStatus): { label: string; classes: string } {
  switch (status) {
    case "RDA":
      return {
        label: "RDA Only",
        classes: "bg-blue-100 text-blue-900 border-blue-200",
      };
    case "ICDP":
      return {
        label: "ICDP Only",
        classes: "bg-teal-100 text-teal-900 border-teal-200",
      };
    case "Both":
      return {
        label: "Both (RDA & ICDP)",
        classes: "bg-emerald-100 text-emerald-900 border-emerald-200",
      };
    case "No":
      return {
        label: "No Prior Experience",
        classes: "bg-slate-100 text-slate-700 border-slate-200",
      };
    default:
      return {
        label: "Unspecified",
        classes: "bg-slate-100 text-slate-500 border-slate-200",
      };
  }
}

export default function RdaIcdpExperienceCard({
  records,
  loading = false,
  id = "rda-icdp-section",
}: RdaIcdpExperienceCardProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL_EXPERIENCED");
  const [searchTerm, setSearchTerm] = useState("");

  const normalizedRows = useMemo<WorkshopParticipantRow[]>(() => {
    return records
      .map(extractWorkshopRowData)
      .filter((r) => r.rdaIcdpStatus !== "Unspecified")
      .sort((a, b) => compareOrganizationNamesAsc(a.orgName, b.orgName, a.ref, b.ref));
  }, [records]);

  const counts = useMemo(() => {
    let rda = 0;
    let icdp = 0;
    let both = 0;
    let noExp = 0;

    for (const r of normalizedRows) {
      if (r.rdaIcdpStatus === "RDA") rda++;
      else if (r.rdaIcdpStatus === "ICDP") icdp++;
      else if (r.rdaIcdpStatus === "Both") both++;
      else if (r.rdaIcdpStatus === "No") noExp++;
    }

    return {
      allExperienced: rda + icdp + both,
      rda,
      icdp,
      both,
      noExp,
    };
  }, [normalizedRows]);

  const filteredRows = useMemo(() => {
    return normalizedRows.filter((r) => {
      if (activeTab === "ALL_EXPERIENCED") {
        if (r.rdaIcdpStatus !== "RDA" && r.rdaIcdpStatus !== "ICDP" && r.rdaIcdpStatus !== "Both") {
          return false;
        }
      } else if (r.rdaIcdpStatus !== activeTab) {
        return false;
      }

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const haystack = [
          r.ref,
          r.orgName,
          r.category,
          r.orgPhone,
          r.orgEmail,
          r.rdaIcdpStatus,
          r.rdaIcdpProjectDetails,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [normalizedRows, activeTab, searchTerm]);

  const handlePrintPdf = () => {
    if (filteredRows.length === 0) {
      alert("No records available to print.");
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
        const badge = getExperienceBadge(r.rdaIcdpStatus);
        const detailHtml =
          r.rdaIcdpProjectDetails && r.rdaIcdpProjectDetails !== "—"
            ? r.rdaIcdpProjectDetails
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean)
                .map((l) => `<div>${escapeHtml(l)}</div>`)
                .join("")
            : "—";

        return `
      <tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"};">
        <td style="text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="font-family:monospace;font-weight:bold;white-space:nowrap;">${escapeHtml(r.ref)}</td>
        <td style="font-weight:700;">${escapeHtml(r.orgName)}</td>
        <td>${escapeHtml(r.category)}</td>
        <td style="font-family:monospace;white-space:nowrap;">${escapeHtml(r.orgPhone)}</td>
        <td style="font-family:monospace;">${escapeHtml(r.orgEmail)}</td>
        <td style="font-weight:bold;white-space:nowrap;">${escapeHtml(badge.label)}</td>
        <td>${detailHtml}</td>
      </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA &amp; ICDP Prior Work Experience Analysis</title>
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
    <strong>RDA / ICDP PRIOR WORK EXPERIENCE DIRECTORY (${filteredRows.length} Organizations)</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Past Work Experience (RDA / ICDP / Both)</h1>
    <p>Filter: ${escapeHtml(activeTab)} &bull; Total Listed: ${filteredRows.length} &bull; RDA Only: ${counts.rda} &bull; ICDP Only: ${counts.icdp} &bull; Both RDA &amp; ICDP: ${counts.both} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <thead>
        <tr>
          <th style="width:28px;text-align:center;">#</th>
          <th style="width:125px;">Reference Number</th>
          <th style="width:180px;">Organization Name</th>
          <th style="width:90px;">Category</th>
          <th style="width:100px;">Phone Number</th>
          <th style="width:155px;">Email</th>
          <th style="width:110px;">Worked With</th>
          <th>Project Details</th>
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
    <div id={id} className="bg-white rounded-2xl border-2 border-teal-200/80 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-teal-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-teal-50/70 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                RDA / ICDP Prior Work Experience
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-900 border border-teal-200">
                {counts.allExperienced} Experienced Organizations
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate breakdown of organizations that have already worked with RDA, ICDP, or Both (along with project details).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() => exportRdaIcdpCsv(filteredRows, `RDA_ICDP_Experience_${activeTab}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Breakdown Tabs & Search */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col xl:flex-row xl:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab("ALL_EXPERIENCED")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              activeTab === "ALL_EXPERIENCED"
                ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            All RDA / ICDP / Both ({counts.allExperienced})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("RDA")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              activeTab === "RDA"
                ? "bg-blue-700 text-white border-blue-700 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            RDA Only ({counts.rda})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ICDP")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              activeTab === "ICDP"
                ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            ICDP Only ({counts.icdp})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("Both")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              activeTab === "Both"
                ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            Both RDA &amp; ICDP ({counts.both})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("No")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              activeTab === "No"
                ? "bg-slate-800 text-white border-slate-800 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            No Experience ({counts.noExp})
          </button>
        </div>

        <div className="relative w-full xl:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search ref, org, phone, email, project..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800"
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

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
              <th className="px-3 py-3 text-center w-10">#</th>
              <th className="px-3 py-3 whitespace-nowrap">Reference Number</th>
              <th className="px-3 py-3 min-w-[200px]">Organization Name</th>
              <th className="px-3 py-3 whitespace-nowrap">Category</th>
              <th className="px-3 py-3 whitespace-nowrap">Phone Number</th>
              <th className="px-3 py-3 whitespace-nowrap">Email</th>
              <th className="px-3 py-3 whitespace-nowrap">Worked With</th>
              <th className="px-3 py-3 min-w-[320px]">Project Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  <Landmark className="w-6 h-6 mx-auto mb-2 animate-pulse text-teal-600" />
                  Loading RDA / ICDP experience records...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No organizations match your filter.</p>
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => {
                const badge = getExperienceBadge(row.rdaIcdpStatus);
                return (
                  <tr key={row.id || `${row.ref}-${idx}`} className="hover:bg-teal-50/30 transition-colors align-top">
                    <td className="px-3 py-3 text-center font-semibold text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-3 font-mono font-bold text-blue-950 whitespace-nowrap">{row.ref}</td>
                    <td className="px-3 py-3 font-bold text-slate-900">{row.orgName}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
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
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {row.rdaIcdpProjectDetails !== "—" ? (
                        <div className="text-slate-800 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 whitespace-pre-line leading-relaxed">
                          {row.rdaIcdpProjectDetails}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

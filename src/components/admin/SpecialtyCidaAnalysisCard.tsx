"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldCheck,
  Search,
  FileSpreadsheet,
  Printer,
  Phone,
  Mail,
  AlertCircle,
} from "lucide-react";
import {
  SubmissionReportRecord,
  WorkshopParticipantRow,
  extractWorkshopRowData,
  exportSpecialtyCidaCsv,
} from "@/lib/report-helpers";
import { compareOrganizationNamesAsc } from "@/lib/sort-helpers";

interface SpecialtyCidaAnalysisCardProps {
  records: SubmissionReportRecord[];
  loading?: boolean;
  id?: string;
}

export default function SpecialtyCidaAnalysisCard({
  records,
  loading = false,
  id = "specialty-cida-section",
}: SpecialtyCidaAnalysisCardProps) {
  const [selectedGrade, setSelectedGrade] = useState<string>("ALL");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  // Records that have either specialties or a CIDA grade
  const baseRows = useMemo<WorkshopParticipantRow[]>(() => {
    return records
      .map(extractWorkshopRowData)
      .filter((r) => r.specialtiesWithGrades.length > 0 || r.overallCidaGrade !== "—");
  }, [records]);

  const availableGrades = useMemo(() => {
    const set = new Set<string>();
    for (const r of baseRows) {
      if (r.overallCidaGrade && r.overallCidaGrade !== "—") set.add(r.overallCidaGrade);
      for (const sg of r.specialtiesWithGrades) {
        if (sg.grade && sg.grade !== "—") set.add(sg.grade);
      }
    }
    return ["ALL", ...Array.from(set).sort()];
  }, [baseRows]);

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    for (const r of baseRows) {
      for (const sg of r.specialtiesWithGrades) {
        set.add(sg.specialty);
      }
    }
    return ["ALL", ...Array.from(set).sort()];
  }, [baseRows]);

  const filteredRows = useMemo(() => {
    return baseRows.filter((r) => {
      if (selectedGrade !== "ALL") {
        const matchesGrade =
          r.overallCidaGrade === selectedGrade ||
          r.specialtiesWithGrades.some((sg) => sg.grade === selectedGrade);
        if (!matchesGrade) return false;
      }

      if (selectedSpecialty !== "ALL") {
        const matchesSpec = r.specialtiesWithGrades.some((sg) => sg.specialty === selectedSpecialty);
        if (!matchesSpec) return false;
      }

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const specStr = r.specialtiesWithGrades.map((s) => `${s.specialty} ${s.grade}`).join(" ");
        const haystack = [
          r.ref,
          r.orgName,
          r.category,
          r.orgPhone,
          r.orgEmail,
          r.overallCidaGrade,
          specStr,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    }).sort((a, b) => compareOrganizationNamesAsc(a.orgName, b.orgName, a.ref, b.ref));
  }, [baseRows, selectedGrade, selectedSpecialty, searchTerm]);

  const handlePrintPdf = () => {
    if (filteredRows.length === 0) {
      alert("No specialty & CIDA grade records available to print.");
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
        const specsHtml =
          r.specialtiesWithGrades.length > 0
            ? r.specialtiesWithGrades
                .map(
                  (sg) =>
                    `<div style="margin-bottom:3px;"><strong>${escapeHtml(sg.specialty)}</strong> &mdash; CIDA Grade: <span style="background:#dbeafe;color:#1e3a8a;padding:1px 5px;border-radius:3px;font-weight:bold;">${escapeHtml(sg.grade)}</span></div>`
                )
                .join("")
            : `<div>Overall CIDA Grade: <strong>${escapeHtml(r.overallCidaGrade)}</strong></div>`;

        return `
      <tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"};">
        <td style="text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="font-family:monospace;font-weight:bold;white-space:nowrap;">${escapeHtml(r.ref)}</td>
        <td style="font-weight:700;">${escapeHtml(r.orgName)}</td>
        <td style="font-family:monospace;white-space:nowrap;">${escapeHtml(r.orgPhone)}</td>
        <td style="font-family:monospace;">${escapeHtml(r.orgEmail)}</td>
        <td style="text-align:center;font-weight:bold;">${escapeHtml(r.overallCidaGrade)}</td>
        <td>${specsHtml}</td>
      </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Specialty &amp; CIDA Grade Analysis Report</title>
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
    <strong>RDA SPECIALTIES &amp; CIDA GRADE DIRECTORY (${filteredRows.length} Organizations)</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Specialties &amp; CIDA Grade Classification</h1>
    <p>Organizations Listed: ${filteredRows.length} &bull; Grade Filter: ${escapeHtml(selectedGrade)} &bull; Specialty Filter: ${escapeHtml(selectedSpecialty)} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
    <table>
      <thead>
        <tr>
          <th style="width:28px;text-align:center;">#</th>
          <th style="width:125px;">Reference Number</th>
          <th style="width:190px;">Organization Name</th>
          <th style="width:105px;">Phone Number</th>
          <th style="width:165px;">Email</th>
          <th style="width:75px;text-align:center;">Overall Grade</th>
          <th>Specialties &amp; CIDA Grades</th>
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
    <div id={id} className="bg-white rounded-2xl border-2 border-indigo-200/80 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-indigo-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-indigo-50/70 via-white to-slate-50/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">Specialties &amp; CIDA Grade</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                {filteredRows.length} Organizations
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate analysis of every organization&apos;s reference number, contact details, overall CIDA grade, and each registered specialty with its CIDA grade.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() =>
              exportSpecialtyCidaCsv(
                filteredRows,
                `RDA_Specialty_CIDA_${selectedGrade}_${selectedSpecialty.replace(/\s+/g, "_")}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Specialties Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download Specialties PDF</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={selectedSpecialty}
            onChange={(e) => setSelectedSpecialty(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {availableSpecialties.map((sp) => (
              <option key={sp} value={sp}>
                {sp === "ALL" ? "All Specialties" : sp}
              </option>
            ))}
          </select>

          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {availableGrades.map((g) => (
              <option key={g} value={g}>
                {g === "ALL" ? "All CIDA Grades" : `Grade ${g}`}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search ref, org, phone, email, specialty, grade..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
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
              <th className="px-3 py-3 whitespace-nowrap">Phone Number</th>
              <th className="px-3 py-3 whitespace-nowrap">Email</th>
              <th className="px-3 py-3 whitespace-nowrap text-center">Overall CIDA Grade</th>
              <th className="px-3 py-3 min-w-[300px]">Specialties &amp; Each CIDA Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  <ShieldCheck className="w-6 h-6 mx-auto mb-2 animate-pulse text-indigo-600" />
                  Loading specialties and CIDA grades...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  <AlertCircle className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No matching organizations found.</p>
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr key={row.id || `${row.ref}-${idx}`} className="hover:bg-indigo-50/30 transition-colors align-top">
                  <td className="px-3 py-3 text-center font-semibold text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-3 font-mono font-bold text-blue-950 whitespace-nowrap">{row.ref}</td>
                  <td className="px-3 py-3 font-bold text-slate-900">{row.orgName}</td>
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
                  <td className="px-3 py-3 text-center whitespace-nowrap">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-800 border border-slate-200">
                      {row.overallCidaGrade}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {row.specialtiesWithGrades.length > 0 ? (
                      <div className="space-y-1">
                        {row.specialtiesWithGrades.map((sg, sIdx) => (
                          <div
                            key={sIdx}
                            className="flex items-center justify-between gap-3 bg-indigo-50/50 border border-indigo-200/70 rounded-lg px-2.5 py-1"
                          >
                            <span className="font-semibold text-slate-800">{sg.specialty}</span>
                            <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-bold text-[10px] shrink-0">
                              Grade: {sg.grade}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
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

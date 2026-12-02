"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Building2,
  Phone,
  Search,
  Download,
  Printer,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Hash,
} from "lucide-react";

interface YearFinancialMetrics {
  totalRevenue: number;
  profitBeforeTax: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  currentAssets: number;
  currentLiabilities: number;
  workingCapital: number;
}

interface CompanyFinancialRecord {
  id: string;
  reference: string;
  companyName: string;
  phone: string;
  email: string;
  cidaGrade: string;
  category: string;
  province: string;
  district: string;
  attendance: string;
  status: string;
  hasFinancialData: boolean;
  latestRevenue: number;
  latestProfit: number;
  latestNetWorth: number;
  latestAssets: number;
  peakRevenue5Y: number;
  averageRevenue5Y: number;
  metricsByYear: Record<string, YearFinancialMetrics>;
}

const CIDA_GRADE_TABS = [
  "ALL",
  "CS2",
  "CS1",
  "C1",
  "C2",
  "C3",
  "C4",
  "C5",
  "C6",
  "C7",
  "C8",
  "C9",
  "SP1",
  "SP2",
  "Other",
];

const FINANCIAL_YEARS_LIST = [
  "2024/2025",
  "2023/2024",
  "2022/2023",
  "2021/2022",
  "2020/2021",
];

function formatFullNumber(val: number | undefined | null): string {
  if (val === null || val === undefined || isNaN(val)) return "—";
  if (val === 0) return "0";
  const rounded = Math.round(val);
  return rounded.toLocaleString("en-US");
}

export default function FinancialAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [onlyWithFinancials, setOnlyWithFinancials] = useState(false);
  const [companies, setCompanies] = useState<CompanyFinancialRecord[]>([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        grade: selectedGrade,
        metric: "revenue",
        year: "2024/2025",
        search: searchTerm.trim(),
      });
      const res = await fetch(`/api/reports/financial-analysis?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setCompanies(json.companies || []);
        }
      }
    } catch (err) {
      console.error("Failed to load financial analysis", err);
    } finally {
      setLoading(false);
    }
  }, [selectedGrade, searchTerm]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const displayedCompanies = useMemo(() => {
    if (!onlyWithFinancials) return companies;
    return companies.filter((c) => c.hasFinancialData);
  }, [companies, onlyWithFinancials]);

  const withFinancialCount = useMemo(
    () => companies.filter((c) => c.hasFinancialData).length,
    [companies]
  );

  const handleExportCSV = () => {
    if (displayedCompanies.length === 0) {
      alert("No organization financial records available to export.");
      return;
    }

    const headers = [
      "Reference Number",
      "Organization Name",
      "Phone Number",
      "CIDA Grade",
      "Financial Year",
      "Total Assets (LKR)",
      "Total Liabilities (LKR)",
      "Net Equity / Net Worth (LKR)",
      "Current Assets (LKR)",
      "Current Liabilities (LKR)",
      "Working Capital (LKR)",
      "Total Revenue (LKR)",
      "Profit Before Tax (LKR)",
    ];

    const rows: Array<Array<string | number>> = [];
    for (const c of displayedCompanies) {
      for (const yr of FINANCIAL_YEARS_LIST) {
        const m = c.metricsByYear?.[yr] || {
          totalAssets: 0,
          totalLiabilities: 0,
          netWorth: 0,
          currentAssets: 0,
          currentLiabilities: 0,
          workingCapital: 0,
          totalRevenue: 0,
          profitBeforeTax: 0,
        };
        rows.push([
          c.reference,
          c.companyName,
          c.phone,
          c.cidaGrade,
          yr,
          m.totalAssets,
          m.totalLiabilities,
          m.netWorth,
          m.currentAssets,
          m.currentLiabilities,
          m.workingCapital,
          m.totalRevenue,
          m.profitBeforeTax,
        ]);
      }
    }

    const csvContent =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join(
        "\r\n"
      );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RDA_Organization_Financial_Tables_${selectedGrade}_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    if (displayedCompanies.length === 0) {
      alert("No organization financial records available to print.");
      return;
    }

    const escapeHtml = (str: any) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const cardsHtml = displayedCompanies
      .map((c, idx) => {
        const yearRowsHtml = FINANCIAL_YEARS_LIST.map((yr) => {
          const m = c.metricsByYear?.[yr] || {
            totalAssets: 0,
            totalLiabilities: 0,
            netWorth: 0,
            currentAssets: 0,
            currentLiabilities: 0,
            workingCapital: 0,
            totalRevenue: 0,
            profitBeforeTax: 0,
          };
          return `
            <tr>
              <td style="font-weight:bold;background:#f8fafc;">${escapeHtml(yr)}</td>
              <td class="num">${formatFullNumber(m.totalAssets)}</td>
              <td class="num">${formatFullNumber(m.totalLiabilities)}</td>
              <td class="num bold">${formatFullNumber(m.netWorth)}</td>
              <td class="num">${formatFullNumber(m.currentAssets)}</td>
              <td class="num">${formatFullNumber(m.currentLiabilities)}</td>
              <td class="num bold">${formatFullNumber(m.workingCapital)}</td>
              <td class="num bold blue">${formatFullNumber(m.totalRevenue)}</td>
              <td class="num bold ${m.profitBeforeTax < 0 ? "neg" : "pos"}">${formatFullNumber(m.profitBeforeTax)}</td>
            </tr>
          `;
        }).join("");

        return `
          <div class="org-card">
            <div class="org-head">
              <div>
                <div class="org-title">${idx + 1}. ${escapeHtml(c.companyName)}</div>
                <div class="org-meta">
                  <span><strong>Reference No:</strong> ${escapeHtml(c.reference)}</span>
                  <span>&bull;</span>
                  <span><strong>Phone:</strong> ${escapeHtml(c.phone)}</span>
                  <span>&bull;</span>
                  <span><strong>CIDA Grade:</strong> ${escapeHtml(c.cidaGrade)}</span>
                </div>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Financial Year</th>
                  <th class="num">Total Assets</th>
                  <th class="num">Total Liabilities</th>
                  <th class="num">Net Equity</th>
                  <th class="num">Current Assets</th>
                  <th class="num">Current Liabilities</th>
                  <th class="num">Working Capital</th>
                  <th class="num">Total Revenue</th>
                  <th class="num">Profit Before Tax</th>
                </tr>
              </thead>
              <tbody>
                ${yearRowsHtml}
              </tbody>
            </table>
          </div>
        `;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Financial Analysis - Organization Financial Tables</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; font-size: 8pt; background: #fff; }
    .print-bar { background: #0b1f3a; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; }
    .print-btn { background: #d97706; color: #fff; border: none; padding: 7px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    .close-btn { background: rgba(255,255,255,0.2); color: #fff; border: none; padding: 7px 14px; border-radius: 6px; cursor: pointer; margin-left: 8px; }
    .wrap { padding: 14px 18px; }
    h1 { margin: 0; font-size: 13pt; color: #0b1f3a; }
    .sub { margin: 3px 0 12px 0; color: #475569; font-size: 8.5pt; }
    .org-card { border: 1px solid #94a3b8; border-radius: 6px; margin-bottom: 14px; overflow: hidden; page-break-inside: avoid; break-inside: avoid; }
    .org-head { background: #f1f5f9; border-bottom: 1px solid #cbd5e1; padding: 7px 10px; }
    .org-title { font-size: 10pt; font-weight: 800; color: #0f172a; }
    .org-meta { font-size: 8pt; color: #334155; margin-top: 2px; display: flex; gap: 8px; flex-wrap: wrap; }
    table { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
    th { background: #0b1f3a; color: #fff; padding: 5px 6px; text-align: left; font-size: 7pt; text-transform: uppercase; border: 1px solid #1e3a8a; }
    td { border: 1px solid #cbd5e1; padding: 4px 6px; }
    .num { text-align: right; font-family: monospace; white-space: nowrap; }
    .bold { font-weight: bold; }
    .blue { color: #1e3a8a; }
    .pos { color: #047857; }
    .neg { color: #be123c; }
    @media print { .print-bar { display: none !important; } .wrap { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>RDA ORGANIZATION FINANCIAL TABLES (${displayedCompanies.length} Organizations &bull; Amounts in LKR)</strong>
    <div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      <button class="close-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="wrap">
    <h1>Road Development Authority (RDA) &bull; Financial Analysis by Organization</h1>
    <div class="sub">Total Organizations: ${displayedCompanies.length} &bull; CIDA Grade Filter: ${escapeHtml(selectedGrade)} &bull; All Figures in Full LKR &bull; Generated: ${new Date().toLocaleString("en-GB")}</div>
    ${cardsHtml}
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, "_blank");
    if (!tab) {
      alert("Please allow pop-ups in your browser to view the printable PDF.");
      URL.revokeObjectURL(url);
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <div className="space-y-6 text-slate-800 pb-16">
      {/* Top Header Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-blue-950">
              Contractor Financial Statements
            </span>
            <span className="text-xs text-slate-400 font-bold">&bull;</span>
            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Official RDA ICDP Financial Analysis
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2.5">
            <TrendingUp className="w-6 h-6 text-blue-900" />
            Financial Analysis by Organization
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Organization reference number, name, phone number, and 5-year financial statement table for each organization (all values in full LKR).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Link
            href="/reports"
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-all shadow-xs"
          >
            &larr; Reports Hub
          </Link>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-all shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-900 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={displayedCompanies.length === 0}
            className="px-3.5 py-1.5 rounded-xl bg-blue-950 hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export Financial CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={displayedCompanies.length === 0}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5 text-white" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0 mr-1">
              CIDA Grade:
            </span>
            {CIDA_GRADE_TABS.map((grade) => (
              <button
                key={grade}
                type="button"
                onClick={() => setSelectedGrade(grade)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedGrade === grade
                    ? "bg-blue-950 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {grade}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setOnlyWithFinancials((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                onlyWithFinancials
                  ? "bg-blue-900 text-white border-blue-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {onlyWithFinancials
                ? `With Financial Data Only (${withFinancialCount})`
                : `Showing All (${companies.length}) • With Data: ${withFinancialCount}`}
            </button>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search organization, phone, reference..."
                className="w-full pl-8.5 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Per-Organization Cards with Financial Table Underneath Each Organization */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-900" />
          Loading organization financial tables...
        </div>
      ) : displayedCompanies.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-xs">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
          <p className="font-semibold text-slate-600">
            No organizations found matching your current filter criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {displayedCompanies.map((c, idx) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* Organization Header: Reference Number, Organization Name, Phone Number */}
              <div className="p-4 sm:px-5 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-950 text-white flex items-center justify-center font-black text-xs shrink-0">
                    {idx + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-950 font-mono text-xs font-extrabold border border-blue-200">
                        <Hash className="w-3 h-3" />
                        {c.reference}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200/80 text-slate-800">
                        Grade: {c.cidaGrade}
                      </span>
                      {!c.hasFinancialData && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                          No Financial Figures Entered
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-blue-900 shrink-0" />
                      <span>{c.companyName}</span>
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:text-right">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-mono font-bold text-slate-800">
                    <Phone className="w-3.5 h-3.5 text-blue-900" />
                    <span>{c.phone}</span>
                  </div>
                </div>
              </div>

              {/* Financial Table Under Each Organization */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3 whitespace-nowrap">Financial Year</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Assets (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Liabilities (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Net Equity (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Current Assets (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Current Liabilities (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Working Capital (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Revenue (LKR)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Profit Before Tax (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {FINANCIAL_YEARS_LIST.map((yr) => {
                      const m = c.metricsByYear?.[yr] || {
                        totalAssets: 0,
                        totalLiabilities: 0,
                        netWorth: 0,
                        currentAssets: 0,
                        currentLiabilities: 0,
                        workingCapital: 0,
                        totalRevenue: 0,
                        profitBeforeTax: 0,
                      };
                      return (
                        <tr key={yr} className="hover:bg-blue-50/30 transition-colors">
                          <td className="py-2.5 px-3 font-bold text-slate-900 bg-slate-50/70 whitespace-nowrap">
                            {yr}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {formatFullNumber(m.totalAssets)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {formatFullNumber(m.totalLiabilities)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatFullNumber(m.netWorth)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {formatFullNumber(m.currentAssets)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {formatFullNumber(m.currentLiabilities)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatFullNumber(m.workingCapital)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-extrabold text-blue-950 whitespace-nowrap">
                            {formatFullNumber(m.totalRevenue)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${
                              m.profitBeforeTax < 0 ? "text-rose-600" : "text-emerald-700"
                            }`}
                          >
                            {formatFullNumber(m.profitBeforeTax)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

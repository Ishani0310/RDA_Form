"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  DollarSign,
  Award,
  Building2,
  ArrowUpDown,
  Search,
  Filter,
  Download,
  Printer,
  RefreshCw,
  BarChart3,
  CheckCircle2,
  PieChart,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Layers,
} from "lucide-react";

interface GradeStat {
  grade: string;
  companyCount: number;
  totalRevenue: number;
  avgRevenue: number;
  highestRevenue: number;
  highestRevenueCompany: string;
  totalAssets: number;
  totalProfit: number;
}

interface TopPerformer {
  rank: number;
  companyName: string;
  reference: string;
  cidaGrade: string;
  revenue: number;
  profit: number;
  assets: number;
  netWorth: number;
  province: string;
}

interface CompanyFinancialRecord {
  id: string;
  reference: string;
  companyName: string;
  cidaGrade: string;
  category: string;
  province: string;
  district: string;
  attendance: string;
  status: string;
  latestRevenue: number;
  latestProfit: number;
  latestNetWorth: number;
  latestAssets: number;
  peakRevenue5Y: number;
  averageRevenue5Y: number;
  metricsByYear: Record<
    string,
    {
      totalRevenue: number;
      profitBeforeTax: number;
      totalAssets: number;
      totalLiabilities: number;
      netWorth: number;
      currentAssets: number;
      currentLiabilities: number;
      workingCapital: number;
    }
  >;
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

function formatLKR(val: number): string {
  if (val === 0 || !val) return "—";
  if (Math.abs(val) >= 1_000_000_000) {
    return `${(val / 1_000_000_000).toFixed(2)} B`;
  }
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(2)} M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${(val / 1_000).toFixed(1)} K`;
  }
  return val.toLocaleString("en-US");
}

export default function FinancialAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState("ALL");
  const [selectedMetric, setSelectedMetric] = useState<"revenue" | "profit" | "assets" | "netWorth">("revenue");
  const [selectedYear, setSelectedYear] = useState("2024/2025");
  const [searchTerm, setSearchTerm] = useState("");
  const [gradeSummary, setGradeSummary] = useState<GradeStat[]>([]);
  const [topPerformers, setTopPerformers] = useState<TopPerformer[]>([]);
  const [companies, setCompanies] = useState<CompanyFinancialRecord[]>([]);
  const [expandedCompanyId, setExpandedCompanyId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        grade: selectedGrade,
        metric: selectedMetric,
        year: selectedYear,
        search: searchTerm.trim(),
      });
      const res = await fetch(`/api/reports/financial-analysis?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setGradeSummary(json.gradeSummary || []);
          setTopPerformers(json.topPerformers || []);
          setCompanies(json.companies || []);
        }
      }
    } catch (err) {
      console.error("Failed to load financial analysis", err);
    } finally {
      setLoading(false);
    }
  }, [selectedGrade, selectedMetric, selectedYear, searchTerm]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Download filtered financial report as CSV
  const handleExportCSV = () => {
    if (companies.length === 0) return;
    const headers = [
      "Company Name",
      "Filing Reference",
      "CIDA Grade",
      "Province",
      "District",
      `Revenue (${selectedYear})`,
      `Profit Before Tax (${selectedYear})`,
      `Total Assets (${selectedYear})`,
      `Net Worth (${selectedYear})`,
      "5-Year Peak Revenue",
      "5-Year Avg Revenue",
    ];

    const rows = companies.map((c) => [
      c.companyName,
      c.reference,
      c.cidaGrade,
      c.province,
      c.district,
      c.latestRevenue,
      c.latestProfit,
      c.latestAssets,
      c.latestNetWorth,
      c.peakRevenue5Y,
      c.averageRevenue5Y,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join(
        "\r\n"
      );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RDA_Financial_Analysis_CIDA_${selectedGrade}_${selectedYear.replace("/", "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-slate-800 pb-16">
      {/* Top Header Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-blue-950">
              Contractor Financial Intelligence
            </span>
            <span className="text-xs text-slate-400 font-bold">&bull;</span>
            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Official RDA ICDP Analytics
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2.5">
            <TrendingUp className="w-6 h-6 text-blue-900" />
            Financial Analysis by CIDA Grade &amp; Company Value
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Compare higher-value contractors across 5 financial years, analyze revenue benchmarks by CIDA classification, and evaluate fiscal capacity.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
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
            disabled={companies.length === 0}
            className="px-3.5 py-1.5 rounded-xl bg-blue-950 hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export Financial CSV</span>
          </button>
        </div>
      </div>

      {/* Top Value Performers Spotlight Bar */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl p-5 shadow-lg border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-blue-950 flex items-center justify-center font-black text-xs shadow-xs">
              <Award className="w-4 h-4 text-blue-950" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight text-white">
                Top Highest Value Companies &bull; FY {selectedYear}
              </h2>
              <p className="text-[11px] text-blue-200">
                Ranked by {selectedMetric.toUpperCase()} across registered civil engineering contractors
              </p>
            </div>
          </div>

          {/* Metric Selector Controls */}
          <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl backdrop-blur-xs">
            <button
              type="button"
              onClick={() => setSelectedMetric("revenue")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                selectedMetric === "revenue"
                  ? "bg-amber-400 text-blue-950 shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Revenue
            </button>
            <button
              type="button"
              onClick={() => setSelectedMetric("profit")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                selectedMetric === "profit"
                  ? "bg-amber-400 text-blue-950 shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Profit Before Tax
            </button>
            <button
              type="button"
              onClick={() => setSelectedMetric("assets")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                selectedMetric === "assets"
                  ? "bg-amber-400 text-blue-950 shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Total Assets
            </button>
            <button
              type="button"
              onClick={() => setSelectedMetric("netWorth")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                selectedMetric === "netWorth"
                  ? "bg-amber-400 text-blue-950 shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Net Worth
            </button>
          </div>
        </div>

        {/* Top 4 Companies Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {topPerformers.slice(0, 4).map((top, idx) => (
            <div
              key={top.reference}
              className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl p-3.5 space-y-2 relative overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-blue-950 shadow-2xs">
                  RANK #{idx + 1}
                </span>
                <span className="text-[10px] font-bold text-blue-200 uppercase tracking-wider bg-white/10 px-2 py-0.5 rounded-md">
                  Grade {top.cidaGrade}
                </span>
              </div>
              <div>
                <h4 className="font-bold text-xs text-white truncate" title={top.companyName}>
                  {top.companyName}
                </h4>
                <p className="text-[10px] text-slate-300 font-mono mt-0.5">{top.reference}</p>
              </div>
              <div className="pt-1 border-t border-white/10 flex items-baseline justify-between">
                <span className="text-[10.5px] text-slate-300">
                  {selectedMetric === "revenue"
                    ? "Turnover:"
                    : selectedMetric === "profit"
                    ? "Profit:"
                    : selectedMetric === "assets"
                    ? "Assets:"
                    : "Net Worth:"}
                </span>
                <span className="font-black text-sm text-amber-300">
                  LKR{" "}
                  {formatLKR(
                    selectedMetric === "revenue"
                      ? top.revenue
                      : selectedMetric === "profit"
                      ? top.profit
                      : selectedMetric === "assets"
                      ? top.assets
                      : top.netWorth
                  )}
                </span>
              </div>
            </div>
          ))}
          {topPerformers.length === 0 && !loading && (
            <div className="col-span-full py-4 text-center text-xs text-slate-400">
              No financial records submitted matching current filters.
            </div>
          )}
        </div>
      </div>

      {/* CIDA Grade Aggregates Comparison Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-900" />
              Financial Capacity Breakdown by CIDA Grade Classification
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Aggregated turnover, assets, and highest-earning contractors per CIDA category (FY {selectedYear})
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-600">
            Total Analyzed Entities: <strong className="text-blue-900">{companies.length}</strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10.5px]">
                <th className="py-2.5 px-3">CIDA Grade</th>
                <th className="py-2.5 px-3 text-center">Firms</th>
                <th className="py-2.5 px-3 text-right">Combined Turnover (LKR)</th>
                <th className="py-2.5 px-3 text-right">Avg Turnover / Firm</th>
                <th className="py-2.5 px-3 text-right">Combined Assets (LKR)</th>
                <th className="py-2.5 px-3 text-left">Top Revenue Contractor in Grade</th>
                <th className="py-2.5 px-3 text-right">Peak Firm Turnover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gradeSummary.map((g) => (
                <tr
                  key={g.grade}
                  onClick={() => setSelectedGrade(selectedGrade === g.grade ? "ALL" : g.grade)}
                  className={`cursor-pointer transition-colors ${
                    selectedGrade === g.grade ? "bg-blue-50/70 font-semibold" : "hover:bg-slate-50/70"
                  }`}
                >
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded font-black text-xs bg-slate-100 text-slate-800 border border-slate-200">
                      {g.grade}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-slate-700">{g.companyCount}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-blue-950">{formatLKR(g.totalRevenue)}</td>
                  <td className="py-2.5 px-3 text-right font-medium text-slate-600">{formatLKR(g.avgRevenue)}</td>
                  <td className="py-2.5 px-3 text-right font-medium text-emerald-700">{formatLKR(g.totalAssets)}</td>
                  <td className="py-2.5 px-3 text-slate-800 font-semibold truncate max-w-[220px]" title={g.highestRevenueCompany}>
                    {g.highestRevenueCompany}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-amber-700">{formatLKR(g.highestRevenue)}</td>
                </tr>
              ))}
              {gradeSummary.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No CIDA financial summaries available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Company-by-Company Financial Comparison Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        {/* Controls Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* CIDA Grade Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0 mr-1">
              Filter Grade:
            </span>
            {CIDA_GRADE_TABS.map((grade) => (
              <button
                key={grade}
                type="button"
                onClick={() => setSelectedGrade(grade)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  selectedGrade === grade
                    ? "bg-blue-950 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {grade}
              </button>
            ))}
          </div>

          {/* Year and Search Controls */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-900"
            >
              {FINANCIAL_YEARS_LIST.map((y) => (
                <option key={y} value={y}>
                  FY {y}
                </option>
              ))}
            </select>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search company, grade, province..."
                className="w-full pl-8.5 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
        </div>

        {/* Company Comparison Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10.5px]">
                <th className="py-3 px-3.5">Company Name &bull; Reference</th>
                <th className="py-3 px-3">CIDA Grade</th>
                <th className="py-3 px-3">Province</th>
                <th className="py-3 px-3 text-right">FY {selectedYear} Revenue</th>
                <th className="py-3 px-3 text-right">Profit Before Tax</th>
                <th className="py-3 px-3 text-right">Total Assets</th>
                <th className="py-3 px-3 text-right">Net Worth</th>
                <th className="py-3 px-3 text-right">5Y Peak Revenue</th>
                <th className="py-3 px-3 text-center">5Y Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => {
                const isExpanded = expandedCompanyId === c.id;
                return (
                  <React.Fragment key={c.id}>
                    <tr
                      onClick={() => setExpandedCompanyId(isExpanded ? null : c.id)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-3.5">
                        <div className="font-extrabold text-slate-900 text-xs truncate max-w-[260px]">
                          {c.companyName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">{c.reference}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-slate-100 text-slate-800 border border-slate-200">
                          {c.cidaGrade}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-xs">{c.province}</td>
                      <td className="py-3 px-3 text-right font-black text-blue-950">
                        {formatLKR(c.latestRevenue)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold ${
                          c.latestProfit < 0 ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {formatLKR(c.latestProfit)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-700">
                        {formatLKR(c.latestAssets)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-700">
                        {formatLKR(c.latestNetWorth)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-amber-700">
                        {formatLKR(c.peakRevenue5Y)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 hover:underline">
                          <span>{isExpanded ? "Hide 5Y" : "View 5Y"}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                          />
                        </span>
                      </td>
                    </tr>

                    {/* Expanded 5-Year Deep Breakdown Row */}
                    {isExpanded && (
                      <tr className="bg-slate-50/90 border-y border-slate-200">
                        <td colSpan={9} className="p-4 space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                            <span className="font-bold text-xs text-slate-800 flex items-center gap-2">
                              <BarChart3 className="w-4 h-4 text-blue-900" />
                              5-Year Audited Financial History &bull; {c.companyName}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              District: <strong className="text-slate-700">{c.district}</strong> &bull; Attendance:{" "}
                              <strong className="text-slate-700">{c.attendance}</strong>
                            </span>
                          </div>

                          <div className="grid grid-cols-5 gap-2.5">
                            {FINANCIAL_YEARS_LIST.map((yr) => {
                              const yMetrics = c.metricsByYear[yr] || {
                                totalRevenue: 0,
                                profitBeforeTax: 0,
                                totalAssets: 0,
                                netWorth: 0,
                                workingCapital: 0,
                              };
                              return (
                                <div
                                  key={yr}
                                  className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                                    yr === selectedYear
                                      ? "bg-white border-blue-900 shadow-xs ring-1 ring-blue-900/20"
                                      : "bg-white/80 border-slate-200"
                                  }`}
                                >
                                  <div className="flex items-center justify-between font-bold border-b border-slate-100 pb-1">
                                    <span className="text-[10px] text-slate-500">FY {yr}</span>
                                    {yr === selectedYear && (
                                      <span className="text-[9px] font-black text-blue-900 bg-blue-100 px-1.5 py-0.2 rounded">
                                        Active
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px]">
                                    <span className="text-slate-400 block text-[9.5px]">Turnover</span>
                                    <span className="font-extrabold text-blue-950">
                                      {formatLKR(yMetrics.totalRevenue)}
                                    </span>
                                  </div>
                                  <div className="text-[11px]">
                                    <span className="text-slate-400 block text-[9.5px]">Profit Before Tax</span>
                                    <span
                                      className={`font-bold ${
                                        yMetrics.profitBeforeTax < 0 ? "text-rose-600" : "text-emerald-700"
                                      }`}
                                    >
                                      {formatLKR(yMetrics.profitBeforeTax)}
                                    </span>
                                  </div>
                                  <div className="text-[11px]">
                                    <span className="text-slate-400 block text-[9.5px]">Assets &bull; Net Worth</span>
                                    <span className="font-semibold text-slate-700">
                                      {formatLKR(yMetrics.totalAssets)} / {formatLKR(yMetrics.netWorth)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {companies.length === 0 && !loading && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 text-xs">
                    No company financial submissions found matching &quot;{selectedGrade}&quot; grade and criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

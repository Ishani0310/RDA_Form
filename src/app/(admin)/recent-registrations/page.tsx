"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Clock,
  RefreshCw,
  Download,
  Printer,
  Search,
  CheckCircle2,
  ExternalLink,
  Mail,
  Phone,
  Sparkles,
  Filter,
} from "lucide-react";
import { DraftReminderModal } from "@/components/admin/DraftReminderModal";

interface RecentSubmissionItem {
  id: string;
  ref: string;
  contractor: string;
  regNo: string;
  grade: string;
  provincialOffice: string;
  status: string;
  category?: string;
  formId?: string;
  formSlug?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  willParticipate?: string;
  createdAt?: string;
  updatedAt?: string;
  submittedAt?: string | null;
  createdAtTime?: string;
  updatedAtTime?: string;
  submittedAtTime?: string | null;
  createdAtIso?: string | null;
  updatedAtIso?: string | null;
  submittedAtIso?: string | null;
}

type TimePreset = "all" | "1h" | "6h" | "12h" | "24h" | "today" | "custom";

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

function getFormLabel(item: RecentSubmissionItem): string {
  const fId = String(item.formId || "").toUpperCase();
  const fSlug = String(item.formSlug || "").toLowerCase();
  const ref = String(item.ref || "");
  if (fId === "RDA-SUPPLIER-Q" || fSlug === "supplier" || ref.startsWith("Supplier-")) {
    return "Form 02 (Supplier)";
  }
  if (
    fId === "RDA-CONSULTANT-Q" ||
    fSlug === "consultant" ||
    fSlug === "consultor" ||
    fSlug === "form3" ||
    ref.startsWith("Consultant-")
  ) {
    return "Form 03 (Consultant)";
  }
  return "Form 01 (Contractor)";
}

function getInspectUrl(item: RecentSubmissionItem): string {
  const fId = String(item.formId || "").toUpperCase();
  const fSlug = String(item.formSlug || "").toLowerCase();
  const ref = String(item.ref || "");
  if (fId === "RDA-SUPPLIER-Q" || fSlug === "supplier" || ref.startsWith("Supplier-")) {
    return `/supplier-submissions?ref=${encodeURIComponent(ref)}`;
  }
  if (
    fId === "RDA-CONSULTANT-Q" ||
    fSlug === "consultant" ||
    fSlug === "consultor" ||
    fSlug === "form3" ||
    ref.startsWith("Consultant-")
  ) {
    return `/consultants?ref=${encodeURIComponent(ref)}`;
  }
  return `/submissions?ref=${encodeURIComponent(ref)}`;
}

function computeSinceIso(preset: TimePreset, customLocal: string): string {
  const now = new Date();
  if (preset === "1h") return new Date(now.getTime() - 1 * 3600 * 1000).toISOString();
  if (preset === "6h") return new Date(now.getTime() - 6 * 3600 * 1000).toISOString();
  if (preset === "12h") return new Date(now.getTime() - 12 * 3600 * 1000).toISOString();
  if (preset === "24h") return new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  if (preset === "today") {
    // Today 00:00:00 Sri Lanka Time (+05:30)
    const todaySl = now.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
    return new Date(`${todaySl}T00:00:00+05:30`).toISOString();
  }
  if (preset === "custom" && customLocal) {
    const dt = new Date(`${customLocal}:00+05:30`);
    if (!isNaN(dt.getTime())) return dt.toISOString();
  }
  return "";
}

function getDefaultCustomDateTime(): string {
  const now = new Date();
  // Default custom cutoff to 1 hour ago in Sri Lanka Time YYYY-MM-DDTHH:mm
  const earlier = new Date(now.getTime() - 3600 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(earlier);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export default function RecentRegistrationsPage() {
  const [records, setRecords] = useState<RecentSubmissionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<string>("");

  // Filters
  const [timePreset, setTimePreset] = useState<TimePreset>("all");
  const [customSince, setCustomSince] = useState<string>(() => getDefaultCustomDateTime());
  const [statusFilter, setStatusFilter] = useState<string>("All Statuses");
  const [formFilter, setFormFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [showDraftReminderModal, setShowDraftReminderModal] = useState<boolean>(false);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "5000",
        includeDrafts: "true",
        sort: "latest",
      });
      if (statusFilter !== "All Statuses") params.set("status", statusFilter);
      if (formFilter !== "ALL") params.set("formFilter", formFilter);
      if (search.trim()) params.set("search", search.trim());

      const sinceIso = computeSinceIso(timePreset, customSince);
      if (sinceIso) params.set("since", sinceIso);

      const res = await fetch(`/api/submissions?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load newly filled records.");
      }

      setRecords(Array.isArray(json.data) ? json.data : []);
      setLastRefreshed(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Asia/Colombo",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    } catch (err: any) {
      setError(err?.message || "Failed to fetch recent registrations.");
    } finally {
      setLoading(false);
    }
  }, [timePreset, customSince, statusFilter, formFilter, search]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const counts = useMemo(() => {
    let submitted = 0;
    let draft = 0;
    let participating = 0;
    for (const r of records) {
      if (r.status === "Draft") draft++;
      else submitted++;
      if (r.willParticipate === "Yes") participating++;
    }
    return { total: records.length, submitted, draft, participating };
  }, [records]);

  const activeWindowLabel = useMemo(() => {
    if (timePreset === "1h") return "Last 1 Hour";
    if (timePreset === "6h") return "Last 6 Hours";
    if (timePreset === "12h") return "Last 12 Hours";
    if (timePreset === "24h") return "Last 24 Hours";
    if (timePreset === "today") return "Since Today 12:00 AM (Sri Lanka Time)";
    if (timePreset === "custom" && customSince) return `Since ${customSince.replace("T", " ")} (Sri Lanka Time)`;
    return "All Records (Sorted Newest Time First)";
  }, [timePreset, customSince]);

  const handleExportCsv = () => {
    if (records.length === 0) {
      alert("No records in the current list to export.");
      return;
    }

    const headers = [
      "#",
      "Organization / Entity Name",
      "Reference Number",
      "Form Type",
      "Category",
      "Status",
      "Workshop Attendance",
      "Contact Person",
      "Phone Number",
      "Email Address",
      "Province",
      "Started Date & Time",
      "Last Filled / Updated Time",
      "Submitted Date & Time",
    ];

    const rows = records.map((r, idx) => [
      idx + 1,
      r.contractor || "",
      r.ref || "",
      getFormLabel(r),
      r.category || "General",
      r.status || "",
      r.willParticipate || "—",
      r.contactPerson || "",
      r.contactPhone || "",
      r.contactEmail || "",
      r.provincialOffice || "",
      r.createdAtTime || r.createdAt || "—",
      r.updatedAtTime || r.updatedAt || "—",
      r.submittedAtTime || (r.status === "Draft" ? "Draft (Pending)" : r.submittedAt || "—"),
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    a.href = url;
    a.download = `RDA_Newly_Filled_List_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (records.length === 0) {
      alert("No records in the current list to print.");
      return;
    }

    const win = window.open("", "_blank");
    if (!win) {
      alert("Please allow pop-ups in your browser to print or save the list as PDF.");
      return;
    }

    const rowsHtml = records
      .map(
        (r, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td><strong>${escapeHtml(r.contractor)}</strong><br/><span style="font-family:monospace;font-size:8pt;color:#475569;">${escapeHtml(r.ref)}</span></td>
        <td>${escapeHtml(getFormLabel(r))}<br/><span style="font-size:8pt;color:#64748b;">${escapeHtml(r.category || "General")}</span></td>
        <td>${escapeHtml(r.status)}${r.willParticipate ? `<br/><span style="font-size:8pt;color:#047857;">Workshop: ${escapeHtml(r.willParticipate)}</span>` : ""}</td>
        <td>${escapeHtml(r.contactPhone || "—")}<br/><span style="font-size:8pt;color:#1e3a8a;">${escapeHtml(r.contactEmail || "—")}</span></td>
        <td style="font-family:monospace;font-size:8.5pt;">${escapeHtml(r.createdAtTime || r.createdAt || "—")}</td>
        <td style="font-family:monospace;font-size:8.5pt;font-weight:700;">${escapeHtml(r.updatedAtTime || r.updatedAt || "—")}</td>
        <td style="font-family:monospace;font-size:8.5pt;">${escapeHtml(r.submittedAtTime || "Draft (Pending)")}</td>
      </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>RDA Newly Filled Registrations List</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; color: #0f172a; font-size: 9.5pt; }
    h1 { margin: 0 0 4px; font-size: 15pt; color: #0b1f3a; }
    .meta { font-size: 9pt; color: #475569; margin-bottom: 14px; border-bottom: 2px solid #0b1f3a; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #0b1f3a; color: #ffffff; font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.4px; }
    tr:nth-child(even) { background: #f8fafc; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px;">
    <button onclick="window.print()" style="background:#0b1f3a;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">Print / Save as PDF</button>
  </div>
  <h1>Road Development Authority (RDA) &mdash; Newly Filled Registrations List</h1>
  <div class="meta">
    <strong>Time Filter:</strong> ${escapeHtml(activeWindowLabel)} &nbsp;&bull;&nbsp;
    <strong>Total:</strong> ${counts.total} (Submitted: ${counts.submitted}, Drafts: ${counts.draft}) &nbsp;&bull;&nbsp;
    <strong>Generated:</strong> ${escapeHtml(
      new Date().toLocaleString("en-GB", {
        timeZone: "Asia/Colombo",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    )} (Sri Lanka Time)
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:32px;text-align:center;">#</th>
        <th>Organization &amp; Ref</th>
        <th>Form / Category</th>
        <th>Status</th>
        <th>Contact Details</th>
        <th>Started Time</th>
        <th>Last Filled Time</th>
        <th>Submitted Time</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-900" />
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Newly Filled Registrations (By Time)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            View everyone who started or submitted forms sorted newest-first with exact Sri Lanka timestamps, and export the newly filled list.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowDraftReminderModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-amber-950 bg-amber-300 hover:bg-amber-400 border border-amber-400 rounded-lg shadow-sm transition-all cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Send Draft Reminders</span>
          </button>
          <button
            type="button"
            onClick={fetchRecords}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-900" : ""}`} />
            <span>Refresh{lastRefreshed ? ` (${lastRefreshed})` : ""}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={loading || records.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#7B1113] hover:bg-[#991b1b] rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF List</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || records.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export List (CSV)</span>
          </button>
        </div>
      </div>

      {/* Time Window Selection Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Show Filled In:
          </span>
          {(
            [
              { id: "all", label: "All (Newest First)" },
              { id: "1h", label: "Last 1 Hour" },
              { id: "6h", label: "Last 6 Hours" },
              { id: "12h", label: "Last 12 Hours" },
              { id: "24h", label: "Last 24 Hours" },
              { id: "today", label: "Today (Sri Lanka)" },
              { id: "custom", label: "From Custom Time..." },
            ] as Array<{ id: TimePreset; label: string }>
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setTimePreset(btn.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                timePreset === btn.id
                  ? "bg-[#0b1f3a] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {timePreset === "custom" && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100">
            <label htmlFor="custom-since-input" className="text-xs font-bold text-slate-700">
              Show everyone who filled/updated from:
            </label>
            <input
              id="custom-since-input"
              type="datetime-local"
              value={customSince}
              onChange={(e) => setCustomSince(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
            <span className="text-[11px] text-slate-500">(Sri Lanka Time, UTC+05:30)</span>
          </div>
        )}

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search organization name, ref, email, phone..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>

          <select
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            <option value="ALL">All Forms (1, 2 &amp; 3)</option>
            <option value="contractor">Form 01 — Contractors</option>
            <option value="supplier">Form 02 — Suppliers</option>
            <option value="consultant">Form 03 — Consultants</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            <option value="All Statuses">All Statuses (Submitted + Draft)</option>
            <option value="Submitted">Submitted Only</option>
            <option value="Draft">Drafts Only</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setTimePreset("all");
              setStatusFilter("All Statuses");
              setFormFilter("ALL");
              setSearch("");
            }}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-[10.5px] font-bold uppercase text-slate-500">Matching List Count</div>
          <div className="text-2xl font-black text-slate-900 mt-0.5">{counts.total}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-[10.5px] font-bold uppercase text-emerald-700">Submitted Filings</div>
          <div className="text-2xl font-black text-emerald-800 mt-0.5">{counts.submitted}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-[10.5px] font-bold uppercase text-amber-700">In-Progress Drafts</div>
          <div className="text-2xl font-black text-amber-800 mt-0.5">{counts.draft}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-[10.5px] font-bold uppercase text-blue-800">Workshop Attending</div>
          <div className="text-2xl font-black text-blue-950 mt-0.5">{counts.participating}</div>
        </div>
      </div>

      {/* Results Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
            <RefreshCw className="w-7 h-7 animate-spin text-blue-900" />
            <span className="text-xs font-medium text-slate-500">Loading chronological filings...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-700 text-xs font-semibold">{error}</div>
        ) : records.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2 text-slate-500 text-xs">
            <Clock className="w-8 h-8 mx-auto text-slate-300" />
            <p className="font-bold text-slate-700 text-sm">No newly filled registrations found in this time range</p>
            <p>Try expanding the time window (e.g., Last 24 Hours or All Newest First).</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                <tr>
                  <th className="px-3.5 py-3 font-bold w-10 text-center">#</th>
                  <th className="px-3.5 py-3 font-bold">Organization &amp; Reference</th>
                  <th className="px-3.5 py-3 font-bold">Form / Category</th>
                  <th className="px-3.5 py-3 font-bold">Contact Details</th>
                  <th className="px-3.5 py-3 font-bold">Status</th>
                  <th className="px-3.5 py-3 font-bold">Started Time</th>
                  <th className="px-3.5 py-3 font-bold">Last Filled Time</th>
                  <th className="px-3.5 py-3 font-bold">Submitted Time</th>
                  <th className="px-3.5 py-3 font-bold text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r, index) => {
                  const isDraft = r.status === "Draft";
                  const activityIso = r.submittedAtIso || r.updatedAtIso || r.createdAtIso;
                  const isLast24h =
                    activityIso && Date.now() - new Date(activityIso).getTime() <= 24 * 3600 * 1000;

                  return (
                    <tr key={r.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-3.5 py-3 text-center font-mono text-slate-400 font-semibold">
                        {index + 1}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">{r.contractor}</span>
                          {isLast24h && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9.5px] font-extrabold uppercase">
                              <Sparkles className="w-2.5 h-2.5" />
                              New
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-blue-900 mt-0.5">{r.ref}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-800">{getFormLabel(r)}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.category || "General"}
                          {r.willParticipate ? ` • Workshop: ${r.willParticipate}` : ""}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-[11px]">
                        {r.contactPerson && (
                          <div className="font-semibold text-slate-700">{r.contactPerson}</div>
                        )}
                        {r.contactPhone && (
                          <div className="flex items-center gap-1 text-slate-600">
                            <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{r.contactPhone}</span>
                          </div>
                        )}
                        {r.contactEmail && (
                          <div className="flex items-center gap-1 text-blue-800">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{r.contactEmail}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {isDraft ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            Draft
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            {r.status.replace(/_/g, " ")}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {r.createdAtTime || r.createdAt || "—"}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] font-bold text-blue-950 whitespace-nowrap">
                        {r.updatedAtTime || r.updatedAt || "—"}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] whitespace-nowrap">
                        {r.submittedAtTime ? (
                          <span className="font-bold text-emerald-800">{r.submittedAtTime}</span>
                        ) : (
                          <span className="text-amber-700 font-sans font-semibold">Pending Final Submit</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <Link
                          href={getInspectUrl(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-[11px] transition-colors"
                        >
                          <span>View</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DraftReminderModal
        isOpen={showDraftReminderModal}
        onClose={() => setShowDraftReminderModal(false)}
        onSent={fetchRecords}
      />
    </div>
  );
}


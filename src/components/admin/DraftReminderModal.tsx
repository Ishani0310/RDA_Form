"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Mail,
  X,
  RefreshCw,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface DraftRecipientItem {
  id: string;
  reference: string;
  organizationName: string;
  email: string;
  formLabel: string;
  portalUrl: string;
  remindedAt: string | null;
  reminderProvider: string | null;
  reminderError: string | null;
  updatedAt: string;
}

interface ExcludedDraftItem {
  id: string;
  reference: string;
  organizationName: string;
  formLabel: string;
  phone: string;
  rawEmail: string;
  reason: "missing_or_invalid_email" | "duplicate_email";
}

interface DraftReminderSummary {
  provider: "gmail" | "resend" | "smtp" | "simulated";
  isResendTestMode: boolean;
  hasSmtpFallback?: boolean;
  gmailAuthValid?: boolean;
  gmailAuthError?: string | null;
  gmailSenderEmail?: string | null;
  gmailSource?: string | null;
  registrationClosed: boolean;
  deadlineLabel: string;
  stats: {
    totalDrafts: number;
    eligibleCount: number;
    pendingCount: number;
    alreadyRemindedCount: number;
    missingEmailCount: number;
    duplicateEmailCount: number;
  };
  recipients: DraftRecipientItem[];
  excludedDrafts?: ExcludedDraftItem[];
}

interface SendResponseResult {
  success: boolean;
  message: string;
  provider: string;
  isResendTestMode?: boolean;
  totalTargeted?: number;
  sentCount?: number;
  simulatedCount?: number;
  failedCount?: number;
  results?: Array<{
    id: string;
    reference: string;
    organizationName: string;
    email: string;
    success: boolean;
    simulated?: boolean;
    provider: string;
    sentTo?: string;
    error?: string;
  }>;
}

interface DraftReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSent?: () => void;
}

export function DraftReminderModal({ isOpen, onClose, onSent }: DraftReminderModalProps) {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<DraftReminderSummary | null>(null);
  const [includeAlreadyReminded, setIncludeAlreadyReminded] = useState(false);
  const [showMessagePreview, setShowMessagePreview] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [confirmReady, setConfirmReady] = useState(false);
  const [sendResult, setSendResult] = useState<SendResponseResult | null>(null);

  const loadRecipients = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSendResult(null);
    setConfirmReady(false);
    try {
      const res = await fetch("/api/admin/draft-reminders");
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load draft recipients.");
      }
      setSummary(json);
    } catch (err: any) {
      setError(err?.message || "Unable to fetch draft recipients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadRecipients();
    }
  }, [isOpen, loadRecipients]);

  if (!isOpen) return null;

  const targetList = (summary?.recipients || []).filter(
    (r) => includeAlreadyReminded || !r.remindedAt
  );

  const handleDispatch = async () => {
    if (targetList.length === 0 || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/draft-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          includeAlreadyReminded,
        }),
      });
      const json: SendResponseResult = await res.json();
      if (!res.ok && !json.results) {
        throw new Error(json.message || "Failed to dispatch reminder emails.");
      }
      setSendResult(json);
      setConfirmReady(false);

      // Reload recipient statuses so already-reminded badges reflect latest state
      const refreshRes = await fetch("/api/admin/draft-reminders");
      const refreshJson = await refreshRes.json();
      if (refreshRes.ok && refreshJson.success) {
        setSummary(refreshJson);
      }

      if (onSent) onSent();
    } catch (err: any) {
      setError(err?.message || "Unexpected error dispatching draft reminders.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0b1f3a] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-blue-950 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                Send Draft Deadline Reminder Emails
              </h2>
              <p className="text-[11px] text-blue-200 truncate">
                Notify draft holders that registration closes Sunday, 06 Dec 2026 at 11.00 AM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {loading && !summary ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-900" />
              <span>Scanning Draft records and checking active mail provider...</span>
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">Error</div>
                <div>{error}</div>
              </div>
            </div>
          ) : summary ? (
            <>
              {/* Provider & Warning Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-600">Active Mail Provider:</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase ${
                      summary.provider === "gmail" && summary.gmailAuthValid === false && !summary.hasSmtpFallback
                        ? "bg-rose-100 text-rose-800 border border-rose-300"
                        : summary.provider === "gmail" || summary.provider === "smtp"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : summary.isResendTestMode
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : summary.provider === "resend"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {summary.provider}
                    {summary.provider === "gmail" && summary.gmailAuthValid === false && !summary.hasSmtpFallback
                      ? " • Expired / Revoked"
                      : summary.provider === "gmail" && summary.gmailAuthValid
                      ? " • Verified"
                      : ""}
                  </span>
                  {summary.provider === "gmail" && summary.gmailSenderEmail && (
                    <span className="text-[11px] font-mono text-slate-500">
                      ({summary.gmailSenderEmail})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {summary.provider === "gmail" && (
                    <a
                      href="/api/admin/gmail/auth"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 hover:underline"
                    >
                      <span>Reconnect Gmail</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={loadRecipients}
                    disabled={loading || sending}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
                    <span>Refresh List</span>
                  </button>
                </div>
              </div>

              {summary.provider === "gmail" && summary.gmailAuthValid === false && !summary.hasSmtpFallback && (
                <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-950 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-2 text-[11.5px] flex-1">
                    <div className="font-bold text-rose-900">
                      Gmail Authorization Expired / Revoked ({summary.gmailAuthError || "Token has been expired or revoked."})
                    </div>
                    <p>
                      Google rejected the stored Gmail refresh token. Please click <strong>Reconnect Gmail Account Now</strong> and sign in with your RDA Gmail account before sending emails.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href="/api/admin/gmail/auth"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1f3a] hover:bg-blue-950 text-white font-bold text-xs shadow-xs"
                      >
                        <span>Reconnect Gmail Account Now</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <Link
                        href="/settings?tab=email"
                        onClick={onClose}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-300"
                      >
                        <span>Open Email Settings</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {summary.isResendTestMode && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-[11.5px]">
                    <div className="font-bold">Resend Free-Tier Test Mode Detected</div>
                    <p>
                      Because <code className="font-mono">onboarding@resend.dev</code> is active, Resend will redirect outgoing messages to your owner test address rather than external draft applicants. Connect <strong>Gmail API</strong> in Admin Settings for direct delivery to every draft email.
                    </p>
                  </div>
                </div>
              )}

              {summary.provider === "simulated" && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-[11.5px]">
                    <div className="font-bold">Local Simulated Email Mode</div>
                    <p>
                      No live mail provider (Gmail API, Resend, or SMTP) is configured in this environment. Sending now will only log messages locally.
                    </p>
                  </div>
                </div>
              )}

              {summary.registrationClosed && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2 font-semibold">
                  <Clock className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>The Sunday, 06 December 2026 11.00 AM deadline has already passed.</span>
                </div>
              )}

              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Total Drafts</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{summary.stats.totalDrafts}</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
                  <div className="text-[10px] font-bold text-blue-800 uppercase">Eligible Emails</div>
                  <div className="text-lg font-black text-blue-950 mt-0.5">{summary.stats.eligibleCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200">
                  <div className="text-[10px] font-bold text-amber-800 uppercase">Pending Send</div>
                  <div className="text-lg font-black text-amber-950 mt-0.5">{summary.stats.pendingCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200">
                  <div className="text-[10px] font-bold text-emerald-800 uppercase">Already Reminded</div>
                  <div className="text-lg font-black text-emerald-950 mt-0.5">{summary.stats.alreadyRemindedCount}</div>
                </div>
              </div>

              {(summary.stats.missingEmailCount > 0 || summary.stats.duplicateEmailCount > 0) && (
                <div className="border border-amber-200 bg-amber-50/50 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowExcluded((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[11.5px] font-semibold text-amber-950 hover:bg-amber-50 cursor-pointer"
                  >
                    <span>
                      Excluded automatically ({summary.stats.missingEmailCount + summary.stats.duplicateEmailCount}):{" "}
                      {summary.stats.missingEmailCount} without valid email
                      {summary.stats.duplicateEmailCount > 0
                        ? `, ${summary.stats.duplicateEmailCount} duplicate email`
                        : ""}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800 shrink-0">
                      <span>{showExcluded ? "Hide" : "View Details"}</span>
                      {showExcluded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </span>
                  </button>

                  {showExcluded && summary.excludedDrafts && summary.excludedDrafts.length > 0 && (
                    <div className="border-t border-amber-200 bg-white max-h-48 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                          <tr>
                            <th className="px-3 py-1.5 font-bold">Organization</th>
                            <th className="px-3 py-1.5 font-bold">Reference</th>
                            <th className="px-3 py-1.5 font-bold">Phone</th>
                            <th className="px-3 py-1.5 font-bold">Stored Email</th>
                            <th className="px-3 py-1.5 font-bold">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {summary.excludedDrafts.map((ex) => (
                            <tr key={ex.id}>
                              <td className="px-3 py-1.5 font-semibold text-slate-800">
                                <div>{ex.organizationName}</div>
                                <div className="text-[10px] text-slate-400">{ex.formLabel}</div>
                              </td>
                              <td className="px-3 py-1.5 font-mono text-blue-900">{ex.reference}</td>
                              <td className="px-3 py-1.5 font-mono text-slate-700">{ex.phone}</td>
                              <td className="px-3 py-1.5 font-mono text-slate-500">{ex.rawEmail}</td>
                              <td className="px-3 py-1.5">
                                {ex.reason === "duplicate_email" ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                                    Duplicate Email
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                    No / Invalid Email
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Dispatch Result Banner */}
              {sendResult && (() => {
                const failedRows = (sendResult.results || []).filter((r) => !r.success);
                const hasAnySent = (sendResult.sentCount || 0) > 0 || (sendResult.simulatedCount || 0) > 0;
                const hasFailures = failedRows.length > 0 || (sendResult.failedCount || 0) > 0;
                const isInvalidGrant =
                  failedRows.some((r) => {
                    const errLower = String(r.error || "").toLowerCase();
                    return (
                      errLower.includes("invalid_grant") ||
                      errLower.includes("expired") ||
                      errLower.includes("revoked") ||
                      errLower.includes("not authorized")
                    );
                  }) ||
                  String(sendResult.message || "")
                    .toLowerCase()
                    .match(/invalid_grant|expired|revoked/) !== null;

                return (
                  <div
                    className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                      hasFailures && !hasAnySent
                        ? "bg-rose-50 border-rose-300 text-rose-950"
                        : hasFailures
                        ? "bg-amber-50 border-amber-300 text-amber-950"
                        : "bg-emerald-50 border-emerald-200 text-emerald-950"
                    }`}
                  >
                    {hasFailures && !hasAnySent ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : hasFailures ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="font-bold">{sendResult.message}</div>

                      {isInvalidGrant && (
                        <div className="p-3 bg-white border border-rose-200 rounded-lg space-y-2 text-[11.5px] text-slate-700">
                          <div className="font-bold text-rose-800">
                            Gmail OAuth Token Expired / Revoked (<code>invalid_grant</code>)
                          </div>
                          <p className="leading-relaxed">
                            Your Google Gmail authorization token has expired or been revoked (Google Cloud apps in &ldquo;Testing&rdquo; mode expire refresh tokens after 7 days). Re-authorize Gmail once, then click <strong>Send Reminder Emails</strong> again.
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <a
                              href="/api/admin/gmail/auth"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1f3a] hover:bg-blue-950 text-white font-bold text-xs shadow-xs"
                            >
                              <span>Reconnect Gmail Account Now</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <Link
                              href="/settings?tab=email"
                              onClick={onClose}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs border border-slate-200"
                            >
                              <span>Open Email Settings</span>
                            </Link>
                          </div>
                        </div>
                      )}

                      {failedRows.length > 0 && (
                        <div className="text-[11px] text-rose-700 space-y-0.5 pt-1 max-h-36 overflow-y-auto">
                          {failedRows.map((r) => (
                            <div key={r.id}>
                              {r.reference} ({r.email}): {r.error || "Failed"}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Toggle Message Preview */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMessagePreview((p) => !p)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between font-bold text-slate-700 cursor-pointer"
                >
                  <span>Preview Email Subject &amp; Content</span>
                  {showMessagePreview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showMessagePreview && (
                  <div className="p-3.5 bg-white border-t border-slate-200 space-y-2.5 text-[11.5px] text-slate-700 leading-relaxed">
                    <div>
                      <strong className="text-slate-900">Subject:</strong>{" "}
                      Official Notice: Final Reminder to Complete Pending Workshop Registration &mdash; Closing 06 December 2026 at 11.00 AM (RDA / ICDP)
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2.5">
                      <div className="text-[10.5px] font-bold text-slate-600 uppercase tracking-wide border-b border-slate-200 pb-2">
                        Government of Sri Lanka<br />
                        Ministry of Transport, Highways and Urban Development<br />
                        Road Development Authority (RDA) &bull; Inclusive Connectivity and Development Project (ICDP)
                      </div>
                      <div className="font-extrabold text-slate-900">
                        OFFICIAL NOTICE &mdash; FINAL REMINDER FOR PENDING REGISTRATION
                      </div>
                      <p>Dear <strong>{"{Organization Name}"}</strong>,</p>
                      <p>
                        Our records indicate that your organization has initiated an online draft registration (Reference No.: <code>{"{Reference Number}"}</code>) for the <strong>Early Market Engagement Workshop</strong>, which currently remains incomplete and has not yet been formally submitted.
                      </p>
                      <p className="text-rose-900 bg-rose-50 border border-rose-200 rounded-md p-2.5">
                        Kindly be informed that the online registration portal will officially close on <strong>Sunday, 06 December 2026 at 11.00 AM (Sri Lanka Standard Time)</strong>. After 11.00 AM on Sunday, 06 December 2026, all registration forms will close automatically, and pending draft applications will no longer be accepted online.
                      </p>
                      <p>
                        Organizations wishing to participate are kindly requested to complete and submit their registration prior to the above deadline using your organization&apos;s dedicated draft continuation link (<em>&ldquo;Open &amp; Complete Your Draft Registration&rdquo;</em>). A PDF copy of your saved draft summary (<code>{"{Reference}"}_Draft_Form.pdf</code>) is also attached for your reference.
                      </p>
                      <div className="bg-white rounded border border-slate-200 p-2.5 text-[11px] space-y-0.5">
                        <div><strong>Draft Reference Number:</strong> {"{Reference Number}"}</div>
                        <div><strong>Applicable Portal:</strong> {"{Form Name}"}</div>
                        <div><strong>Registration Closing Time:</strong> Sunday, 06 December 2026 (Before 11.00 AM Sri Lanka Standard Time)</div>
                        <div><strong>Workshop Date &amp; Time:</strong> Monday, 07 December 2026 at 8.30 AM</div>
                        <div><strong>Workshop Venue:</strong> Grand Monarch, Thalawathugoda (with Google Maps location link)</div>
                      </div>
                      <div className="pt-1 border-t border-slate-200">
                        <p className="m-0">Yours faithfully,</p>
                        <p className="font-bold text-slate-900 m-0">
                          Inclusive Connectivity and Development Project (ICDP)<br />
                          Road Development Authority (RDA) &mdash; Sri Lanka
                        </p>
                        <p className="text-[10.5px] text-slate-500 mt-1 m-0">
                          Official Inquiries: 011 286 5766 &bull; 070 697 0408 (Thilina Tharinda) &bull; icdprda@gmail.com
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Filter option */}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeAlreadyReminded}
                  onChange={(e) => {
                    setIncludeAlreadyReminded(e.target.checked);
                    setConfirmReady(false);
                  }}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-900"
                />
                <span>Include drafts that have already been sent a reminder email</span>
              </label>

              {/* Recipients Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[11.5px]">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[10.5px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-bold">Organization</th>
                        <th className="px-3 py-2 font-bold">Reference</th>
                        <th className="px-3 py-2 font-bold">Email</th>
                        <th className="px-3 py-2 font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {targetList.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                            No pending draft recipients match the current selection.
                          </td>
                        </tr>
                      ) : (
                        targetList.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-semibold text-slate-800">
                              <div>{r.organizationName}</div>
                              <div className="text-[10px] text-slate-400">{r.formLabel}</div>
                            </td>
                            <td className="px-3 py-2 font-mono text-blue-900">{r.reference}</td>
                            <td className="px-3 py-2 text-slate-700">{r.email}</td>
                            <td className="px-3 py-2">
                              {r.remindedAt ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  Sent
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                  Pending
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            Close
          </button>

          {summary && targetList.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmReady ? (
                <>
                  <span className="text-[11px] font-bold text-rose-700">
                    Confirm sending to {targetList.length} recipient(s)?
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmReady(false)}
                    disabled={sending}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDispatch}
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-rose-700 hover:bg-rose-800 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {sending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{sending ? "Sending Reminders..." : `Yes, Send ${targetList.length} Email(s)`}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReady(true)}
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-[#0b1f3a] hover:bg-blue-950 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reminder Emails ({targetList.length})</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

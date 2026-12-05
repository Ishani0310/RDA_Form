"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Clock, Mail, RefreshCw } from "lucide-react";
import ParticipatingDraftsCard from "@/components/admin/ParticipatingDraftsCard";
import { DraftReminderModal } from "@/components/admin/DraftReminderModal";
import { SubmissionReportRecord } from "@/lib/report-helpers";

export default function ParticipatingDraftsPage() {
  const [submissions, setSubmissions] = useState<SubmissionReportRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showDraftReminderModal, setShowDraftReminderModal] = useState<boolean>(false);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/submissions?page=1&limit=5000&includeDrafts=true");
      if (!res.ok) throw new Error("Failed to load records");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubmissions(json.data);
      }
    } catch (err) {
      console.error("Error loading participating draft records:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const validRecords = useMemo(() => {
    return submissions.filter((s) => {
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;
      return true;
    });
  }, [submissions]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Link
              href="/reports"
              className="flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Analytics &amp; Reports
            </Link>
            <ChevronRight className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              Participating Drafts
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowDraftReminderModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-amber-950 bg-amber-300 hover:bg-amber-400 border border-amber-400 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Send Draft Reminders</span>
            </button>
            <button
              type="button"
              onClick={fetchRecords}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 shadow-sm transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-amber-600" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        <ParticipatingDraftsCard records={validRecords} loading={loading} />
      </div>

      <DraftReminderModal
        isOpen={showDraftReminderModal}
        onClose={() => setShowDraftReminderModal(false)}
        onSent={fetchRecords}
      />
    </div>
  );
}

"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  UserCheck,
  UserX,
  Building2,
  Truck,
  Landmark,
  Briefcase,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  TrendingUp,
  Users,
  ShieldCheck,
  PieChart,
  HardHat,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  MessageSquareText,
  CopyCheck,
} from "lucide-react";
import ParticipatingWorkshopTable from "@/components/admin/ParticipatingWorkshopTable";
import ParticipatingDraftsCard from "@/components/admin/ParticipatingDraftsCard";
import MattersAnalysisCard from "@/components/admin/MattersAnalysisCard";
import SpecialtyCidaAnalysisCard from "@/components/admin/SpecialtyCidaAnalysisCard";
import RdaIcdpExperienceCard from "@/components/admin/RdaIcdpExperienceCard";
import DuplicateOrganizationsCard from "@/components/admin/DuplicateOrganizationsCard";
import {
  normalizeStakeholderCategory,
  extractWorkshopRowData,
  extractMattersList,
  extractSpecialtiesWithGrades,
  extractRdaIcdpExperience,
  findDuplicateOrganizations,
  exportWorkshopCsv,
} from "@/lib/report-helpers";
import { compareOrganizationNamesAsc } from "@/lib/sort-helpers";

interface SubmissionItem {
  id: string;
  ref: string;
  contractor: string;
  regNo: string;
  grade: string;
  submissionType: string;
  provincialOffice: string;
  status: string;
  category?: string;
  formId?: string;
  formSlug?: string;
  questionnaireData?: any;
  createdAt?: string;
  submittedAt?: string | null;
}

function formatDisplayDate(val: any): string {
  if (!val) return "—";
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "—") return "—";
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toLocaleDateString("en-GB");
    return trimmed;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString("en-GB");
  }
  return "—";
}

export default function ReportsHubPage() {
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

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
      console.error("Error loading submissions:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  // Clean official submissions (exclude test/draft records)
  const cleanSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (s.ref?.startsWith("DFT-") || s.status === "Draft") return false;
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;
      // Exclude standalone supplier records unless explicitly marked attending
      if (s.formId === "RDA-SUPPLIER-Q" && q.willParticipate !== "Yes") return false;
      return true;
    });
  }, [submissions]);

  const participatingSubmissions = useMemo(() => {
    return cleanSubmissions.filter((s) => s.questionnaireData?.willParticipate === "Yes");
  }, [cleanSubmissions]);

  const participatingDraftSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (s.status !== "Draft" || s.ref?.startsWith("DFT-")) return false;
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;
      return q.willParticipate === "Yes";
    });
  }, [submissions]);

  const participatingWithDrafts = useMemo(() => {
    return [...participatingSubmissions, ...participatingDraftSubmissions];
  }, [participatingSubmissions, participatingDraftSubmissions]);

  const participatingDraftMetrics = useMemo(() => {
    let contractors = 0;
    let suppliers = 0;
    let officers = 0;
    let consultants = 0;

    participatingDraftSubmissions.forEach((s) => {
      const cat = normalizeStakeholderCategory(s);
      if (cat === "Contractor") contractors++;
      else if (cat === "Supplier") suppliers++;
      else if (cat === "Government Officer") officers++;
      else if (cat === "Consultant") consultants++;
    });

    return {
      total: participatingDraftSubmissions.length,
      contractors,
      suppliers,
      officers,
      consultants,
    };
  }, [participatingDraftSubmissions]);

  // All valid submitted records across Form 1, Form 2, Form 3 for Matters analysis
  const allValidForMatters = useMemo(() => {
    return submissions.filter((s) => {
      if (s.ref?.startsWith("DFT-") || s.status === "Draft") return false;
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;
      return true;
    });
  }, [submissions]);

  const mattersMetrics = useMemo(() => {
    let orgsWithMatters = 0;
    let totalPoints = 0;
    let contractors = 0;
    let suppliers = 0;
    let officers = 0;
    let consultants = 0;

    allValidForMatters.forEach((s) => {
      const mList = extractMattersList(s.questionnaireData || {});
      if (mList.length > 0) {
        orgsWithMatters++;
        totalPoints += mList.length;
        const cat = normalizeStakeholderCategory(s);
        if (cat === "Contractor") contractors++;
        else if (cat === "Supplier") suppliers++;
        else if (cat === "Government Officer") officers++;
        else if (cat === "Consultant") consultants++;
      }
    });

    return { orgsWithMatters, totalPoints, contractors, suppliers, officers, consultants };
  }, [allValidForMatters]);

  const specialtyCidaMetrics = useMemo(() => {
    let orgCount = 0;
    let totalSpecialties = 0;
    const gradeSet = new Set<string>();

    allValidForMatters.forEach((s) => {
      const { overallCidaGrade, items } = extractSpecialtiesWithGrades(s.questionnaireData || {}, s.grade);
      if (items.length > 0 || overallCidaGrade !== "—") {
        orgCount++;
        totalSpecialties += items.length;
        if (overallCidaGrade !== "—") gradeSet.add(overallCidaGrade);
        items.forEach((it) => {
          if (it.grade && it.grade !== "—") gradeSet.add(it.grade);
        });
      }
    });

    return { orgCount, totalSpecialties, uniqueGradesCount: gradeSet.size };
  }, [allValidForMatters]);

  const rdaIcdpMetrics = useMemo(() => {
    let rda = 0;
    let icdp = 0;
    let both = 0;

    allValidForMatters.forEach((s) => {
      const { status } = extractRdaIcdpExperience(s.questionnaireData || {});
      if (status === "RDA") rda++;
      else if (status === "ICDP") icdp++;
      else if (status === "Both") both++;
    });

    return { rda, icdp, both, totalExperienced: rda + icdp + both };
  }, [allValidForMatters]);

  // All non-demo records (Submitted + Drafts) for Same / Duplicate Organization Name detection
  const allNonDemoRecords = useMemo(() => {
    return submissions.filter((s) => {
      const q = s.questionnaireData || {};
      const orgName = (s.contractor || q.organizationName || "").toLowerCase();
      if (orgName.includes("testing") || orgName.includes("dummy")) return false;
      return true;
    });
  }, [submissions]);

  const duplicateOrgMetrics = useMemo(() => {
    const groups = findDuplicateOrganizations(allNonDemoRecords);
    const totalEntries = groups.reduce((acc, g) => acc + g.count, 0);
    return { orgGroupsCount: groups.length, totalEntries };
  }, [allNonDemoRecords]);

  // Metrics computation
  const metrics = useMemo(() => {
    const total = cleanSubmissions.length;
    let participatingCount = 0;
    let notParticipatingCount = 0;

    let totalContractors = 0;
    let partContractors = 0;
    let notPartContractors = 0;

    let totalSuppliers = 0;
    let partSuppliers = 0;
    let notPartSuppliers = 0;

    let totalOfficers = 0;
    let partOfficers = 0;
    let notPartOfficers = 0;

    let totalConsultants = 0;
    let partConsultants = 0;
    let notPartConsultants = 0;

    cleanSubmissions.forEach((s) => {
      const q = s.questionnaireData || {};
      const cat = normalizeStakeholderCategory(s);
      const isPart = q.willParticipate === "Yes";
      const isNotPart = q.willParticipate === "No";

      if (isPart) participatingCount++;
      if (isNotPart) notParticipatingCount++;

      if (cat === "Contractor") {
        totalContractors++;
        if (isPart) partContractors++;
        if (isNotPart) notPartContractors++;
      } else if (cat === "Supplier") {
        totalSuppliers++;
        if (isPart) partSuppliers++;
        if (isNotPart) notPartSuppliers++;
      } else if (cat === "Government Officer") {
        totalOfficers++;
        if (isPart) partOfficers++;
        if (isNotPart) notPartOfficers++;
      } else if (cat === "Consultant") {
        totalConsultants++;
        if (isPart) partConsultants++;
        if (isNotPart) notPartConsultants++;
      }
    });

    const partPct = total > 0 ? Math.round((participatingCount / total) * 100) : 0;
    const notPartPct = total > 0 ? Math.round((notParticipatingCount / total) * 100) : 0;

    return {
      total,
      participatingCount,
      notParticipatingCount,
      partPct,
      notPartPct,
      totalContractors,
      partContractors,
      notPartContractors,
      totalSuppliers,
      partSuppliers,
      notPartSuppliers,
      totalOfficers,
      partOfficers,
      notPartOfficers,
      totalConsultants,
      partConsultants,
      notPartConsultants,
    };
  }, [cleanSubmissions]);

  // Download Entire Analytics Dataset as Excel (.csv with UTF-8 BOM)
  const handleDownloadExcel = () => {
    const sortedRows = cleanSubmissions
      .map(extractWorkshopRowData)
      .sort((a, b) => compareOrganizationNamesAsc(a.orgName, b.orgName, a.ref, b.ref));
    exportWorkshopCsv(sortedRows, "RDA_Master_Submissions_Report");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      {/* Printable Header (Visible only when printing) */}
      <div className="hidden print:block mb-6 p-4 border-b-2 border-slate-900">
        <h1 className="text-xl font-bold uppercase text-slate-900">
          Democratic Socialist Republic of Sri Lanka
        </h1>
        <h2 className="text-lg font-bold text-blue-900">Road Development Authority (RDA)</h2>
        <p className="text-xs text-slate-600">
          ICDP Capacity Building Workshop &bull; Master Intelligence &amp; Analytics Summary
        </p>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center shadow-sm">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Analytics &amp; Reports
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Select a category below to explore details, contact information, and download reports as Excel or PDF.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Financial Analysis by CIDA Grade Feature Button */}
            <Link
              href="/reports/financial-analysis"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-blue-950 font-black rounded-xl text-xs shadow-sm transition-all"
            >
              <TrendingUp className="w-4 h-4 text-blue-950" />
              <span>Financial &amp; CIDA Analysis</span>
            </Link>

            <button
              onClick={fetchRecords}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 shadow-sm transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
              Refresh
            </button>

            {/* Download as Excel */}
            <button
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download as Excel
            </button>

            {/* Download as PDF */}
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              Download as PDF
            </button>
          </div>
        </div>

        {/* Unified RDA Brand Colors: Participating, Not Participating, Matters, and Specialties & CIDA Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 1. PARTICIPATING CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-slate-200 hover:border-blue-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                  <UserCheck className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  {metrics.partPct}% Attending
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-blue-600 transition-colors">
                Participating
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Entities and representatives who confirmed they will attend the ICDP workshop.
              </p>

              <div className="mt-5 flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {metrics.participatingCount}
                </span>
                <span className="text-xs text-blue-600 font-bold uppercase tracking-wider">
                  Confirmed Attendees
                </span>
                {participatingDraftMetrics.total > 0 && (
                  <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                    + {participatingDraftMetrics.total} Drafts
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/participating"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Participating Directory</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {/* Sub-Category Selection */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <Link
                  href="/reports/participating/contractors"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Contractors ({metrics.partContractors})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/participating/suppliers"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Suppliers ({metrics.partSuppliers})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/participating/officers"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Officers ({metrics.partOfficers})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/participating/consultants"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Consultants ({metrics.partConsultants})
                </Link>
              </div>
            </div>
          </div>

          {/* 2. NOT PARTICIPATING CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-slate-200 hover:border-slate-400 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-slate-800 text-white flex items-center justify-center shadow-sm">
                  <UserX className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                  {metrics.notPartPct}% Declined
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-slate-700 transition-colors">
                Not Participating
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Entities unable to attend the workshop in person (Profile &amp; capacities recorded).
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {metrics.notParticipatingCount}
                </span>
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                  Non-Attendees
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/not-participating"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Not Participating Directory</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {/* Sub-Category Selection */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <Link
                  href="/reports/not-participating/contractors"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Contractors ({metrics.notPartContractors})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/not-participating/suppliers"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Suppliers ({metrics.notPartSuppliers})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/not-participating/officers"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Officers ({metrics.notPartOfficers})
                </Link>
                <span className="text-slate-300 font-bold">&bull;</span>
                <Link
                  href="/reports/not-participating/consultants"
                  className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                >
                  Consultants ({metrics.notPartConsultants})
                </Link>
              </div>
            </div>
          </div>

          {/* 3. MATTERS FOR DISCUSSION CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-amber-200 hover:border-amber-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                  <MessageSquareText className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                  {mattersMetrics.totalPoints} Topics Raised
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-amber-600 transition-colors">
                Matters
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Separate analysis of agenda topics and matters raised by organizations for workshop discussion.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {mattersMetrics.orgsWithMatters}
                </span>
                <span className="text-xs text-amber-600 font-bold uppercase tracking-wider">
                  Organizations with Matters
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/matters"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Matters Analysis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <span>Contractors ({mattersMetrics.contractors})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Suppliers ({mattersMetrics.suppliers})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Officers ({mattersMetrics.officers})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Consultants ({mattersMetrics.consultants})</span>
              </div>
            </div>
          </div>

          {/* 4. SPECIALTIES & CIDA GRADE CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-indigo-200 hover:border-indigo-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-indigo-800 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                  {specialtyCidaMetrics.uniqueGradesCount} CIDA Grades
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-indigo-600 transition-colors">
                Specialties &amp; CIDA Grade
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Separate breakdown of registered technical specialties and individual CIDA grade classifications per organization.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {specialtyCidaMetrics.orgCount}
                </span>
                <span className="text-xs text-indigo-600 font-bold uppercase tracking-wider">
                  Rated Organizations ({specialtyCidaMetrics.totalSpecialties} Specialties)
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/specialty-cida"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Specialties &amp; CIDA Grade</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <span>Ref No &amp; Contact</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>All Specialties</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Each CIDA Grade</span>
              </div>
            </div>
          </div>

          {/* 5. RDA / ICDP PRIOR EXPERIENCE CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-teal-200 hover:border-teal-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
                  <Landmark className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-teal-800 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
                  RDA / ICDP / Both
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-teal-700 transition-colors">
                RDA / ICDP Prior Work Experience
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Separate analysis of organizations that have already worked with RDA, ICDP, or Both.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {rdaIcdpMetrics.totalExperienced}
                </span>
                <span className="text-xs text-teal-700 font-bold uppercase tracking-wider">
                  Experienced Entities
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/rda-icdp-experience"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View RDA / ICDP Analysis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <span className="text-blue-700 font-semibold">RDA Only ({rdaIcdpMetrics.rda})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span className="text-teal-700 font-semibold">ICDP Only ({rdaIcdpMetrics.icdp})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span className="text-emerald-700 font-semibold">Both ({rdaIcdpMetrics.both})</span>
              </div>
            </div>
          </div>

          {/* 6. DUPLICATE / SAME ORGANIZATION NAMES CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-rose-200 hover:border-rose-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
                  <CopyCheck className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-rose-800 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                  {duplicateOrgMetrics.totalEntries} Total Filings
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-rose-600 transition-colors">
                Same / Duplicate Organization Names
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Organizations submitted or started multiple times with the same name and different emails or phones.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {duplicateOrgMetrics.orgGroupsCount}
                </span>
                <span className="text-xs text-rose-600 font-bold uppercase tracking-wider">
                  Repeated Organizations
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/duplicate-organizations"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Same Organization Analysis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <span>Same Org Name</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Phone Numbers</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>All Emails</span>
              </div>
            </div>
          </div>

          {/* 7. PARTICIPATING DRAFTS CARD */}
          <div className="bg-white p-7 rounded-2xl border-2 border-amber-300 hover:border-amber-500 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm">
                  <Clock className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold text-amber-900 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                  Attending Drafts
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-4 group-hover:text-amber-700 transition-colors">
                Participating Drafts
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Separate view of in-progress Draft registrations marked Attending with organization contact &amp; Participants 1 &amp; 2 details.
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {participatingDraftMetrics.total}
                </span>
                <span className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                  Participating Drafts
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <Link
                href="/reports/participating-drafts"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
              >
                <span>View Participating Drafts</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-around flex-wrap gap-2 text-xs font-medium text-slate-600">
                <span>Contractors ({participatingDraftMetrics.contractors})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Suppliers ({participatingDraftMetrics.suppliers})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Officers ({participatingDraftMetrics.officers})</span>
                <span className="text-slate-300 font-bold">&bull;</span>
                <span>Consultants ({participatingDraftMetrics.consultants})</span>
              </div>
            </div>
          </div>
        </div>

        {/* Visual Progress Split Bars (Unified RDA Theme) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <PieChart className="w-4 h-4 text-blue-900" />
            Participation &amp; Stakeholder Breakdown Overview
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Workshop Attendance Distribution */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                  Workshop Participation
                </span>
                <span className="text-slate-500 font-mono">
                  {metrics.participatingCount} Attending ({metrics.partPct}%) &bull;{" "}
                  {metrics.notParticipatingCount} Not Attending ({metrics.notPartPct}%)
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  style={{ width: `${metrics.partPct}%` }}
                  className="bg-blue-600 h-full transition-all"
                  title={`Participating: ${metrics.participatingCount} (${metrics.partPct}%)`}
                />
                <div
                  style={{ width: `${metrics.notPartPct}%` }}
                  className="bg-slate-300 h-full transition-all"
                  title={`Not Participating: ${metrics.notParticipatingCount} (${metrics.notPartPct}%)`}
                />
              </div>
            </div>

            {/* Stakeholder Category Distribution */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-900" />
                  Category Composition
                </span>
                <span className="text-slate-500 font-mono">
                  {metrics.totalContractors} Contractors &bull; {metrics.totalSuppliers} Suppliers &bull;{" "}
                  {metrics.totalOfficers} Officers &bull; {metrics.totalConsultants} Consultants
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  style={{
                    width: `${metrics.total > 0
                        ? Math.round((metrics.totalContractors / metrics.total) * 100)
                        : 0
                      }%`,
                  }}
                  className="bg-blue-600 h-full transition-all"
                  title={`Contractors: ${metrics.totalContractors}`}
                />
                <div
                  style={{
                    width: `${metrics.total > 0
                        ? Math.round((metrics.totalSuppliers / metrics.total) * 100)
                        : 0
                      }%`,
                  }}
                  className="bg-purple-500 h-full transition-all"
                  title={`Suppliers: ${metrics.totalSuppliers}`}
                />
                <div
                  style={{
                    width: `${metrics.total > 0
                        ? Math.round((metrics.totalOfficers / metrics.total) * 100)
                        : 0
                      }%`,
                  }}
                  className="bg-emerald-500 h-full transition-all"
                  title={`Officers: ${metrics.totalOfficers}`}
                />
                <div
                  style={{
                    width: `${metrics.total > 0
                        ? Math.round((metrics.totalConsultants / metrics.total) * 100)
                        : 0
                      }%`,
                  }}
                  className="bg-amber-500 h-full transition-all"
                  title={`Consultants: ${metrics.totalConsultants}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Full Workshop Participating Stakeholders Table (Submitted + Participating Drafts) */}
        <ParticipatingWorkshopTable records={participatingWithDrafts} loading={loading} />

        {/* Separate Participating Drafts Directory with Org Contact + Participant 1 & 2 Details */}
        <ParticipatingDraftsCard records={allNonDemoRecords} loading={loading} id="participating-drafts-section" />

        {/* Separate Matters Analysis Card with Table */}
        <MattersAnalysisCard records={allValidForMatters} loading={loading} id="matters-section" />

        {/* Separate Specialties & CIDA Grade Card with Table */}
        <SpecialtyCidaAnalysisCard records={allValidForMatters} loading={loading} id="specialty-cida-section" />

        {/* Separate RDA / ICDP Prior Work Experience Card with Table */}
        <RdaIcdpExperienceCard records={allValidForMatters} loading={loading} id="rda-icdp-section" />

        {/* Separate Same / Duplicate Organization Names Analysis Card with Table */}
        <DuplicateOrganizationsCard records={allNonDemoRecords} loading={loading} id="duplicate-orgs-section" />
      </div>
    </div>
  );
}

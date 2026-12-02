export type StakeholderCategory =
  | "Contractor"
  | "Supplier"
  | "Government Officer"
  | "Consultant"
  | "General";

export interface SubmissionReportRecord {
  id: string;
  ref: string;
  contractor: string;
  regNo?: string;
  grade?: string;
  submissionType?: string;
  provincialOffice?: string;
  status?: string;
  category?: string;
  formId?: string;
  formSlug?: string;
  questionnaireData?: any;
  createdAt?: string;
  submittedAt?: string | null;
}

export interface WorkshopParticipantRow {
  id: string;
  ref: string;
  orgName: string;
  category: StakeholderCategory;
  orgPhone: string;
  orgEmail: string;
  p1Name: string;
  p1Phone: string;
  p1Designation: string;
  p1Email: string;
  p2Name: string;
  p2Phone: string;
  p2Designation: string;
  p2Email: string;
  grade: string;
  district: string;
  province: string;
  willParticipate: string;
  submittedDate: string;
  status: string;
  matters: string[];
  mattersText: string;
  raw: SubmissionReportRecord;
}

export function extractMattersList(q: any): string[] {
  if (!q) return [];
  const rawList: unknown[] = Array.isArray(q.mattersForDiscussionList)
    ? q.mattersForDiscussionList
    : Array.isArray(q.supplierDetails?.mattersForDiscussionList)
    ? q.supplierDetails.mattersForDiscussionList
    : [];

  const cleanedList = rawList
    .map((m) => String(m || "").trim())
    .filter((m) => m.length > 0 && m !== "—");

  if (cleanedList.length > 0) {
    return Array.from(new Set(cleanedList));
  }

  const rawText = String(q.mattersForDiscussion || q.supplierDetails?.mattersForDiscussion || "").trim();
  if (!rawText || rawText === "—") return [];

  // Split multi-line / numbered paragraphs cleanly if combined as "1. ...\n\n2. ..."
  const parts = rawText
    .split(/\n{2,}|(?=\n?\d+\.\s+)/)
    .map((part) => part.replace(/^\s*\d+\.\s*/, "").trim())
    .filter((part) => part.length > 0);

  return parts.length > 0 ? Array.from(new Set(parts)) : [rawText];
}

export function formatReportDate(val: any): string {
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

function cleanVal(val: any, placeholders: string[] = []): string {
  if (val === null || val === undefined) return "";
  const str = String(val).trim();
  if (!str || str === "—" || str === "N/A" || str === "null" || str === "undefined") return "";
  if (placeholders.some((p) => p.toLowerCase() === str.toLowerCase())) return "";
  return str;
}

export function normalizeStakeholderCategory(s: SubmissionReportRecord): StakeholderCategory {
  const q = s.questionnaireData || {};
  const catRaw = (q.participantCategory || s.category || "").toLowerCase();
  const slug = (s.formSlug || "").toLowerCase();
  const fid = (s.formId || "").toUpperCase();
  const ref = (s.ref || "").toLowerCase();

  if (
    catRaw.includes("consult") ||
    fid === "RDA-CONSULTANT-Q" ||
    slug === "consultant" ||
    slug === "consultor" ||
    slug === "form3" ||
    slug === "form-3" ||
    ref.startsWith("consultant-")
  ) {
    return "Consultant";
  }

  if (catRaw.includes("supplier") || fid === "RDA-SUPPLIER-Q" || slug === "supplier" || ref.startsWith("supplier-")) {
    return "Supplier";
  }

  if (catRaw.includes("officer") || catRaw.includes("gov")) {
    return "Government Officer";
  }

  if (catRaw.includes("contractor") || q.cidaGrade) {
    return "Contractor";
  }

  return "General";
}

export function extractWorkshopRowData(s: SubmissionReportRecord): WorkshopParticipantRow {
  const q = s.questionnaireData || {};
  const category = normalizeStakeholderCategory(s);

  const orgName =
    cleanVal(s.contractor) ||
    cleanVal(q.organizationName) ||
    cleanVal(q.supplierDetails?.companyName) ||
    "—";

  const orgPhone =
    cleanVal(q.contactNumber, ["+94 11 000 0000"]) ||
    cleanVal(q.supplierDetails?.contactNumber, ["+94 11 000 0000"]) ||
    cleanVal(q.supplierDetails?.phone, ["+94 11 000 0000"]) ||
    cleanVal(q.governmentOfficer?.contactNumber, ["+94 11 000 0000"]) ||
    cleanVal(q.officerDetails?.contactNumber, ["+94 11 000 0000"]) ||
    "—";

  const orgEmail =
    cleanVal(q.email, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(q.supplierDetails?.officialEmail, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(q.supplierDetails?.email, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(q.governmentOfficer?.officialEmail, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(q.officerDetails?.officialEmail, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    "—";

  const p1 = q.participant1 || {};
  const p2 = q.participant2 || {};

  const p1Name =
    cleanVal(p1.fullName, ["Authorized Representative", "Not Designated"]) ||
    cleanVal(p1.name, ["Authorized Representative", "Not Designated"]) ||
    cleanVal(q.representativeName) ||
    cleanVal(q.supplierDetails?.repName) ||
    cleanVal(q.governmentOfficer?.name) ||
    cleanVal(q.officerDetails?.officerName) ||
    "—";

  const p1Phone =
    cleanVal(p1.mobileNumber, ["+94 11 000 0000"]) ||
    cleanVal(p1.mobile, ["+94 11 000 0000"]) ||
    cleanVal(p1.phone, ["+94 11 000 0000"]) ||
    "—";

  const p1Designation =
    cleanVal(p1.designation, ["Authorized Officer", "Authorized Representative"]) ||
    cleanVal(q.governmentOfficer?.designation) ||
    "—";

  const p1Email =
    cleanVal(p1.email, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(p1.emailAddress, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    "—";

  const p2Name = cleanVal(p2.fullName) || cleanVal(p2.name) || "—";
  const p2Phone =
    cleanVal(p2.mobileNumber, ["+94 11 000 0000"]) ||
    cleanVal(p2.mobile, ["+94 11 000 0000"]) ||
    cleanVal(p2.phone, ["+94 11 000 0000"]) ||
    "—";
  const p2Designation = cleanVal(p2.designation) || "—";
  const p2Email =
    cleanVal(p2.email, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    cleanVal(p2.emailAddress, ["contact@rda.gov.lk", "contact@contractor.lk"]) ||
    "—";

  const grade = cleanVal(q.cidaGrade) || cleanVal(s.grade, ["Pending"]) || "—";
  const district = cleanVal(q.district, ["Unassigned District"]) || cleanVal(q.operatingDistrict) || "—";
  const province = cleanVal(s.provincialOffice) || cleanVal(q.province) || "—";
  const matters = extractMattersList(q);
  const mattersText = matters.map((m, i) => (matters.length > 1 ? `${i + 1}. ${m}` : m)).join("\n");

  return {
    id: s.id,
    ref: s.ref || "—",
    orgName,
    category,
    orgPhone,
    orgEmail,
    p1Name,
    p1Phone,
    p1Designation,
    p1Email,
    p2Name,
    p2Phone,
    p2Designation,
    p2Email,
    grade,
    district,
    province,
    willParticipate: q.willParticipate === "Yes" ? "Yes" : q.willParticipate === "No" ? "No" : "Unspecified",
    submittedDate: formatReportDate(s.submittedAt || s.createdAt),
    status: s.status || "Submitted",
    matters,
    mattersText,
    raw: s,
  };
}

export function exportWorkshopCsv(rows: WorkshopParticipantRow[], filenamePrefix: string): void {
  if (rows.length === 0) {
    alert("No matching records available to export.");
    return;
  }

  const headers = [
    "#",
    "Reference Number",
    "Organization Name",
    "Category",
    "Organization Phone Number",
    "Organization Email",
    "Participant 1 Name",
    "Participant 1 Phone Number",
    "Participant 1 Designation",
    "Participant 1 Email",
    "Participant 2 Name",
    "Participant 2 Phone Number",
    "Participant 2 Designation",
    "Participant 2 Email",
    "CIDA Grade",
    "District",
    "Province",
    "Workshop Attendance",
    "Submission Date",
    "Status",
  ];

  const csvRows = rows.map((r, idx) =>
    [
      idx + 1,
      r.ref,
      r.orgName,
      r.category,
      r.orgPhone,
      r.orgEmail,
      r.p1Name,
      r.p1Phone,
      r.p1Designation,
      r.p1Email,
      r.p2Name,
      r.p2Phone,
      r.p2Designation,
      r.p2Email,
      r.grade,
      r.district,
      r.province,
      r.willParticipate === "Yes" ? "Participating (Yes)" : r.willParticipate === "No" ? "Not Participating (No)" : "Unspecified",
      r.submittedDate,
      r.status,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );

  const csvContent = "\uFEFF" + [headers.join(","), ...csvRows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}_${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportMattersCsv(rows: WorkshopParticipantRow[], filenamePrefix: string): void {
  if (rows.length === 0) {
    alert("No matters records available to export.");
    return;
  }

  const headers = [
    "#",
    "Reference Number",
    "Organization Name",
    "Category",
    "Organization Phone Number",
    "Organization Email",
    "Matters for Discussion",
    "Total Matters Count",
    "Workshop Attendance",
    "Submission Date",
  ];

  const csvRows = rows.map((r, idx) =>
    [
      idx + 1,
      r.ref,
      r.orgName,
      r.category,
      r.orgPhone,
      r.orgEmail,
      r.mattersText || "—",
      r.matters.length,
      r.willParticipate === "Yes" ? "Participating (Yes)" : r.willParticipate === "No" ? "Not Participating (No)" : "Unspecified",
      r.submittedDate,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );

  const csvContent = "\uFEFF" + [headers.join(","), ...csvRows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}_${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

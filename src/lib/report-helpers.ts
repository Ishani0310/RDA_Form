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
  overallCidaGrade: string;
  specialtiesWithGrades: SpecialtyGradeItem[];
  rdaIcdpStatus: RdaIcdpExperienceStatus;
  rdaIcdpProjectDetails: string;
  raw: SubmissionReportRecord;
}

export type RdaIcdpExperienceStatus = "RDA" | "ICDP" | "Both" | "No" | "Unspecified";

export function extractRdaIcdpExperience(q: any): {
  status: RdaIcdpExperienceStatus;
  projectDetails: string;
} {
  const data = q || {};
  const hasExp = String(data.hasRdaOrIcdpExperience || "").trim();
  const typeRaw = String(data.rdaIcdpExperienceType || "").trim().toLowerCase();
  const projectDetails = String(data.rdaIcdpProjectDetails || "").trim() || "—";

  if (hasExp === "Yes") {
    if (typeRaw === "rda" || (typeRaw.includes("rda") && !typeRaw.includes("icdp"))) {
      return { status: "RDA", projectDetails };
    }
    if (typeRaw === "icdp" || (typeRaw.includes("icdp") && !typeRaw.includes("rda"))) {
      return { status: "ICDP", projectDetails };
    }
    if (typeRaw === "both" || (typeRaw.includes("rda") && typeRaw.includes("icdp"))) {
      return { status: "Both", projectDetails };
    }
    return { status: "Both", projectDetails };
  }

  if (hasExp === "No" || typeRaw === "none") {
    return { status: "No", projectDetails: "—" };
  }

  return { status: "Unspecified", projectDetails: "—" };
}

export interface DuplicateOrgGroup {
  key: string;
  organizationName: string;
  count: number;
  uniqueEmailsCount: number;
  rows: WorkshopParticipantRow[];
}

function canonicalOrganizationKey(rawName: string): string {
  let s = rawName
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.,()\[\]{}\/\\'"_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip legal suffixes (e.g. (Pvt) Ltd, (Pte.) Ltd., Private Limited, PLC) repeatedly
  s = s.replace(
    /\b(private\s+limited|pvt\s+ltd|pte\s+ltd|private\s+ltd|pvt\s+limited|pte\s+limited|ltd|limited|plc|inc|llc|pvt|pte)\b/g,
    " "
  );

  // Strip company-connector word "co" only if trailing
  s = s.replace(/\bco\s*$/g, " ");

  return s.replace(/[^a-z0-9]/g, "");
}

function editDistanceAtMost(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;

  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[b.length];
}

export function findDuplicateOrganizations(records: SubmissionReportRecord[]): DuplicateOrgGroup[] {
  const ignoredNames = new Set([
    "",
    "—",
    "unknownentity",
    "newregistrationdraft",
    "unnamedcompany",
    "incompletedraft",
  ]);

  const canonicalKeys: string[] = [];
  const groupsMap = new Map<string, WorkshopParticipantRow[]>();

  for (const s of records) {
    const row = extractWorkshopRowData(s);
    const basicNorm = row.orgName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!basicNorm || ignoredNames.has(basicNorm)) continue;

    const canon = canonicalOrganizationKey(row.orgName) || basicNorm;
    if (!canon || ignoredNames.has(canon)) continue;

    let matchedKey = canon;
    if (!groupsMap.has(canon) && canon.length >= 10) {
      // Allow up to 2 character typos on long organization names (e.g. "christite" vs "christie")
      const maxTypos = canon.length >= 14 ? 2 : 1;
      for (const existing of canonicalKeys) {
        if (existing.length >= 10 && editDistanceAtMost(canon, existing, maxTypos) <= maxTypos) {
          matchedKey = existing;
          break;
        }
      }
    }

    if (!groupsMap.has(matchedKey)) {
      canonicalKeys.push(matchedKey);
      groupsMap.set(matchedKey, []);
    }
    groupsMap.get(matchedKey)!.push(row);
  }

  const duplicates: DuplicateOrgGroup[] = [];
  for (const [key, rows] of groupsMap.entries()) {
    if (rows.length < 2) continue;

    const emailSet = new Set<string>();
    for (const r of rows) {
      if (r.orgEmail && r.orgEmail !== "—") emailSet.add(r.orgEmail.toLowerCase());
      if (r.p1Email && r.p1Email !== "—") emailSet.add(r.p1Email.toLowerCase());
    }

    duplicates.push({
      key,
      organizationName: rows[0].orgName,
      count: rows.length,
      uniqueEmailsCount: emailSet.size,
      rows,
    });
  }

  duplicates.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.organizationName.localeCompare(b.organizationName);
  });

  return duplicates;
}

export function exportDuplicateOrgsCsv(groups: DuplicateOrgGroup[], filenamePrefix: string): void {
  const flatRows = groups.flatMap((g) => g.rows.map((r) => ({ group: g, row: r })));
  if (flatRows.length === 0) {
    alert("No duplicate organization records available to export.");
    return;
  }

  const headers = [
    "#",
    "Duplicate Organization Group",
    "Entries Count",
    "Unique Emails Count",
    "Reference Number",
    "Organization Name",
    "Category",
    "Organization Phone Number",
    "Participant 1 Phone",
    "Organization Email",
    "Participant 1 Email",
    "Status",
    "Date",
  ];

  const csvRows = flatRows.map(({ group, row }, idx) =>
    [
      idx + 1,
      group.organizationName,
      group.count,
      group.uniqueEmailsCount,
      row.ref,
      row.orgName,
      row.category,
      row.orgPhone,
      row.p1Phone,
      row.orgEmail,
      row.p1Email,
      row.status,
      row.submittedDate,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );

  downloadCsvFile(headers, csvRows, filenamePrefix);
}

export interface SpecialtyGradeItem {
  specialty: string;
  grade: string;
}

export function extractSpecialtiesWithGrades(q: any, fallbackGrade?: string): {
  overallCidaGrade: string;
  items: SpecialtyGradeItem[];
} {
  const data = q || {};
  const rawCida = String(data.cidaGrade || fallbackGrade || "").trim();
  const overallCidaGrade =
    rawCida === "Other" && data.cidaGradeOther
      ? `Other (${String(data.cidaGradeOther).trim()})`
      : rawCida && rawCida !== "Pending" && rawCida !== "N/A"
      ? rawCida
      : "—";

  const items: SpecialtyGradeItem[] = [];
  const seen = new Set<string>();
  const gradeMap: Record<string, string> =
    typeof data.specialtyGrades === "object" && data.specialtyGrades !== null
      ? data.specialtyGrades
      : {};
  const gradeOtherMap: Record<string, string> =
    typeof data.specialtyGradesOther === "object" && data.specialtyGradesOther !== null
      ? data.specialtyGradesOther
      : {};

  const resolveGrade = (key: string, altKey?: string): string => {
    const rawG = String(gradeMap[key] || (altKey ? gradeMap[altKey] : "") || "").trim();
    if (!rawG) return overallCidaGrade !== "—" ? overallCidaGrade : "—";
    if (rawG === "Other") {
      const otherVal = String(gradeOtherMap[key] || (altKey ? gradeOtherMap[altKey] : "") || "").trim();
      return otherVal ? `Other (${otherVal})` : "Other";
    }
    return rawG;
  };

  if (Array.isArray(data.areasOfSpecialty)) {
    for (const rawSp of data.areasOfSpecialty) {
      const sp = String(rawSp || "").trim();
      if (!sp) continue;
      if (sp === "Other" && data.specialtyOther) {
        const others = String(data.specialtyOther)
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        if (others.length > 0) {
          for (const oth of others) {
            const label = `Other: ${oth}`;
            if (!seen.has(label.toLowerCase())) {
              seen.add(label.toLowerCase());
              items.push({
                specialty: label,
                grade: resolveGrade(oth, `Other_${oth}`),
              });
            }
          }
          continue;
        }
      }
      if (!seen.has(sp.toLowerCase())) {
        seen.add(sp.toLowerCase());
        items.push({
          specialty: sp,
          grade: resolveGrade(sp),
        });
      }
    }
  }

  for (const [k, v] of Object.entries(gradeMap)) {
    const cleanKey = k.replace(/^Other_/, "").trim();
    const rawVal = String(v || "").trim();
    if (!cleanKey || !rawVal) continue;
    const isAlready =
      seen.has(cleanKey.toLowerCase()) || seen.has(`other: ${cleanKey.toLowerCase()}`);
    if (!isAlready) {
      seen.add(cleanKey.toLowerCase());
      items.push({
        specialty: k.startsWith("Other_") ? `Other: ${cleanKey}` : cleanKey,
        grade: resolveGrade(k, cleanKey),
      });
    }
  }

  return { overallCidaGrade, items };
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
  const { overallCidaGrade, items: specialtiesWithGrades } = extractSpecialtiesWithGrades(q, s.grade);
  const { status: rdaIcdpStatus, projectDetails: rdaIcdpProjectDetails } = extractRdaIcdpExperience(q);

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
    overallCidaGrade,
    specialtiesWithGrades,
    rdaIcdpStatus,
    rdaIcdpProjectDetails,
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

  downloadCsvFile(headers, csvRows, filenamePrefix);
}

function downloadCsvFile(headers: string[], csvRows: string[], filenamePrefix: string): void {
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

  downloadCsvFile(headers, csvRows, filenamePrefix);
}

export function exportSpecialtyCidaCsv(rows: WorkshopParticipantRow[], filenamePrefix: string): void {
  if (rows.length === 0) {
    alert("No specialty & CIDA grade records available to export.");
    return;
  }

  const headers = [
    "#",
    "Reference Number",
    "Organization Name",
    "Category",
    "Phone Number",
    "Email",
    "Overall CIDA Grade",
    "All Specialties with CIDA Grade",
    "Workshop Attendance",
    "Submission Date",
  ];

  const csvRows = rows.map((r, idx) => {
    const specText =
      r.specialtiesWithGrades.length > 0
        ? r.specialtiesWithGrades.map((s) => `${s.specialty} (Grade: ${s.grade})`).join("; ")
        : "—";

    return [
      idx + 1,
      r.ref,
      r.orgName,
      r.category,
      r.orgPhone,
      r.orgEmail,
      r.overallCidaGrade,
      specText,
      r.willParticipate === "Yes" ? "Participating (Yes)" : r.willParticipate === "No" ? "Not Participating (No)" : "Unspecified",
      r.submittedDate,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",");
  });

  downloadCsvFile(headers, csvRows, filenamePrefix);
}

export function exportRdaIcdpCsv(rows: WorkshopParticipantRow[], filenamePrefix: string): void {
  if (rows.length === 0) {
    alert("No RDA / ICDP experience records available to export.");
    return;
  }

  const headers = [
    "#",
    "Reference Number",
    "Organization Name",
    "Category",
    "Phone Number",
    "Email",
    "Worked With (RDA / ICDP / Both)",
    "Project Details",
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
      r.rdaIcdpStatus === "Both" ? "Both RDA & ICDP" : r.rdaIcdpStatus,
      r.rdaIcdpProjectDetails,
      r.willParticipate === "Yes" ? "Participating (Yes)" : r.willParticipate === "No" ? "Not Participating (No)" : "Unspecified",
      r.submittedDate,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );

  downloadCsvFile(headers, csvRows, filenamePrefix);
}

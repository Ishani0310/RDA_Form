import PDFDocument from "pdfkit";
import {
  REGISTRATION_DEADLINE_LONG,
  WORKSHOP_VENUE_MAP_URL,
  WORKSHOP_VENUE_NAME,
} from "@/lib/registration-deadline";

export interface DraftPdfParams {
  reference: string;
  organizationName: string;
  formLabel: string;
  portalUrl: string;
  provincialOffice?: string;
  updatedAt?: Date | string;
  contractor?: Record<string, any> | null;
  questionnaireData?: Record<string, any> | null;
}

function cleanText(val: unknown, fallback = "Not yet provided"): string {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  return s ? s : fallback;
}

function formatBoolYesNo(val: unknown): string {
  if (val === "Yes" || val === true) return "Yes";
  if (val === "No" || val === false) return "No";
  return cleanText(val);
}

/**
 * Generates an official Government of Sri Lanka / RDA Draft Registration Summary PDF Buffer
 * scoped strictly to a single registrant's draft record and private resume link.
 */
export async function generateDraftFormPdfBuffer(params: DraftPdfParams): Promise<Buffer> {
  return await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 42,
      info: {
        Title: `RDA Draft Registration Summary - ${params.reference}`,
        Author: "Road Development Authority (RDA) - ICDP Sri Lanka",
        Subject: "Early Market Engagement Workshop Draft Registration",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const q = (params.questionnaireData || {}) as Record<string, any>;
    const c = (params.contractor || {}) as Record<string, any>;

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const leftX = doc.page.margins.left;

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > doc.page.height - doc.page.margins.bottom - 20) {
        doc.addPage();
      }
    };

    // 1. Official Navy Banner Header
    const headerTop = doc.y;
    doc.rect(leftX, headerTop, pageWidth, 88).fill("#0b1f3a");
    doc.rect(leftX, headerTop + 88, pageWidth, 4).fill("#f59e0b");

    doc
      .fillColor("#fcd34d")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text("GOVERNMENT OF SRI LANKA", leftX + 16, headerTop + 12, { width: pageWidth - 32 });

    doc
      .fillColor("#e2e8f0")
      .font("Helvetica")
      .fontSize(9.5)
      .text("Ministry of Transport, Highways and Urban Development", leftX + 16, headerTop + 25, {
        width: pageWidth - 32,
      });

    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(10.5)
      .text(
        "Road Development Authority (RDA)  •  Inclusive Connectivity and Development Project (ICDP)",
        leftX + 16,
        headerTop + 39,
        { width: pageWidth - 32 }
      );

    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(12)
      .text("DRAFT REGISTRATION SUMMARY & COMPLETION NOTICE", leftX + 16, headerTop + 60, {
        width: pageWidth - 32,
      });

    doc.y = headerTop + 104;

    // 2. Reference & Closing Notice Box
    const statusBoxY = doc.y;
    doc.roundedRect(leftX, statusBoxY, pageWidth, 86, 6).fillAndStroke("#fff1f2", "#fecdd3");
    doc.rect(leftX, statusBoxY, 4, 86).fill("#be123c");

    doc
      .fillColor("#881337")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text("OFFICIAL CLOSING DEADLINE NOTICE", leftX + 14, statusBoxY + 10);

    doc
      .fillColor("#1e293b")
      .font("Helvetica")
      .fontSize(8.8)
      .text(
        `Your registration (Ref: ${params.reference}) is currently saved as a DRAFT and has not yet been formally submitted. Online registration closes on ${REGISTRATION_DEADLINE_LONG} (Sri Lanka Standard Time).`,
        leftX + 14,
        statusBoxY + 24,
        { width: pageWidth - 28, lineGap: 2 }
      );

    doc
      .fillColor("#0b1f3a")
      .font("Helvetica-Bold")
      .fontSize(8.8)
      .text("Direct Private Link to Resume Only Your Draft Form:", leftX + 14, statusBoxY + 55, {
        width: pageWidth - 28,
      });

    doc
      .fillColor("#1d4ed8")
      .font("Helvetica")
      .fontSize(8.2)
      .text(params.portalUrl, leftX + 14, statusBoxY + 67, {
        width: pageWidth - 28,
        link: params.portalUrl,
        underline: true,
        lineBreak: false,
        ellipsis: true,
      });

    doc.y = statusBoxY + 98;

    const drawSectionHeader = (title: string) => {
      ensureSpace(44);
      const y = doc.y;
      doc.rect(leftX, y, pageWidth, 22).fill("#f1f5f9");
      doc.rect(leftX, y, 3.5, 22).fill("#0b1f3a");
      doc
        .fillColor("#0b1f3a")
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text(title.toUpperCase(), leftX + 10, y + 6, { width: pageWidth - 20 });
      doc.y = y + 28;
    };

    const drawKeyValueRow = (label: string, value: string, linkUrl?: string) => {
      const labelWidth = 175;
      const valueWidth = pageWidth - labelWidth - 16;
      const valHeight = doc.heightOfString(value, { width: valueWidth, fontSize: 9 } as any);
      const rowHeight = Math.max(18, valHeight + 6);
      ensureSpace(rowHeight + 4);

      const y = doc.y;
      doc
        .fillColor("#475569")
        .font("Helvetica-Bold")
        .fontSize(8.8)
        .text(label, leftX + 6, y + 2, { width: labelWidth - 10 });

      if (linkUrl) {
        doc
          .fillColor("#1d4ed8")
          .font("Helvetica-Bold")
          .fontSize(9)
          .text(value, leftX + labelWidth, y + 2, {
            width: valueWidth,
            link: linkUrl,
            underline: true,
          });
      } else {
        doc
          .fillColor("#0f172a")
          .font("Helvetica")
          .fontSize(9)
          .text(value, leftX + labelWidth, y + 2, { width: valueWidth });
      }

      doc
        .moveTo(leftX, y + rowHeight)
        .lineTo(leftX + pageWidth, y + rowHeight)
        .lineWidth(0.5)
        .strokeColor("#e2e8f0")
        .stroke();

      doc.y = y + rowHeight + 2;
    };

    // Section 1: Draft Status & Metadata
    drawSectionHeader("Section 1 — Draft Overview & Institutional Filing Status");
    drawKeyValueRow("Draft Reference Number", cleanText(params.reference));
    drawKeyValueRow("Filing Status", "DRAFT — Pending Final Submission");
    drawKeyValueRow("Form / Portal", cleanText(params.formLabel));
    drawKeyValueRow(
      "Last Updated (Sri Lanka)",
      params.updatedAt
        ? new Date(params.updatedAt).toLocaleString("en-GB", {
            timeZone: "Asia/Colombo",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
        : "Saved Draft"
    );

    doc.moveDown(0.5);

    // Section 2: Organization & Attendance Details
    drawSectionHeader("Section 2 — Organization & Basic Contact Details");
    const orgName = cleanText(
      params.organizationName || q.organizationName || q.supplierDetails?.companyName || c.businessName
    );
    const category = cleanText(q.participantCategory || c.cidaGrade === "Consultant" ? q.participantCategory : q.participantCategory);
    const email = cleanText(
      q.email || q.participant1?.email || q.supplierDetails?.officialEmail || c.contactOfficer?.email
    );
    const phone = cleanText(
      q.contactNumber || q.participant1?.mobileNumber || c.contactOfficer?.phone
    );

    drawKeyValueRow("Organization / Company Name", orgName);
    drawKeyValueRow("Stakeholder Category", cleanText(q.participantCategory, c.primarySpeciality ? "Contractor" : "Not yet selected"));
    drawKeyValueRow("Official Contact Number", phone);
    drawKeyValueRow("Official Email Address", email);
    drawKeyValueRow("Province / Regional Office", cleanText(q.supplierDetails?.province || params.provincialOffice || c.province));
    drawKeyValueRow("Workshop Participation (07 Dec)", formatBoolYesNo(q.willParticipate));

    doc.moveDown(0.5);

    // Section 3: Representatives
    const p1 = (q.participant1 || {}) as Record<string, any>;
    const p2 = (q.participant2 || {}) as Record<string, any>;
    drawSectionHeader("Section 3 — Nominated Representatives");
    drawKeyValueRow("Participant 1 — Full Name", cleanText(p1.fullName || c.contactOfficer?.name));
    drawKeyValueRow("Participant 1 — Designation", cleanText(p1.designation || c.contactOfficer?.designation));
    drawKeyValueRow("Participant 1 — Mobile Number", cleanText(p1.mobileNumber || c.contactOfficer?.phone));
    drawKeyValueRow("Participant 1 — Email", cleanText(p1.email));
    if (p2.fullName || p2.mobileNumber || p2.email) {
      drawKeyValueRow("Participant 2 — Full Name", cleanText(p2.fullName));
      drawKeyValueRow("Participant 2 — Designation", cleanText(p2.designation));
      drawKeyValueRow("Participant 2 — Mobile / Email", `${cleanText(p2.mobileNumber, "—")} / ${cleanText(p2.email, "—")}`);
    }

    // Section 4: Category-specific Technical / Profile Summary
    const isSupplier = q.participantCategory === "Supplier";
    const isConsultant = q.participantCategory === "Consultant" || params.formLabel.includes("Form 03");

    if (isSupplier) {
      const sup = (q.supplierDetails || {}) as Record<string, any>;
      doc.moveDown(0.5);
      drawSectionHeader("Section 4 — Supplier Registration Data Saved So Far");
      drawKeyValueRow("Supplier Company Name", cleanText(sup.companyName || orgName));
      drawKeyValueRow("Location / Yard Address", cleanText(sup.locationAddress || q.officeAddress));
      drawKeyValueRow("Province & District", `${cleanText(sup.province, "—")} / ${cleanText(sup.district, "—")}`);
      drawKeyValueRow(
        "Materials Supplied",
        Array.isArray(sup.materialsSupplied) && sup.materialsSupplied.length > 0
          ? sup.materialsSupplied.join(", ")
          : cleanText(sup.materialsOther)
      );
    } else if (isConsultant) {
      doc.moveDown(0.5);
      drawSectionHeader("Section 4 — Consultancy Expertise Saved So Far");
      drawKeyValueRow(
        "Areas of Specialty",
        Array.isArray(q.areasOfSpecialty) && q.areasOfSpecialty.length > 0
          ? q.areasOfSpecialty.join(", ")
          : cleanText(q.consultancySpecialty)
      );
      drawKeyValueRow("Professional Affiliations", cleanText(q.professionalAffiliations));
    } else {
      doc.moveDown(0.5);
      drawSectionHeader("Section 4 — Contractor Registration Progress Summary");
      drawKeyValueRow(
        "ICTAD / CIDA Registration No.",
        cleanText(q.ictadRegistrationNumber || (c.registrationNumber?.startsWith("DFT-") ? "" : c.registrationNumber))
      );
      drawKeyValueRow("Highest CIDA Grade", cleanText(q.cidaGrade || (c.cidaGrade === "Pending" ? "" : c.cidaGrade)));
      drawKeyValueRow(
        "Areas of Specialty",
        Array.isArray(q.areasOfSpecialty) && q.areasOfSpecialty.length > 0
          ? q.areasOfSpecialty.join(", ")
          : "Not yet selected"
      );
      drawKeyValueRow("General Construction Experience", cleanText(q.generalExperience));
      drawKeyValueRow("RDA / ICDP Prior Experience", formatBoolYesNo(q.hasRdaOrIcdpExperience));

      const finYears = q.financialStatements ? Object.keys(q.financialStatements).length : 0;
      const pastWorksCount = Array.isArray(q.similarWorksList)
        ? q.similarWorksList.filter((w: any) => w?.contractName || w?.employerName).length
        : 0;
      const ongoingCount = Array.isArray(q.ongoingContracts)
        ? q.ongoingContracts.filter((w: any) => w?.contractName || w?.employerName).length
        : 0;

      drawKeyValueRow("Financial Statements Entered", finYears > 0 ? `${finYears} financial year(s) recorded` : "Not yet completed");
      drawKeyValueRow("Past Similar Works / Ongoing Contracts", `Similar Works: ${pastWorksCount}  |  Ongoing Contracts: ${ongoingCount}`);
      drawKeyValueRow("Declaration & Final Submission", q.declaration?.declaredAgreed ? "Signed (Draft)" : "Pending Final Confirmation & Submit");
    }

    // Matters for discussion if present
    const matters = Array.isArray(q.mattersForDiscussionList)
      ? q.mattersForDiscussionList.filter((m: any) => typeof m === "string" && m.trim())
      : q.mattersForDiscussion
      ? [String(q.mattersForDiscussion)]
      : [];
    if (matters.length > 0) {
      doc.moveDown(0.5);
      drawSectionHeader("Section 5 — Matters for Workshop Discussion");
      matters.forEach((m: string, idx: number) => {
        drawKeyValueRow(`Topic #${idx + 1}`, m.trim());
      });
    }

    // Workshop Venue & Action Footer Box
    doc.moveDown(0.8);
    ensureSpace(88);
    const footerY = doc.y;
    doc.roundedRect(leftX, footerY, pageWidth, 74, 6).fillAndStroke("#f8fafc", "#cbd5e1");

    doc
      .fillColor("#0b1f3a")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text("WORKSHOP DETAILS & OFFICIAL INQUIRIES", leftX + 12, footerY + 10);

    doc
      .fillColor("#334155")
      .font("Helvetica")
      .fontSize(8.5)
      .text(
        `Workshop Date & Time: Monday, 07 December 2026 at 8.30 AM   |   Venue: ${WORKSHOP_VENUE_NAME}`,
        leftX + 12,
        footerY + 25,
        { width: pageWidth - 24 }
      );

    doc
      .fillColor("#047857")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text(`Google Maps Location: ${WORKSHOP_VENUE_MAP_URL}`, leftX + 12, footerY + 39, {
        width: pageWidth - 24,
        link: WORKSHOP_VENUE_MAP_URL,
        underline: true,
      });

    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(8.3)
      .text(
        "Official Inquiries: Tel 011 286 5766  •  Coordinator 070 697 0408 (Thilina Tharinda)  •  Email: icdprda@gmail.com",
        leftX + 12,
        footerY + 54,
        { width: pageWidth - 24 }
      );

    doc.end();
  });
}

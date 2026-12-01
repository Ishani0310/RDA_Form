/**
 * Official Form PDF Generators
 * Road Development Authority (RDA) - Sri Lanka
 * Ministry of Transport and Highways
 * Inclusive Connectivity and Development Project (ICDP)
 *
 * Implements authentic, ultra-clear government form design:
 * 1. Form 02: Supplier Capacity Intake Form (Individual & All Suppliers Master Booklet)
 * 2. Form 03: Consultant Registration & EOI Form (Individual & All Consultants Master Booklet)
 */

export function escapeHtml(str: any): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function formatPdfDate(val: any): string {
  if (!val) return "—";
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "—") return "—";
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
    return trimmed;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  return "—";
}

/* ========================================================================= */
/* CSS: AUTHENTIC GOVERNMENT FORM STYLESHEET                                 */
/* ========================================================================= */
const FORM_PDF_CSS = `
  @page {
    size: A4 portrait;
    margin: 10mm 12mm 12mm 12mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  body {
    font-family: Arial, "Helvetica Neue", Helvetica, -apple-system, sans-serif;
    color: #111827;
    background: #e2e8f0;
    margin: 0;
    padding: 0;
    font-size: 8.5pt;
    line-height: 1.35;
  }
  .no-print {
    background: #0f172a;
    color: #ffffff;
    padding: 10px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: sticky;
    top: 0;
    z-index: 999;
    box-shadow: 0 2px 10px rgba(0,0,0,0.3);
  }
  .print-btn {
    background: #0b1f3a;
    color: #ffffff;
    border: 1px solid #38bdf8;
    padding: 8px 22px;
    border-radius: 6px;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.15s ease;
  }
  .print-btn:hover {
    background: #1e3a8a;
  }
  .close-btn {
    background: rgba(255,255,255,0.12);
    color: #ffffff;
    border: 1px solid rgba(255,255,255,0.25);
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    margin-left: 8px;
  }
  .close-btn:hover {
    background: rgba(255,255,255,0.25);
  }
  .form-sheet {
    max-width: 800px;
    margin: 16px auto;
    background: #ffffff;
    padding: 24px 28px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.1);
    border: 1px solid #94a3b8;
  }
  .page-break {
    page-break-after: always;
    break-after: page;
  }

  /* Formal Government Letterhead */
  .header-block {
    border-bottom: 2px solid #0b1f3a;
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .gov-arm-title {
    font-size: 7.5pt;
    font-weight: 800;
    color: #854d0e;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .gov-title-main {
    font-size: 14pt;
    font-weight: 900;
    color: #0b1f3a;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    margin: 1px 0 2px 0;
  }
  .gov-project {
    font-size: 8pt;
    font-weight: 700;
    color: #334155;
  }
  .form-badge-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #0b1f3a;
    color: #ffffff;
    padding: 6px 12px;
    margin-top: 6px;
    border-radius: 3px;
  }
  .form-code {
    font-size: 10.5pt;
    font-weight: 900;
    letter-spacing: 0.06em;
  }
  .form-desc {
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.95;
  }

  /* Official Filing Box */
  .official-meta-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
    border: 1px solid #64748b;
  }
  .official-meta-table td {
    padding: 5px 8px;
    border: 1px solid #cbd5e1;
    font-size: 8pt;
  }
  .meta-title-cell {
    background: #f1f5f9;
    color: #475569;
    font-weight: 800;
    text-transform: uppercase;
    font-size: 6.5pt;
    letter-spacing: 0.05em;
    width: 25%;
  }
  .meta-val-cell {
    font-weight: 700;
    color: #0f172a;
    width: 25%;
  }

  /* Form Sections */
  .form-section {
    border: 1px solid #475569;
    margin-bottom: 10px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .form-section-head {
    background: #1e293b;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 4px 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .form-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8pt;
  }
  .form-table td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    vertical-align: top;
  }
  .label-cell {
    background: #f8fafc;
    color: #475569;
    font-weight: 700;
    font-size: 7pt;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    width: 22%;
  }
  .value-cell {
    font-weight: 700;
    color: #0f172a;
  }
  .full-value {
    font-size: 9pt;
    color: #0b1f3a;
  }

  /* Form Checkbox Look */
  .checkbox-group {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 2px 0;
  }
  .form-checkbox {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 8pt;
    font-weight: 700;
  }
  .check-box-square {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 13px;
    height: 13px;
    border: 1.5px solid #0f172a;
    font-size: 9px;
    line-height: 1;
    font-weight: 900;
  }
  .check-box-square.checked {
    background: #0b1f3a;
    color: #ffffff;
  }

  /* Tables for capacities & equipment */
  .grid-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 7.5pt;
    margin-top: 4px;
  }
  .grid-table th {
    background: #f1f5f9;
    border: 1px solid #94a3b8;
    padding: 4px 6px;
    text-align: left;
    font-weight: 800;
    color: #1e293b;
    text-transform: uppercase;
  }
  .grid-table td {
    border: 1px solid #cbd5e1;
    padding: 4px 6px;
  }

  /* Declarations & Signatures */
  .statutory-text {
    font-size: 7pt;
    color: #334155;
    line-height: 1.35;
    text-align: justify;
    padding: 6px 8px;
    background: #f8fafc;
    border-bottom: 1px solid #cbd5e1;
  }
  .sign-table {
    width: 100%;
    border-collapse: collapse;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .sign-table td {
    width: 50%;
    border: 1px solid #64748b;
    padding: 8px 10px;
    vertical-align: top;
  }
  .stamp-box {
    height: 48px;
    border: 1px dashed #94a3b8;
    margin-top: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 6.5pt;
    color: #94a3b8;
    text-transform: uppercase;
    font-weight: 700;
  }

  /* Footer */
  .form-footer {
    border-top: 1px solid #94a3b8;
    margin-top: 10px;
    padding-top: 4px;
    display: flex;
    justify-content: space-between;
    font-size: 6.5pt;
    color: #64748b;
  }

  @media print {
    .no-print {
      display: none !important;
    }
    body {
      background: #ffffff;
      padding: 0;
    }
    .form-sheet {
      box-shadow: none;
      border: none;
      padding: 0;
      margin: 0;
      max-width: 100%;
      page-break-after: always;
      break-after: page;
    }
    .form-sheet:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }
  }
`;

/* ========================================================================= */
/* 1. SUPPLIER FORM (FORM 02)                                                */
/* ========================================================================= */
export function generateSupplierFormHtml(sub: any): string {
  const q = sub.questionnaireData || {};
  const supDetails = q.supplierDetails || {};
  const orgName = sub.contractor || q.organizationName || supDetails.companyName || "—";
  const supType = sub.supplierType || q.supplierType || supDetails.supplierType || "Material";
  const contactPhone = q.contactNumber || supDetails.phone || supDetails.contactNumber || "—";
  const officialEmail = q.email || supDetails.email || "—";

  // Location (Suppliers Only)
  const locAddress = supDetails.locationAddress || q.locationAddress || q.officeAddress || "—";
  const province = supDetails.province || sub.provincialOffice || q.province || "—";
  const district = supDetails.district || q.district || "—";
  const coordinates = (supDetails.latitude || q.latitude) && (supDetails.longitude || q.longitude)
    ? `${supDetails.latitude || q.latitude}, ${supDetails.longitude || q.longitude}`
    : null;

  // Representative
  const rep = q.participant1 || {};
  const repName = rep.fullName || rep.name || supDetails.repName || "—";
  const repDesig = rep.designation || supDetails.repDesignation || "Authorized Representative";
  const repMobile = rep.mobileNumber || rep.mobile || contactPhone;
  const repEmail = rep.email || officialEmail;

  // Capacities
  const materials: string[] = supDetails.materialsSupplied || q.materialsSupplied || [];
  const materialsOther: string = supDetails.materialsOther || q.materialsOther || "";
  const supplyCapacities: Record<string, any> = supDetails.supplyCapacities || q.supplyCapacities || {};

  const labourCategories: string[] = supDetails.labourCategories || q.labourCategories || [];
  const labourDetails: Record<string, any> = supDetails.labourDetails || q.labourDetails || {};

  const equipmentList: any[] = supDetails.equipmentList || q.equipmentList || [];
  const matters: string[] = q.mattersForDiscussionList || supDetails.mattersForDiscussionList || [];

  const willAttend = q.willParticipate === "Yes" || sub.willParticipate === "Yes";
  const filingDate = formatPdfDate(sub.submittedAt || sub.createdAt);

  return `
    <div class="form-sheet">
      <!-- Formal Government Header -->
      <div class="header-block">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="vertical-align: middle;">
              <div class="gov-arm-title">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
              <h1 class="gov-title-main">Road Development Authority (RDA)</h1>
              <div class="gov-project">Inclusive Connectivity and Development Project (ICDP) &bull; Project Management Unit</div>
            </td>
            <td style="vertical-align: middle; text-align: right; width: 140px;">
              <div style="border: 2px solid #0b1f3a; padding: 4px 6px; text-align: center; background: #f8fafc;">
                <div style="font-size: 6.5pt; font-weight: 800; text-transform: uppercase; color: #475569;">Registry Intake</div>
                <div style="font-size: 11pt; font-weight: 900; font-family: monospace; color: #0b1f3a;">${escapeHtml(sub.ref || "SUP-RECORD")}</div>
              </div>
            </td>
          </tr>
        </table>

        <div class="form-badge-bar">
          <span class="form-code">FORM 02 &bull; SUPPLIER CAPACITY REGISTRATION</span>
          <span class="form-desc">Official Construction Materials, Equipment &amp; Labour Capacity Declaration</span>
        </div>
      </div>

      <!-- Filing Metadata Table -->
      <table class="official-meta-table">
        <tr>
          <td class="meta-title-cell">Application Ref. No:</td>
          <td class="meta-val-cell" style="font-family: monospace; color: #0b1f3a;">${escapeHtml(sub.ref)}</td>
          <td class="meta-title-cell">Filing Date:</td>
          <td class="meta-val-cell">${escapeHtml(filingDate)}</td>
        </tr>
        <tr>
          <td class="meta-title-cell">Supplier Classification:</td>
          <td class="meta-val-cell"><strong>${escapeHtml(supType)} Supplier</strong></td>
          <td class="meta-title-cell">Verification Status:</td>
          <td class="meta-val-cell" style="color: #15803d;"><strong>CONFIRMED / VERIFIED</strong></td>
        </tr>
      </table>

      <!-- Section 1: Organization Identification -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 1: Organization &amp; Enterprise Details</span>
          <span style="font-size: 6.5pt; opacity: 0.85;">Official Record</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">1.1 Registered Enterprise Name</td>
            <td class="value-cell full-value" colspan="3">${escapeHtml(orgName)}</td>
          </tr>
          <tr>
            <td class="label-cell">1.2 Primary Contact Number</td>
            <td class="value-cell" style="font-family: monospace; width: 28%;">${escapeHtml(contactPhone)}</td>
            <td class="label-cell">1.3 Official Email Address</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(officialEmail)}</td>
          </tr>
        </table>
      </div>

      <!-- Section 2: Physical Operating Location (Suppliers Only) -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 2: Operating Facility &amp; Physical Location Details</span>
          <span style="font-size: 6.5pt; opacity: 0.85;">Location Verified</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">2.1 Physical Facility Address (Plant / Quarry / Warehouse)</td>
            <td class="value-cell" colspan="3">${escapeHtml(locAddress)}</td>
          </tr>
          <tr>
            <td class="label-cell">2.2 Administrative Region</td>
            <td class="value-cell" style="width: 28%;"><strong>${escapeHtml(province)}</strong> &bull; ${escapeHtml(district)} District</td>
            <td class="label-cell">2.3 GPS Coordinates</td>
            <td class="value-cell" style="font-family: monospace;">
              ${coordinates ? `📍 ${escapeHtml(coordinates)}` : "—"}
            </td>
          </tr>
        </table>
      </div>

      <!-- Section 3: Representative & Attendees -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 3: Authorized Representative / Contact Officer</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">3.1 Representative Full Name</td>
            <td class="value-cell" style="width: 28%;">${escapeHtml(repName)}</td>
            <td class="label-cell">3.2 Official Designation</td>
            <td class="value-cell">${escapeHtml(repDesig)}</td>
          </tr>
          <tr>
            <td class="label-cell">3.3 Direct Mobile Number</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(repMobile)}</td>
            <td class="label-cell">3.4 Official Direct Email</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(repEmail)}</td>
          </tr>
        </table>
      </div>

      <!-- Section 4: Workshop Participation Status -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 4: Technical Workshop Participation (07 December 2026)</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">4.1 Attendance Confirmation</td>
            <td class="value-cell" colspan="3">
              <div class="checkbox-group">
                <span class="form-checkbox">
                  <span class="check-box-square ${willAttend ? "checked" : ""}">✓</span>
                  <span>YES &bull; CONFIRMED PARTICIPATION IN WORKSHOP</span>
                </span>
                <span class="form-checkbox">
                  <span class="check-box-square ${!willAttend ? "checked" : ""}">✓</span>
                  <span>NO &bull; NON-ATTENDEE (CAPACITY DECLARATION ONLY)</span>
                </span>
              </div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Section 5: Capacity Breakdown -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 5: Production &amp; Material Capacity Breakdown</span>
          <span style="font-size: 6.5pt; opacity: 0.85;">Category: ${escapeHtml(supType)}</span>
        </div>
        <div style="padding: 6px 8px;">
          ${
            materials.length > 0
              ? `
                <div style="margin-bottom: 6px;">
                  <span style="font-size: 7pt; font-weight: 800; color: #475569; text-transform: uppercase;">
                    5.1 Declared Supply Materials:
                  </span>
                  <div style="margin-top: 3px;">
                    ${materials
                      .map(
                        (m) =>
                          `<span style="display:inline-block; border:1px solid #cbd5e1; background:#f1f5f9; padding:2px 6px; border-radius:3px; margin:2px 4px 2px 0; font-size:7.5pt; font-weight:700;">[✓] ${escapeHtml(
                            m
                          )}</span>`
                      )
                      .join("")}
                    ${
                      materialsOther
                        ? `<span style="display:inline-block; border:1px solid #e2e8f0; background:#f8fafc; padding:2px 6px; border-radius:3px; font-size:7.5pt;">Other: ${escapeHtml(
                            materialsOther
                          )}</span>`
                        : ""
                    }
                  </div>
                </div>
              `
              : ""
          }

          ${
            Object.keys(supplyCapacities).length > 0
              ? `
                <table class="grid-table">
                  <thead>
                    <tr>
                      <th style="width: 25px;">#</th>
                      <th>Material Item Description</th>
                      <th>Production / Supply Capacity</th>
                      <th>Unit of Measure</th>
                      <th>Extraction / Plant Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${Object.entries(supplyCapacities)
                      .map(
                        ([key, val]: any, i) => `
                        <tr>
                          <td style="text-align: center; font-weight: bold;">${i + 1}</td>
                          <td style="font-weight: 700; color: #0b1f3a;">${escapeHtml(val.name || key)}</td>
                          <td style="font-family: monospace; font-weight: bold;">${escapeHtml(val.capacity || "—")}</td>
                          <td>${escapeHtml(val.unit || "—")}</td>
                          <td>${escapeHtml(val.location || locAddress)}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              `
              : ""
          }

          ${
            labourCategories.length > 0
              ? `
                <div style="margin-top: 6px;">
                  <span style="font-size: 7pt; font-weight: 800; color: #475569; text-transform: uppercase;">
                    5.2 Supplied Labour Workforce:
                  </span>
                  <div style="margin-top: 3px;">
                    ${labourCategories
                      .map(
                        (c) =>
                          `<span style="display:inline-block; border:1px solid #cbd5e1; background:#f1f5f9; padding:2px 6px; border-radius:3px; margin:2px 4px 2px 0; font-size:7.5pt; font-weight:700;">[✓] ${escapeHtml(
                            c
                          )}</span>`
                      )
                      .join("")}
                  </div>
                </div>
              `
              : ""
          }

          ${
            equipmentList.length > 0
              ? `
                <div style="margin-top: 8px;">
                  <span style="font-size: 7pt; font-weight: 800; color: #475569; text-transform: uppercase;">
                    5.3 Construction Machinery &amp; Equipment Fleet:
                  </span>
                  <table class="grid-table" style="margin-top: 4px;">
                    <thead>
                      <tr>
                        <th style="width: 25px;">#</th>
                        <th>Equipment / Machine Description</th>
                        <th>Capacity / Model</th>
                        <th>Available City / Location Base</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${equipmentList
                        .map(
                          (eq: any, idx: number) => `
                          <tr>
                            <td style="text-align: center; font-weight: bold;">${idx + 1}</td>
                            <td style="font-weight: 700;">${escapeHtml(eq.name || "—")}</td>
                            <td style="font-family: monospace;">${escapeHtml(eq.capacity || "—")}</td>
                            <td>${escapeHtml(eq.availableCity || locAddress)}</td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              `
              : ""
          }

          ${
            materials.length === 0 && Object.keys(supplyCapacities).length === 0 && labourCategories.length === 0 && equipmentList.length === 0
              ? `<div style="font-size: 7.5pt; color: #64748b; font-style: italic; padding: 4px 0;">Standard supplier registration capacity recorded under basic intake.</div>`
              : ""
          }
        </div>
      </div>

      <!-- Section 6: Matters for Discussion (if any) -->
      ${
        matters.length > 0
          ? `
            <div class="form-section">
              <div class="form-section-head">
                <span>Section 6: Technical Workshop Matters for Discussion</span>
              </div>
              <div style="padding: 6px 10px;">
                <ol style="margin: 0; padding-left: 16px; font-size: 7.5pt;">
                  ${matters.map((m) => `<li style="margin-bottom: 2px;">${escapeHtml(m)}</li>`).join("")}
                </ol>
              </div>
            </div>
          `
          : ""
      }

      <!-- Statutory Declaration & Signatures -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 7: Statutory Declaration &amp; Institutional Validation</span>
        </div>
        <div class="statutory-text">
          I/We hereby declare that all information furnished in this Form 02 Supplier Capacity Intake is true, correct, and verified against genuine institutional capacity. I understand this information will be utilized by the Road Development Authority (RDA) under the Inclusive Connectivity and Development Project (ICDP).
        </div>
        <table class="sign-table">
          <tr>
            <td>
              <div style="font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #1e293b;">
                7.1 Declarant on Behalf of Supplier
              </div>
              <div style="margin-top: 6px; font-size: 7.5pt;">
                <div>Authorized Signatory: <strong>${escapeHtml(repName)}</strong></div>
                <div style="margin-top: 2px;">Official Designation: <em>${escapeHtml(repDesig)}</em></div>
                <div style="margin-top: 2px;">Date of Filing: ${escapeHtml(filingDate)}</div>
              </div>
              <div class="stamp-box">Official Rubber Stamp of Enterprise</div>
            </td>
            <td>
              <div style="font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #1e293b;">
                7.2 Road Development Authority Official Endorsement
              </div>
              <div style="margin-top: 6px; font-size: 7.5pt;">
                <div>Registry Authority: <strong>ICDP Project Secretariat</strong></div>
                <div style="margin-top: 2px;">Intake Status: <strong>VERIFIED &bull; ENTERED IN CENTRAL REGISTRY</strong></div>
                <div style="margin-top: 2px;">Verification Seal ID: <code>${escapeHtml(sub.ref)}</code></div>
              </div>
              <div class="stamp-box">RDA Official Secretariat Stamp &amp; Signature</div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Formal Form Footer -->
      <div class="form-footer">
        <span>RDA/ICDP/FORM-02 &bull; DEMOCRATIC SOCIALIST REPUBLIC OF SRI LANKA</span>
        <span>Reference: ${escapeHtml(sub.ref)}</span>
        <span>Official Database Record Printed on ${new Date().toLocaleDateString("en-GB")}</span>
      </div>
    </div>
  `;
}

/* ========================================================================= */
/* 2. CONSULTANT FORM (FORM 03)                                              */
/* ========================================================================= */
export function generateConsultantFormHtml(sub: any): string {
  const q = sub.questionnaireData || {};
  const orgName = sub.contractor || q.organizationName || "—";
  const contactPhone = q.contactNumber || "—";
  const officialEmail = q.email || "—";

  // Representatives
  const p1 = q.participant1 || {};
  const p1Name = p1.fullName || "—";
  const p1Desig = p1.designation || "Lead Consultant";
  const p1Mobile = p1.mobileNumber || contactPhone;
  const p1Email = p1.email || officialEmail;

  const p2 = q.participant2 || {};
  const hasP2 = Boolean(p2.fullName && p2.fullName.trim());

  // Specialties
  const specialties: string[] = q.areasOfSpecialty || [];
  const specialtyOther: string = q.specialtyOther || "";
  const affiliations: string = q.professionalAffiliations || "";

  // Discussion matters
  const matters: string[] = q.mattersForDiscussionList || [];

  // Declaration
  const declaration = q.declaration || {};
  const declarantName = declaration.declarantName || p1Name;
  const declarantDesig = declaration.declarantDesignation || p1Desig;

  const willAttend = q.willParticipate === "Yes" || sub.willParticipate === "Yes";
  const filingDate = formatPdfDate(sub.submittedAt || sub.createdAt);

  return `
    <div class="form-sheet">
      <!-- Formal Government Header -->
      <div class="header-block">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="vertical-align: middle;">
              <div class="gov-arm-title">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
              <h1 class="gov-title-main">Road Development Authority (RDA)</h1>
              <div class="gov-project">Inclusive Connectivity and Development Project (ICDP) &bull; Project Management Unit</div>
            </td>
            <td style="vertical-align: middle; text-align: right; width: 140px;">
              <div style="border: 2px solid #0b1f3a; padding: 4px 6px; text-align: center; background: #f8fafc;">
                <div style="font-size: 6.5pt; font-weight: 800; text-transform: uppercase; color: #475569;">Registry Intake</div>
                <div style="font-size: 11pt; font-weight: 900; font-family: monospace; color: #0b1f3a;">${escapeHtml(sub.ref || "CON-RECORD")}</div>
              </div>
            </td>
          </tr>
        </table>

        <div class="form-badge-bar">
          <span class="form-code">FORM 03 &bull; CONSULTANT REGISTRATION RECORD</span>
          <span class="form-desc">Central Directory of Engineering &amp; Technical Advisory Services</span>
        </div>
      </div>

      <!-- Filing Metadata Table -->
      <table class="official-meta-table">
        <tr>
          <td class="meta-title-cell">Registration Ref. No:</td>
          <td class="meta-val-cell" style="font-family: monospace; color: #0b1f3a;">${escapeHtml(sub.ref)}</td>
          <td class="meta-title-cell">Filing Date:</td>
          <td class="meta-val-cell">${escapeHtml(filingDate)}</td>
        </tr>
        <tr>
          <td class="meta-title-cell">Applicant Classification:</td>
          <td class="meta-val-cell"><strong>Consultancy Firm / Practice</strong></td>
          <td class="meta-title-cell">Intake Registry Status:</td>
          <td class="meta-val-cell" style="color: #15803d;"><strong>VERIFIED &bull; ENTERED</strong></td>
        </tr>
      </table>

      <!-- Section 1: Firm Identification -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 1: Consultancy Practice &amp; Firm Details</span>
          <span style="font-size: 6.5pt; opacity: 0.85;">Official Information</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">1.1 Practice / Firm / Consultant Name</td>
            <td class="value-cell full-value" colspan="3">${escapeHtml(orgName)}</td>
          </tr>
          <tr>
            <td class="label-cell">1.2 Primary Contact Telephone</td>
            <td class="value-cell" style="font-family: monospace; width: 28%;">${escapeHtml(contactPhone)}</td>
            <td class="label-cell">1.3 Official Communication Email</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(officialEmail)}</td>
          </tr>
        </table>
      </div>

      <!-- Section 2: Representatives -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 2: Nominated Representatives &amp; Key Contact Personnel</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">2.1 Lead Representative (Participant 1)</td>
            <td class="value-cell" style="width: 28%;"><strong>${escapeHtml(p1Name)}</strong></td>
            <td class="label-cell">2.2 Official Designation</td>
            <td class="value-cell"><em>${escapeHtml(p1Desig)}</em></td>
          </tr>
          <tr>
            <td class="label-cell">2.3 Direct Mobile Telephone</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(p1Mobile)}</td>
            <td class="label-cell">2.4 Representative Email</td>
            <td class="value-cell" style="font-family: monospace;">${escapeHtml(p1Email)}</td>
          </tr>
          ${
            hasP2
              ? `
                <tr>
                  <td class="label-cell" style="background:#f1f5f9;">2.5 Colleague Representative (Participant 2)</td>
                  <td class="value-cell" style="width: 28%;"><strong>${escapeHtml(p2.fullName || "—")}</strong></td>
                  <td class="label-cell" style="background:#f1f5f9;">2.6 Designation</td>
                  <td class="value-cell"><em>${escapeHtml(p2.designation || "—")}</em></td>
                </tr>
                <tr>
                  <td class="label-cell" style="background:#f1f5f9;">2.7 Colleague Mobile</td>
                  <td class="value-cell" style="font-family: monospace;">${escapeHtml(p2.mobileNumber || "—")}</td>
                  <td class="label-cell" style="background:#f1f5f9;">2.8 Colleague Email</td>
                  <td class="value-cell" style="font-family: monospace;">${escapeHtml(p2.email || "—")}</td>
                </tr>
              `
              : ""
          }
        </table>
      </div>

      <!-- Section 3: Workshop Participation Status -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 3: Technical Workshop Attendance (07 December 2026)</span>
        </div>
        <table class="form-table">
          <tr>
            <td class="label-cell">3.1 Attendance Confirmation</td>
            <td class="value-cell" colspan="3">
              <div class="checkbox-group">
                <span class="form-checkbox">
                  <span class="check-box-square ${willAttend ? "checked" : ""}">✓</span>
                  <span>YES &bull; CONFIRMED PARTICIPATION IN WORKSHOP</span>
                </span>
                <span class="form-checkbox">
                  <span class="check-box-square ${!willAttend ? "checked" : ""}">✓</span>
                  <span>NO &bull; NON-ATTENDEE (PROFILE REGISTRATION ONLY)</span>
                </span>
              </div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Section 4: Areas of Technical Specialty -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 4: Areas of Professional Expertise &amp; Specialization</span>
        </div>
        <div style="padding: 6px 8px;">
          <div style="font-size: 7pt; font-weight: 800; color: #475569; text-transform: uppercase; margin-bottom: 4px;">
            4.1 Declared Engineering &amp; Advisory Specialties:
          </div>
          <div>
            ${
              specialties.length > 0
                ? specialties
                    .map(
                      (s) =>
                        `<span style="display:inline-block; border:1px solid #cbd5e1; background:#f1f5f9; padding:2px 7px; border-radius:3px; margin:2px 4px 2px 0; font-size:7.5pt; font-weight:700;">[✓] ${escapeHtml(
                          s
                        )}</span>`
                    )
                    .join("")
                : `<span style="font-size: 7.5pt; font-weight: 700; color: #0f172a;">General Road and Highway Engineering Consultancy</span>`
            }
            ${
              specialtyOther
                ? `<span style="display:inline-block; border:1px solid #cbd5e1; background:#f8fafc; padding:2px 7px; border-radius:3px; font-size:7.5pt;">Other: ${escapeHtml(
                    specialtyOther
                  )}</span>`
                : ""
            }
          </div>

          ${
            affiliations
              ? `
                <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid #e2e8f0;">
                  <span style="font-size: 7pt; font-weight: 800; color: #475569; text-transform: uppercase;">
                    4.2 Professional Affiliations &amp; Chartered Accreditations:
                  </span>
                  <div style="font-size: 8pt; font-weight: 700; color: #0b1f3a; margin-top: 2px;">
                    ${escapeHtml(affiliations)}
                  </div>
                </div>
              `
              : ""
          }
        </div>
      </div>

      <!-- Section 5: Key Matters for Discussion -->
      ${
        matters.length > 0
          ? `
            <div class="form-section">
              <div class="form-section-head">
                <span>Section 5: Key Technical Matters for Workshop Discussion</span>
              </div>
              <div style="padding: 6px 10px;">
                <ol style="margin: 0; padding-left: 16px; font-size: 7.5pt;">
                  ${matters.map((m) => `<li style="margin-bottom: 2px; color: #1e293b;">${escapeHtml(m)}</li>`).join("")}
                </ol>
              </div>
            </div>
          `
          : ""
      }

      <!-- Statutory Declaration & Signatures -->
      <div class="form-section">
        <div class="form-section-head">
          <span>Section 6: Statutory Declaration &amp; Institutional Validation</span>
        </div>
        <div class="statutory-text">
          I/We hereby certify that all information furnished in this Form 03 Consultant Registration &amp; Expression of Interest is true and correct to the best of my knowledge, and submitted with the full authority of the named consultancy practice.
        </div>
        <table class="sign-table">
          <tr>
            <td>
              <div style="font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #1e293b;">
                6.1 Declarant on Behalf of Consultant
              </div>
              <div style="margin-top: 6px; font-size: 7.5pt;">
                <div>Authorized Signatory: <strong>${escapeHtml(declarantName)}</strong></div>
                <div style="margin-top: 2px;">Official Designation: <em>${escapeHtml(declarantDesig)}</em></div>
                <div style="margin-top: 2px;">Date of Filing: ${escapeHtml(filingDate)}</div>
              </div>
              <div class="stamp-box">Official Practice Rubber Stamp</div>
            </td>
            <td>
              <div style="font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #1e293b;">
                6.2 Road Development Authority Official Endorsement
              </div>
              <div style="margin-top: 6px; font-size: 7.5pt;">
                <div>Registry Authority: <strong>ICDP Project Secretariat</strong></div>
                <div style="margin-top: 2px;">Intake Status: <strong>VERIFIED &bull; ENTERED IN CENTRAL REGISTRY</strong></div>
                <div style="margin-top: 2px;">Verification Seal ID: <code>${escapeHtml(sub.ref)}</code></div>
              </div>
              <div class="stamp-box">RDA Official Secretariat Stamp &amp; Signature</div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Formal Form Footer -->
      <div class="form-footer">
        <span>RDA/ICDP/FORM-03 &bull; DEMOCRATIC SOCIALIST REPUBLIC OF SRI LANKA</span>
        <span>Reference: ${escapeHtml(sub.ref)}</span>
        <span>Official Database Record Printed on ${new Date().toLocaleDateString("en-GB")}</span>
      </div>
    </div>
  `;
}

/* ========================================================================= */
/* 3. MASTER ALL SUPPLIERS PDF BOOKLET                                       */
/* ========================================================================= */
export function generateAllSuppliersPdfHtml(suppliers: any[]): string {
  const totalCount = suppliers.length;
  const attendingCount = suppliers.filter(
    (s) => s.questionnaireData?.willParticipate === "Yes" || s.willParticipate === "Yes"
  ).length;

  const directoryRows = suppliers
    .map((s, idx) => {
      const q = s.questionnaireData || {};
      const sup = q.supplierDetails || {};
      const org = s.contractor || q.organizationName || sup.companyName || "—";
      const phone = q.contactNumber || sup.phone || "—";
      const email = q.email || sup.email || "—";
      const type = s.supplierType || q.supplierType || sup.supplierType || "Material";
      const loc = sup.locationAddress || q.locationAddress || sup.province || s.provincialOffice || "—";
      const will = q.willParticipate === "Yes" || s.willParticipate === "Yes";

      return `
        <tr style="background: ${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
          <td style="text-align: center; font-weight: bold; width: 25px;">${idx + 1}</td>
          <td style="font-family: monospace; font-weight: bold; color: #0b1f3a;">${escapeHtml(s.ref)}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(org)}</td>
          <td><strong>${escapeHtml(type)}</strong></td>
          <td style="font-family: monospace;">${escapeHtml(phone)}</td>
          <td style="font-family: monospace;">${escapeHtml(email)}</td>
          <td>${escapeHtml(loc)}</td>
          <td style="text-align: center; font-weight: bold; color: ${will ? "#15803d" : "#64748b"};">
            ${will ? "[✓] YES" : "[ ] NO"}
          </td>
        </tr>
      `;
    })
    .join("");

  const individualFormsHtml = suppliers
    .map((s) => generateSupplierFormHtml(s))
    .join('<div class="page-break"></div>');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Supplier Registry - Master PDF Dossier</title>
  <style>
    ${FORM_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; ALL SUPPLIERS OFFICIAL DOSSIER</strong>
      <span style="opacity: 0.85; font-size: 11px; margin-left: 14px;">Total Suppliers: ${totalCount} &bull; Attending: ${attendingCount}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save All as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>

  <!-- Master Cover & Index (Page 1) -->
  <div class="form-sheet">
    <div class="header-block">
      <div class="gov-arm-title">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
      <h1 class="gov-title-main">Road Development Authority (RDA)</h1>
      <div class="gov-project">Inclusive Connectivity and Development Project (ICDP) &bull; PMU Registry</div>
      <div class="form-badge-bar">
        <span class="form-code">MASTER SUPPLIER REGISTRY DOSSIER &bull; FORM 02</span>
        <span class="form-desc">Complete Compendium of Verified Suppliers</span>
      </div>
    </div>

    <table class="official-meta-table">
      <tr>
        <td class="meta-title-cell">Total Suppliers Registered:</td>
        <td class="meta-val-cell"><strong>${totalCount} Organizations</strong></td>
        <td class="meta-title-cell">Workshop Attendees:</td>
        <td class="meta-val-cell" style="color: #15803d;"><strong>${attendingCount} Confirmed</strong></td>
      </tr>
      <tr>
        <td class="meta-title-cell">Registry Compilation Date:</td>
        <td class="meta-val-cell">${new Date().toLocaleDateString("en-GB")}</td>
        <td class="meta-title-cell">Non-Attendees:</td>
        <td class="meta-val-cell">${totalCount - attendingCount} Entities</td>
      </tr>
    </table>

    <div class="form-section">
      <div class="form-section-head">
        <span>Executive Index Directory &bull; ${totalCount} Records</span>
      </div>
      <table class="grid-table" style="margin: 0;">
        <thead>
          <tr>
            <th style="width: 25px;">#</th>
            <th>Ref. No</th>
            <th>Organization Name</th>
            <th>Supplier Type</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Location</th>
            <th style="text-align: center;">Attend</th>
          </tr>
        </thead>
        <tbody>
          ${directoryRows}
        </tbody>
      </table>
    </div>

    <div class="form-footer">
      <span>RDA/ICDP &bull; MASTER SUPPLIER COMPENDIUM</span>
      <span>Index Directory</span>
      <span>Page 1 of Complete Dossier</span>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- All Individual Full Forms Sequential Pages -->
  ${individualFormsHtml}
</body>
</html>`;
}

/* ========================================================================= */
/* 4. MASTER ALL CONSULTANTS PDF BOOKLET                                     */
/* ========================================================================= */
export function generateAllConsultantsPdfHtml(consultants: any[]): string {
  const totalCount = consultants.length;
  const attendingCount = consultants.filter(
    (c) => c.questionnaireData?.willParticipate === "Yes" || c.willParticipate === "Yes"
  ).length;

  const directoryRows = consultants
    .map((c, idx) => {
      const q = c.questionnaireData || {};
      const org = c.contractor || q.organizationName || "—";
      const rep = q.participant1?.fullName || "—";
      const phone = q.contactNumber || q.participant1?.mobileNumber || "—";
      const email = q.email || q.participant1?.email || "—";
      const specs = (q.areasOfSpecialty || []).slice(0, 2).join("; ") || "General";
      const will = q.willParticipate === "Yes" || c.willParticipate === "Yes";

      return `
        <tr style="background: ${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
          <td style="text-align: center; font-weight: bold; width: 25px;">${idx + 1}</td>
          <td style="font-family: monospace; font-weight: bold; color: #0b1f3a;">${escapeHtml(c.ref)}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(org)}</td>
          <td>${escapeHtml(rep)}</td>
          <td style="font-family: monospace;">${escapeHtml(phone)}</td>
          <td style="font-family: monospace;">${escapeHtml(email)}</td>
          <td>${escapeHtml(specs)}</td>
          <td style="text-align: center; font-weight: bold; color: ${will ? "#15803d" : "#64748b"};">
            ${will ? "[✓] YES" : "[ ] NO"}
          </td>
        </tr>
      `;
    })
    .join("");

  const individualFormsHtml = consultants
    .map((c) => generateConsultantFormHtml(c))
    .join('<div class="page-break"></div>');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Consultant Registry - Master PDF Dossier</title>
  <style>
    ${FORM_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; ALL CONSULTANTS OFFICIAL DOSSIER</strong>
      <span style="opacity: 0.85; font-size: 11px; margin-left: 14px;">Total Consultants: ${totalCount} &bull; Attending: ${attendingCount}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save All as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>

  <!-- Master Cover & Index (Page 1) -->
  <div class="form-sheet">
    <div class="header-block">
      <div class="gov-arm-title">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
      <h1 class="gov-title-main">Road Development Authority (RDA)</h1>
      <div class="gov-project">Inclusive Connectivity and Development Project (ICDP) &bull; PMU Registry</div>
      <div class="form-badge-bar">
        <span class="form-code">MASTER CONSULTANT REGISTRY DOSSIER &bull; FORM 03</span>
        <span class="form-desc">Complete Compendium of Verified Consultants</span>
      </div>
    </div>

    <table class="official-meta-table">
      <tr>
        <td class="meta-title-cell">Total Consultants Registered:</td>
        <td class="meta-val-cell"><strong>${totalCount} Practices</strong></td>
        <td class="meta-title-cell">Workshop Attendees:</td>
        <td class="meta-val-cell" style="color: #15803d;"><strong>${attendingCount} Confirmed</strong></td>
      </tr>
      <tr>
        <td class="meta-title-cell">Registry Compilation Date:</td>
        <td class="meta-val-cell">${new Date().toLocaleDateString("en-GB")}</td>
        <td class="meta-title-cell">Non-Attendees:</td>
        <td class="meta-val-cell">${totalCount - attendingCount} Entities</td>
      </tr>
    </table>

    <div class="form-section">
      <div class="form-section-head">
        <span>Executive Index Directory &bull; ${totalCount} Records</span>
      </div>
      <table class="grid-table" style="margin: 0;">
        <thead>
          <tr>
            <th style="width: 25px;">#</th>
            <th>Ref. No</th>
            <th>Consultant / Firm Name</th>
            <th>Lead Representative</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Specialties</th>
            <th style="text-align: center;">Attend</th>
          </tr>
        </thead>
        <tbody>
          ${directoryRows}
        </tbody>
      </table>
    </div>

    <div class="form-footer">
      <span>RDA/ICDP &bull; MASTER CONSULTANT COMPENDIUM</span>
      <span>Index Directory</span>
      <span>Page 1 of Complete Dossier</span>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- All Individual Full Forms Sequential Pages -->
  ${individualFormsHtml}
</body>
</html>`;
}

/* ========================================================================= */
/* 5. STANDALONE SINGLE DOCUMENT WRAPPERS                                    */
/* ========================================================================= */
export function generateSingleSupplierPdfHtml(sub: any): string {
  const formHtml = generateSupplierFormHtml(sub);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Supplier Form - ${escapeHtml(sub.ref || "Record")}</title>
  <style>
    ${FORM_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; FORM 02 SUPPLIER REGISTRATION FORM</strong>
      <span style="opacity: 0.85; font-size: 11px; margin-left: 12px;">Ref: ${escapeHtml(sub.ref)} &bull; ${escapeHtml(sub.contractor || sub.questionnaireData?.organizationName || "")}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>
  ${formHtml}
</body>
</html>`;
}

export function generateSingleConsultantPdfHtml(sub: any): string {
  const formHtml = generateConsultantFormHtml(sub);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Consultant Form - ${escapeHtml(sub.ref || "Record")}</title>
  <style>
    ${FORM_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; FORM 03 CONSULTANT REGISTRATION FORM</strong>
      <span style="opacity: 0.85; font-size: 11px; margin-left: 12px;">Ref: ${escapeHtml(sub.ref)} &bull; ${escapeHtml(sub.contractor || sub.questionnaireData?.organizationName || "")}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>
  ${formHtml}
</body>
</html>`;
}

/* ========================================================================= */
/* 6. HELPER TO OPEN CLEAN BLOB WINDOW                                       */
/* ========================================================================= */
export function openPdfWindow(htmlContent: string, windowTitle = "RDA Document"): void {
  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank");
  if (!printWindow) {
    alert("Please allow pop-ups in your browser to view and download the official PDF document.");
    URL.revokeObjectURL(url);
    return;
  }
  // Free memory after window has loaded
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 15000);
}

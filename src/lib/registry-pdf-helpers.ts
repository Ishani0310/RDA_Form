/**
 * Registry PDF Form & Master Dossier Generators
 * For Road Development Authority (RDA) - Sri Lanka
 * Inclusive Connectivity and Development Project (ICDP)
 * 
 * Supports:
 * 1. Individual Supplier Official Form PDF
 * 2. Master All Suppliers Comprehensive PDF Booklet
 * 3. Individual Consultant Official Form PDF
 * 4. Master All Consultants Comprehensive PDF Booklet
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
/* CSS STYLES FOR HIGH-FIDELITY PRINTABLE FORMS & BOOKLETS                  */
/* ========================================================================= */
const BASE_PDF_CSS = `
  @page {
    size: A4 portrait;
    margin: 10mm 12mm 12mm 12mm;
  }
  * {
    box-sizing: border-box;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #0f172a;
    background: #f1f5f9;
    margin: 0;
    padding: 0;
    font-size: 8.5pt;
    line-height: 1.4;
  }
  .no-print {
    background: #0b1f3a;
    color: #ffffff;
    padding: 10px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: sticky;
    top: 0;
    z-index: 999;
    box-shadow: 0 2px 10px rgba(0,0,0,0.25);
  }
  .print-btn {
    background: #2563eb;
    color: #ffffff;
    border: none;
    padding: 8px 20px;
    border-radius: 6px;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background 0.15s ease;
  }
  .print-btn:hover {
    background: #1d4ed8;
  }
  .close-btn {
    background: rgba(255,255,255,0.15);
    color: #ffffff;
    border: 1px solid rgba(255,255,255,0.3);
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
  .doc-wrapper {
    max-width: 820px;
    margin: 20px auto;
    background: #ffffff;
    padding: 24px 28px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.08);
    border-radius: 4px;
  }
  .page-break {
    page-break-after: always;
    break-after: page;
  }
  .letterhead-table {
    width: 100%;
    border-bottom: 2px solid #0b1f3a;
    padding-bottom: 10px;
    margin-bottom: 12px;
  }
  .gov-sub {
    font-size: 7.5pt;
    font-weight: 700;
    color: #b45309;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .gov-main {
    font-size: 13pt;
    font-weight: 800;
    color: #0b1f3a;
    margin: 1px 0;
  }
  .doc-title {
    font-size: 10pt;
    font-weight: 800;
    color: #1e3a8a;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 8px 12px;
    margin-bottom: 14px;
  }
  .meta-label {
    font-size: 7pt;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
    letter-spacing: 0.04em;
  }
  .meta-value {
    font-size: 9pt;
    font-weight: 700;
    color: #0f172a;
    margin-top: 1px;
  }
  .ref-highlight {
    font-family: monospace;
    color: #1e3a8a;
    font-size: 9.5pt;
  }
  .section-box {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    margin-bottom: 12px;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .section-header {
    background: #0b1f3a;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 5px 10px;
  }
  .section-content {
    padding: 10px 12px;
  }
  .field-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px 16px;
  }
  .field-grid-3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px 12px;
  }
  .field-grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px 12px;
  }
  .field-item {
    min-width: 0;
  }
  .field-item.full-width {
    grid-column: 1 / -1;
  }
  .field-label {
    font-size: 7pt;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    margin-bottom: 1px;
  }
  .field-val {
    font-size: 8.5pt;
    font-weight: 600;
    color: #0f172a;
  }
  .badge-tag {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 7.5pt;
    font-weight: 600;
    background: #e2e8f0;
    color: #1e293b;
    margin: 2px 4px 2px 0;
    border: 1px solid #cbd5e1;
  }
  .badge-blue {
    background: #eff6ff;
    color: #1d4ed8;
    border-color: #bfdbfe;
  }
  .badge-purple {
    background: #faf5ff;
    color: #7e22ce;
    border-color: #e9d5ff;
  }
  .badge-green {
    background: #f0fdf4;
    color: #15803d;
    border-color: #bbf7d0;
  }
  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8pt;
    margin-top: 6px;
  }
  .data-table th {
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    text-align: left;
    font-weight: 700;
    color: #334155;
    font-size: 7.5pt;
    text-transform: uppercase;
  }
  .data-table td {
    border: 1px solid #cbd5e1;
    padding: 4px 8px;
  }
  .sign-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-top: 10px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .sign-box {
    border: 1px dashed #94a3b8;
    border-radius: 6px;
    padding: 8px 12px;
    background: #f8fafc;
    min-height: 80px;
  }
  .sign-title {
    font-size: 7pt;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  .footer-stamp {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    font-size: 7pt;
    color: #64748b;
  }
  @media print {
    .no-print {
      display: none !important;
    }
    body {
      background: #ffffff;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc-wrapper {
      box-shadow: none;
      padding: 0;
      margin: 0;
      max-width: 100%;
      border-radius: 0;
    }
  }
`;

/* ========================================================================= */
/* 1. SINGLE SUPPLIER FORM HTML GENERATOR                                    */
/* ========================================================================= */
export function generateSupplierFormHtml(sub: any): string {
  const q = sub.questionnaireData || {};
  const supDetails = q.supplierDetails || {};
  const orgName = sub.contractor || q.organizationName || supDetails.companyName || "—";
  const supType = sub.supplierType || q.supplierType || supDetails.supplierType || "Material";
  const contactPhone = q.contactNumber || supDetails.phone || supDetails.contactNumber || "—";
  const officialEmail = q.email || supDetails.email || "—";

  // Location details (Supplier Only)
  const locAddress = supDetails.locationAddress || q.locationAddress || q.officeAddress || "—";
  const province = supDetails.province || sub.provincialOffice || q.province || "—";
  const district = supDetails.district || q.district || "—";
  const coordinates = (supDetails.latitude || q.latitude) && (supDetails.longitude || q.longitude)
    ? `${supDetails.latitude || q.latitude}, ${supDetails.longitude || q.longitude}`
    : null;

  // Representative details
  const rep = q.participant1 || {};
  const repName = rep.fullName || rep.name || supDetails.repName || "—";
  const repDesig = rep.designation || supDetails.repDesignation || "Supplier Representative";
  const repMobile = rep.mobileNumber || rep.mobile || contactPhone;
  const repEmail = rep.email || officialEmail;

  // Capacity items
  const materials: string[] = supDetails.materialsSupplied || q.materialsSupplied || [];
  const materialsOther: string = supDetails.materialsOther || q.materialsOther || "";
  const supplyCapacities: Record<string, any> = supDetails.supplyCapacities || q.supplyCapacities || {};

  const labourCategories: string[] = supDetails.labourCategories || q.labourCategories || [];
  const labourDetails: Record<string, any> = supDetails.labourDetails || q.labourDetails || {};

  const equipmentList: any[] = supDetails.equipmentList || q.equipmentList || [];

  // Workshop Attendance
  const willAttend = q.willParticipate === "Yes" || sub.willParticipate === "Yes";
  const filingDate = formatPdfDate(sub.submittedAt || sub.createdAt);

  return `
    <div class="doc-wrapper">
      <!-- Letterhead -->
      <table class="letterhead-table">
        <tr>
          <td style="vertical-align: top;">
            <div class="gov-sub">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
            <div class="gov-main">Road Development Authority (RDA)</div>
            <div class="doc-title">Official Supplier Capacity Registration Record &bull; Form 02</div>
            <div style="font-size: 7.5pt; color: #64748b; margin-top: 2px;">
              Inclusive Connectivity and Development Project (ICDP) &bull; National Road Infrastructure Supplier Registry
            </div>
          </td>
        </tr>
      </table>

      <!-- Metadata Strip -->
      <div class="meta-grid">
        <div>
          <div class="meta-label">Filing Reference</div>
          <div class="meta-value ref-highlight">${escapeHtml(sub.ref || "SUP-RECORD")}</div>
        </div>
        <div>
          <div class="meta-label">Submission Date</div>
          <div class="meta-value">${escapeHtml(filingDate)}</div>
        </div>
        <div>
          <div class="meta-label">Supplier Type</div>
          <div class="meta-value">
            <span class="badge-tag badge-purple">${escapeHtml(supType)}</span>
          </div>
        </div>
        <div>
          <div class="meta-label">Workshop Attendance</div>
          <div class="meta-value">
            ${
              willAttend
                ? `<span class="badge-tag badge-green">Confirmed (Yes)</span>`
                : `<span class="badge-tag">Non-Attendee (No)</span>`
            }
          </div>
        </div>
      </div>

      <!-- Section 1: Organization & Physical Location -->
      <div class="section-box">
        <div class="section-header">1. Supplier Organization &amp; Operating Location Details</div>
        <div class="section-content">
          <div class="field-grid">
            <div>
              <div class="field-label">Organization / Enterprise Name</div>
              <div class="field-val" style="font-size: 9.5pt; color: #1e3a8a;">${escapeHtml(orgName)}</div>
            </div>
            <div>
              <div class="field-label">Primary Contact Phone Number</div>
              <div class="field-val font-mono">${escapeHtml(contactPhone)}</div>
            </div>
            <div>
              <div class="field-label">Official Email Address</div>
              <div class="field-val font-mono">${escapeHtml(officialEmail)}</div>
            </div>
            <div>
              <div class="field-label">Province &amp; District</div>
              <div class="field-val">${escapeHtml(province)} &bull; ${escapeHtml(district)}</div>
            </div>
            <div class="field-item full-width">
              <div class="field-label">Physical Plant / Quarry / Warehouse Location Address</div>
              <div class="field-val">${escapeHtml(locAddress)}</div>
            </div>
            ${
              coordinates
                ? `
                  <div class="field-item full-width">
                    <div class="field-label">GPS Geographical Coordinates</div>
                    <div class="field-val font-mono" style="color: #6d28d9;">📍 ${escapeHtml(coordinates)}</div>
                  </div>
                `
                : ""
            }
          </div>
        </div>
      </div>

      <!-- Section 2: Authorized Representative -->
      <div class="section-box">
        <div class="section-header">2. Authorized Supplier Representative / Contact Officer</div>
        <div class="section-content">
          <div class="field-grid-4">
            <div>
              <div class="field-label">Representative Name</div>
              <div class="field-val">${escapeHtml(repName)}</div>
            </div>
            <div>
              <div class="field-label">Official Designation</div>
              <div class="field-val">${escapeHtml(repDesig)}</div>
            </div>
            <div>
              <div class="field-label">Mobile Telephone</div>
              <div class="field-val font-mono">${escapeHtml(repMobile)}</div>
            </div>
            <div>
              <div class="field-label">Email Address</div>
              <div class="field-val font-mono">${escapeHtml(repEmail)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Section 3: Material / Production Capacity Details -->
      ${
        supType === "Material" || materials.length > 0
          ? `
            <div class="section-box">
              <div class="section-header">3. Materials Supplied &amp; Production Capacity</div>
              <div class="section-content">
                <div style="margin-bottom: 6px;">
                  <div class="field-label">Registered Material Categories</div>
                  <div>
                    ${materials.map((m) => `<span class="badge-tag badge-blue">${escapeHtml(m)}</span>`).join("")}
                    ${materialsOther ? `<span class="badge-tag badge-purple">Other: ${escapeHtml(materialsOther)}</span>` : ""}
                  </div>
                </div>

                ${
                  Object.keys(supplyCapacities).length > 0
                    ? `
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Material Description</th>
                            <th>Daily / Monthly Capacity</th>
                            <th>Unit of Measure</th>
                            <th>Supply / Extraction Location</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${Object.entries(supplyCapacities)
                            .map(
                              ([matKey, data]: any) => `
                              <tr>
                                <td style="font-weight: 700;">${escapeHtml(data.name || matKey)}</td>
                                <td style="font-family: monospace;">${escapeHtml(data.capacity || "—")}</td>
                                <td>${escapeHtml(data.unit || "—")}</td>
                                <td>${escapeHtml(data.location || locAddress)}</td>
                              </tr>
                            `
                            )
                            .join("")}
                        </tbody>
                      </table>
                    `
                    : ""
                }
              </div>
            </div>
          `
          : ""
      }

      <!-- Section 4: Labour Supply Capacity -->
      ${
        supType === "Labour" || labourCategories.length > 0
          ? `
            <div class="section-box">
              <div class="section-header">3. Labour Force Supply &amp; Trades Deployment Capacity</div>
              <div class="section-content">
                <div style="margin-bottom: 6px;">
                  <div class="field-label">Supplied Labour Categories</div>
                  <div>
                    ${labourCategories.map((c) => `<span class="badge-tag badge-blue">${escapeHtml(c)}</span>`).join("")}
                  </div>
                </div>

                ${
                  Object.keys(labourDetails).length > 0
                    ? `
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Available Workforce Count</th>
                            <th>Indicative Daily Rate (LKR)</th>
                            <th>Specialized Trades / Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${Object.entries(labourDetails)
                            .map(
                              ([catId, det]: any) => `
                              <tr>
                                <td style="font-weight: 700;">${escapeHtml(catId)}</td>
                                <td style="font-family: monospace;">${escapeHtml(det.count || "—")} workers</td>
                                <td style="font-family: monospace;">${escapeHtml(det.rate ? "LKR " + det.rate : "—")}</td>
                                <td>${escapeHtml(det.trades || "Standard deployment")}</td>
                              </tr>
                            `
                            )
                            .join("")}
                        </tbody>
                      </table>
                    `
                    : ""
                }
              </div>
            </div>
          `
          : ""
      }

      <!-- Section 5: Construction Machinery & Equipment -->
      ${
        equipmentList.length > 0
          ? `
            <div class="section-box">
              <div class="section-header">4. Construction Machinery &amp; Equipment Fleet</div>
              <div class="section-content">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width: 30px;">#</th>
                      <th>Equipment / Machinery Name</th>
                      <th>Capacity / Specification</th>
                      <th>Available City / Location Base</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${equipmentList
                      .map(
                        (eq: any, idx: number) => `
                        <tr>
                          <td style="font-weight: bold; text-align: center;">${idx + 1}</td>
                          <td style="font-weight: 700; color: #0b1f3a;">${escapeHtml(eq.name || "—")}</td>
                          <td style="font-family: monospace;">${escapeHtml(eq.capacity || "—")}</td>
                          <td>${escapeHtml(eq.availableCity || locAddress)}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </div>
          `
          : ""
      }

      <!-- Signatures & Official Validation Block -->
      <div class="sign-grid">
        <div class="sign-box">
          <div class="sign-title">Authorized Supplier Declaration</div>
          <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
            I hereby certify that all organization details, supply capacities, and production information declared above are genuine, accurate, and up-to-date.
          </div>
          <div style="margin-top: 14px; display: flex; justify-content: space-between; font-size: 8pt; font-weight: bold;">
            <span>Signature: _______________________</span>
            <span>Date: ${escapeHtml(filingDate)}</span>
          </div>
        </div>

        <div class="sign-box">
          <div class="sign-title">RDA Project Secretariat Endorsement</div>
          <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
            Intake verified and recorded in the central ICDP Supplier Registry for official workshop and procurement sourcing.
          </div>
          <div style="margin-top: 14px; display: flex; justify-content: space-between; font-size: 8pt; font-weight: bold;">
            <span>Officer Stamp &amp; Signature</span>
            <span>Status: Verified &bull; Active</span>
          </div>
        </div>
      </div>

      <!-- Footer Stamp -->
      <div class="footer-stamp">
        <span>RDA ICDP FORM 02 &bull; Official Government Record</span>
        <span>Reference: ${escapeHtml(sub.ref || "SUP-RECORD")}</span>
        <span>Generated: ${new Date().toLocaleString("en-GB")}</span>
      </div>
    </div>
  `;
}

/* ========================================================================= */
/* 2. MASTER ALL SUPPLIERS PDF BOOKLET HTML GENERATOR                        */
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
        <tr>
          <td style="text-align: center; font-weight: bold; width: 30px;">${idx + 1}</td>
          <td style="font-family: monospace; font-weight: bold; color: #1e3a8a;">${escapeHtml(s.ref)}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(org)}</td>
          <td><span class="badge-tag badge-purple">${escapeHtml(type)}</span></td>
          <td style="font-family: monospace;">${escapeHtml(phone)}</td>
          <td style="font-family: monospace;">${escapeHtml(email)}</td>
          <td>${escapeHtml(loc)}</td>
          <td style="text-align: center;">
            ${will ? `<span class="badge-tag badge-green">Yes</span>` : `<span class="badge-tag">No</span>`}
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
    ${BASE_PDF_CSS}
  </style>
</head>
<body>
  <!-- Non-printing Control Bar -->
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; ALL SUPPLIERS OFFICIAL DOSSIER</strong>
      <span style="opacity: 0.8; font-size: 11px; margin-left: 12px;">Total Suppliers: ${totalCount} &bull; Attending: ${attendingCount}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save All as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>

  <!-- Cover & Master Directory Table (Page 1) -->
  <div class="doc-wrapper">
    <table class="letterhead-table">
      <tr>
        <td style="vertical-align: top;">
          <div class="gov-sub">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
          <div class="gov-main">Road Development Authority (RDA)</div>
          <div class="doc-title">Master Supplier Directory &bull; Form 02 Comprehensive Dossier</div>
          <div style="font-size: 7.5pt; color: #64748b; margin-top: 2px;">
            Inclusive Connectivity and Development Project (ICDP) &bull; Complete Compendium of All Registered Suppliers
          </div>
        </td>
      </tr>
    </table>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Total Suppliers</div>
        <div class="meta-value">${totalCount} Organizations</div>
      </div>
      <div>
        <div class="meta-label">Workshop Attendance</div>
        <div class="meta-value" style="color: #15803d;">${attendingCount} Confirmed</div>
      </div>
      <div>
        <div class="meta-label">Non-Attendees</div>
        <div class="meta-value">${totalCount - attendingCount} Entities</div>
      </div>
      <div>
        <div class="meta-label">Compilation Date</div>
        <div class="meta-value">${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</div>
      </div>
    </div>

    <!-- Executive Directory Index -->
    <div style="margin-bottom: 8px;">
      <h3 style="font-size: 9pt; font-weight: 800; text-transform: uppercase; color: #0b1f3a; margin: 0 0 6px 0;">
        Master Supplier Index Directory (${totalCount} Records)
      </h3>
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Reference</th>
            <th>Organization Name</th>
            <th>Supplier Type</th>
            <th>Contact Phone</th>
            <th>Email</th>
            <th>Location</th>
            <th>Attend</th>
          </tr>
        </thead>
        <tbody>
          ${directoryRows}
        </tbody>
      </table>
    </div>

    <div class="footer-stamp">
      <span>RDA ICDP &bull; Master Supplier Compendium</span>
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
/* 3. SINGLE CONSULTANT FORM HTML GENERATOR                                  */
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
    <div class="doc-wrapper">
      <!-- Letterhead -->
      <table class="letterhead-table">
        <tr>
          <td style="vertical-align: top;">
            <div class="gov-sub">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
            <div class="gov-main">Road Development Authority (RDA)</div>
            <div class="doc-title">Official Consultant Registration &amp; EOI Record &bull; Form 03</div>
            <div style="font-size: 7.5pt; color: #64748b; margin-top: 2px;">
              Inclusive Connectivity and Development Project (ICDP) &bull; Central Directory of Engineering &amp; Technical Consultants
            </div>
          </td>
        </tr>
      </table>

      <!-- Metadata Strip -->
      <div class="meta-grid">
        <div>
          <div class="meta-label">Registration Reference</div>
          <div class="meta-value ref-highlight">${escapeHtml(sub.ref || "CON-RECORD")}</div>
        </div>
        <div>
          <div class="meta-label">Filing Date</div>
          <div class="meta-value">${escapeHtml(filingDate)}</div>
        </div>
        <div>
          <div class="meta-label">Category</div>
          <div class="meta-value">
            <span class="badge-tag badge-blue">Consultant (Form 03)</span>
          </div>
        </div>
        <div>
          <div class="meta-label">Workshop Attendance</div>
          <div class="meta-value">
            ${
              willAttend
                ? `<span class="badge-tag badge-green">Confirmed (Yes)</span>`
                : `<span class="badge-tag">Non-Attendee (No)</span>`
            }
          </div>
        </div>
      </div>

      <!-- Section 1: Consultancy Practice Details -->
      <div class="section-box">
        <div class="section-header">1. Consultancy Practice / Firm Details</div>
        <div class="section-content">
          <div class="field-grid">
            <div>
              <div class="field-label">Consultancy Practice / Firm / Consultant Name</div>
              <div class="field-val" style="font-size: 9.5pt; color: #1e3a8a;">${escapeHtml(orgName)}</div>
            </div>
            <div>
              <div class="field-label">Registration / Reference Code</div>
              <div class="field-val font-mono">${escapeHtml(sub.ref || "CON-RECORD")}</div>
            </div>
            <div>
              <div class="field-label">Official Contact Telephone</div>
              <div class="field-val font-mono">${escapeHtml(contactPhone)}</div>
            </div>
            <div>
              <div class="field-label">Official Communication Email</div>
              <div class="field-val font-mono">${escapeHtml(officialEmail)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Section 2: Nominated Representatives / Workshop Attendees -->
      <div class="section-box">
        <div class="section-header">2. Nominated Representatives &amp; Key Contact Persons</div>
        <div class="section-content">
          <div style="margin-bottom: ${hasP2 ? "10px" : "0"};">
            <div style="font-weight: 700; color: #1e3a8a; font-size: 8pt; margin-bottom: 4px; text-transform: uppercase;">
              Lead Representative &bull; Participant 1 (Required)
            </div>
            <div class="field-grid-4">
              <div>
                <div class="field-label">Full Name</div>
                <div class="field-val">${escapeHtml(p1Name)}</div>
              </div>
              <div>
                <div class="field-label">Designation</div>
                <div class="field-val">${escapeHtml(p1Desig)}</div>
              </div>
              <div>
                <div class="field-label">Mobile Phone</div>
                <div class="field-val font-mono">${escapeHtml(p1Mobile)}</div>
              </div>
              <div>
                <div class="field-label">Email Address</div>
                <div class="field-val font-mono">${escapeHtml(p1Email)}</div>
              </div>
            </div>
          </div>

          ${
            hasP2
              ? `
                <div style="padding-top: 8px; border-top: 1px dashed #cbd5e1;">
                  <div style="font-weight: 700; color: #475569; font-size: 8pt; margin-bottom: 4px; text-transform: uppercase;">
                    Colleague Representative &bull; Participant 2 (Optional)
                  </div>
                  <div class="field-grid-4">
                    <div>
                      <div class="field-label">Full Name</div>
                      <div class="field-val">${escapeHtml(p2.fullName || "—")}</div>
                    </div>
                    <div>
                      <div class="field-label">Designation</div>
                      <div class="field-val">${escapeHtml(p2.designation || "—")}</div>
                    </div>
                    <div>
                      <div class="field-label">Mobile Phone</div>
                      <div class="field-val font-mono">${escapeHtml(p2.mobileNumber || "—")}</div>
                    </div>
                    <div>
                      <div class="field-label">Email Address</div>
                      <div class="field-val font-mono">${escapeHtml(p2.email || "—")}</div>
                    </div>
                  </div>
                </div>
              `
              : ""
          }
        </div>
      </div>

      <!-- Section 3: Technical Specialties & Affiliations -->
      <div class="section-box">
        <div class="section-header">3. Areas of Professional Expertise &amp; Specialization</div>
        <div class="section-content">
          <div style="margin-bottom: 8px;">
            <div class="field-label">Areas of Technical Practice</div>
            <div>
              ${
                specialties.length > 0
                  ? specialties.map((s) => `<span class="badge-tag badge-blue">${escapeHtml(s)}</span>`).join("")
                  : `<span class="field-val">General Road and Bridge Consultancy</span>`
              }
              ${specialtyOther ? `<span class="badge-tag badge-purple">Other: ${escapeHtml(specialtyOther)}</span>` : ""}
            </div>
          </div>

          ${
            affiliations
              ? `
                <div style="padding-top: 6px; border-top: 1px solid #e2e8f0;">
                  <div class="field-label">Professional Affiliations &amp; Chartered Bodies</div>
                  <div class="field-val" style="color: #0f172a; font-weight: 700;">${escapeHtml(affiliations)}</div>
                </div>
              `
              : ""
          }
        </div>
      </div>

      <!-- Section 4: Agenda Topics & Matters for Discussion -->
      ${
        matters.length > 0
          ? `
            <div class="section-box">
              <div class="section-header">4. Key Priorities &amp; Matters for Workshop Discussion</div>
              <div class="section-content">
                <ol style="margin: 0; padding-left: 18px; font-size: 8.5pt;">
                  ${matters.map((m) => `<li style="margin-bottom: 4px; color: #1e293b;">${escapeHtml(m)}</li>`).join("")}
                </ol>
              </div>
            </div>
          `
          : ""
      }

      <!-- Signatures & Declaration Block -->
      <div class="sign-grid">
        <div class="sign-box">
          <div class="sign-title">Consultant Official Declaration</div>
          <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
            I confirm that the professional details, representative nominations, and expertise areas recorded above are accurate and submitted on behalf of the named practice.
          </div>
          <div style="margin-top: 10px; font-size: 8pt;">
            <div><strong>Declarant:</strong> ${escapeHtml(declarantName)} &bull; <em>${escapeHtml(declarantDesig)}</em></div>
            <div style="margin-top: 6px; display: flex; justify-content: space-between;">
              <span>Signature: _______________________</span>
              <span>Date: ${escapeHtml(filingDate)}</span>
            </div>
          </div>
        </div>

        <div class="sign-box">
          <div class="sign-title">RDA Project Secretariat Endorsement</div>
          <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
            Registration entered into the Central Consultant Registry under the Inclusive Connectivity and Development Project (ICDP).
          </div>
          <div style="margin-top: 14px; display: flex; justify-content: space-between; font-size: 8pt; font-weight: bold;">
            <span>Registry Officer Stamp</span>
            <span>Status: Active &bull; Verified</span>
          </div>
        </div>
      </div>

      <!-- Footer Stamp -->
      <div class="footer-stamp">
        <span>RDA ICDP FORM 03 &bull; Official Consultant Record</span>
        <span>Reference: ${escapeHtml(sub.ref || "CON-RECORD")}</span>
        <span>Generated: ${new Date().toLocaleString("en-GB")}</span>
      </div>
    </div>
  `;
}

/* ========================================================================= */
/* 4. MASTER ALL CONSULTANTS PDF BOOKLET HTML GENERATOR                      */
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
        <tr>
          <td style="text-align: center; font-weight: bold; width: 30px;">${idx + 1}</td>
          <td style="font-family: monospace; font-weight: bold; color: #1e3a8a;">${escapeHtml(c.ref)}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(org)}</td>
          <td>${escapeHtml(rep)}</td>
          <td style="font-family: monospace;">${escapeHtml(phone)}</td>
          <td style="font-family: monospace;">${escapeHtml(email)}</td>
          <td>${escapeHtml(specs)}</td>
          <td style="text-align: center;">
            ${will ? `<span class="badge-tag badge-green">Yes</span>` : `<span class="badge-tag">No</span>`}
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
    ${BASE_PDF_CSS}
  </style>
</head>
<body>
  <!-- Non-printing Control Bar -->
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; ALL CONSULTANTS OFFICIAL DOSSIER</strong>
      <span style="opacity: 0.8; font-size: 11px; margin-left: 12px;">Total Consultants: ${totalCount} &bull; Attending: ${attendingCount}</span>
    </div>
    <div>
      <button class="print-btn" onclick="window.print()">
        <span>🖨️ Download / Save All as PDF</span>
      </button>
      <button class="close-btn" onclick="window.close()">Close Window</button>
    </div>
  </div>

  <!-- Cover & Master Directory Table (Page 1) -->
  <div class="doc-wrapper">
    <table class="letterhead-table">
      <tr>
        <td style="vertical-align: top;">
          <div class="gov-sub">Democratic Socialist Republic of Sri Lanka &bull; Ministry of Transport and Highways</div>
          <div class="gov-main">Road Development Authority (RDA)</div>
          <div class="doc-title">Master Consultant Directory &bull; Form 03 Comprehensive Dossier</div>
          <div style="font-size: 7.5pt; color: #64748b; margin-top: 2px;">
            Inclusive Connectivity and Development Project (ICDP) &bull; Complete Compendium of All Registered Consultants
          </div>
        </td>
      </tr>
    </table>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Total Consultants</div>
        <div class="meta-value">${totalCount} Practices</div>
      </div>
      <div>
        <div class="meta-label">Workshop Attendance</div>
        <div class="meta-value" style="color: #15803d;">${attendingCount} Confirmed</div>
      </div>
      <div>
        <div class="meta-label">Non-Attendees</div>
        <div class="meta-value">${totalCount - attendingCount} Entities</div>
      </div>
      <div>
        <div class="meta-label">Compilation Date</div>
        <div class="meta-value">${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</div>
      </div>
    </div>

    <!-- Executive Directory Index -->
    <div style="margin-bottom: 8px;">
      <h3 style="font-size: 9pt; font-weight: 800; text-transform: uppercase; color: #0b1f3a; margin: 0 0 6px 0;">
        Master Consultant Index Directory (${totalCount} Records)
      </h3>
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Reference</th>
            <th>Consultant / Firm Name</th>
            <th>Lead Representative</th>
            <th>Contact Phone</th>
            <th>Email</th>
            <th>Primary Specialties</th>
            <th>Attend</th>
          </tr>
        </thead>
        <tbody>
          ${directoryRows}
        </tbody>
      </table>
    </div>

    <div class="footer-stamp">
      <span>RDA ICDP &bull; Master Consultant Compendium</span>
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
/* 5. SINGLE SUPPLIER COMPLETE DOCUMENT WRAPPER                              */
/* ========================================================================= */
export function generateSingleSupplierPdfHtml(sub: any): string {
  const formHtml = generateSupplierFormHtml(sub);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Supplier Form - ${escapeHtml(sub.ref || "Record")}</title>
  <style>
    ${BASE_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; FORM 02 SUPPLIER CAPACITY INTAKE</strong>
      <span style="opacity: 0.8; font-size: 11px; margin-left: 12px;">Ref: ${escapeHtml(sub.ref)} &bull; ${escapeHtml(sub.contractor || sub.questionnaireData?.organizationName || "")}</span>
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
/* 6. SINGLE CONSULTANT COMPLETE DOCUMENT WRAPPER                            */
/* ========================================================================= */
export function generateSingleConsultantPdfHtml(sub: any): string {
  const formHtml = generateConsultantFormHtml(sub);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RDA Official Consultant Form - ${escapeHtml(sub.ref || "Record")}</title>
  <style>
    ${BASE_PDF_CSS}
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">ROAD DEVELOPMENT AUTHORITY &bull; FORM 03 CONSULTANT REGISTRATION RECORD</strong>
      <span style="opacity: 0.8; font-size: 11px; margin-left: 12px;">Ref: ${escapeHtml(sub.ref)} &bull; ${escapeHtml(sub.contractor || sub.questionnaireData?.organizationName || "")}</span>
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
/* 7. HELPER TO OPEN CLEAN PRINT WINDOW                                      */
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

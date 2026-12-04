import { NextRequest, NextResponse } from "next/server";
import { getCurrentOfficerSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Contractor, IContractor } from "@/models/Contractor";
import { Submission } from "@/models/Submission";
import { DraftToken } from "@/models/DraftToken";
import { recordActivityLog } from "@/lib/audit";
import { deduplicateDraftSubmissions } from "@/lib/draft-service";
import { compareOrganizationNamesAsc, compareOrganizationNamesDesc } from "@/lib/sort-helpers";

// Whitelisted CIDA grades from gazetted standards
const VALID_CIDA_GRADES = [
  "CS1",
  "CS2",
  "C1",
  "C2",
  "C3",
  "C4",
  "C5",
  "C6",
  "C7",
  "C8",
  "C9",
  "Specialist",
  "Pending",
];

// 9 Administrative Provinces of Sri Lanka
const VALID_PROVINCES = [
  "Western Province",
  "Central Province",
  "Southern Province",
  "Northern Province",
  "Eastern Province",
  "North Western Province",
  "North Central Province",
  "Uva Province",
  "Sabaragamuwa Province",
];

// Valid contractor review statuses
const VALID_STATUSES = [
  "Draft",
  "Pending_Review",
  "Verified",
  "Action_Required",
  "Suspended",
];

/**
 * GET /api/contractors
 * Query the centralized contractor registry with search, multi-factor filtering, and pagination.
 * 
 * RBAC: Accessible to any authenticated RDA Officer.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getCurrentOfficerSession();

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Official RDA officer authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    // 1. Sanitize and validate pagination parameters
    const pageParam = parseInt(searchParams.get("page") || "1", 10);
    const limitParam = parseInt(searchParams.get("limit") || "10", 10);
    const isAll = searchParams.get("all") === "true";
    const page = Math.max(1, isNaN(pageParam) ? 1 : pageParam);
    const limit = isAll ? 5000 : Math.min(100, Math.max(1, isNaN(limitParam) ? 10 : limitParam));
    const skip = isAll ? 0 : (page - 1) * limit;

    // 2. Sanitize and validate filter parameters
    const search = (searchParams.get("search") || "").trim();
    const province = searchParams.get("province") || "";
    const grade = searchParams.get("grade") || "";
    const status = searchParams.get("status") || "";
    const attendance = searchParams.get("attendance") || "";
    const category = searchParams.get("category") || "";
    const sortBy = (searchParams.get("sort") || "name_asc").trim().toLowerCase();

    // 3. Connect to Database
    await connectToDatabase();
    await deduplicateDraftSubmissions().catch(() => {});

    // Auto-heal: Ensure all active non-demo submissions (Submitted or Draft) have an associated Contractor record
    try {
      const activeSubs = await Submission.find({
        status: { $in: ["Submitted", "Under_Review", "Verified", "Draft"] },
        formId: { $nin: ["RDA-SUPPLIER-Q", "RDA-CONSULTANT-Q"] },
        formSlug: { $nin: ["supplier", "consultant", "consultor", "form3"] },
        submissionReference: { $not: /^Consultant-/i },
        "questionnaireData.participantCategory": { $ne: "Consultant" },
        isDemoRecord: false,
      })
        .select("_id contractor status submissionReference provincialOffice questionnaireData createdAt updatedAt")
        .lean();

      for (const s of activeSubs as any[]) {
        if (!s.contractor) continue;
        const exists = await Contractor.exists({ _id: s.contractor });
        if (!exists) {
          const q = (s.questionnaireData || {}) as Record<string, any>;
          const isDraftSub = s.status === "Draft";
          const reg = q.ictadRegistrationNumber || (isDraftSub ? `DFT-${Date.now().toString().slice(-6)}` : (s.submissionReference ? `REG-${s.submissionReference.slice(-6)}` : `REG-${Date.now().toString().slice(-6)}`));
          const name = q.organizationName || q.supplierDetails?.companyName || (isDraftSub ? "Incomplete Draft" : "Registered Stakeholder");
          await Contractor.create({
            _id: s.contractor,
            registrationNumber: reg,
            businessName: name,
            status: isDraftSub ? "Draft" : "Pending_Review",
            cidaGrade: q.cidaGrade || "Pending",
            primarySpeciality: q.participantCategory === "Supplier" ? "Supplier" : (q.willParticipate === "No" ? "Non-Attendee" : (q.areasOfSpecialty?.[0] || "Civil Construction")),
            province: (s.provincialOffice || "Western Province") as any,
            district: q.supplierDetails?.district || "",
            contactOfficer: {
              name: q.participant1?.fullName || "Authorized Representative",
              phone: q.participant1?.mobileNumber || q.contactNumber || "",
              email: q.participant1?.email || q.email || "",
            },
            createdAt: s.createdAt || new Date(),
            updatedAt: s.updatedAt || new Date(),
            isDemoRecord: false,
          }).catch(() => {});
        }
      }
    } catch {}

    // 4. Build Filter Query with Strict Whitelist
    const query: Record<string, unknown> = {};

    // Exclude records originating from Form 2 (RDA-SUPPLIER-Q) AND Form 3 (RDA-CONSULTANT-Q)
    // Form 3 belongs strictly in Consultant Registry (/consultants) and Data Submissions (/submissions)
    const nonContractorSubs = await Submission.find({
      $or: [
        { formId: "RDA-SUPPLIER-Q" },
        { formSlug: "supplier" },
        { formId: "RDA-CONSULTANT-Q" },
        { formSlug: "consultant" },
        { formSlug: "consultor" },
        { formSlug: "form3" },
        { submissionReference: { $regex: /^Consultant-/i } },
        { "questionnaireData.participantCategory": "Consultant" },
      ],
    })
      .select("contractor")
      .lean();

    const excludedContractorIds = nonContractorSubs.map((s) => s.contractor).filter(Boolean);

    // Only contractors who have an active submission/draft are valid in the registry
    const allValidContractorIds = await Submission.distinct("contractor");
    const validCIds = allValidContractorIds.filter(Boolean);

    // Clean up any legacy orphaned contractor records where the submission/draft was deleted in the past
    try {
      if (validCIds.length > 0) {
        await Contractor.deleteMany({
          _id: { $nin: validCIds },
          isDemoRecord: false,
        }).catch(() => {});
      }
    } catch {}

    const allowedContractorIds = validCIds.filter(
      (id) => !excludedContractorIds.some((ex) => ex.toString() === id.toString())
    );

    query._id = { $in: allowedContractorIds };

    if (province && VALID_PROVINCES.includes(province)) {
      query.province = province;
    }

    if (grade && VALID_CIDA_GRADES.includes(grade)) {
      query.cidaGrade = grade;
    }

    if (status && VALID_STATUSES.includes(status)) {
      query.status = status;
    }

    if (attendance === "No") {
      const nonAttendeeSubs = await Submission.find({
        "questionnaireData.willParticipate": "No",
      })
        .select("contractor")
        .lean();
      const nonAttIds = nonAttendeeSubs.map((s) => s.contractor).filter(Boolean);
      query.$or = [
        { primarySpeciality: "Non-Attendee" },
        { _id: { $in: nonAttIds } },
      ];
    } else if (attendance === "Yes") {
      const nonAttendeeSubs = await Submission.find({
        "questionnaireData.willParticipate": "No",
      })
        .select("contractor")
        .lean();
      const nonAttIds = nonAttendeeSubs.map((s) => s.contractor).filter(Boolean);
      query.primarySpeciality = { $ne: "Non-Attendee" };
      if (nonAttIds.length > 0) {
        query._id = { $nin: nonAttIds };
      }
    }

    if (category) {
      if (category === "Non-Attendee") {
        const nonAttendeeSubs = await Submission.find({
          "questionnaireData.willParticipate": "No",
        })
          .select("contractor")
          .lean();
        const nonAttIds = nonAttendeeSubs.map((s) => s.contractor).filter(Boolean);
        query.$or = [
          { primarySpeciality: "Non-Attendee" },
          { _id: { $in: nonAttIds } },
        ];
      } else if (category === "Government Officer") {
        const govSubs = await Submission.find({
          "questionnaireData.participantCategory": "Government Officer",
        })
          .select("contractor")
          .lean();
        const govIds = govSubs.map((s) => s.contractor).filter(Boolean);
        query.$or = [
          { primarySpeciality: "Government Stakeholder" },
          { _id: { $in: govIds } },
        ];
      } else if (category === "Supplier") {
        const supSubs = await Submission.find({
          "questionnaireData.participantCategory": "Supplier",
        })
          .select("contractor")
          .lean();
        const supIds = supSubs.map((s) => s.contractor).filter(Boolean);
        query._id = { $in: supIds };
      } else if (category === "Consultant") {
        const consSubs = await Submission.find({
          $or: [
            { "questionnaireData.participantCategory": "Consultant" },
            { formId: "RDA-CONSULTANT-Q" },
            { formSlug: "consultant" },
            { formSlug: "consultor" },
            { submissionReference: { $regex: /^Consultant-/i } },
          ],
        })
          .select("contractor")
          .lean();
        const consIds = consSubs.map((s) => s.contractor).filter(Boolean);
        query.$or = [
          { primarySpeciality: { $regex: /consult/i } },
          { _id: { $in: consIds } },
        ];
      } else if (category === "Contractor") {
        const conSubs = await Submission.find({
          "questionnaireData.participantCategory": "Contractor",
        })
          .select("contractor")
          .lean();
        const conIds = conSubs.map((s) => s.contractor).filter(Boolean);
        query.$or = [
          { _id: { $in: conIds } },
          { cidaGrade: { $in: VALID_CIDA_GRADES.filter((g) => g !== "Pending") } },
        ];
      }
    }

    // Deep multi-field search across Contractor and Questionnaire submission fields
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = { $regex: escapedSearch, $options: "i" };

      // Also search inside linked submission data
      const matchedSubmissionContractors = await Submission.find({
        $or: [
          { submissionReference: searchRegex },
          { trackingNumber: searchRegex },
          { provincialOffice: searchRegex },
          { "questionnaireData.organizationName": searchRegex },
          { "questionnaireData.supplierDetails.companyName": searchRegex },
          { "questionnaireData.ictadRegistrationNumber": searchRegex },
          { "questionnaireData.contactNumber": searchRegex },
          { "questionnaireData.email": searchRegex },
          { "questionnaireData.province": searchRegex },
          { "questionnaireData.district": searchRegex },
          { "questionnaireData.officeAddress": searchRegex },
          { "questionnaireData.participant1.fullName": searchRegex },
          { "questionnaireData.participant1.mobileNumber": searchRegex },
          { "questionnaireData.participant1.email": searchRegex },
          { "questionnaireData.participant1.designation": searchRegex },
          { "questionnaireData.participant2.fullName": searchRegex },
          { "questionnaireData.participant2.mobileNumber": searchRegex },
          { "questionnaireData.participant2.designation": searchRegex },
          { "questionnaireData.supplierDetails.locationAddress": searchRegex },
          { "questionnaireData.supplierDetails.materialsSupplied": searchRegex },
          { "questionnaireData.supplierDetails.businessRegNumber": searchRegex },
          { "questionnaireData.areasOfSpecialty": searchRegex },
          { "questionnaireData.cidaGrade": searchRegex },
        ],
      })
        .select("contractor")
        .lean();

      const matchedContractorIds = matchedSubmissionContractors
        .map((s) => s.contractor)
        .filter(Boolean);

      const searchOr = [
        { businessName: searchRegex },
        { "contactOfficer.phone": searchRegex },
        { "contactOfficer.email": searchRegex },
        { "contactOfficer.name": searchRegex },
        { "contactOfficer.designation": searchRegex },
        { registrationNumber: searchRegex },
        { businessRegistrationNumber: searchRegex },
        { province: searchRegex },
        { district: searchRegex },
        { address: searchRegex },
        { cidaGrade: searchRegex },
        { primarySpeciality: searchRegex },
        { secondarySpecialities: searchRegex },
        { status: searchRegex },
        ...(matchedContractorIds.length > 0 ? [{ _id: { $in: matchedContractorIds } }] : []),
      ];

      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    // 5. Execute Count & Paginated Fetch
    const totalCount = await Contractor.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limit) || 1;

    const contractors = await Contractor.find(query)
      .select("-__v")
      .sort({ createdAt: -1 })
      .lean();

    const contractorIds = contractors.map((c) => c._id);
    const submissions = await Submission.find({ contractor: { $in: contractorIds } })
      .select("contractor status questionnaireData")
      .lean();

    const subMap = new Map<string, any>();
    const subStatusMap = new Map<string, string>();
    for (const s of submissions) {
      if (s.contractor) {
        subMap.set(s.contractor.toString(), s.questionnaireData || {});
        if (s.status) {
          subStatusMap.set(s.contractor.toString(), s.status);
        }
      }
    }

    const formattedContractors = contractors.map((c) => {
      const q = subMap.get(c._id.toString()) || {};
      const submissionStatus = subStatusMap.get(c._id.toString()) || (c.status === "Draft" ? "Draft" : "Submitted");
      const willParticipateRaw =
        q.willParticipate ||
        ((c.metadata as any)?.willParticipate as string) ||
        (c.primarySpeciality === "Non-Attendee" ? "No" : "Yes");

      const participantCategory =
        q.participantCategory ||
        (willParticipateRaw === "No"
          ? "Non-Attendee"
          : c.primarySpeciality === "Non-Attendee"
          ? "Non-Attendee"
          : c.primarySpeciality === "Government Stakeholder"
          ? "Government Officer"
          : "");

      return {
        id: c._id.toString(),
        registrationNumber: q.ictadRegistrationNumber || c.registrationNumber,
        businessName: q.organizationName || c.businessName,
        businessRegistrationNumber:
          c.businessRegistrationNumber &&
          c.businessRegistrationNumber !== "PENDING-BR" &&
          c.businessRegistrationNumber !== "N/A"
            ? c.businessRegistrationNumber
            : "",
        cidaGrade: q.cidaGrade || c.cidaGrade || "",
        primarySpeciality: c.primarySpeciality || "",
        province:
          q.supplierDetails?.province ||
          (c.province && c.province !== "Western Province" ? c.province : ""),
        district:
          q.supplierDetails?.district ||
          (c.district && c.district !== "Unassigned" && c.district !== "Unassigned District"
            ? c.district
            : ""),
        contactOfficer: {
          name:
            q.participant1?.fullName ||
            (c.contactOfficer?.name &&
            c.contactOfficer.name !== "Authorized Representative" &&
            c.contactOfficer.name !== "Not Designated"
              ? c.contactOfficer.name
              : ""),
          designation:
            q.participant1?.designation ||
            (c.contactOfficer?.designation &&
            c.contactOfficer.designation !== "Authorized Officer" &&
            c.contactOfficer.designation !== "Authorized Representative"
              ? c.contactOfficer.designation
              : ""),
          phone:
            q.contactNumber ||
            q.participant1?.mobileNumber ||
            (c.contactOfficer?.phone &&
            c.contactOfficer.phone !== "+94 11 000 0000" &&
            c.contactOfficer.phone !== "N/A"
              ? c.contactOfficer.phone
              : ""),
          email:
            q.email ||
            q.participant1?.email ||
            q.participant1?.emailAddress ||
            (c.contactOfficer?.email &&
            c.contactOfficer.email !== "contact@contractor.lk" &&
            c.contactOfficer.email !== "contact@rda.gov.lk" &&
            c.contactOfficer.email !== "N/A"
              ? c.contactOfficer.email
              : ""),
        },
        willParticipate: willParticipateRaw === "No" ? "No" : "Yes",
        participantCategory,
        questionnaireData: q,
        status: c.status,
        submissionStatus,
        isDemoRecord: c.isDemoRecord,
        createdAt: c.createdAt ? c.createdAt.toISOString() : null,
        updatedAt: c.updatedAt ? c.updatedAt.toISOString() : null,
      };
    });

    if (sortBy !== "latest") {
      formattedContractors.sort((a, b) =>
        sortBy === "name_desc"
          ? compareOrganizationNamesDesc(
              a.businessName,
              b.businessName,
              a.registrationNumber,
              b.registrationNumber
            )
          : compareOrganizationNamesAsc(
              a.businessName,
              b.businessName,
              a.registrationNumber,
              b.registrationNumber
            )
      );
    }

    const paginatedContractors = formattedContractors.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paginatedContractors,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages,
      },
      filtersApplied: {
        search: search || null,
        province: query.province || null,
        grade: query.cidaGrade || null,
        status: query.status || null,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to query contractor registry.";
    return NextResponse.json(
      { success: false, message: "Internal registry service error. Please try again later." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/contractors
 * Delete a contractor record from the registry and cascade delete any associated submissions/drafts.
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getCurrentOfficerSession();

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Official RDA officer authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const id = body.id || searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Contractor ID is required for deletion." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const contractor = await Contractor.findById(id);
    if (!contractor) {
      return NextResponse.json(
        { success: false, message: "Contractor record not found in the national registry." },
        { status: 404 }
      );
    }

    const regNo = contractor.registrationNumber;

    // Cascade delete all submissions, draft tokens, and contractor record
    await Promise.all([
      Submission.deleteMany({ contractor: id }),
      DraftToken.deleteMany({ contractor: id }),
      Contractor.deleteOne({ _id: id }),
      regNo ? Submission.deleteMany({ submissionReference: regNo }) : Promise.resolve(),
      regNo ? Contractor.deleteMany({ registrationNumber: regNo }) : Promise.resolve(),
    ]);

    await recordActivityLog({
      action: "CONTRACTOR_DELETED",
      session,
      targetType: "Contractor",
      targetId: id.toString(),
      description: `Contractor ${contractor.businessName} (${regNo}) was permanently deleted from registry by ${session.fullName || "RDA Officer"}.`,
      metadata: { registrationNumber: regNo, businessName: contractor.businessName },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Contractor "${contractor.businessName}" was permanently deleted from the registry.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete contractor record.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

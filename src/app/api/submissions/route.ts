import { NextRequest, NextResponse } from "next/server";
import { getCurrentOfficerSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Submission } from "@/models/Submission";
import { Contractor } from "@/models/Contractor";
import { DraftToken } from "@/models/DraftToken";
import { QRToken } from "@/models/QRToken";
import { generateResumeToken, hashResumeToken, deduplicateDraftSubmissions } from "@/lib/draft-service";
import { recordActivityLog } from "@/lib/audit";
import { compareOrganizationNamesAsc, compareOrganizationNamesDesc } from "@/lib/sort-helpers";
import "@/models/User";

/**
 * GET /api/submissions
 * Review console for incoming contractor questionnaire submissions and filings.
 * Supports filtering by Category, Workshop Attendance, Status, Province, and Global Search.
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
    const search = (searchParams.get("search") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const province = (searchParams.get("province") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const attendance = (searchParams.get("attendance") || "").trim();
    const viewStatus = (searchParams.get("viewStatus") || "").trim().toLowerCase();
    const ref = (searchParams.get("ref") || "").trim();
    const formFilter = (searchParams.get("formFilter") || searchParams.get("formId") || searchParams.get("form") || "").trim();
    const startDateParam = (searchParams.get("startDate") || "").trim();
    const endDateParam = (searchParams.get("endDate") || "").trim();
    const cidaGrade = (searchParams.get("cidaGrade") || "").trim();
    const includeDrafts = searchParams.get("includeDrafts") === "true";
    const sortBy = (searchParams.get("sort") || "name_asc").trim().toLowerCase();
    const sinceParam = (searchParams.get("since") || "").trim();

    const pageParam = parseInt(searchParams.get("page") || "1", 10);
    const limitParam = parseInt(searchParams.get("limit") || "10", 10);
    const page = Math.max(1, isNaN(pageParam) ? 1 : pageParam);
    const limit = Math.min(5000, Math.max(1, isNaN(limitParam) ? 10 : limitParam));
    const skip = (page - 1) * limit;

    await connectToDatabase();

    // Prevent duplicate draft records & clean up demo records
    try {
      await deduplicateDraftSubmissions().catch(() => { });
      await Promise.all([
        Submission.deleteMany({ isDemoRecord: true }),
        Contractor.deleteMany({ isDemoRecord: true }),
      ]).catch(() => { });
    } catch { }

    const completedSubmissions = await Submission.find({
      status: { $in: ["Submitted", "Under_Review", "Verified", "Action_Required", "Rejected"] },
    })
      .select("questionnaireData.email questionnaireData.participant1.email")
      .lean();

    const submittedEmails = new Set<string>();
    for (const sub of completedSubmissions) {
      const q = (sub as any).questionnaireData || {};
      const e1 = q.email?.trim().toLowerCase();
      const e2 = q.participant1?.email?.trim().toLowerCase();
      if (e1 && e1 !== "contact@rda.gov.lk") submittedEmails.add(e1);
      if (e2 && e2 !== "contact@rda.gov.lk") submittedEmails.add(e2);
    }

    if (submittedEmails.size > 0) {
      const emailList = Array.from(submittedEmails);
      await Submission.deleteMany({
        status: "Draft",
        submissionReference: { $not: /^(?:RDA-ICDP-|Supplier-|Consultant-)/ },
        $or: [
          { "questionnaireData.email": { $in: emailList } },
          { "questionnaireData.participant1.email": { $in: emailList } },
        ],
      }).catch(() => { });
    }

    // Prevent duplicate draft records: If multiple drafts exist for the same company name, retain only the newest draft
    try {
      const allDrafts = await Submission.find({ status: "Draft", submissionReference: { $not: /^(?:RDA-ICDP-|Supplier-|Consultant-)/ } })
        .select("_id contractor questionnaireData.organizationName questionnaireData.supplierDetails.companyName createdAt")
        .sort({ createdAt: -1 })
        .lean();

      const seenOrgs = new Set<string>();
      const dupDraftSubIds: any[] = [];
      const dupContractorIds: any[] = [];

      for (const d of allDrafts) {
        const org = (
          (d as any).questionnaireData?.organizationName ||
          (d as any).questionnaireData?.supplierDetails?.companyName ||
          ""
        ).trim().toLowerCase();

        if (org && org !== "new registration draft") {
          if (seenOrgs.has(org)) {
            dupDraftSubIds.push(d._id);
            if ((d as any).contractor) dupContractorIds.push((d as any).contractor);
          } else {
            seenOrgs.add(org);
          }
        }
      }

      if (dupDraftSubIds.length > 0) {
        await Promise.all([
          Submission.deleteMany({ _id: { $in: dupDraftSubIds } }),
          DraftToken.deleteMany({ submission: { $in: dupDraftSubIds } }),
          Contractor.deleteMany({ _id: { $in: dupContractorIds }, status: "Draft" }),
        ]).catch(() => { });
      }
    } catch {
      // Background draft cleanup guard
    }

    const baseConditions: Record<string, unknown>[] = [
      // Always exclude demo records from real queries and counts
      { isDemoRecord: { $ne: true } },
    ];
    const extraConditions: Record<string, unknown>[] = [];

    const excludeForm = searchParams.get("excludeForm");
    if (excludeForm === "supplier") {
      // Keep Form 1 (RDA-ICDP-*) records even if category is Supplier; exclude only genuine Form 2 (Supplier- / non-Form-1 RDA-SUPPLIER-Q)
      baseConditions.push({
        $nor: [
          { submissionReference: /^Supplier-/i },
          { formId: "RDA-SUPPLIER-Q", submissionReference: { $not: /^RDA-ICDP-/i } },
        ],
      });
    }

    // Specific Form Filter
    if (formFilter && formFilter !== "ALL") {
      if (formFilter === "supplier" || formFilter === "RDA-SUPPLIER-Q") {
        baseConditions.push({
          $or: [
            { formId: "RDA-SUPPLIER-Q" },
            { formSlug: "supplier" },
            { formSlug: "form2" },
            { "questionnaireData.participantCategory": "Supplier" },
            { category: "Supplier" },
            { submissionReference: { $regex: /^Supplier-/i } },
          ],
        });
      } else if (formFilter === "consultant" || formFilter === "RDA-CONSULTANT-Q") {
        baseConditions.push({
          $or: [
            { formId: "RDA-CONSULTANT-Q" },
            { formSlug: "consultant" },
            { formSlug: "consultor" },
            { formSlug: "form3" },
            { "questionnaireData.participantCategory": "Consultant" },
            { category: "Consultant" },
            { submissionReference: { $regex: /^Consultant-/i } },
          ],
        });
      } else if (formFilter === "contractor" || formFilter === "RDA-ICDP-CONTRACTOR-Q") {
        baseConditions.push({
          formId: { $nin: ["RDA-SUPPLIER-Q", "RDA-CONSULTANT-Q"] },
          submissionReference: { $not: /^(?:Supplier-|Consultant-)/i },
        });
      } else {
        baseConditions.push({ formId: formFilter });
      }
    }

    // Provincial Director / Engineer scoping
    if (session.role === "PROVINCIAL_DIRECTOR") {
      baseConditions.push({ provincialOffice: session.assignedProvince });
    } else if (province && province !== "All Provincial Offices") {
      baseConditions.push({ provincialOffice: province });
    }

    // Direct reference match - if specific ref is requested, bypass category/status restrictions so it is always found
    if (ref) {
      baseConditions.push({ submissionReference: ref });
    } else {
      // Category filter (Contractor, Supplier, Government Officer, Consultant)
      if (category && category !== "All Categories") {
        if (category === "Consultant") {
          baseConditions.push({
            $or: [
              { "questionnaireData.participantCategory": "Consultant" },
              { category: "Consultant" },
              { formId: "RDA-CONSULTANT-Q" },
              { formSlug: "consultant" },
              { submissionReference: { $regex: /^Consultant-/i } },
            ],
          });
        } else {
          baseConditions.push({ "questionnaireData.participantCategory": category });
        }
      }

      // Workshop Attendance filter (Yes, No)
      if (attendance && attendance !== "All Attendance") {
        baseConditions.push({ "questionnaireData.willParticipate": attendance });
      }

      // Review / Viewed Status filter (unseen, seen)
      if (viewStatus === "unseen") {
        extraConditions.push({ $or: [{ isViewed: false }, { isViewed: { $exists: false } }] });
      } else if (viewStatus === "seen") {
        extraConditions.push({ isViewed: true });
      }

      // Status filter
      if (status && status !== "All Statuses") {
        const lower = status.toLowerCase();
        if (lower === "edit_requested") {
          extraConditions.push({ editRequested: true });
        } else if (lower === "submitted") {
          extraConditions.push({
            status: { $in: ["Submitted", "Under_Review", "Verified", "Action_Required", "Rejected"] },
            submissionReference: { $not: /^DFT-/ },
          });
        } else if (lower === "draft") {
          extraConditions.push({ status: "Draft" });
        } else if (lower === "under_review") {
          extraConditions.push({ status: "Under_Review" });
        } else if (lower === "approved" || lower === "verified") {
          extraConditions.push({ status: "Verified" });
        } else if (lower === "rejected" || lower === "action_required") {
          extraConditions.push({ status: { $in: ["Rejected", "Action_Required"] } });
        } else {
          extraConditions.push({ status });
        }
      } else {
        // By default, exclude unsubmitted internal draft references from general listings
        // unless includeDrafts=true is explicitly requested for master exports & registries
        if (!includeDrafts) {
          baseConditions.push({ submissionReference: { $not: /^DFT-/ } });
        }
      }

      // CIDA Grade filter
      if (cidaGrade && cidaGrade !== "All Grades" && !cidaGrade.startsWith("All Grades")) {
        baseConditions.push({ "questionnaireData.cidaGrade": cidaGrade });
      }

      // Date Range Filter (Filter on createdAt or submittedAt)
      if (startDateParam || endDateParam) {
        const dateFilter: Record<string, unknown> = {};
        if (startDateParam) {
          const sDate = new Date(startDateParam);
          if (!isNaN(sDate.getTime())) {
            sDate.setHours(0, 0, 0, 0);
            dateFilter.$gte = sDate;
          }
        }
        if (endDateParam) {
          const eDate = new Date(endDateParam);
          if (!isNaN(eDate.getTime())) {
            eDate.setHours(23, 59, 59, 999);
            dateFilter.$lte = eDate;
          }
        }
        if (Object.keys(dateFilter).length > 0) {
          baseConditions.push({ createdAt: dateFilter });
        }
      }

      if (sinceParam) {
        const sinceDate = new Date(sinceParam);
        if (!isNaN(sinceDate.getTime())) {
          baseConditions.push({
            $or: [
              { submittedAt: { $gte: sinceDate } },
              { updatedAt: { $gte: sinceDate } },
              { createdAt: { $gte: sinceDate } },
            ],
          });
        }
      }
    }

    // Deep Search Across Any Field Details (Organization, Contacts, Representatives, Address, Grades, Specialties, Materials, Notes, Reference)
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = { $regex: escaped, $options: "i" };

      const matchingContractors = await Contractor.find({
        $or: [
          { businessName: searchRegex },
          { registrationNumber: searchRegex },
          { businessRegistrationNumber: searchRegex },
          { "contactOfficer.phone": searchRegex },
          { "contactOfficer.email": searchRegex },
          { "contactOfficer.name": searchRegex },
          { "contactOfficer.designation": searchRegex },
          { cidaGrade: searchRegex },
          { primarySpeciality: searchRegex },
          { province: searchRegex },
          { district: searchRegex },
          { address: searchRegex },
        ],
      })
        .select("_id")
        .lean();

      const matchingContractorIds = matchingContractors.map((c) => c._id);

      baseConditions.push({
        $or: [
          // Identifiers & Status
          { submissionReference: searchRegex },
          { trackingNumber: searchRegex },
          { provincialOffice: searchRegex },
          { status: searchRegex },
          { category: searchRegex },
          { formId: searchRegex },
          { formSlug: searchRegex },

          // Organization & Identification
          { "questionnaireData.organizationName": searchRegex },
          { "questionnaireData.supplierDetails.companyName": searchRegex },
          { "questionnaireData.ictadRegistrationNumber": searchRegex },
          { "questionnaireData.contactNumber": searchRegex },
          { "questionnaireData.email": searchRegex },
          { "questionnaireData.participantCategory": searchRegex },
          { "questionnaireData.willParticipate": searchRegex },

          // Location & Geography
          { "questionnaireData.province": searchRegex },
          { "questionnaireData.district": searchRegex },
          { "questionnaireData.officeAddress": searchRegex },
          { "questionnaireData.supplierDetails.locationAddress": searchRegex },
          { "questionnaireData.supplierDetails.province": searchRegex },
          { "questionnaireData.supplierDetails.district": searchRegex },

          // Representative 1 Details
          { "questionnaireData.participant1.fullName": searchRegex },
          { "questionnaireData.participant1.mobileNumber": searchRegex },
          { "questionnaireData.participant1.email": searchRegex },
          { "questionnaireData.participant1.designation": searchRegex },

          // Representative 2 Details
          { "questionnaireData.participant2.fullName": searchRegex },
          { "questionnaireData.participant2.mobileNumber": searchRegex },
          { "questionnaireData.participant2.email": searchRegex },
          { "questionnaireData.participant2.designation": searchRegex },

          // Supplier Specific Fields
          { "questionnaireData.supplierDetails.businessRegNumber": searchRegex },
          { "questionnaireData.supplierDetails.supplierType": searchRegex },
          { "questionnaireData.supplierDetails.materialsSupplied": searchRegex },
          { "questionnaireData.supplierDetails.materialsOther": searchRegex },

          // CIDA, Specialties & Experience
          { "questionnaireData.cidaGrade": searchRegex },
          { "questionnaireData.areasOfSpecialty": searchRegex },
          { "questionnaireData.specialtyOther": searchRegex },
          { "questionnaireData.generalExperience": searchRegex },
          { "questionnaireData.mattersForDiscussion": searchRegex },
          { "questionnaireData.mattersForDiscussionList": searchRegex },

          ...(matchingContractorIds.length > 0 ? [{ contractor: { $in: matchingContractorIds } }] : []),
        ],
      });
    }

    const buildAndQuery = (conditions: Record<string, unknown>[]) =>
      conditions.length === 1 ? conditions[0] : conditions.length > 1 ? { $and: conditions } : {};

    const baseQueryNoStatus = buildAndQuery(baseConditions);
    const query = buildAndQuery([...baseConditions, ...extraConditions]);

    const [totalCount, allCount, submittedCount, draftCount, unseenCount, seenCount] = await Promise.all([
      Submission.countDocuments(query),
      Submission.countDocuments(baseQueryNoStatus),
      Submission.countDocuments(
        buildAndQuery([
          ...baseConditions,
          {
            status: { $in: ["Submitted", "Under_Review", "Verified", "Action_Required", "Rejected"] },
            submissionReference: { $not: /^DFT-/ },
          },
        ])
      ),
      Submission.countDocuments(
        buildAndQuery([
          ...baseConditions,
          { status: "Draft" },
        ])
      ),
      Submission.countDocuments(
        buildAndQuery([
          ...baseConditions,
          { $or: [{ isViewed: false }, { isViewed: { $exists: false } }] },
        ])
      ),
      Submission.countDocuments(
        buildAndQuery([
          ...baseConditions,
          { isViewed: true },
        ])
      ),
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    const allMatchingSubmissions = await Submission.find(query)
      .populate("contractor", "businessName registrationNumber cidaGrade province contactOfficer")
      .populate("reviewedBy", "fullName designation")
      .sort({ updatedAt: -1, submittedAt: -1, createdAt: -1 })
      .lean();

    const resolveOrgName = (s: any): string =>
      s.contractor?.businessName ||
      s.questionnaireData?.organizationName ||
      s.questionnaireData?.supplierDetails?.companyName ||
      "";

    const getActivityTimestamp = (s: any): number => {
      const tSub = s.submittedAt ? new Date(s.submittedAt).getTime() : 0;
      const tUpd = s.updatedAt ? new Date(s.updatedAt).getTime() : 0;
      const tCre = s.createdAt ? new Date(s.createdAt).getTime() : 0;
      return Math.max(isNaN(tSub) ? 0 : tSub, isNaN(tUpd) ? 0 : tUpd, isNaN(tCre) ? 0 : tCre);
    };

    if (sortBy === "latest") {
      allMatchingSubmissions.sort((a: any, b: any) => getActivityTimestamp(b) - getActivityTimestamp(a));
    } else {
      allMatchingSubmissions.sort((a: any, b: any) =>
        sortBy === "name_desc"
          ? compareOrganizationNamesDesc(
            resolveOrgName(a),
            resolveOrgName(b),
            a.submissionReference,
            b.submissionReference
          )
          : compareOrganizationNamesAsc(
            resolveOrgName(a),
            resolveOrgName(b),
            a.submissionReference,
            b.submissionReference
          )
      );
    }

    const submissions = allMatchingSubmissions.slice(skip, skip + limit);

    const formatColomboDateTime = (d?: Date | string | null): string | null => {
      if (!d) return null;
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return null;
      return dt.toLocaleString("en-GB", {
        timeZone: "Asia/Colombo",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    };

    const formatted = submissions.map((s: any) => {
      const isDraft = s.status === "Draft";
      const createdDate = s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-GB") : "—";
      const updatedDate = s.updatedAt ? new Date(s.updatedAt).toLocaleDateString("en-GB") : createdDate;
      const finalSubmissionDate = !isDraft
        ? s.submittedAt
          ? new Date(s.submittedAt).toLocaleDateString("en-GB")
          : s.createdAt
            ? new Date(s.createdAt).toLocaleDateString("en-GB")
            : "Submitted"
        : null;

      const createdAtTime = formatColomboDateTime(s.createdAt) || "—";
      const updatedAtTime = formatColomboDateTime(s.updatedAt || s.createdAt) || createdAtTime;
      const submittedAtTime = !isDraft
        ? formatColomboDateTime(s.submittedAt || s.createdAt) || "Submitted"
        : null;

      return {
        id: s._id.toString(),
        ref: s.submissionReference,
        contractor:
          s.contractor?.businessName ||
          s.questionnaireData?.organizationName ||
          s.questionnaireData?.supplierDetails?.companyName ||
          "Unknown Entity",
        regNo: s.contractor?.registrationNumber || "N/A",
        grade: s.contractor?.cidaGrade || "Pending",
        submissionType: s.submissionType || "Annual_Capacity_Declaration",
        provincialOffice: s.provincialOffice,
        status: s.status,
        category:
          s.questionnaireData?.participantCategory ||
          (s.formSlug === "supplier" || s.formId === "RDA-SUPPLIER-Q"
            ? "Supplier"
            : s.formSlug === "consultant" || s.formSlug === "consultor" || s.formId === "RDA-CONSULTANT-Q" || s.submissionReference?.startsWith("Consultant-")
              ? "Consultant"
              : s.contractor?.primarySpeciality ? "Contractor" : "General"),
        isViewed: Boolean(s.isViewed),
        viewedAt: s.viewedAt ? new Date(s.viewedAt).toLocaleDateString("en-GB") : null,
        viewedByName: s.viewedByName || null,
        schemaVersion: s.schemaVersion,
        formId: s.formId || "RDA-ICDP-CONTRACTOR-Q",
        formSlug: s.formSlug || "contractor",
        supplierType: s.questionnaireData?.supplierType || null,
        questionnaireId: s.questionnaireId?.toString(),
        questionnaireVersion: s.questionnaireVersion || s.schemaVersion,
        questionnaireData: s.questionnaireData || null,
        contactPerson:
          s.questionnaireData?.participant1?.fullName ||
          s.contractor?.contactOfficer?.name ||
          "",
        contactPhone:
          s.questionnaireData?.contactNumber ||
          s.questionnaireData?.participant1?.mobileNumber ||
          s.contractor?.contactOfficer?.phone ||
          "",
        contactEmail:
          s.questionnaireData?.email ||
          s.questionnaireData?.participant1?.email ||
          s.questionnaireData?.supplierDetails?.officialEmail ||
          s.contractor?.contactOfficer?.email ||
          "",
        willParticipate: s.questionnaireData?.willParticipate || "",
        createdAt: createdDate,
        updatedAt: updatedDate,
        submittedAt: finalSubmissionDate,
        createdAtTime,
        updatedAtTime,
        submittedAtTime,
        createdAtIso: s.createdAt ? new Date(s.createdAt).toISOString() : null,
        updatedAtIso: (s.updatedAt || s.createdAt) ? new Date(s.updatedAt || s.createdAt).toISOString() : null,
        submittedAtIso: !isDraft && (s.submittedAt || s.createdAt) ? new Date(s.submittedAt || s.createdAt).toISOString() : null,
        reviewedBy: s.reviewedBy?.fullName || "Awaiting Review",
        reviewNotes: s.reviewNotes || null,
        editRequested: Boolean(s.editRequested),
        editRequestReason: s.editRequestReason || null,
        editRequestedAt: s.editRequestedAt ? new Date(s.editRequestedAt).toLocaleDateString("en-GB") : null,
      };
    });

    const editRequestedCount = await Submission.countDocuments(
      buildAndQuery([...baseConditions, { editRequested: true }])
    );

    return NextResponse.json({
      success: true,
      data: formatted,
      counts: {
        all: allCount,
        submitted: submittedCount,
        draft: draftCount,
        unseen: unseenCount,
        seen: seenCount,
        editRequested: editRequestedCount,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to query contractor submissions.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

/**
 * PATCH /api/submissions
 * Updates submission review/view status (e.g. mark as seen / unseen / checked).
 * Accessible to authenticated RDA officers.
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getCurrentOfficerSession();

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Official RDA officer authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { id, ref, isViewed } = body;

    if (!id && !ref) {
      return NextResponse.json(
        { success: false, message: "Submission ID or Reference is required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const query: Record<string, unknown> = id ? { _id: id } : { submissionReference: ref };
    const submission = await Submission.findOne(query);

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission record not found." },
        { status: 404 }
      );
    }

    if (typeof isViewed === "boolean") {
      submission.isViewed = isViewed;
      if (isViewed) {
        submission.viewedAt = new Date();
        submission.viewedByName = session.fullName || "RDA Officer";
      } else {
        submission.viewedAt = undefined;
        submission.viewedByName = undefined;
      }
    }

    await submission.save();

    return NextResponse.json({
      success: true,
      data: {
        id: submission._id.toString(),
        ref: submission.submissionReference,
        isViewed: submission.isViewed,
        viewedAt: submission.viewedAt ? new Date(submission.viewedAt).toLocaleDateString("en-GB") : null,
        viewedByName: submission.viewedByName || null,
      },
      message: submission.isViewed ? "Submission marked as seen." : "Submission marked as unseen.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update submission view status.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

/**
 * PUT /api/submissions
 * Updates an existing submission record and its questionnaire data.
 * Accessible to authenticated RDA officers.
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getCurrentOfficerSession();

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Official RDA officer authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { id, ref, updates } = body;

    if (!id && !ref) {
      return NextResponse.json(
        { success: false, message: "Submission ID or Reference is required to update." },
        { status: 400 }
      );
    }

    if (!updates || typeof updates !== "object") {
      return NextResponse.json(
        { success: false, message: "Valid update payload is required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const query: Record<string, unknown> = id ? { _id: id } : { submissionReference: ref };
    const submission = await Submission.findOne(query);

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission record not found." },
        { status: 404 }
      );
    }

    // Update submission level attributes
    if (updates.status) submission.status = updates.status;
    if (updates.provincialOffice) submission.provincialOffice = updates.provincialOffice;
    if (updates.reviewNotes !== undefined) submission.reviewNotes = updates.reviewNotes;

    // When an administrator sets/reverts status to "Draft", activate/un-revoke a valid DraftToken
    // so the contractor who submitted the form can edit their registration again seamlessly.
    if (updates.status === "Draft") {
      submission.editRequested = false;
      submission.editRequestReason = undefined;
      submission.editRequestedAt = undefined;

      const plainToken = generateResumeToken();
      const tokenHash = hashResumeToken(plainToken);
      const draftTokenDoc = await DraftToken.findOne({ submission: submission._id });
      if (draftTokenDoc) {
        draftTokenDoc.tokenHash = tokenHash;
        draftTokenDoc.isRevoked = false;
        draftTokenDoc.revokedAt = undefined;
        draftTokenDoc.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await draftTokenDoc.save();
      } else {
        await DraftToken.create({
          tokenHash,
          contractor: submission.contractor,
          submission: submission._id,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          isRevoked: false,
        });
      }
    }

    // Merge questionnaireData payload
    const currentQData = (submission.questionnaireData as Record<string, any>) || {};
    const updatedQData: Record<string, any> = {
      ...currentQData,
      ...(updates.questionnaireData || {}),
    };

    // Sync high-level quick-edit fields into questionnaireData
    if (updates.organizationName) updatedQData.organizationName = updates.organizationName;
    if (updates.contactNumber) updatedQData.contactNumber = updates.contactNumber;
    if (updates.email) updatedQData.email = updates.email;
    if (updates.willParticipate) updatedQData.willParticipate = updates.willParticipate;
    if (updates.participantCategory) updatedQData.participantCategory = updates.participantCategory;
    if (updates.participant1) updatedQData.participant1 = updates.participant1;
    if (updates.participant2) updatedQData.participant2 = updates.participant2;
    if (updates.supplierDetails) updatedQData.supplierDetails = updates.supplierDetails;
    if (updates.ictadRegistrationNumber !== undefined) updatedQData.ictadRegistrationNumber = updates.ictadRegistrationNumber;
    if (updates.cidaGrade !== undefined) updatedQData.cidaGrade = updates.cidaGrade;
    if (updates.generalExperience !== undefined) updatedQData.generalExperience = updates.generalExperience;
    if (updates.hasRdaOrIcdpExperience !== undefined) updatedQData.hasRdaOrIcdpExperience = updates.hasRdaOrIcdpExperience;
    if (updates.rdaIcdpExperienceType !== undefined) updatedQData.rdaIcdpExperienceType = updates.rdaIcdpExperienceType;
    if (updates.forecastedCapacity2027 !== undefined) updatedQData.forecastedCapacity2027 = updates.forecastedCapacity2027;
    if (updates.forecastedRuralRoadKmPerYear !== undefined) updatedQData.forecastedRuralRoadKmPerYear = updates.forecastedRuralRoadKmPerYear;
    if (updates.forecastedNationalProvincialKmPerYear !== undefined) updatedQData.forecastedNationalProvincialKmPerYear = updates.forecastedNationalProvincialKmPerYear;
    if (updates.preferableDistricts !== undefined) updatedQData.preferableDistricts = updates.preferableDistricts;
    if (updates.mattersForDiscussion !== undefined) updatedQData.mattersForDiscussion = updates.mattersForDiscussion;

    submission.questionnaireData = updatedQData;
    submission.updatedAt = new Date();
    await submission.save();

    // Synchronize Contractor document
    if (submission.contractor) {
      const contractor = await Contractor.findById(submission.contractor);
      if (contractor) {
        const newOrgName =
          (updatedQData.participantCategory === "Supplier" && updatedQData.supplierDetails?.companyName)
            ? updatedQData.supplierDetails.companyName
            : (updates.organizationName || updatedQData.organizationName);

        if (newOrgName) {
          contractor.businessName = newOrgName;
        }

        if (updatedQData.participantCategory === "Supplier") {
          if (updatedQData.supplierDetails?.province) {
            contractor.province = updatedQData.supplierDetails.province as any;
          }
          if (updatedQData.supplierDetails?.district) {
            contractor.district = updatedQData.supplierDetails.district;
          }
          if (updatedQData.supplierDetails?.materialsSupplied?.length) {
            contractor.primarySpeciality = updatedQData.supplierDetails.materialsSupplied.join(", ");
          } else if (updatedQData.supplierType) {
            contractor.primarySpeciality = `${updatedQData.supplierType} Supplier`;
          }
        } else if (updatedQData.participantCategory === "Consultant") {
          if (Array.isArray(updatedQData.areasOfSpecialty) && updatedQData.areasOfSpecialty.length > 0) {
            contractor.primarySpeciality = updatedQData.areasOfSpecialty.join(", ");
          }
        } else {
          if (updatedQData.ictadRegistrationNumber) {
            contractor.registrationNumber = updatedQData.ictadRegistrationNumber;
          }
          if (updatedQData.cidaGrade) {
            contractor.cidaGrade = updatedQData.cidaGrade;
          }
          if (submission.provincialOffice) {
            contractor.province = submission.provincialOffice as any;
          }
        }
        if (updatedQData.contactNumber || updatedQData.email || updatedQData.participant1) {
          contractor.contactOfficer = {
            name: updatedQData.participant1?.fullName || contractor.contactOfficer?.name || "",
            designation: updatedQData.participant1?.designation || contractor.contactOfficer?.designation || "",
            phone: updatedQData.contactNumber || updatedQData.participant1?.mobileNumber || contractor.contactOfficer?.phone || "",
            email: updatedQData.email || updatedQData.participant1?.email || contractor.contactOfficer?.email || "",
          };
        }
        await contractor.save();
      }
    }

    // Record audit activity log
    await recordActivityLog({
      action: "SUBMISSION_UPDATED",
      session,
      targetType: "Submission",
      targetId: submission._id.toString(),
      description: `Submission ${submission.submissionReference} was edited and updated by ${session.fullName || "RDA Officer"}.`,
      metadata: {
        reference: submission.submissionReference,
        status: submission.status,
      },
    }).catch(() => { });

    return NextResponse.json({
      success: true,
      message: `Submission ${submission.submissionReference} updated successfully.`,
      data: {
        id: submission._id.toString(),
        ref: submission.submissionReference,
        status: submission.status,
        provincialOffice: submission.provincialOffice,
        questionnaireData: submission.questionnaireData,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update submission data.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

/**
 * DELETE /api/submissions
 * Permanently deletes a submission record and its associated draft tokens.
 * Only authenticated RDA officers can delete records.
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
    const ref = body.ref || searchParams.get("ref");

    if (!id && !ref) {
      return NextResponse.json(
        { success: false, message: "Submission ID or Reference is required for deletion." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const query: Record<string, unknown> = id ? { _id: id } : { submissionReference: ref };
    const submission = await Submission.findOne(query);

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission record not found." },
        { status: 404 }
      );
    }

    const submissionId = submission._id;
    const subRef = submission.submissionReference;
    const contractorId = submission.contractor;
    const qData = ((submission.questionnaireData || {}) as Record<string, any>);
    const ictadReg = qData.ictadRegistrationNumber?.trim();
    const subEmail = (qData.email || qData.participant1?.email || "").trim().toLowerCase();
    const subOrgName = (qData.organizationName || qData.supplierDetails?.companyName || "").trim();

    // 1. Identify all Contractor records linked to this submission
    const contractorQuery: Record<string, unknown>[] = [];
    if (contractorId) {
      contractorQuery.push({ _id: contractorId });
    }
    if (subRef) {
      contractorQuery.push({ registrationNumber: subRef });
    }
    if (ictadReg) {
      contractorQuery.push({ registrationNumber: ictadReg });
    }
    if (subEmail && subEmail !== "contact@rda.gov.lk") {
      contractorQuery.push({ "contactOfficer.email": subEmail });
    }
    if (subOrgName) {
      contractorQuery.push({ businessName: subOrgName });
    }

    const linkedContractors = contractorQuery.length > 0
      ? await Contractor.find({ $or: contractorQuery }).select("_id registrationNumber").lean()
      : [];

    const contractorIdsToDelete: any[] = linkedContractors.map((c) => c._id);
    if (contractorId && !contractorIdsToDelete.some((cid) => cid.toString() === contractorId.toString())) {
      contractorIdsToDelete.push(contractorId);
    }

    // 2. Remove associated DraftToken and QRToken documents
    await Promise.all([
      DraftToken.deleteMany({
        $or: [
          { submission: submissionId },
          ...(contractorIdsToDelete.length > 0 ? [{ contractor: { $in: contractorIdsToDelete } }] : []),
        ],
      }),
      QRToken.deleteMany({
        $or: [
          { submission: submissionId },
          ...(contractorIdsToDelete.length > 0 ? [{ contractor: { $in: contractorIdsToDelete } }] : []),
        ],
      }),
    ]).catch(() => { });

    // 3. Delete submission permanently
    await Submission.deleteOne({ _id: submissionId });

    // 4. Automatically delete from Contractor Registry (Contractor collection)
    for (const cId of contractorIdsToDelete) {
      const remainingSubs = await Submission.countDocuments({
        _id: { $ne: submissionId },
        contractor: cId,
      });
      if (remainingSubs === 0) {
        await Contractor.deleteOne({ _id: cId }).catch(() => { });
      }
    }

    // Also clean up by registrationNumber if no other submissions use it
    if (subRef) {
      const remainingWithRef = await Submission.countDocuments({
        _id: { $ne: submissionId },
        submissionReference: subRef,
      });
      if (remainingWithRef === 0) {
        await Contractor.deleteMany({ registrationNumber: subRef }).catch(() => { });
      }
    }

    if (ictadReg) {
      const remainingWithIctad = await Submission.countDocuments({
        _id: { $ne: submissionId },
        "questionnaireData.ictadRegistrationNumber": ictadReg,
      });
      if (remainingWithIctad === 0) {
        await Contractor.deleteMany({ registrationNumber: ictadReg }).catch(() => { });
      }
    }

    // Record audit activity log
    await recordActivityLog({
      action: "SUBMISSION_DELETED",
      session,
      targetType: "Submission",
      targetId: submissionId.toString(),
      description: `Submission ${subRef} was permanently deleted by ${session.fullName || "RDA Officer"}.`,
      metadata: { reference: subRef },
    }).catch(() => { });

    return NextResponse.json({
      success: true,
      message: `Submission ${subRef} was permanently deleted.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete submission record.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

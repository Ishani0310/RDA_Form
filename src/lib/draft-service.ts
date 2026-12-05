import crypto from "crypto";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { Contractor, IContractor } from "@/models/Contractor";
import { Submission, ISubmission } from "@/models/Submission";
import { DraftToken, IDraftToken } from "@/models/DraftToken";
import { Questionnaire } from "@/models/Questionnaire";
import { DEFAULT_QUESTIONNAIRE_CODE } from "@/lib/questionnaire-seed";
import { recordActivityLog } from "@/lib/audit";
import { createNotification } from "./notification-service";

import {
  normalizeQuestionnaireData,
  validateQuestionnaireSubmission,
} from "./questionnaire-validator";

const DRAFT_TOKEN_EXPIRATION_DAYS = 30;

export interface DraftPayload {
  registrationNumber?: string;
  businessName?: string;
  businessRegistrationNumber?: string;
  cidaGrade?: string;
  primarySpeciality?: string;
  province?: string;
  district?: string;
  formId?: string;
  formSlug?: string;
  contactOfficer?: {
    name?: string;
    designation?: string;
    phone?: string;
    email?: string;
  };
  questionnaireData?: Record<string, unknown>;
}

export function generateResumeToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashResumeToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

export function isValidTokenFormat(token: string): boolean {
  return typeof token === "string" && /^[a-f0-9]{64}$/i.test(token.trim());
}

function getFormScopeFilter(
  formId?: string,
  formSlug?: string,
  category?: string
): Record<string, unknown> | null {
  const fid = String(formId || "").trim().toUpperCase();
  const slug = String(formSlug || "").trim().toLowerCase();
  if (fid === "RDA-SUPPLIER-Q" || slug === "supplier") {
    return { $or: [{ formId: "RDA-SUPPLIER-Q" }, { formSlug: "supplier" }] };
  }
  if (
    fid === "RDA-CONSULTANT-Q" ||
    slug === "consultant" ||
    slug === "consultor" ||
    slug === "form3" ||
    slug === "form-3" ||
    category === "Consultant"
  ) {
    return {
      $or: [
        { formId: "RDA-CONSULTANT-Q" },
        { formSlug: { $in: ["consultant", "consultor", "form3", "form-3"] } },
        { "questionnaireData.participantCategory": "Consultant" },
        { submissionReference: { $regex: /^Consultant-/i } },
      ],
    };
  }
  return null;
}

function buildEmailMatchConditions(email: string): Record<string, unknown>[] {
  const escaped = email.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
  const emailRegex = { $regex: `^${escaped}$`, $options: "i" };
  return [
    { "questionnaireData.email": emailRegex },
    { "questionnaireData.participant1.email": emailRegex },
    { "questionnaireData.supplierDetails.officialEmail": emailRegex },
    { "questionnaireData._emailSentTo": emailRegex },
  ];
}

// In-memory cache for published questionnaire schema (60s TTL) keyed by form identifier
const publishedQuestionnaireCache = new Map<string, { item: any; timestamp: number }>();

export async function getCachedPublishedQuestionnaire(identifier: string) {
  const now = Date.now();
  const cached = publishedQuestionnaireCache.get(identifier);
  if (cached && now - cached.timestamp < 60000) {
    return cached.item;
  }
  const item = await Questionnaire.findOne({
    $or: [{ code: identifier }, { slug: identifier }],
    status: "PUBLISHED",
  }).select("_id version code slug").lean();
  publishedQuestionnaireCache.set(identifier, { item, timestamp: now });
  return item;
}

/**
 * Generate permanent RDA ICDP registration reference number.
 * Format: RDA-ICDP-YYYY-XXXXX (e.g. RDA-ICDP-2026-00125)
 * Generated when the registration is first saved as a draft,
 * and retained permanently through resume and final submission.
 * Optimized with index-anchored range query for sub-5ms retrieval.
 */
export async function generatePermanentRegistrationReference(
  year: number = new Date().getFullYear()
): Promise<string> {
  const prefix = `RDA-ICDP-${year}-`;

  // Find the highest sequential reference number matching prefix using index range scan
  const highestSub = await Submission.findOne(
    { submissionReference: { $gte: `${prefix}00000`, $lte: `${prefix}99999` } },
    { submissionReference: 1 }
  )
    .sort({ submissionReference: -1 })
    .lean();

  let nextSeq = 1;
  if (highestSub?.submissionReference) {
    const parts = highestSub.submissionReference.split("-");
    const numPart = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(numPart)) {
      nextSeq = numPart + 1;
    }
  } else {
    // Fallback: total submissions count + 1
    const count = await Submission.countDocuments();
    nextSeq = count + 1;
  }

  // Ensure absolute uniqueness
  while (true) {
    const candidate = `${prefix}${String(nextSeq).padStart(5, "0")}`;
    const exists = await Submission.exists({ submissionReference: candidate });
    if (!exists) {
      return candidate;
    }
    nextSeq++;
  }
}

/**
 * Generate permanent registration reference number for Form 2 (Supplier Registration)
 * Format: Supplier-YYYY-XXXX (e.g. Supplier-2026-0001)
 */
export async function generateSupplierRegistrationReference(
  year: number = new Date().getFullYear()
): Promise<string> {
  await connectToDatabase();
  const prefix = `Supplier-${year}-`;

  // Find the highest sequential reference matching prefix
  const highestSub = await Submission.findOne(
    { submissionReference: { $regex: new RegExp(`^${prefix}\\d+`, "i") } },
    { submissionReference: 1 }
  )
    .sort({ submissionReference: -1 })
    .lean();

  let nextSeq = 1;
  if (highestSub?.submissionReference) {
    const parts = highestSub.submissionReference.split("-");
    const numPart = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(numPart)) {
      nextSeq = numPart + 1;
    }
  } else {
    const count = await Submission.countDocuments({
      $or: [{ formId: "RDA-SUPPLIER-Q" }, { formSlug: "supplier" }],
    });
    nextSeq = count + 1;
  }

  while (true) {
    const candidate = `${prefix}${String(nextSeq).padStart(4, "0")}`;
    const exists = await Submission.exists({ submissionReference: candidate });
    if (!exists) {
      return candidate;
    }
    nextSeq++;
  }
}

/**
 * Generate permanent registration reference number for Form 3 (Consultant Registration)
 * Format: Consultant-YYYY-XXXX (e.g. Consultant-2026-0001)
 */
export async function generateConsultantRegistrationReference(
  year: number = new Date().getFullYear()
): Promise<string> {
  await connectToDatabase();
  const prefix = `Consultant-${year}-`;

  const highestSub = await Submission.findOne(
    { submissionReference: { $regex: new RegExp(`^${prefix}\\d+`, "i") } },
    { submissionReference: 1 }
  )
    .sort({ submissionReference: -1 })
    .lean();

  let nextSeq = 1;
  if (highestSub?.submissionReference) {
    const parts = highestSub.submissionReference.split("-");
    const numPart = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(numPart)) {
      nextSeq = numPart + 1;
    }
  } else {
    const count = await Submission.countDocuments({
      $or: [
        { formId: "RDA-CONSULTANT-Q" },
        { formSlug: "consultant" },
        { formSlug: "consultor" },
        { "questionnaireData.participantCategory": "Consultant" },
      ],
    });
    nextSeq = count + 1;
  }

  while (true) {
    const candidate = `${prefix}${String(nextSeq).padStart(4, "0")}`;
    const exists = await Submission.exists({ submissionReference: candidate });
    if (!exists) {
      return candidate;
    }
    nextSeq++;
  }
}

/**
 * Initialize a new draft or update an existing progress draft using a secure resume token
 */
export async function saveOrUpdateDraft(
  payload: DraftPayload,
  existingToken?: string,
  clientIp?: string
): Promise<{
  token: string;
  submissionReference: string;
  expiresAt: string;
  isNew: boolean;
  contractor?: Record<string, unknown>;
  submission?: Record<string, unknown>;
}> {
  await connectToDatabase();

  const qData = (payload.questionnaireData as Record<string, any>) || {};
  const businessName = (
    payload.businessName ||
    qData.organizationName ||
    qData.supplierDetails?.companyName ||
    ""
  ).trim();
  const province = (
    payload.province ||
    qData.supplierDetails?.province ||
    "Western Province"
  ).trim();
  const district = (
    payload.district ||
    qData.supplierDetails?.district ||
    ""
  ).trim();
  const targetFormIdentifier = (payload.formId || payload.formSlug || DEFAULT_QUESTIONNAIRE_CODE).trim();
  const isSupplierForm =
    payload.formId === "RDA-SUPPLIER-Q" ||
    String(payload.formSlug || "").trim().toLowerCase() === "supplier";
  const isConsultantForm =
    payload.formId === "RDA-CONSULTANT-Q" ||
    ["consultant", "consultor", "form3", "form-3"].includes(String(payload.formSlug || "").trim().toLowerCase());
  const isForm2OrForm3 = isSupplierForm || isConsultantForm;
  const formScopeFilter = getFormScopeFilter(payload.formId, payload.formSlug);

  const rawReg = (payload.registrationNumber || qData.ictadRegistrationNumber || "").trim();
  const candidateEmailHint = (
    (payload as any).email ||
    qData.email ||
    payload.contactOfficer?.email ||
    ""
  )
    .trim()
    .toLowerCase();
  const effectiveBusinessName =
    businessName ||
    (isForm2OrForm3 && candidateEmailHint
      ? isSupplierForm
        ? `Draft Supplier (${candidateEmailHint})`
        : `Draft Consultant (${candidateEmailHint})`
      : "New Registration Draft");
  const effectiveRegNo = (
    rawReg ||
    (isForm2OrForm3
      ? `DFT-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`
      : `DFT-${Date.now().toString().slice(-6)}`)
  ).toUpperCase();

  // If an existing token is provided, verify and update
  if (existingToken && isValidTokenFormat(existingToken)) {
    const tokenHash = hashResumeToken(existingToken);
    const draftTokenDoc = await DraftToken.findOne({ tokenHash });

    // If token exists, is not revoked, and has not expired, update existing record
    if (draftTokenDoc && !draftTokenDoc.isRevoked && new Date() <= draftTokenDoc.expiresAt) {
      // Fetch associated contractor and submission concurrently
      let [contractor, submission] = await Promise.all([
        Contractor.findById(draftTokenDoc.contractor),
        Submission.findById(draftTokenDoc.submission),
      ]);

      if (submission && !contractor) {
        contractor = await Contractor.create({
          registrationNumber: effectiveRegNo,
          businessName: effectiveBusinessName,
          province: (province || "Western Province") as any,
          district: district,
          status: "Draft",
          isDemoRecord: false,
        });
        submission.contractor = contractor._id;
        draftTokenDoc.contractor = contractor._id;
      }

      if (contractor && submission) {
        if (businessName) {
          contractor.businessName = businessName;
        } else if (
          isForm2OrForm3 &&
          candidateEmailHint &&
          (!contractor.businessName || contractor.businessName === "New Registration Draft")
        ) {
          contractor.businessName = effectiveBusinessName;
        }
        if (rawReg && rawReg.toUpperCase() !== contractor.registrationNumber) {
          const otherWithReg = await Contractor.findOne({
            registrationNumber: rawReg.toUpperCase(),
            _id: { $ne: contractor._id },
          });
          if (otherWithReg) {
            throw new Error(`Registration number ${rawReg.toUpperCase()} is already registered in the system.`);
          }
          contractor.registrationNumber = rawReg.toUpperCase();
        }
        if (payload.businessRegistrationNumber) contractor.businessRegistrationNumber = payload.businessRegistrationNumber.trim();
        if (isConsultantForm) {
          contractor.cidaGrade = "Consultant" as any;
        } else if (payload.cidaGrade || qData.cidaGrade) {
          contractor.cidaGrade = (payload.cidaGrade || qData.cidaGrade) as any;
        }
        if (payload.primarySpeciality) contractor.primarySpeciality = payload.primarySpeciality.trim();
        if (province) contractor.province = province as any;
        if (district) contractor.district = district;
        else if (payload.district) contractor.district = payload.district.trim();
        if (payload.contactOfficer || qData.contactNumber || qData.email) {
          contractor.contactOfficer = {
            name: payload.contactOfficer?.name?.trim() || qData.participant1?.fullName?.trim() || contractor.contactOfficer?.name || "Authorized Representative",
            designation: payload.contactOfficer?.designation?.trim() || qData.participant1?.designation?.trim() || contractor.contactOfficer?.designation || "Authorized Officer",
            phone: payload.contactOfficer?.phone?.trim() || qData.contactNumber?.trim() || contractor.contactOfficer?.phone || "",
            email: payload.contactOfficer?.email?.trim().toLowerCase() || qData.email?.trim().toLowerCase() || contractor.contactOfficer?.email || "",
          };
        }

        if (isSupplierForm) {
          submission.formId = "RDA-SUPPLIER-Q";
          submission.formSlug = "supplier";
        } else if (isConsultantForm) {
          submission.formId = "RDA-CONSULTANT-Q";
          submission.formSlug = "consultant";
        }

        if (province) submission.provincialOffice = province;
        if (payload.questionnaireData) {
          submission.questionnaireData = normalizeQuestionnaireData(payload.questionnaireData) as unknown as Record<string, unknown>;
        }
        if (!["Submitted", "Under_Review", "Verified", "Approved", "Action_Required"].includes(submission.status)) {
          submission.status = "Draft";
        }

        // Check if candidate email already belongs to an official submission
        const candidateEmail = (
          (payload as any).email ||
          qData.email ||
          payload.contactOfficer?.email ||
          contractor.contactOfficer?.email ||
          ""
        ).trim().toLowerCase();

        if (candidateEmail && candidateEmail !== "contact@rda.gov.lk" && candidateEmail !== "contact@contractor.lk") {
          const emailMatches = buildEmailMatchConditions(candidateEmail);
          const submittedQuery: Record<string, unknown> = {
            _id: { $ne: submission._id },
            status: { $in: ["Submitted", "Under_Review", "Verified"] },
            ...(formScopeFilter
              ? { $and: [{ $or: emailMatches }, formScopeFilter] }
              : { $or: emailMatches.slice(0, 3) }),
          };

          const existingSubmittedByEmail = await Submission.findOne(submittedQuery)
            .select("submissionReference")
            .lean();

          if (existingSubmittedByEmail) {
            // Clean up this draft immediately so it does not linger in the database or admin account
            await Promise.all([
              Submission.deleteOne({ _id: submission._id }),
              contractor.status === "Draft" ? Contractor.deleteOne({ _id: contractor._id }) : Promise.resolve(),
              DraftToken.deleteOne({ _id: draftTokenDoc._id }),
            ]).catch(() => { });

            throw new Error(
              `This email address has already been used for an official submission. Each organization may only submit once per email address.`
            );
          }

          // For Form 2 / Form 3: enforce strict 1 draft per email within the same form
          if (isForm2OrForm3 && formScopeFilter) {
            const otherDraftsSameEmail = await Submission.find({
              _id: { $ne: submission._id },
              status: "Draft",
              $and: [{ $or: emailMatches }, formScopeFilter],
            })
              .select("_id contractor")
              .lean();

            if (otherDraftsSameEmail.length > 0) {
              const dupIds = otherDraftsSameEmail.map((d: any) => d._id);
              const dupConIds = otherDraftsSameEmail
                .map((d: any) => d.contractor)
                .filter((cId: any) => cId && cId.toString() !== contractor._id.toString());
              await Promise.all([
                Submission.deleteMany({ _id: { $in: dupIds } }),
                DraftToken.deleteMany({ submission: { $in: dupIds } }),
                Contractor.deleteMany({ _id: { $in: dupConIds }, status: "Draft" }),
              ]).catch(() => { });
            }
          }
        }

        // Update draft access timestamp
        draftTokenDoc.lastAccessedAt = new Date();

        // Persist all 3 documents concurrently for instant response
        await Promise.all([
          contractor.save(),
          submission.save(),
          draftTokenDoc.save(),
        ]);

        return {
          token: existingToken,
          submissionReference: submission.submissionReference || "RDA-ICDP-DRAFT",
          expiresAt: draftTokenDoc.expiresAt.toISOString(),
          isNew: false,
          contractor: {
            id: contractor._id.toString(),
            registrationNumber: contractor.registrationNumber,
            businessName: contractor.businessName,
            cidaGrade: contractor.cidaGrade,
            province: contractor.province,
            contactOfficer: contractor.contactOfficer,
          },
          submission: {
            id: submission._id.toString(),
            reference: submission.submissionReference,
            status: submission.status,
          },
        };
      }
    }
    // If the token was not found, revoked, expired, or documents were purged,
    // seamlessly fall through to initialize a fresh valid draft session so the user never encounters errors!
  }

  // Creating or resuming draft session
  // Enforce one submission per email address
  const candidateEmail = ((payload as any).email || qData.email || payload.contactOfficer?.email || "").trim().toLowerCase();
  if (candidateEmail && candidateEmail !== "contact@rda.gov.lk" && candidateEmail !== "contact@contractor.lk") {
    const emailMatches = buildEmailMatchConditions(candidateEmail);
    const submittedCheckQuery: Record<string, unknown> = {
      status: { $in: ["Submitted", "Under_Review", "Verified"] },
      ...(formScopeFilter
        ? { $and: [{ $or: emailMatches }, formScopeFilter] }
        : { $or: emailMatches.slice(0, 3) }),
    };

    const existingSubmittedByEmail = await Submission.findOne(submittedCheckQuery)
      .select("submissionReference")
      .lean();

    if (existingSubmittedByEmail) {
      throw new Error(
        `This email address has already been used for an official submission. Each organization may only submit once per email address.`
      );
    }
  }

  // Check if this CIDA registration number already has an active verified profile
  const existingVerified = await Contractor.findOne({
    registrationNumber: effectiveRegNo,
    status: { $in: ["Verified", "Pending_Review"] },
  });

  if (existingVerified) {
    throw new Error(
      `Registration number ${effectiveRegNo} is already registered in the system (Status: ${existingVerified.status}). Please contact your RDA Provincial Directorate for amendments.`
    );
  }

  // Check if an existing unsubmitted Draft session already exists for this candidateEmail, organization, or CIDA reg
  let existingDraftSub = null;
  const draftQueryConditions: any[] = [];

  if (candidateEmail && candidateEmail !== "contact@rda.gov.lk" && candidateEmail !== "contact@contractor.lk") {
    const escapedEmail = candidateEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    const emailRegex = { $regex: `^${escapedEmail}$`, $options: "i" };
    draftQueryConditions.push(
      { "questionnaireData.email": emailRegex },
      { "questionnaireData.participant1.email": emailRegex },
      { "questionnaireData.supplierDetails.officialEmail": emailRegex },
      { "questionnaireData.contactOfficer.email": emailRegex }
    );
  }

  // For Form 2 / Form 3, enforce uniqueness strictly per email when email is provided;
  // only match by businessName when candidateEmail is not yet provided.
  const shouldMatchByOrgName =
    !isForm2OrForm3 || !candidateEmail || candidateEmail === "contact@rda.gov.lk" || candidateEmail === "contact@contractor.lk";

  if (shouldMatchByOrgName && businessName && effectiveBusinessName !== "New Registration Draft") {
    const escaped = businessName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    draftQueryConditions.push({ "questionnaireData.organizationName": { $regex: `^${escaped}$`, $options: "i" } });
    draftQueryConditions.push({ "questionnaireData.supplierDetails.companyName": { $regex: `^${escaped}$`, $options: "i" } });
  }

  if (rawReg) {
    draftQueryConditions.push({ "questionnaireData.ictadRegistrationNumber": rawReg });
  }

  if (draftQueryConditions.length > 0) {
    const draftFindQuery: Record<string, unknown> = {
      status: "Draft",
      ...(formScopeFilter
        ? { $and: [{ $or: draftQueryConditions }, formScopeFilter] }
        : { $or: draftQueryConditions }),
    };

    existingDraftSub = await Submission.findOne(draftFindQuery).sort({ updatedAt: -1, createdAt: -1 });
  }

  if (existingDraftSub) {
    let draftTokenDoc = await DraftToken.findOne({
      submission: existingDraftSub._id,
      isRevoked: false,
    }).sort({ createdAt: -1 });

    let contractor = await Contractor.findById(existingDraftSub.contractor);

    // Auto-heal contractor if missing so we NEVER abandon existingDraftSub
    if (!contractor) {
      contractor = await Contractor.findOne({ registrationNumber: effectiveRegNo, status: "Draft" });
      if (!contractor) {
        contractor = await Contractor.create({
          registrationNumber: effectiveRegNo,
          businessName: effectiveBusinessName,
          businessRegistrationNumber: payload.businessRegistrationNumber?.trim() || "",
          cidaGrade: ((payload.cidaGrade || qData.cidaGrade) as any) || "Pending",
          primarySpeciality: payload.primarySpeciality?.trim() || "",
          province: (province || "Western Province") as any,
          district: district || payload.district?.trim() || "",
          contactOfficer: {
            name: payload.contactOfficer?.name?.trim() || qData.participant1?.fullName?.trim() || "Authorized Representative",
            designation: payload.contactOfficer?.designation?.trim() || qData.participant1?.designation?.trim() || "Authorized Officer",
            phone: payload.contactOfficer?.phone?.trim() || qData.contactNumber?.trim() || "",
            email: candidateEmail || "",
          },
          status: "Draft",
          isDemoRecord: false,
        });
      }
      existingDraftSub.contractor = contractor._id;
    }

    if (contractor) {
      if (businessName) contractor.businessName = businessName;
      if (rawReg && rawReg.toUpperCase() !== contractor.registrationNumber) {
        contractor.registrationNumber = rawReg.toUpperCase();
      }
      if (payload.businessRegistrationNumber) contractor.businessRegistrationNumber = payload.businessRegistrationNumber.trim();
      if (payload.cidaGrade || qData.cidaGrade) contractor.cidaGrade = (payload.cidaGrade || qData.cidaGrade) as any;
      if (payload.primarySpeciality) contractor.primarySpeciality = payload.primarySpeciality.trim();
      if (province) contractor.province = province as any;
      if (district) contractor.district = district;
      if (payload.contactOfficer || qData.contactNumber || candidateEmail) {
        contractor.contactOfficer = {
          name: payload.contactOfficer?.name?.trim() || qData.participant1?.fullName?.trim() || contractor.contactOfficer?.name || "Authorized Representative",
          designation: payload.contactOfficer?.designation?.trim() || qData.participant1?.designation?.trim() || contractor.contactOfficer?.designation || "Authorized Officer",
          phone: payload.contactOfficer?.phone?.trim() || qData.contactNumber?.trim() || contractor.contactOfficer?.phone || "",
          email: candidateEmail || contractor.contactOfficer?.email || "",
        };
      }

      if (province) existingDraftSub.provincialOffice = province;
      if (payload.questionnaireData) {
        existingDraftSub.questionnaireData = normalizeQuestionnaireData(payload.questionnaireData) as unknown as Record<string, unknown>;
      }
      existingDraftSub.updatedAt = new Date();

      // Issue or refresh a valid high-entropy plain-text token for the client
      const rawToken = generateResumeToken();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + DRAFT_TOKEN_EXPIRATION_DAYS);

      if (draftTokenDoc) {
        draftTokenDoc.tokenHash = hashResumeToken(rawToken);
        draftTokenDoc.expiresAt = expiresAt;
        draftTokenDoc.lastAccessedAt = new Date();
      } else {
        draftTokenDoc = await DraftToken.create({
          tokenHash: hashResumeToken(rawToken),
          contractor: contractor._id,
          submission: existingDraftSub._id,
          expiresAt,
          isRevoked: false,
          lastAccessedAt: new Date(),
          ipAddress: clientIp || "web-portal",
        });
      }

      await Promise.all([
        contractor.save(),
        existingDraftSub.save(),
        draftTokenDoc.save(),
      ]);

      // Clean up any older duplicate draft submissions for this exact email OR organization name
      const dupConditions: any[] = [];
      if (candidateEmail && candidateEmail !== "contact@rda.gov.lk" && candidateEmail !== "contact@contractor.lk") {
        const escapedEmail = candidateEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
        const emailRegex = { $regex: `^${escapedEmail}$`, $options: "i" };
        dupConditions.push(
          { "questionnaireData.email": emailRegex },
          { "questionnaireData.participant1.email": emailRegex },
          { "questionnaireData.supplierDetails.officialEmail": emailRegex }
        );
      }
      if (
        (!isForm2OrForm3 || !candidateEmail) &&
        businessName &&
        effectiveBusinessName !== "New Registration Draft"
      ) {
        const escaped = businessName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
        dupConditions.push(
          { "questionnaireData.organizationName": { $regex: `^${escaped}$`, $options: "i" } },
          { "questionnaireData.supplierDetails.companyName": { $regex: `^${escaped}$`, $options: "i" } }
        );
      }

      if (dupConditions.length > 0) {
        const dupFindQuery: Record<string, unknown> = {
          _id: { $ne: existingDraftSub._id },
          status: "Draft",
          ...(formScopeFilter
            ? { $and: [{ $or: dupConditions }, formScopeFilter] }
            : { $or: dupConditions }),
        };
        const dupDrafts = await Submission.find(dupFindQuery).select("_id contractor").lean();

        if (dupDrafts.length > 0) {
          const dupSubIds = dupDrafts.map((d: any) => d._id);
          // Only delete contractors that are NOT linked to our retained existingDraftSub!
          const dupContractorIds = dupDrafts
            .map((d: any) => d.contractor)
            .filter((cId: any) => cId && cId.toString() !== contractor._id.toString());
          await Promise.all([
            Submission.deleteMany({ _id: { $in: dupSubIds } }),
            DraftToken.deleteMany({ submission: { $in: dupSubIds } }),
            Contractor.deleteMany({ _id: { $in: dupContractorIds }, status: "Draft" }),
          ]).catch(() => { });
        }
      }

      return {
        token: rawToken,
        submissionReference: existingDraftSub.submissionReference || "RDA-ICDP-DRAFT",
        expiresAt: expiresAt.toISOString(),
        isNew: false,
        contractor: {
          id: contractor._id.toString(),
          registrationNumber: contractor.registrationNumber,
          businessName: contractor.businessName,
          cidaGrade: contractor.cidaGrade,
          province: contractor.province,
          contactOfficer: contractor.contactOfficer,
        },
        submission: {
          id: existingDraftSub._id.toString(),
          reference: existingDraftSub.submissionReference,
          status: existingDraftSub.status,
        },
      };
    }
  }

  // Create or reuse draft contractor record
  let contractor = await Contractor.findOne({ registrationNumber: effectiveRegNo, status: "Draft" });

  // Check active published questionnaire from fast in-memory cache
  const activePublished = await getCachedPublishedQuestionnaire(targetFormIdentifier);

  const effectiveFormId = isSupplierForm
    ? "RDA-SUPPLIER-Q"
    : isConsultantForm
    ? "RDA-CONSULTANT-Q"
    : (activePublished?.code || payload.formId || DEFAULT_QUESTIONNAIRE_CODE);
  const effectiveFormSlug = isSupplierForm
    ? "supplier"
    : isConsultantForm
    ? "consultant"
    : (activePublished?.slug || payload.formSlug || "contractor");

  if (!contractor) {
    contractor = await Contractor.create({
      registrationNumber: effectiveRegNo,
      businessName: effectiveBusinessName,
      businessRegistrationNumber: payload.businessRegistrationNumber?.trim() || "",
      cidaGrade: isConsultantForm
        ? ("Consultant" as any)
        : (((payload.cidaGrade || qData.cidaGrade) as any) || "Pending"),
      primarySpeciality:
        payload.primarySpeciality?.trim() ||
        (isSupplierForm
          ? `${qData.supplierType || "Material"} Supplier`
          : isConsultantForm
          ? "Consultancy Services"
          : qData.willParticipate === "No"
          ? "Non-Attendee"
          : ""),
      province: (province || "Western Province") as any,
      district: district || payload.district?.trim() || "",
      contactOfficer: {
        name: payload.contactOfficer?.name?.trim() || qData.participant1?.fullName?.trim() || "",
        designation: payload.contactOfficer?.designation?.trim() || qData.participant1?.designation?.trim() || "",
        phone: payload.contactOfficer?.phone?.trim() || qData.contactNumber?.trim() || "",
        email: payload.contactOfficer?.email?.trim().toLowerCase() || qData.email?.trim().toLowerCase() || "",
      },
      status: "Draft",
      metadata: isForm2OrForm3
        ? {
            formId: effectiveFormId,
            formSlug: effectiveFormSlug,
            isNewSupplierForm: isSupplierForm,
            isConsultantForm,
          }
        : undefined,
      isDemoRecord: false,
    });
  }

  // Generate permanent registration reference number (retained through full lifecycle)
  const permanentRef = isSupplierForm
    ? await generateSupplierRegistrationReference(new Date().getFullYear())
    : isConsultantForm
      ? await generateConsultantRegistrationReference(new Date().getFullYear())
      : await generatePermanentRegistrationReference(new Date().getFullYear());

  const submission = await Submission.create({
    submissionReference: permanentRef,
    contractor: contractor._id,
    submissionType: "Annual_Capacity_Declaration",
    provincialOffice: (payload.province || "Western Province").trim(),
    status: "Draft",
    schemaVersion: activePublished?.version || "1.0.0-pending-finalization",
    formId: effectiveFormId,
    formSlug: effectiveFormSlug,
    questionnaireId: activePublished?._id,
    questionnaireVersion: activePublished?.version,
    questionnaireData: payload.questionnaireData ? (normalizeQuestionnaireData(payload.questionnaireData) as unknown as Record<string, unknown>) : {},
    attachments: [],
    isDemoRecord: false,
  });

  // Generate high-entropy resume token and store SHA-256 hash
  const rawToken = generateResumeToken();
  const tokenHash = hashResumeToken(rawToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + DRAFT_TOKEN_EXPIRATION_DAYS);

  await DraftToken.create({
    tokenHash,
    contractor: contractor._id,
    submission: submission._id,
    expiresAt,
    isRevoked: false,
    lastAccessedAt: new Date(),
    ipAddress: clientIp || "web-portal",
  });

  // Clean up any older duplicate draft submissions for this candidateEmail OR organization name
  const postCreateDupConditions: any[] = [];
  if (candidateEmail && candidateEmail !== "contact@rda.gov.lk" && candidateEmail !== "contact@contractor.lk") {
    const escapedEmail = candidateEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    const emailRegex = { $regex: `^${escapedEmail}$`, $options: "i" };
    postCreateDupConditions.push(
      { "questionnaireData.email": emailRegex },
      { "questionnaireData.participant1.email": emailRegex },
      { "questionnaireData.supplierDetails.officialEmail": emailRegex }
    );
  }
  if (
    (!isForm2OrForm3 || !candidateEmail) &&
    businessName &&
    effectiveBusinessName !== "New Registration Draft"
  ) {
    const escaped = businessName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    postCreateDupConditions.push(
      { "questionnaireData.organizationName": { $regex: `^${escaped}$`, $options: "i" } },
      { "questionnaireData.supplierDetails.companyName": { $regex: `^${escaped}$`, $options: "i" } }
    );
  }

  if (postCreateDupConditions.length > 0) {
    const postCreateDupQuery: Record<string, unknown> = {
      _id: { $ne: submission._id },
      status: "Draft",
      ...(formScopeFilter
        ? { $and: [{ $or: postCreateDupConditions }, formScopeFilter] }
        : { $or: postCreateDupConditions }),
    };
    const olderDupDrafts = await Submission.find(postCreateDupQuery).select("_id contractor").lean();

    if (olderDupDrafts.length > 0) {
      const olderSubIds = olderDupDrafts.map((d: any) => d._id);
      const olderContractorIds = olderDupDrafts
        .map((d: any) => d.contractor)
        .filter((cId: any) => cId && cId.toString() !== contractor._id.toString());
      await Promise.all([
        Submission.deleteMany({ _id: { $in: olderSubIds } }),
        DraftToken.deleteMany({ submission: { $in: olderSubIds } }),
        Contractor.deleteMany({ _id: { $in: olderContractorIds }, status: "Draft" }),
      ]).catch(() => { });
    }
  }

  // Real-time alert: stakeholder started filling registration form
  const draftNotifyTitle = isSupplierForm
    ? "Supplier Registration Started"
    : isConsultantForm
    ? "Consultant Registration Started"
    : "Registration Form Started";
  const draftNotifyLink = isSupplierForm
    ? `/supplier-submissions?ref=${encodeURIComponent(permanentRef)}`
    : isConsultantForm
    ? `/consultants?ref=${encodeURIComponent(permanentRef)}`
    : `/submissions?ref=${encodeURIComponent(permanentRef)}`;
  const draftNotifyCategory = isSupplierForm
    ? "Supplier"
    : isConsultantForm
    ? "Consultant"
    : (payload.questionnaireData?.participantCategory || "Contractor");

  createNotification({
    type: "DRAFT",
    title: draftNotifyTitle,
    message: `${contractor.businessName && contractor.businessName !== "New Registration Draft" ? contractor.businessName : "A stakeholder"} started filling ${isSupplierForm ? "Supplier Form 2" : isConsultantForm ? "Consultant Form 3" : "registration form"} (${permanentRef})`,
    reference: permanentRef,
    link: draftNotifyLink,
    metadata: {
      submissionReference: permanentRef,
      category: draftNotifyCategory,
      formId: effectiveFormId,
    },
  }).catch(() => { });

  return {
    token: rawToken,
    submissionReference: permanentRef,
    expiresAt: expiresAt.toISOString(),
    isNew: true,
    contractor: {
      id: contractor._id.toString(),
      registrationNumber: contractor.registrationNumber,
      businessName: contractor.businessName,
      cidaGrade: contractor.cidaGrade,
      province: contractor.province,
      contactOfficer: contractor.contactOfficer,
    },
    submission: {
      id: submission._id.toString(),
      reference: permanentRef,
      status: submission.status,
    },
  };
}

export async function issueDraftResumeTokenForSubmission(
  submissionId: string,
  contractorId: string
): Promise<string> {
  await connectToDatabase();
  const raw = generateResumeToken();
  const tokenHash = hashResumeToken(raw);
  await DraftToken.create({
    tokenHash,
    contractor: contractorId,
    submission: submissionId,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    isRevoked: false,
    lastAccessedAt: new Date(),
    ipAddress: "draft-reminder-email",
  });
  return raw;
}

/**
 * Retrieve draft data using a secure plain-text resume token OR (when authorized via Admin session or OTP verification) an official Reference Number, Email, or ICTAD Registration Number.
 * If a submission has been reverted to "Draft" by an administrator, this automatically restores/issues an active resume token for authorized callers.
 */
export async function getDraftByToken(
  rawTokenOrRef: string,
  options: boolean | { isAdmin?: boolean; verifiedSubmissionIds?: string[] } = false
): Promise<{
  submissionReference: string;
  resumeToken: string;
  status: string;
  isReadOnly: boolean;
  isAdminVerified: boolean;
  editRequested: boolean;
  editRequestReason?: string;
  editRequestedAt?: string;
  submittedAt?: string;
  expiresAt: string;
  contractor: {
    registrationNumber: string;
    businessName: string;
    businessRegistrationNumber: string;
    cidaGrade: string;
    primarySpeciality: string;
    province: string;
    district: string;
    contactOfficer: {
      name: string;
      designation: string;
      phone: string;
      email: string;
    };
  };
  questionnaireData: Record<string, unknown>;
}> {
  const adminMode = typeof options === "boolean" ? options : Boolean(options?.isAdmin);
  const verifiedSubmissionIds = typeof options === "boolean" ? [] : (options?.verifiedSubmissionIds || []);

  const identifier = (rawTokenOrRef || "").trim();
  if (!identifier) {
    throw new Error("Resume token or Reference Number is required to load a saved registration draft.");
  }

  await connectToDatabase();

  let submission: any = null;
  let draftTokenDoc: any = null;
  let activeResumeToken: string = "";

  // 1. Try finding by 64-character hex resume token
  const isHexResumeToken = isValidTokenFormat(identifier);
  if (isHexResumeToken) {
    const tokenHash = hashResumeToken(identifier);
    draftTokenDoc = await DraftToken.findOne({ tokenHash });
    if (draftTokenDoc) {
      submission = await Submission.findById(draftTokenDoc.submission);
      activeResumeToken = identifier;
    }
  }

  // 2. If not found by token hash, try finding by submissionReference (e.g. RDA-ICDP-2026-00004 or DFT-...)
  if (!submission) {
    const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    submission = await Submission.findOne({
      submissionReference: { $regex: new RegExp(`^${escaped}$`, "i") },
    });
    if (submission) {
      draftTokenDoc = await DraftToken.findOne({ submission: submission._id });
    }
  }

  // 3. Fallback: Search by registered official email address
  if (!submission && identifier.includes("@")) {
    const candidateEmail = identifier.toLowerCase().trim();
    submission = await Submission.findOne({
      $or: [
        { "questionnaireData.email": candidateEmail },
        { "questionnaireData.participant1.email": candidateEmail },
        { "questionnaireData._emailSentTo": candidateEmail },
        { "questionnaireData.supplierDetails.officialEmail": candidateEmail },
      ],
    }).sort({ updatedAt: -1, createdAt: -1 });
    if (submission) {
      draftTokenDoc = await DraftToken.findOne({ submission: submission._id });
    }
  }

  // 4. Fallback: Search by ICTAD registration number or Contractor registration number
  if (!submission && identifier.length >= 3) {
    const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matchingContractor = await Contractor.findOne({
      registrationNumber: { $regex: new RegExp(`^${escaped}$`, "i") },
    }).select("_id");

    submission = await Submission.findOne({
      $or: [
        { "questionnaireData.ictadRegistrationNumber": { $regex: new RegExp(`^${escaped}$`, "i") } },
        ...(matchingContractor ? [{ contractor: matchingContractor._id }] : []),
      ],
    }).sort({ updatedAt: -1, createdAt: -1 });
    if (submission) {
      draftTokenDoc = await DraftToken.findOne({ submission: submission._id });
    }
  }

  if (!submission) {
    throw new Error("No registration or draft was found matching your Reference Number, Email, or Token. Please verify and try again.");
  }

  // Strict authorization gate:
  // Only allow access when:
  //  - Authenticated RDA officer session (`adminMode === true`), OR
  //  - Caller presented an active, unrevoked, unexpired 64-char cryptographic resumeToken for an editable Draft/Action_Required form, OR
  //  - Caller verified ownership via Email OTP (valid signed HttpOnly cookie matching submission._id).
  const hasValidDraftTokenAccess = Boolean(
    isHexResumeToken &&
      draftTokenDoc &&
      !draftTokenDoc.isRevoked &&
      (!draftTokenDoc.expiresAt || new Date() <= draftTokenDoc.expiresAt) &&
      (submission.status === "Draft" || submission.status === "Action_Required")
  );
  const hasOtpVerifiedAccess = verifiedSubmissionIds.includes(submission._id.toString());

  if (!adminMode && !hasValidDraftTokenAccess && !hasOtpVerifiedAccess) {
    const authErr = new Error(
      "Verification required. Only the registrant (via Email OTP) or an authorized RDA Administrator can view this form."
    ) as Error & { code?: string };
    authErr.code = "OTP_VERIFICATION_REQUIRED";
    throw authErr;
  }

  // Check if form is editable or read-only:
  // If adminMode is true, the form is editable for authorized RDA officers.
  // If status is "Draft" or "Action_Required", the contractor can edit.
  // If status is "Submitted", "Under_Review", "Verified", etc., the contractor can only view (read-only)
  // unless an admin reverts the submission to "Draft".
  const isReadOnly = adminMode ? false : (submission.status !== "Draft" && submission.status !== "Action_Required");

  if (!isReadOnly) {
    // Ensure active, un-revoked DraftToken exists with a valid token
    if (!activeResumeToken) {
      activeResumeToken = generateResumeToken();
      const tokenHash = hashResumeToken(activeResumeToken);
      if (draftTokenDoc) {
        draftTokenDoc.tokenHash = tokenHash;
        draftTokenDoc.isRevoked = false;
        draftTokenDoc.revokedAt = undefined;
        draftTokenDoc.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        draftTokenDoc.lastAccessedAt = new Date();
        await draftTokenDoc.save();
      } else {
        draftTokenDoc = await DraftToken.create({
          tokenHash,
          contractor: submission.contractor,
          submission: submission._id,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          isRevoked: false,
          lastAccessedAt: new Date(),
        });
      }
    } else if (draftTokenDoc && draftTokenDoc.isRevoked) {
      // If the token was previously revoked on final submission, but the admin set it back to Draft:
      draftTokenDoc.isRevoked = false;
      draftTokenDoc.revokedAt = undefined;
      draftTokenDoc.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      draftTokenDoc.lastAccessedAt = new Date();
      await draftTokenDoc.save();
    } else if (draftTokenDoc) {
      draftTokenDoc.lastAccessedAt = new Date();
      await draftTokenDoc.save();
    }
  }

  const contractor = await Contractor.findById(submission.contractor).lean();
  if (!contractor) {
    throw new Error("Contractor profile associated with this submission could not be found.");
  }

  return {
    submissionReference: submission.submissionReference,
    resumeToken: activeResumeToken,
    status: submission.status,
    isReadOnly,
    isAdminVerified: adminMode,
    editRequested: Boolean(submission.editRequested),
    editRequestReason: submission.editRequestReason || "",
    editRequestedAt: submission.editRequestedAt ? new Date(submission.editRequestedAt).toISOString() : undefined,
    submittedAt: submission.submittedAt ? new Date(submission.submittedAt).toISOString() : undefined,
    expiresAt: (draftTokenDoc?.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).toISOString(),
    contractor: {
      registrationNumber: contractor.registrationNumber || "",
      businessName: contractor.businessName || "",
      businessRegistrationNumber: contractor.businessRegistrationNumber || "",
      cidaGrade: contractor.cidaGrade || "",
      primarySpeciality: contractor.primarySpeciality || "",
      province: contractor.province || "",
      district: contractor.district || "",
      contactOfficer: {
        name: contractor.contactOfficer?.name || "",
        designation: contractor.contactOfficer?.designation || "",
        phone: contractor.contactOfficer?.phone || "",
        email: contractor.contactOfficer?.email || "",
      },
    },
    questionnaireData: (submission.questionnaireData as Record<string, unknown>) || {},
  };
}

/**
 * Finalize contractor submission: transitions statuses to "Submitted", revokes token,
 * assigns official submission reference, and records tamper-evident audit event.
 */
export async function submitFinalDeclaration(
  rawToken: string,
  clientIp?: string,
  latestQuestionnaireData?: Record<string, any>
): Promise<{
  submissionReference: string;
  businessName: string;
  submittedAt: string;
  provincialOffice: string;
  questionnaireData?: Record<string, any>;
  contactOfficer?: Record<string, any>;
}> {
  if (!isValidTokenFormat(rawToken)) {
    throw new Error("Invalid resume token format.");
  }

  await connectToDatabase();
  const tokenHash = hashResumeToken(rawToken);
  const draftTokenDoc = await DraftToken.findOne({ tokenHash });

  if (!draftTokenDoc) {
    throw new Error("Draft session not found.");
  }

  if (new Date() > draftTokenDoc.expiresAt) {
    throw new Error("This draft session has expired. Submissions must occur within the active 30-day window.");
  }

  const [contractor, submission] = await Promise.all([
    Contractor.findById(draftTokenDoc.contractor),
    Submission.findById(draftTokenDoc.submission),
  ]);

  if (!contractor || !submission) {
    throw new Error("Draft records not found in database.");
  }

  if (draftTokenDoc.isRevoked || submission.status === "Submitted") {
    // If this declaration was already submitted and no new questionnaire updates provided,
    // idempotently return the successful submission data.
    if (!latestQuestionnaireData || Object.keys(latestQuestionnaireData).length === 0) {
      return {
        submissionReference: submission.submissionReference,
        businessName: contractor.businessName || (submission.questionnaireData as any)?.organizationName || "RDA Participant",
        submittedAt: submission.submittedAt ? submission.submittedAt.toISOString() : new Date().toISOString(),
        provincialOffice: submission.provincialOffice || "Western Province",
        questionnaireData: (submission.questionnaireData as Record<string, any>) || latestQuestionnaireData,
        contactOfficer: contractor.contactOfficer,
      };
    }
  }

  const targetFormCode = submission.formId || DEFAULT_QUESTIONNAIRE_CODE;

  // Normalize & validate official questionnaire if populated
  const rawQ = ((latestQuestionnaireData && Object.keys(latestQuestionnaireData).length > 0)
    ? latestQuestionnaireData
    : (submission.questionnaireData as Record<string, any>)) || {};

  const isForm1Ref = /^RDA-ICDP-/i.test(submission.submissionReference || "");
  const isSupplierForm =
    !isForm1Ref &&
    (targetFormCode === "RDA-SUPPLIER-Q" ||
      submission.formSlug === "supplier" ||
      /^Supplier-/i.test(submission.submissionReference || ""));
  const isConsultantForm =
    !isForm1Ref &&
    (targetFormCode === "RDA-CONSULTANT-Q" ||
      ["consultant", "consultor", "form3", "form-3"].includes(String(submission.formSlug || "").toLowerCase()) ||
      /^Consultant-/i.test(submission.submissionReference || ""));
  const formScopeFilter = getFormScopeFilter(
    isSupplierForm ? "RDA-SUPPLIER-Q" : isConsultantForm ? "RDA-CONSULTANT-Q" : targetFormCode,
    submission.formSlug
  );

  if (rawQ && Object.keys(rawQ).length > 0) {
    const normalizedQ = normalizeQuestionnaireData(rawQ);

    // Only apply contractor-specific baseline questionnaire rules for the contractor form
    if (!submission.formId || submission.formId === DEFAULT_QUESTIONNAIRE_CODE) {
      const valResult = validateQuestionnaireSubmission(normalizedQ);
      if (!valResult.isValid) {
        const firstError = Object.values(valResult.errors)[0];
        throw new Error(`Incomplete questionnaire: ${firstError}`);
      }
    }

    const activePublished = await getCachedPublishedQuestionnaire(targetFormCode);

    submission.questionnaireData = normalizedQ as unknown as Record<string, unknown>;
    submission.schemaVersion = activePublished?.version || submission.schemaVersion || "2.0.0-official-form";
    if (isSupplierForm) {
      submission.formId = "RDA-SUPPLIER-Q";
      submission.formSlug = "supplier";
    } else if (isConsultantForm) {
      submission.formId = "RDA-CONSULTANT-Q";
      submission.formSlug = "consultant";
    } else if (activePublished) {
      submission.formId = activePublished.code;
      submission.formSlug = activePublished.slug;
      submission.questionnaireId = activePublished._id;
      submission.questionnaireVersion = activePublished.version;
    }

    if (normalizedQ.organizationName) {
      contractor.businessName = normalizedQ.organizationName;
    }
    if (normalizedQ.participantCategory === "Supplier" && normalizedQ.supplierDetails?.companyName) {
      contractor.businessName = normalizedQ.supplierDetails.companyName;
    }
    if (isSupplierForm || normalizedQ.participantCategory === "Supplier") {
      if (normalizedQ.supplierDetails?.province) {
        contractor.province = normalizedQ.supplierDetails.province as any;
        submission.provincialOffice = normalizedQ.supplierDetails.province;
      }
      if (normalizedQ.supplierDetails?.district) {
        contractor.district = normalizedQ.supplierDetails.district;
      }
      if (normalizedQ.supplierDetails?.materialsSupplied?.length) {
        contractor.primarySpeciality = normalizedQ.supplierDetails.materialsSupplied.join(", ");
      } else if ((normalizedQ as any).supplierType) {
        contractor.primarySpeciality = `${(normalizedQ as any).supplierType} Supplier`;
      }
      if (!contractor.registrationNumber || contractor.registrationNumber.startsWith("DFT-")) {
        contractor.registrationNumber = `SUP-${Date.now().toString().slice(-6)}`;
      }
    } else if (isConsultantForm) {
      contractor.cidaGrade = "Consultant" as any;
      contractor.primarySpeciality =
        (typeof (normalizedQ as any).consultancySpecialty === "string"
          ? (normalizedQ as any).consultancySpecialty
          : "") ||
        (Array.isArray(normalizedQ.areasOfSpecialty) && normalizedQ.areasOfSpecialty.length > 0
          ? normalizedQ.areasOfSpecialty.join(", ")
          : "Consultancy Services");
      if (!contractor.registrationNumber || contractor.registrationNumber.startsWith("DFT-")) {
        contractor.registrationNumber = `CON-${Date.now().toString().slice(-6)}`;
      }
    } else if (normalizedQ.participantCategory === "Government Officer") {
      contractor.primarySpeciality = "Government Stakeholder";
    } else if (normalizedQ.participantCategory === "Contractor") {
      if (normalizedQ.ictadRegistrationNumber) {
        const targetReg = normalizedQ.ictadRegistrationNumber.trim().toUpperCase();
        const otherWithReg = await Contractor.findOne({
          registrationNumber: targetReg,
          _id: { $ne: contractor._id },
        });
        if (otherWithReg) {
          throw new Error(`ICTAD registration number ${targetReg} is already registered in the system. Each contractor must enter a unique registration number.`);
        }
        contractor.registrationNumber = targetReg;
      }
      if (normalizedQ.cidaGrade) {
        contractor.cidaGrade = normalizedQ.cidaGrade as any;
      }
      if (normalizedQ.areasOfSpecialty?.length) {
        contractor.primarySpeciality = normalizedQ.areasOfSpecialty
          .map((s) => (s === "Other" && normalizedQ.specialtyOther ? `Other (${normalizedQ.specialtyOther})` : s))
          .join(", ");
      }
    } else if (normalizedQ.willParticipate === "No") {
      contractor.primarySpeciality = "Non-Attendee";
    }
  }

  // Mandatory fields fallback for non-questionnaire or partial profiles
  if (!contractor.businessName) contractor.businessName = rawQ.organizationName || "Registered Organization";
  if (!contractor.registrationNumber) contractor.registrationNumber = rawQ.ictadRegistrationNumber || `REG-${Date.now().toString().slice(-6)}`;
  if (!contractor.province) contractor.province = (rawQ.supplierDetails?.province || "Western Province") as any;
  if (!contractor.contactOfficer) contractor.contactOfficer = {};
  if (rawQ.participant1?.fullName) contractor.contactOfficer.name = rawQ.participant1.fullName.trim();
  if (rawQ.participant1?.designation) contractor.contactOfficer.designation = rawQ.participant1.designation.trim();
  if (rawQ.participant1?.mobileNumber) contractor.contactOfficer.phone = rawQ.participant1.mobileNumber.trim();
  else if (rawQ.contactNumber) contractor.contactOfficer.phone = rawQ.contactNumber.trim();
  if (rawQ.participant1?.email) contractor.contactOfficer.email = rawQ.participant1.email.trim().toLowerCase();
  else if (rawQ.email) contractor.contactOfficer.email = rawQ.email.trim().toLowerCase();

  // Enforce one submission per email address
  const targetEmailToCheck = (
    rawQ.email ||
    contractor.contactOfficer?.email ||
    rawQ.participant1?.email ||
    ""
  ).trim().toLowerCase();

  if (targetEmailToCheck) {
    const emailMatches = buildEmailMatchConditions(targetEmailToCheck);
    const dupEmailQuery: Record<string, unknown> = {
      _id: { $ne: submission._id },
      status: { $in: ["Submitted", "Under_Review", "Verified"] },
      ...(formScopeFilter
        ? { $and: [{ $or: emailMatches }, formScopeFilter] }
        : { $or: emailMatches.slice(0, 3) }),
    };

    const duplicateEmailSub = await Submission.findOne(dupEmailQuery)
      .select("submissionReference")
      .lean();

    if (duplicateEmailSub) {
      // Clean up this draft immediately so it does not duplicate in admin account
      await Promise.all([
        Submission.deleteOne({ _id: submission._id }),
        contractor && contractor.status === "Draft" ? Contractor.deleteOne({ _id: contractor._id }) : Promise.resolve(),
        DraftToken.deleteOne({ _id: draftTokenDoc._id }),
      ]).catch(() => { });

      throw new Error(
        `The email address "${targetEmailToCheck}" has already been used for an official registration (${(duplicateEmailSub as any).submissionReference}). Each organization may only submit once per email address.`
      );
    }
  }

  const submittedAt = new Date();

  // Transition submission, contractor and draft token
  submission.status = "Submitted";
  submission.submittedAt = submittedAt;
  submission.updatedAt = submittedAt;
  submission.createdAt = submittedAt; // Crucial: ensure newly submitted filing appears at the very top of registry
  submission.isViewed = false;
  submission.editRequested = false;
  submission.editRequestReason = undefined;
  submission.editRequestedAt = undefined;
  contractor.status = "Pending_Review";
  contractor.updatedAt = submittedAt;
  draftTokenDoc.isRevoked = true;
  draftTokenDoc.revokedAt = submittedAt;

  // Parallelize all 3 MongoDB document writes + revoke any sibling reminder tokens for this submission
  await Promise.all([
    submission.save(),
    contractor.save(),
    draftTokenDoc.save(),
    DraftToken.updateMany(
      { submission: submission._id, _id: { $ne: draftTokenDoc._id }, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: submittedAt } }
    ),
  ]);

  // Clean up any remaining draft submissions with this same email to prevent duplicates in admin account
  if (targetEmailToCheck && targetEmailToCheck !== "contact@rda.gov.lk") {
    const emailMatches = buildEmailMatchConditions(targetEmailToCheck);
    const staleQuery: Record<string, unknown> = {
      status: "Draft",
      _id: { $ne: submission._id },
      ...(formScopeFilter
        ? { $and: [{ $or: emailMatches }, formScopeFilter] }
        : { $or: emailMatches.slice(0, 2) }),
    };
    const staleDrafts = await Submission.find(staleQuery).select("_id contractor").lean();

    if (staleDrafts.length > 0) {
      const draftIds = staleDrafts.map((d) => d._id);
      const draftContractorIds = staleDrafts
        .map((d) => d.contractor)
        .filter((cId: any) => cId && cId.toString() !== contractor._id.toString());
      await Promise.all([
        Submission.deleteMany({ _id: { $in: draftIds } }),
        DraftToken.deleteMany({ submission: { $in: draftIds } }),
        Contractor.deleteMany({ _id: { $in: draftContractorIds }, status: "Draft" }),
      ]).catch(() => { });
    }
  }

  const officialSubmissionRef = submission.submissionReference;

  // Non-blocking audit log record
  recordActivityLog({
    action: "CONTRACTOR_SUBMISSION_RECEIVED",
    performerName: contractor.contactOfficer?.name || contractor.businessName || "Authorized Representative",
    performerRole: "CONTRACTOR",
    targetType: "Submission",
    targetId: officialSubmissionRef,
    description: `Official contractor submission received from ${contractor.businessName} (${contractor.registrationNumber})`,
    province: contractor.province,
    ipAddress: clientIp || "web-portal",
    metadata: {
      registrationNumber: contractor.registrationNumber,
      submissionReference: officialSubmissionRef,
      cidaGrade: contractor.cidaGrade,
    },
  }).catch((err) => console.error("Non-blocking audit log error:", err));

  // Real-time alert: stakeholder successfully submitted registration form
  const submitNotifyTitle = isSupplierForm
    ? "New Supplier Registration Submitted"
    : isConsultantForm
    ? "New Consultant Registration Submitted"
    : "New Registration Submitted";
  const submitNotifyLink = isSupplierForm
    ? `/supplier-submissions?ref=${encodeURIComponent(officialSubmissionRef)}`
    : isConsultantForm
    ? `/consultants?ref=${encodeURIComponent(officialSubmissionRef)}`
    : `/submissions?ref=${encodeURIComponent(officialSubmissionRef)}`;

  createNotification({
    type: "SUBMISSION",
    title: submitNotifyTitle,
    message: `${contractor.businessName || "Stakeholder"} has submitted official registration (${officialSubmissionRef})`,
    reference: officialSubmissionRef,
    link: submitNotifyLink,
    metadata: {
      registrationNumber: contractor.registrationNumber,
      submissionReference: officialSubmissionRef,
      category: isSupplierForm ? "Supplier" : isConsultantForm ? "Consultant" : (rawQ.participantCategory || "Contractor"),
      attendance: rawQ.willParticipate || "Yes",
    },
  }).catch(() => { });

  return {
    submissionReference: officialSubmissionRef,
    businessName: contractor.businessName,
    submittedAt: submittedAt.toISOString(),
    provincialOffice: submission.provincialOffice,
    questionnaireData: rawQ,
    contactOfficer: contractor.contactOfficer,
  };
}

/**
 * Direct instant submission without intermediate draft token roundtrips.
 * Creates Contractor and Submission directly with status "Submitted" / "Pending_Review".
 * Executes queries and writes in parallel for sub-300ms submission latency.
 */
export async function submitDirectDeclaration(
  payload: DraftPayload,
  clientIp?: string
): Promise<{
  submissionReference: string;
  businessName: string;
  submittedAt: string;
  provincialOffice: string;
  questionnaireData?: Record<string, any>;
  contactOfficer?: Record<string, any>;
}> {
  await connectToDatabase();

  const rawQ = (payload.questionnaireData as Record<string, any>) || {};
  const normalizedQ = normalizeQuestionnaireData(rawQ);

  const targetFormCode = (payload.formId || payload.formSlug || DEFAULT_QUESTIONNAIRE_CODE).trim();
  const targetFormSlug = (payload.formSlug || "").trim().toLowerCase();

  // Validate questionnaire
  if (!payload.formId || payload.formId === DEFAULT_QUESTIONNAIRE_CODE) {
    const valResult = validateQuestionnaireSubmission(normalizedQ);
    if (!valResult.isValid) {
      const firstError = Object.values(valResult.errors)[0];
      throw new Error(`Incomplete questionnaire: ${firstError}`);
    }
  }

  // Determine business fields
  let businessName = (
    payload.businessName ||
    normalizedQ.organizationName ||
    normalizedQ.supplierDetails?.companyName ||
    "Registered Organization"
  ).trim();

  let province = (
    payload.province ||
    normalizedQ.supplierDetails?.province ||
    "Western Province"
  ).trim();

  let district = (
    payload.district ||
    normalizedQ.supplierDetails?.district ||
    ""
  ).trim();

  let primarySpeciality = "";
  let registrationNumber = "";
  let cidaGrade = "Pending";

  const isNewForm2 = targetFormCode === "RDA-SUPPLIER-Q" || targetFormSlug === "supplier";
  const isConsultantForm =
    targetFormCode === "RDA-CONSULTANT-Q" ||
    targetFormSlug === "consultant" ||
    targetFormSlug === "consultor" ||
    targetFormSlug === "form3" ||
    targetFormSlug === "form-3";

  if (isNewForm2) {
    if (normalizedQ.organizationName) businessName = normalizedQ.organizationName.trim();
    const supType = normalizedQ.supplierType || rawQ.supplierType || "Material";
    primarySpeciality = `${supType} Supplier`;
    registrationNumber = `SUP-${Date.now().toString().slice(-6)}`;
  } else if (isConsultantForm) {
    if (normalizedQ.organizationName) businessName = normalizedQ.organizationName.trim();
    primarySpeciality =
      (typeof (normalizedQ as any).consultancySpecialty === "string" ? (normalizedQ as any).consultancySpecialty : "") ||
      (Array.isArray(normalizedQ.areasOfSpecialty) && normalizedQ.areasOfSpecialty.length > 0
        ? normalizedQ.areasOfSpecialty.join(", ")
        : "Consultancy Services");
    registrationNumber =
      typeof (normalizedQ as any).consultantRegNumber === "string"
        ? (normalizedQ as any).consultantRegNumber
        : `CON-${Date.now().toString().slice(-6)}`;
    cidaGrade = "Consultant";
  } else if (normalizedQ.participantCategory === "Supplier") {
    if (normalizedQ.supplierDetails?.companyName) businessName = normalizedQ.supplierDetails.companyName.trim();
    if (normalizedQ.supplierDetails?.province) province = normalizedQ.supplierDetails.province.trim();
    if (normalizedQ.supplierDetails?.district) district = normalizedQ.supplierDetails.district.trim();
    if (normalizedQ.supplierDetails?.materialsSupplied?.length) {
      primarySpeciality = normalizedQ.supplierDetails.materialsSupplied.join(", ");
    }
    registrationNumber = `SUP-${Date.now().toString().slice(-6)}`;
  } else if (normalizedQ.participantCategory === "Government Officer") {
    primarySpeciality = "Government Stakeholder";
    registrationNumber = `GOV-${Date.now().toString().slice(-6)}`;
  } else if (normalizedQ.participantCategory === "Contractor") {
    if (normalizedQ.ictadRegistrationNumber) {
      registrationNumber = normalizedQ.ictadRegistrationNumber.trim().toUpperCase();
    } else {
      registrationNumber = (payload.registrationNumber || `REG-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
    }
    if (normalizedQ.cidaGrade) cidaGrade = normalizedQ.cidaGrade;
    if (normalizedQ.areasOfSpecialty?.length) {
      primarySpeciality = normalizedQ.areasOfSpecialty
        .map((s: string) => (s === "Other" && normalizedQ.specialtyOther ? `Other (${normalizedQ.specialtyOther})` : s))
        .join(", ");
    }
  } else if (normalizedQ.willParticipate === "No") {
    primarySpeciality = "Non-Attendee";
    registrationNumber = `NON-${Date.now().toString().slice(-6)}`;
  }

  const contactOfficer = {
    name: payload.contactOfficer?.name?.trim() || normalizedQ.participant1?.fullName?.trim() || "Authorized Representative",
    designation: payload.contactOfficer?.designation?.trim() || normalizedQ.participant1?.designation?.trim() || "Authorized Officer",
    phone: payload.contactOfficer?.phone?.trim() || normalizedQ.participant1?.mobileNumber?.trim() || normalizedQ.contactNumber?.trim() || "",
    email: payload.contactOfficer?.email?.trim().toLowerCase() || normalizedQ.participant1?.email?.trim().toLowerCase() || normalizedQ.email?.trim().toLowerCase() || "",
  };

  // Run in parallel: 1. Generate reference, 2. Get questionnaire schema, 3. Check duplicate contractor reg if Contractor, 4. Check duplicate email
  const candidateEmail = (
    normalizedQ.email ||
    rawQ.email ||
    contactOfficer.email ||
    normalizedQ.participant1?.email ||
    ""
  ).trim().toLowerCase();

  const directFormScopeFilter = getFormScopeFilter(
    isNewForm2 ? "RDA-SUPPLIER-Q" : isConsultantForm ? "RDA-CONSULTANT-Q" : targetFormCode,
    targetFormSlug,
    normalizedQ.participantCategory
  );

  const [permanentRef, activePublished, duplicateCheck, duplicateEmailCheck] = await Promise.all([
    isNewForm2
      ? generateSupplierRegistrationReference(new Date().getFullYear())
      : isConsultantForm
        ? generateConsultantRegistrationReference(new Date().getFullYear())
        : generatePermanentRegistrationReference(new Date().getFullYear()),
    getCachedPublishedQuestionnaire(targetFormCode),
    normalizedQ.participantCategory === "Contractor" && registrationNumber && !registrationNumber.startsWith("REG-")
      ? Contractor.findOne({ registrationNumber, status: { $in: ["Verified", "Pending_Review"] } }).select("_id").lean()
      : Promise.resolve(null),
    candidateEmail
      ? Submission.findOne({
        status: { $in: ["Submitted", "Under_Review", "Verified"] },
        ...(directFormScopeFilter
          ? {
              $and: [
                directFormScopeFilter,
                {
                  $or: [
                    { "questionnaireData.email": candidateEmail },
                    { "questionnaireData.participant1.email": candidateEmail },
                    { "questionnaireData._emailSentTo": candidateEmail },
                  ],
                },
              ],
            }
          : {
              formId: { $nin: ["RDA-SUPPLIER-Q", "RDA-CONSULTANT-Q"] },
              $or: [
                { "questionnaireData.email": candidateEmail },
                { "questionnaireData.participant1.email": candidateEmail },
                { "questionnaireData._emailSentTo": candidateEmail },
              ],
            }),
      }).select("submissionReference").lean()
      : Promise.resolve(null),
  ]);

  if (duplicateCheck) {
    throw new Error(`ICTAD registration number ${registrationNumber} is already registered in the system. Each contractor must enter a unique registration number.`);
  }

  if (duplicateEmailCheck) {
    throw new Error(
      `The email address "${candidateEmail}" has already been used for an official registration (${(duplicateEmailCheck as any).submissionReference}). Each organization may only submit once per email address.`
    );
  }

  const submittedAt = new Date();

  // CHECK: If an existing Draft submission already exists for this candidateEmail or organization,
  // PROMOTE that same draft into "Submitted" rather than creating a brand-new submission!
  const draftLookupConditions: any[] = [];
  if (candidateEmail && candidateEmail !== "contact@rda.gov.lk") {
    const escapedEmail = candidateEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    const emailRegex = { $regex: `^${escapedEmail}$`, $options: "i" };
    draftLookupConditions.push(
      { "questionnaireData.email": emailRegex },
      { "questionnaireData.participant1.email": emailRegex },
      { "questionnaireData.supplierDetails.officialEmail": emailRegex }
    );
  }
  if (
    (!(isNewForm2 || isConsultantForm) || !candidateEmail) &&
    businessName &&
    businessName !== "Registered Organization" &&
    businessName !== "New Registration Draft"
  ) {
    const escapedOrg = businessName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    draftLookupConditions.push(
      { "questionnaireData.organizationName": { $regex: `^${escapedOrg}$`, $options: "i" } },
      { "questionnaireData.supplierDetails.companyName": { $regex: `^${escapedOrg}$`, $options: "i" } }
    );
  }

  let existingDraftToPromote = null;
  if (draftLookupConditions.length > 0) {
    const promoteQuery: Record<string, unknown> = {
      status: "Draft",
      ...(directFormScopeFilter
        ? { $and: [{ $or: draftLookupConditions }, directFormScopeFilter] }
        : { $or: draftLookupConditions }),
    };
    existingDraftToPromote = await Submission.findOne(promoteQuery).sort({ updatedAt: -1, createdAt: -1 });
  }

  let finalRef = permanentRef;

  let activeContractorId: any = null;

  if (existingDraftToPromote) {
    // Reuse the exact existing draft submission record and reference
    finalRef = existingDraftToPromote.submissionReference || permanentRef;
    let contractor = await Contractor.findById(existingDraftToPromote.contractor);

    if (!contractor) {
      contractor = await Contractor.create({
        registrationNumber: registrationNumber || `REG-${Date.now().toString().slice(-6)}`,
        businessName,
        businessRegistrationNumber: payload.businessRegistrationNumber?.trim() || "",
        cidaGrade: cidaGrade as any,
        primarySpeciality,
        province: province as any,
        district,
        contactOfficer,
        status: "Pending_Review",
        metadata: {
          formId: isNewForm2 ? "RDA-SUPPLIER-Q" : isConsultantForm ? "RDA-CONSULTANT-Q" : "RDA-ICDP-CONTRACTOR-Q",
          formSlug: isNewForm2 ? "supplier" : isConsultantForm ? "consultant" : "contractor",
          isNewSupplierForm: isNewForm2,
          isConsultantForm,
        },
        isDemoRecord: false,
      });
      existingDraftToPromote.contractor = contractor._id;
    } else {
      contractor.businessName = businessName;
      if (registrationNumber && !registrationNumber.startsWith("REG-") && !registrationNumber.startsWith("DFT-")) {
        contractor.registrationNumber = registrationNumber;
      }
      contractor.status = "Pending_Review";
      contractor.cidaGrade = cidaGrade as any;
      if (primarySpeciality) contractor.primarySpeciality = primarySpeciality;
      contractor.province = province as any;
      if (district) contractor.district = district;
      contractor.contactOfficer = contactOfficer;
      contractor.updatedAt = submittedAt;
    }

    activeContractorId = contractor._id;

    existingDraftToPromote.status = "Submitted";
    existingDraftToPromote.submittedAt = submittedAt;
    existingDraftToPromote.updatedAt = submittedAt;
    existingDraftToPromote.createdAt = submittedAt;
    existingDraftToPromote.provincialOffice = province;
    if (isNewForm2) {
      existingDraftToPromote.formId = "RDA-SUPPLIER-Q";
      existingDraftToPromote.formSlug = "supplier";
    } else if (isConsultantForm) {
      existingDraftToPromote.formId = "RDA-CONSULTANT-Q";
      existingDraftToPromote.formSlug = "consultant";
    }
    existingDraftToPromote.questionnaireData = normalizedQ as unknown as Record<string, unknown>;
    existingDraftToPromote.isViewed = false;
    existingDraftToPromote.editRequested = false;
    existingDraftToPromote.editRequestReason = undefined;
    existingDraftToPromote.editRequestedAt = undefined;

    await Promise.all([
      contractor.save(),
      existingDraftToPromote.save(),
      DraftToken.updateMany(
        { submission: existingDraftToPromote._id },
        { $set: { isRevoked: true, revokedAt: submittedAt } }
      ),
    ]);
  } else {
    // No prior draft found: create both Contractor and Submission simultaneously
    const contractorId = new mongoose.Types.ObjectId();
    activeContractorId = contractorId;
    await Promise.all([
      Contractor.create({
        _id: contractorId,
        registrationNumber,
        businessName,
        businessRegistrationNumber: payload.businessRegistrationNumber?.trim() || "",
        cidaGrade: cidaGrade as any,
        primarySpeciality,
        province: province as any,
        district,
        contactOfficer,
        status: "Pending_Review",
        metadata: {
          formId: isNewForm2 ? "RDA-SUPPLIER-Q" : isConsultantForm ? "RDA-CONSULTANT-Q" : "RDA-ICDP-CONTRACTOR-Q",
          formSlug: isNewForm2 ? "supplier" : isConsultantForm ? "consultant" : "contractor",
          isNewSupplierForm: isNewForm2,
          isConsultantForm,
        },
        isDemoRecord: false,
      }),
      Submission.create({
        submissionReference: permanentRef,
        contractor: contractorId,
        submissionType: "Annual_Capacity_Declaration",
        provincialOffice: province,
        status: "Submitted",
        submittedAt,
        schemaVersion: isNewForm2
          ? "1.0.0-supplier-form"
          : isConsultantForm
            ? "1.0.0-consultant-form"
            : (activePublished?.version || "2.0.0-official-form"),
        formId: isNewForm2 ? "RDA-SUPPLIER-Q" : isConsultantForm ? "RDA-CONSULTANT-Q" : "RDA-ICDP-CONTRACTOR-Q",
        formSlug: isNewForm2 ? "supplier" : isConsultantForm ? "consultant" : "contractor",
        questionnaireId: activePublished?._id,
        questionnaireVersion: activePublished?.version,
        questionnaireData: normalizedQ as unknown as Record<string, unknown>,
        attachments: [],
        isDemoRecord: false,
        isViewed: false,
      }),
    ]);
  }

  // Clean up any remaining draft submissions with this same email to prevent duplicates in admin account
  if (candidateEmail && candidateEmail !== "contact@rda.gov.lk") {
    const emailMatches = [
      { "questionnaireData.email": candidateEmail },
      { "questionnaireData.participant1.email": candidateEmail },
    ];
    const staleDrafts = await Submission.find({
      status: "Draft",
      ...(directFormScopeFilter
        ? { $and: [{ $or: emailMatches }, directFormScopeFilter] }
        : { $or: emailMatches }),
    }).select("_id contractor").lean();

    if (staleDrafts.length > 0) {
      const draftIds = staleDrafts.map((d) => d._id);
      const draftContractorIds = staleDrafts
        .map((d: any) => d.contractor)
        .filter((cId: any) => cId && (!activeContractorId || cId.toString() !== activeContractorId.toString()));
      await Promise.all([
        Submission.deleteMany({ _id: { $in: draftIds } }),
        DraftToken.deleteMany({ submission: { $in: draftIds } }),
        Contractor.deleteMany({ _id: { $in: draftContractorIds }, status: "Draft" }),
      ]).catch(() => { });
    }
  }

  // Non-blocking audit log record
  recordActivityLog({
    action: "CONTRACTOR_SUBMISSION_RECEIVED",
    performerName: contactOfficer.name || businessName,
    performerRole: "CONTRACTOR",
    targetType: "Submission",
    targetId: finalRef,
    description: `Official direct contractor submission received from ${businessName} (${registrationNumber})`,
    province: province,
    ipAddress: clientIp || "web-portal",
    metadata: {
      registrationNumber,
      submissionReference: finalRef,
      cidaGrade,
    },
  }).catch((err) => console.error("Non-blocking audit log error:", err));

  // Real-time alert: stakeholder successfully submitted registration form
  const directNotifyTitle = isNewForm2
    ? "New Supplier Registration Submitted"
    : isConsultantForm
    ? "New Consultant Registration Submitted"
    : "New Registration Submitted";
  const directNotifyLink = isNewForm2
    ? `/supplier-submissions?ref=${encodeURIComponent(finalRef)}`
    : isConsultantForm
    ? `/consultants?ref=${encodeURIComponent(finalRef)}`
    : `/submissions?ref=${encodeURIComponent(finalRef)}`;

  createNotification({
    type: "SUBMISSION",
    title: directNotifyTitle,
    message: `${businessName || "Stakeholder"} has submitted official registration (${finalRef})`,
    reference: finalRef,
    link: directNotifyLink,
    metadata: {
      registrationNumber,
      submissionReference: finalRef,
      category: isNewForm2 ? "Supplier" : isConsultantForm ? "Consultant" : (payload.questionnaireData?.participantCategory || "Contractor"),
      attendance: payload.questionnaireData?.willParticipate || "Yes",
    },
  }).catch(() => { });

  return {
    submissionReference: finalRef,
    businessName,
    submittedAt: submittedAt.toISOString(),
    provincialOffice: province,
    questionnaireData: rawQ,
    contactOfficer,
  };
}

/**
 * Contractor requests permission from the RDA Administrator to make changes
 * to their previously submitted registration.
 */
export async function requestEditPermission(
  identifier: string,
  reason?: string,
  options: { isAdmin?: boolean; verifiedSubmissionIds?: string[] } = {}
): Promise<{
  success: boolean;
  submissionReference: string;
  message: string;
  editRequestedAt: string;
}> {
  const clean = (identifier || "").trim();
  if (!clean) {
    throw new Error("Submission Reference Number or Token is required to request edit permission.");
  }

  await connectToDatabase();

  let submission: any = null;
  let hasActiveDraftToken = false;
  if (isValidTokenFormat(clean)) {
    const tokenHash = hashResumeToken(clean);
    const draftTokenDoc = await DraftToken.findOne({ tokenHash });
    if (draftTokenDoc) {
      submission = await Submission.findById(draftTokenDoc.submission);
      hasActiveDraftToken = Boolean(
        !draftTokenDoc.isRevoked &&
          (!draftTokenDoc.expiresAt || new Date() <= draftTokenDoc.expiresAt)
      );
    }
  }

  if (!submission) {
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    submission = await Submission.findOne({
      submissionReference: { $regex: new RegExp(`^${escaped}$`, "i") },
    });
  }

  if (!submission && clean.includes("@")) {
    const candidateEmail = clean.toLowerCase().trim();
    submission = await Submission.findOne({
      $or: [
        { "questionnaireData.email": candidateEmail },
        { "questionnaireData.participant1.email": candidateEmail },
        { "questionnaireData._emailSentTo": candidateEmail },
      ],
    }).sort({ updatedAt: -1, createdAt: -1 });
  }

  if (!submission) {
    throw new Error("No registration record was found matching your Reference Number or Email.");
  }

  const isAdmin = Boolean(options.isAdmin);
  const isOtpVerified = Boolean(options.verifiedSubmissionIds?.includes(submission._id.toString()));
  if (!isAdmin && !hasActiveDraftToken && !isOtpVerified) {
    throw new Error("Verification required. Please verify via Email OTP before requesting edit permission.");
  }

  if (submission.status === "Draft") {
    return {
      success: true,
      submissionReference: submission.submissionReference,
      message: "This registration is already in Draft status and open for editing.",
      editRequestedAt: new Date().toISOString(),
    };
  }

  const contractor = await Contractor.findById(submission.contractor).lean();
  const contractorName =
    contractor?.businessName ||
    (submission.questionnaireData as any)?.organizationName ||
    submission.submissionReference;

  const effectiveReason = (reason || "Contractor requested access to make amendments to their submitted filing.").trim();

  submission.editRequested = true;
  submission.editRequestReason = effectiveReason;
  submission.editRequestedAt = new Date();
  await submission.save();

  // Create real-time admin alert notification
  createNotification({
    type: "SUBMISSION",
    title: "Edit Permission Requested",
    message: `${contractorName} requested permission to edit their submitted registration (${submission.submissionReference}). Reason: ${effectiveReason}`,
    reference: submission.submissionReference,
    link: `/submissions?search=${encodeURIComponent(submission.submissionReference)}`,
    metadata: {
      submissionReference: submission.submissionReference,
      contractorName,
      reason: effectiveReason,
      action: "EDIT_PERMISSION_REQUESTED",
    },
  }).catch(() => { });

  // Record audit log
  recordActivityLog({
    action: "STATUS_CHANGE",
    targetType: "Submission",
    targetId: submission._id.toString(),
    description: `Contractor requested edit access for ${submission.submissionReference}. Reason: ${effectiveReason}`,
    metadata: {
      submissionReference: submission.submissionReference,
      reason: effectiveReason,
    },
  }).catch(() => { });

  return {
    success: true,
    submissionReference: submission.submissionReference,
    message: "Edit permission request submitted to RDA Administrator successfully.",
    editRequestedAt: submission.editRequestedAt.toISOString(),
  };
}

/**
 * Deduplicate all existing unsubmitted Draft submissions in the system.
 * Groups Draft submissions by normalized email (or organization name if no email),
 * retains the single newest draft for each unique entity, and safely removes stale duplicates.
 */
export async function deduplicateDraftSubmissions(): Promise<number> {
  await connectToDatabase();

  const allDrafts = await Submission.find({ status: "Draft" })
    .select("_id submissionReference formId formSlug contractor questionnaireData createdAt updatedAt")
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

  if (!allDrafts || allDrafts.length <= 1) {
    return 0;
  }

  const seenEntities = new Set<string>();
  const dupSubIds: any[] = [];
  const dupContractorIds: any[] = [];
  const keptContractorIds = new Set<string>();

  for (const draft of allDrafts) {
    const q = (draft.questionnaireData || {}) as Record<string, any>;
    const fid = (draft as any).formId || "";
    const fslug = String((draft as any).formSlug || "").toLowerCase();
    const isForm2 = fid === "RDA-SUPPLIER-Q" || fslug === "supplier";
    const isForm3 =
      fid === "RDA-CONSULTANT-Q" ||
      ["consultant", "consultor", "form3", "form-3"].includes(fslug) ||
      q.participantCategory === "Consultant";
    const formPrefix = isForm2 ? "supplier:" : isForm3 ? "consultant:" : "";

    const email = (
      q.email ||
      q.participant1?.email ||
      q.supplierDetails?.officialEmail ||
      ""
    ).trim().toLowerCase();

    const org = (
      q.organizationName ||
      q.supplierDetails?.companyName ||
      ""
    ).trim().toLowerCase();

    const contractorIdStr = draft.contractor ? draft.contractor.toString() : "";

    // Determine uniqueness key: prioritize email, fallback to org name if no email
    let key = "";
    if (email && email !== "contact@rda.gov.lk" && email !== "contact@contractor.lk") {
      key = `${formPrefix}email:${email}`;
    } else if (org && org !== "new registration draft") {
      key = `${formPrefix}org:${org}`;
    }

    if (key) {
      if (seenEntities.has(key)) {
        // This is an older duplicate draft for the same entity
        dupSubIds.push(draft._id);
        if (contractorIdStr) {
          dupContractorIds.push(draft.contractor);
        }
      } else {
        // This is the newest/primary draft to keep
        seenEntities.add(key);
        if (contractorIdStr) {
          keptContractorIds.add(contractorIdStr);
        }
      }
    }
  }

  if (dupSubIds.length > 0) {
    // Only delete contractor records that aren't used by the kept drafts
    const contractorsToDelete = dupContractorIds.filter(
      (cId) => !keptContractorIds.has(cId.toString())
    );

    await Promise.all([
      Submission.deleteMany({ _id: { $in: dupSubIds } }),
      DraftToken.deleteMany({ submission: { $in: dupSubIds } }),
      Contractor.deleteMany({ _id: { $in: contractorsToDelete }, status: "Draft" }),
    ]).catch(() => { });
  }

  return dupSubIds.length;
}

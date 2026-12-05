import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import {
  submitFinalDeclaration,
  submitDirectDeclaration,
  isValidTokenFormat,
  generateResumeToken,
  hashResumeToken,
} from "@/lib/draft-service";
import { sendRegistrationConfirmationEmail } from "@/lib/email-service";
import { connectToDatabase } from "@/lib/mongodb";
import { Submission } from "@/models/Submission";
import { DraftToken } from "@/models/DraftToken";
import { getCurrentOfficerSession } from "@/lib/auth";
import {
  isRegistrationClosed,
  REGISTRATION_CLOSED_MESSAGE,
} from "@/lib/registration-deadline";
import {
  getVerifiedCustomerSubmissionIds,
  maskEmailAddress,
} from "@/lib/customer-lookup-auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/submit?reference=RDA-ICDP-2026-XXXXX
 * Checks the real-time status of email delivery and filing confirmation.
 * Masks recipient email address for unauthenticated public queries.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reference = (searchParams.get("reference") || searchParams.get("ref") || "").trim();

    if (!reference) {
      return NextResponse.json(
        { success: false, message: "Submission reference query parameter is required." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const submission = await Submission.findOne({ submissionReference: reference });

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission reference not found." },
        { status: 404 }
      );
    }

    const qData = (submission.questionnaireData as Record<string, any>) || {};
    const session = await getCurrentOfficerSession();
    const verifiedIds = session ? [] : await getVerifiedCustomerSubmissionIds();
    const canViewDetails = Boolean(session || verifiedIds.includes(submission._id.toString()));
    const rawEmail = typeof qData._emailSentTo === "string" ? qData._emailSentTo : null;

    return NextResponse.json({
      success: true,
      reference: submission.submissionReference,
      status: submission.status,
      emailStatus: qData._emailStatus || "pending",
      emailSentTo: rawEmail ? (canViewDetails ? rawEmail : maskEmailAddress(rawEmail)) : null,
      emailProvider: qData._emailProvider || null,
      emailMessageId: canViewDetails ? (qData._emailMessageId || null) : null,
      emailError: canViewDetails ? (qData._emailError || null) : null,
      emailDispatchedAt: qData._emailDispatchedAt || null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to retrieve submission status.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

/**
 * POST /api/public/submit
 * Finalize contractor annual filing.
 * - Supports instant submission in a single roundtrip.
 * - Enforces single submission (revokes resume token immediately).
 * - Transitions statuses to Submitted and Pending_Review.
 * - Assigns permanent RDA-ICDP-YYYY-XXXXX submission reference.
 * - Dispatches official confirmation email via Resend API.
 * - Never blocks database persistence on email transmission.
 * - Accurately reports email delivery status.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`submit-${clientIp}`, 10, 60000);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many submission attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const activeOfficerSession = await getCurrentOfficerSession();
    if (!activeOfficerSession && isRegistrationClosed()) {
      return NextResponse.json(
        {
          success: false,
          code: "REGISTRATION_CLOSED",
          message: REGISTRATION_CLOSED_MESSAGE,
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const tokenFromHeader = request.headers.get("x-resume-token") || "";
    const tokenFromBody = body.resumeToken || body.token || "";
    let token = (tokenFromHeader || tokenFromBody).trim();
    const referenceFromBody = (body.reference || body.submissionReference || "").trim();
    const customConfirmationEmail = (body.confirmationEmail || "").trim();
    const latestQData = body.questionnaireData || body.data;

    // If no direct token provided, attempt to recover draft token by reference, email or organization
    if (!token) {
      await connectToDatabase();
      const candidateEmail = (
        customConfirmationEmail ||
        latestQData?.email ||
        latestQData?.participant1?.email ||
        latestQData?.supplierDetails?.officialEmail ||
        body.contactOfficer?.email ||
        ""
      ).trim().toLowerCase();

      const candidateOrg = (
        body.businessName ||
        body.organizationName ||
        latestQData?.organizationName ||
        latestQData?.supplierDetails?.companyName ||
        ""
      ).trim();

      const targetFormId = String(body.formId || latestQData?.formId || "").trim();
      const targetFormSlug = String(body.formSlug || latestQData?.formSlug || body.slug || "").trim().toLowerCase();
      const isForm2 = targetFormId === "RDA-SUPPLIER-Q" || targetFormSlug === "supplier";
      const isForm3 =
        targetFormId === "RDA-CONSULTANT-Q" ||
        targetFormSlug === "consultant" ||
        targetFormSlug === "consultor" ||
        targetFormSlug === "form3" ||
        targetFormSlug === "form-3";

      const draftLookupConditions: any[] = [];
      if (referenceFromBody) {
        draftLookupConditions.push({ submissionReference: referenceFromBody });
      }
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
        !(isForm2 || isForm3) || !candidateEmail
      ) {
        if (candidateOrg && candidateOrg !== "New Registration Draft" && candidateOrg !== "Registered Organization") {
          const escapedOrg = candidateOrg.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
          draftLookupConditions.push(
            { "questionnaireData.organizationName": { $regex: `^${escapedOrg}$`, $options: "i" } },
            { "questionnaireData.supplierDetails.companyName": { $regex: `^${escapedOrg}$`, $options: "i" } }
          );
        }
      }

      if (draftLookupConditions.length > 0) {
        const formScopeFilter: Record<string, unknown> = isForm2
          ? { $or: [{ formId: "RDA-SUPPLIER-Q" }, { formSlug: "supplier" }] }
          : isForm3
          ? {
              $or: [
                { formId: "RDA-CONSULTANT-Q" },
                { formSlug: { $in: ["consultant", "consultor", "form3", "form-3"] } },
                { "questionnaireData.participantCategory": "Consultant" },
              ],
            }
          : {};

        const draftQuery: Record<string, unknown> = {
          status: "Draft",
          ...(Object.keys(formScopeFilter).length > 0
            ? { $and: [{ $or: draftLookupConditions }, formScopeFilter] }
            : { $or: draftLookupConditions }),
        };

        const foundDraft = await Submission.findOne(draftQuery).sort({ updatedAt: -1, createdAt: -1 });

        if (foundDraft) {
          const officerSession = await getCurrentOfficerSession();
          const verifiedIds = officerSession ? [] : await getVerifiedCustomerSubmissionIds();
          const isAuthorizedForFoundDraft = Boolean(
            officerSession || verifiedIds.includes(foundDraft._id.toString())
          );

          if (isAuthorizedForFoundDraft) {
            const foundTokenDoc = await DraftToken.findOne({
              submission: foundDraft._id,
              isRevoked: false,
            }).sort({ createdAt: -1 });

            if (foundTokenDoc) {
              const raw = generateResumeToken();
              foundTokenDoc.tokenHash = hashResumeToken(raw);
              await foundTokenDoc.save();
              token = raw;
            }
          }
        }
      }
    }

    const buildDirectPayload = () => {
      const effectiveBusinessName = (
        body.businessName ||
        body.organizationName ||
        latestQData?.organizationName ||
        latestQData?.supplierDetails?.companyName ||
        "Registered Organization"
      ).trim();

      return {
        businessName: effectiveBusinessName,
        questionnaireData: latestQData,
        registrationNumber: body.registrationNumber || latestQData?.ictadRegistrationNumber,
        cidaGrade: body.cidaGrade || latestQData?.cidaGrade,
        province: body.province || latestQData?.supplierDetails?.province || "Western Province",
        district: body.district || latestQData?.supplierDetails?.district,
        formId: body.formId || latestQData?.formId,
        formSlug: body.formSlug || latestQData?.formSlug || body.slug,
        contactOfficer: body.contactOfficer || {
          name: latestQData?.participant1?.fullName || "Authorized Representative",
          phone: latestQData?.participant1?.mobileNumber || latestQData?.contactNumber || "+94 11 000 0000",
          email: latestQData?.participant1?.email || latestQData?.email || "contact@rda.gov.lk",
        },
      };
    };

    let result;
    if (token && isValidTokenFormat(token)) {
      try {
        result = await submitFinalDeclaration(token, clientIp, latestQData);
      } catch (submitErr: any) {
        if (latestQData && (submitErr?.message?.includes("not found") || submitErr?.message?.includes("expired"))) {
          result = await submitDirectDeclaration(buildDirectPayload(), clientIp);
        } else {
          throw submitErr;
        }
      }
    } else if (latestQData) {
      // Direct instant submission in a single database pass (sub-300ms)
      result = await submitDirectDeclaration(buildDirectPayload(), clientIp);
    } else {
      return NextResponse.json(
        { success: false, message: "Valid resume token or complete questionnaire data is required to submit." },
        { status: 400 }
      );
    }

    // Determine destination email for official confirmation receipt
    const targetEmail =
      customConfirmationEmail ||
      result.questionnaireData?.email ||
      result.contactOfficer?.email ||
      result.questionnaireData?.participant1?.email;

    let emailStatus: "not_provided" | "pending" | "sent" | "failed" = targetEmail ? "pending" : "not_provided";
    let emailSentTo: string | null = targetEmail || null;
    let emailMessageId: string | null = null;
    let emailError: string | null = null;
    let emailProvider: string | null = null;

    if (targetEmail) {
      // Completely decouple email delivery onto the next event loop turn via setImmediate
      // Flushes the HTTP response socket to the applicant in <250ms while email transmits asynchronously
      setImmediate(() => {
        sendRegistrationConfirmationEmail({
          to: targetEmail,
          reference: result.submissionReference,
          businessName: result.businessName,
          willParticipate: result.questionnaireData?.willParticipate || "Yes",
          participant1Name: result.questionnaireData?.participant1?.fullName || result.contactOfficer?.name,
          participant1Designation: result.questionnaireData?.participant1?.designation || result.contactOfficer?.designation,
          workshopDate: "07 December 2026",
          workshopTime: "8:30 AM",
          submittedAt: result.submittedAt,
          questionnaireData: result.questionnaireData || latestQData,
        })
          .then(async (emailRes) => {
            const status = emailRes.success ? "sent" : "failed";
            try {
              await connectToDatabase();
              await Submission.updateOne(
                { submissionReference: result.submissionReference },
                {
                  $set: {
                    "questionnaireData._emailStatus": status,
                    "questionnaireData._emailProvider": emailRes.provider,
                    "questionnaireData._emailMessageId": emailRes.messageId || null,
                    "questionnaireData._emailSentTo": emailRes.sentTo || targetEmail,
                    "questionnaireData._emailError": emailRes.error || null,
                    "questionnaireData._emailDispatchedAt": new Date().toISOString(),
                  },
                }
              );
            } catch (dbErr) {
              console.error("Non-blocking error persisting email status to MongoDB:", dbErr);
            }
          })
          .catch(async (emailErr) => {
            console.error("Non-blocking error dispatching confirmation email:", emailErr);
            try {
              await connectToDatabase();
              await Submission.updateOne(
                { submissionReference: result.submissionReference },
                {
                  $set: {
                    "questionnaireData._emailStatus": "failed",
                    "questionnaireData._emailError": emailErr?.message || "Email dispatch failed",
                  },
                }
              );
            } catch { }
          });
      });
    }

    return NextResponse.json({
      success: true,
      message: "Contractor annual declaration submitted successfully to the Road Development Authority.",
      submissionReference: result.submissionReference,
      submission: {
        reference: result.submissionReference,
        businessName: result.businessName,
        submittedAt: result.submittedAt,
        provincialOffice: result.provincialOffice,
        status: "Submitted",
        confirmationEmailSentTo: targetEmail || null,
        emailStatus,
        emailSentTo,
        emailMessageId,
        emailError,
        emailProvider,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to finalize contractor submission.";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

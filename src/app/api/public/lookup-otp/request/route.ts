import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { getCurrentOfficerSession } from "@/lib/auth";
import { LookupOtp } from "@/models";
import { sendLookupOtpEmail } from "@/lib/email-service";
import {
  collectSubmissionEmails,
  findSubmissionByCustomerQuery,
  generateNumericOtpCode,
  getVerifiedCustomerSubmissionIds,
  hashLookupOtpCode,
  isValidEmailFormat,
  maskEmailAddress,
} from "@/lib/customer-lookup-auth";
import { recordActivityLog } from "@/lib/audit";

const OTP_EXPIRATION_MINUTES = 10;

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const ipLimit = checkRateLimit(`lookup-otp-req-ip-${clientIp}`, 12, 10 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many verification requests. Please wait a few minutes before retrying.",
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const query = String(body.query || body.identifier || body.ref || "").trim();

    if (!query || query.length < 3) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter a valid Reference Number, Email Address, or ICTAD Registration Number.",
        },
        { status: 400 }
      );
    }

    // Authenticated RDA administrators bypass customer OTP verification
    const officerSession = await getCurrentOfficerSession();
    if (officerSession) {
      return NextResponse.json({
        success: true,
        bypassOtp: true,
        query,
      });
    }

    const match = await findSubmissionByCustomerQuery(query);
    if (!match) {
      return NextResponse.json(
        {
          success: false,
          message:
            "No registration or draft was found matching your Reference Number, Email, or ICTAD Registration Number.",
        },
        { status: 404 }
      );
    }

    const { submission, contractor, matchedBy, searchedEmail } = match;
    const submissionIdStr = submission._id.toString();

    // Check if this browser session already verified OTP for this specific submission
    const verifiedIds = await getVerifiedCustomerSubmissionIds();
    if (verifiedIds.includes(submissionIdStr)) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        submissionReference: submission.submissionReference,
      });
    }

    // Per-submission rate limit to prevent spamming a registrant's inbox
    const subLimit = checkRateLimit(`lookup-otp-sub-${submissionIdStr}`, 4, 10 * 60 * 1000);
    if (!subLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many verification codes sent for this registration. Please check your email inbox or wait 10 minutes before requesting another code.",
        },
        { status: 429 }
      );
    }

    let targetEmails: string[] = [];
    if (matchedBy === "email" && searchedEmail && isValidEmailFormat(searchedEmail)) {
      targetEmails = [searchedEmail];
    } else {
      targetEmails = collectSubmissionEmails(submission, contractor).slice(0, 2);
    }

    if (targetEmails.length === 0) {
      return NextResponse.json(
        {
          success: false,
          noEmailRegistered: true,
          message:
            "No registered email address was found on this draft for OTP verification. Please resume it from the browser where it was started or contact RDA Administration.",
        },
        { status: 400 }
      );
    }

    const challengeId = crypto.randomBytes(24).toString("hex");
    const otpCode = generateNumericOtpCode();
    const codeHash = hashLookupOtpCode(challengeId, otpCode);
    const expiresAt = new Date(Date.now() + OTP_EXPIRATION_MINUTES * 60 * 1000);
    const maskedRecipients = targetEmails.map(maskEmailAddress);

    await LookupOtp.create({
      challengeId,
      submissionId: submission._id,
      submissionReference: submission.submissionReference,
      codeHash,
      maskedRecipients,
      attempts: 0,
      maxAttempts: 5,
      expiresAt,
      ipAddress: clientIp,
    });

    const emailResults = await Promise.all(
      targetEmails.map((recipient) =>
        sendLookupOtpEmail({
          to: recipient,
          code: otpCode,
          expiresMinutes: OTP_EXPIRATION_MINUTES,
        })
      )
    );

    const anySent = emailResults.some((r) => r.success);
    if (!anySent) {
      await LookupOtp.deleteOne({ challengeId }).catch(() => {});
      return NextResponse.json(
        {
          success: false,
          message:
            "Failed to send verification code to the registered email address. Please try again shortly or contact RDA Administration.",
        },
        { status: 502 }
      );
    }

    recordActivityLog({
      action: "CUSTOMER_LOOKUP_OTP_SENT",
      performerName: "Public Applicant",
      performerRole: "PUBLIC",
      targetType: "Submission",
      targetId: submission.submissionReference,
      description: `Sent 6-digit lookup verification OTP for ${submission.submissionReference} to ${maskedRecipients.join(", ")}`,
      ipAddress: clientIp,
      metadata: {
        submissionReference: submission.submissionReference,
        matchedBy,
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      challengeId,
      maskedEmail: maskedRecipients.join(" / "),
      expiresInSeconds: OTP_EXPIRATION_MINUTES * 60,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to initiate verification.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { connectToDatabase } from "@/lib/mongodb";
import { LookupOtp } from "@/models";
import { getDraftByToken } from "@/lib/draft-service";
import {
  getCustomerLookupCookieOptions,
  getVerifiedCustomerSubmissionIds,
  signCustomerLookupToken,
  verifyLookupOtpCodeHash,
} from "@/lib/customer-lookup-auth";
import { recordActivityLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`lookup-otp-verify-${clientIp}`, 20, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many verification attempts. Please wait a few minutes before retrying.",
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const challengeId = String(body.challengeId || "").trim();
    const code = String(body.code || "").replace(/\s+/g, "").trim();

    if (!challengeId || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter the valid 6-digit numeric verification code sent to your email.",
        },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const otpDoc = await LookupOtp.findOne({ challengeId });

    if (!otpDoc) {
      return NextResponse.json(
        {
          success: false,
          expired: true,
          message: "Verification session not found or has expired. Please request a new code.",
        },
        { status: 404 }
      );
    }

    if (otpDoc.consumedAt) {
      return NextResponse.json(
        {
          success: false,
          expired: true,
          message: "This verification code has already been used. Please request a new code.",
        },
        { status: 400 }
      );
    }

    if (new Date() > otpDoc.expiresAt) {
      return NextResponse.json(
        {
          success: false,
          expired: true,
          message: "This verification code has expired. Please click Resend Code to get a new one.",
        },
        { status: 400 }
      );
    }

    if (otpDoc.attempts >= otpDoc.maxAttempts) {
      return NextResponse.json(
        {
          success: false,
          locked: true,
          message: "Too many incorrect codes entered. Please request a new verification code.",
        },
        { status: 429 }
      );
    }

    const isMatch = verifyLookupOtpCodeHash(challengeId, code, otpDoc.codeHash);
    if (!isMatch) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      const remaining = Math.max(0, otpDoc.maxAttempts - otpDoc.attempts);
      return NextResponse.json(
        {
          success: false,
          remainingAttempts: remaining,
          locked: remaining === 0,
          message:
            remaining > 0
              ? `Incorrect verification code. You have ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Maximum attempts reached. Please request a new verification code.",
        },
        { status: 400 }
      );
    }

    // Consume challenge (single-use)
    otpDoc.consumedAt = new Date();
    await otpDoc.save();

    const verifiedId = otpDoc.submissionId.toString();
    const existingIds = await getVerifiedCustomerSubmissionIds();
    const updatedIds = Array.from(new Set([...existingIds, verifiedId]));

    const signedCookieToken = await signCustomerLookupToken(updatedIds);
    const cookieOpts = getCustomerLookupCookieOptions();

    const draft = await getDraftByToken(otpDoc.submissionReference, {
      isAdmin: false,
      verifiedSubmissionIds: updatedIds,
    });

    recordActivityLog({
      action: "CUSTOMER_LOOKUP_VERIFIED",
      performerName: draft.contractor?.businessName || otpDoc.submissionReference,
      performerRole: "PUBLIC",
      targetType: "Submission",
      targetId: otpDoc.submissionReference,
      description: `Customer verified OTP access to view ${otpDoc.submissionReference}`,
      ipAddress: clientIp,
      metadata: {
        submissionReference: otpDoc.submissionReference,
      },
    }).catch(() => {});

    const response = NextResponse.json({
      success: true,
      verified: true,
      draft,
      data: draft,
    });
    response.cookies.set(cookieOpts.name, signedCookieToken, {
      httpOnly: cookieOpts.httpOnly,
      secure: cookieOpts.secure,
      sameSite: cookieOpts.sameSite,
      path: cookieOpts.path,
      maxAge: cookieOpts.maxAge,
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to verify OTP code.";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

export async function DELETE() {
  const cookieOpts = getCustomerLookupCookieOptions();
  const response = NextResponse.json({ success: true });
  response.cookies.set(cookieOpts.name, "", {
    httpOnly: cookieOpts.httpOnly,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    maxAge: 0,
  });
  return response;
}

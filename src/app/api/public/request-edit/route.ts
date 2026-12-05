import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { getCurrentOfficerSession } from "@/lib/auth";
import {
  isRegistrationClosed,
  REGISTRATION_CLOSED_MESSAGE,
} from "@/lib/registration-deadline";
import { getVerifiedCustomerSubmissionIds } from "@/lib/customer-lookup-auth";
import { requestEditPermission } from "@/lib/draft-service";

/**
 * POST /api/public/request-edit
 * Allows an authenticated admin, OTP-verified registrant, or active draft holder to request edit permission.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`request-edit-${clientIp}`, 30, 60000);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: "Rate limit exceeded. Please wait a moment before retrying." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const reference = (body.reference || body.ref || body.token || "").trim();
    const reason = (body.reason || "").trim();

    if (!reference) {
      return NextResponse.json(
        { success: false, message: "Submission reference number or resume token is required." },
        { status: 400 }
      );
    }

    const session = await getCurrentOfficerSession();
    if (!session && isRegistrationClosed()) {
      return NextResponse.json(
        {
          success: false,
          code: "REGISTRATION_CLOSED",
          message: REGISTRATION_CLOSED_MESSAGE,
        },
        { status: 403 }
      );
    }
    const verifiedSubmissionIds = session ? [] : await getVerifiedCustomerSubmissionIds();

    const result = await requestEditPermission(reference, reason, {
      isAdmin: Boolean(session),
      verifiedSubmissionIds,
    });
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to process edit request.";
    const status = message.toLowerCase().includes("verification required") ? 403 : 400;
    return NextResponse.json({ success: false, message }, { status });
  }
}

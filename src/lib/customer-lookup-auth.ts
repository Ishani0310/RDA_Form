import crypto from "crypto";
import { cookies } from "next/headers";
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { connectToDatabase } from "@/lib/mongodb";
import { Contractor, DraftToken, Submission } from "@/models";
import { getAuthSecret } from "@/lib/session";

export const CUSTOMER_LOOKUP_COOKIE_NAME = "rda_customer_access";
const CUSTOMER_ACCESS_TTL_SECONDS = 30 * 60; // 30 minutes
const MAX_VERIFIED_SUBMISSIONS_IN_COOKIE = 5;

const PLACEHOLDER_EMAILS = new Set([
  "contact@rda.gov.lk",
  "contact@contractor.lk",
  "noreply@rda.gov.lk",
]);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getOtpHmacSecret(): string {
  return process.env.AUTH_SECRET || "rda-sri-lanka-gov-sec-auth-token-key-2026-fallback-dev";
}

export function hashLookupOtpCode(challengeId: string, code: string): string {
  return crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${challengeId}:${code.trim()}`)
    .digest("hex");
}

export function verifyLookupOtpCodeHash(
  challengeId: string,
  code: string,
  expectedHash: string
): boolean {
  const actualHex = hashLookupOtpCode(challengeId, code);
  const a = Buffer.from(actualHex, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateNumericOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function maskEmailAddress(email: string): string {
  const trimmed = (email || "").trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return "***";

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const dotIndex = domain.lastIndexOf(".");
  const domainName = dotIndex > 0 ? domain.slice(0, dotIndex) : domain;
  const tld = dotIndex > 0 ? domain.slice(dotIndex) : "";

  const maskedLocal =
    local.length <= 2
      ? `${local[0] || "*"}***`
      : `${local.slice(0, 2)}${"*".repeat(Math.min(5, local.length - 2))}${local.length > 4 ? local.slice(-1) : ""}`;

  const maskedDomain =
    domainName.length <= 2
      ? `${domainName[0] || "*"}***`
      : `${domainName.slice(0, 2)}${"*".repeat(Math.min(5, domainName.length - 2))}`;

  return `${maskedLocal}@${maskedDomain}${tld}`;
}

export function collectSubmissionEmails(submission: any, contractor?: any): string[] {
  const q = (submission?.questionnaireData as Record<string, any>) || {};
  const candidates = [
    q.email,
    q._emailSentTo,
    q.supplierDetails?.officialEmail,
    contractor?.contactOfficer?.email,
    q.participant1?.email,
  ];

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    const normalized = raw.trim().toLowerCase();
    if (!normalized || PLACEHOLDER_EMAILS.has(normalized) || !isValidEmailFormat(normalized)) {
      continue;
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      unique.push(normalized);
    }
  }
  return unique;
}

export async function findSubmissionByCustomerQuery(rawQuery: string): Promise<{
  submission: any;
  contractor: any;
  matchedBy: "token" | "reference" | "email" | "regNo";
  searchedEmail?: string;
} | null> {
  const identifier = (rawQuery || "").trim();
  if (!identifier) return null;

  await connectToDatabase();

  let submission: any = null;

  // 0. 64-char hex draft token match (e.g. from browser localStorage after submission)
  if (/^[a-f0-9]{64}$/i.test(identifier)) {
    const tokenHash = crypto.createHash("sha256").update(identifier).digest("hex");
    const draftTokenDoc = await DraftToken.findOne({ tokenHash }).lean();
    if (draftTokenDoc?.submission) {
      submission = await Submission.findById(draftTokenDoc.submission);
      if (submission) {
        const contractor = submission.contractor ? await Contractor.findById(submission.contractor).lean() : null;
        return { submission, contractor, matchedBy: "token" };
      }
    }
  }

  // 1. Exact Reference Number match (e.g., RDA-ICDP-2026-00062 or DFT-...)
  const escaped = escapeRegex(identifier);
  submission = await Submission.findOne({
    submissionReference: { $regex: new RegExp(`^${escaped}$`, "i") },
  });
  if (submission) {
    const contractor = submission.contractor ? await Contractor.findById(submission.contractor).lean() : null;
    return { submission, contractor, matchedBy: "reference" };
  }

  // 2. Email lookup
  if (identifier.includes("@")) {
    const candidateEmail = identifier.toLowerCase();
    const emailRegex = { $regex: new RegExp(`^${escapeRegex(candidateEmail)}$`, "i") };
    const matchingContractors = await Contractor.find({
      "contactOfficer.email": emailRegex,
    })
      .select("_id")
      .lean();
    const contractorIds = matchingContractors.map((c: any) => c._id);

    submission = await Submission.findOne({
      $or: [
        { "questionnaireData.email": emailRegex },
        { "questionnaireData.participant1.email": emailRegex },
        { "questionnaireData._emailSentTo": emailRegex },
        { "questionnaireData.supplierDetails.officialEmail": emailRegex },
        ...(contractorIds.length > 0 ? [{ contractor: { $in: contractorIds } }] : []),
      ],
    }).sort({ updatedAt: -1, createdAt: -1 });

    if (submission) {
      const contractor = submission.contractor ? await Contractor.findById(submission.contractor).lean() : null;
      return { submission, contractor, matchedBy: "email", searchedEmail: candidateEmail };
    }
  }

  // 3. ICTAD / CIDA Registration Number lookup
  if (identifier.length >= 3) {
    const regRegex = { $regex: new RegExp(`^${escaped}$`, "i") };
    const matchingContractors = await Contractor.find({
      registrationNumber: regRegex,
    })
      .select("_id")
      .lean();
    const contractorIds = matchingContractors.map((c: any) => c._id);

    submission = await Submission.findOne({
      $or: [
        { "questionnaireData.ictadRegistrationNumber": regRegex },
        ...(contractorIds.length > 0 ? [{ contractor: { $in: contractorIds } }] : []),
      ],
    }).sort({ updatedAt: -1, createdAt: -1 });

    if (submission) {
      const contractor = submission.contractor ? await Contractor.findById(submission.contractor).lean() : null;
      return { submission, contractor, matchedBy: "regNo" };
    }
  }

  return null;
}

export async function signCustomerLookupToken(submissionIds: string[]): Promise<string> {
  const uniqueIds = Array.from(new Set(submissionIds.filter(Boolean))).slice(
    -MAX_VERIFIED_SUBMISSIONS_IN_COOKIE
  );
  return await new SignJWT({
    type: "customer_lookup_access",
    submissionIds: uniqueIds,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${CUSTOMER_ACCESS_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifyCustomerLookupToken(token: string): Promise<string[]> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (payload.type !== "customer_lookup_access" || !Array.isArray(payload.submissionIds)) {
      return [];
    }
    return payload.submissionIds.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

export async function getVerifiedCustomerSubmissionIds(): Promise<string[]> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(CUSTOMER_LOOKUP_COOKIE_NAME);
    if (!cookie?.value) return [];
    return await verifyCustomerLookupToken(cookie.value);
  } catch {
    return [];
  }
}

export function getCustomerLookupCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: CUSTOMER_LOOKUP_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: CUSTOMER_ACCESS_TTL_SECONDS,
  };
}

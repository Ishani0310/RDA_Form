import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getCurrentOfficerSession } from "@/lib/auth";
import { Submission } from "@/models/Submission";
import "@/models/Contractor";
import {
  resolveEmailProvider,
  sendDraftDeadlineReminderEmail,
} from "@/lib/email-service";
import { verifyGmailAuthHealth } from "@/lib/gmail-oauth";
import { issueDraftResumeTokenForSubmission } from "@/lib/draft-service";
import { generateDraftFormPdfBuffer } from "@/lib/draft-pdf";
import { recordActivityLog } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limiter";
import {
  isRegistrationClosed,
  REGISTRATION_DEADLINE_LONG,
} from "@/lib/registration-deadline";

export const dynamic = "force-dynamic";

const PLACEHOLDER_EMAILS = new Set([
  "contact@rda.gov.lk",
  "contact@contractor.lk",
  "noreply@rda.gov.lk",
]);

interface ResolvedDraftRecipient {
  id: string;
  contractorId: string;
  reference: string;
  organizationName: string;
  email: string;
  formLabel: string;
  formPath: string;
  portalUrl: string;
  remindedAt: string | null;
  reminderProvider: string | null;
  reminderError: string | null;
  updatedAt: string;
}

function isAuthorizedCron(request: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const auth = request.headers.get("authorization") || "";
  return auth === `Bearer ${cronSecret}`;
}

function getBaseUrl(request: NextRequest): string {
  const envUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;
  const host = request.headers.get("host") || "localhost:3000";
  const protocol = request.headers.get("x-forwarded-proto") || "https";
  return `${protocol}://${host}`;
}

interface ExcludedDraftItem {
  id: string;
  reference: string;
  organizationName: string;
  formLabel: string;
  phone: string;
  rawEmail: string;
  reason: "missing_or_invalid_email" | "duplicate_email";
}

function getCandidateEmailValues(q: Record<string, any>, contractor: Record<string, any>): unknown[] {
  return [
    q?.email,
    q?.participant1?.email,
    q?.participant2?.email,
    q?.supplierDetails?.officialEmail,
    q?.contactEmail,
    q?.officialEmail,
    contractor?.contactOfficer?.email,
  ];
}

function extractDraftEmail(q: Record<string, any>, contractor: Record<string, any>): string {
  for (const candidate of getCandidateEmailValues(q, contractor)) {
    if (typeof candidate !== "string") continue;
    const cleaned = candidate.trim().toLowerCase();
    if (!cleaned || PLACEHOLDER_EMAILS.has(cleaned)) continue;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      return cleaned;
    }
  }

  return "";
}

function extractRawEmail(q: Record<string, any>, contractor: Record<string, any>): string {
  for (const candidate of getCandidateEmailValues(q, contractor)) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return "None";
}

function extractDraftPhone(q: Record<string, any>, contractor: Record<string, any>): string {
  const candidates = [
    q?.contactNumber,
    q?.participant1?.mobileNumber,
    q?.participant2?.mobileNumber,
    contractor?.contactOfficer?.phone,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return "—";
}

function resolveFormMeta(
  submission: Record<string, any>,
  q: Record<string, any>,
  baseUrl: string
): { formLabel: string; formPath: string; portalUrl: string } {
  const formId = String(submission.formId || q.formId || "").trim().toUpperCase();
  const formSlug = String(submission.formSlug || q.formSlug || "").trim().toLowerCase();
  const refRaw = String(submission.submissionReference || "");
  const isForm1Ref = /^RDA-ICDP-/i.test(refRaw);
  const category = String(q.participantCategory || "").trim().toLowerCase();

  if (
    !isForm1Ref &&
    (formId === "RDA-CONSULTANT-Q" ||
      formSlug === "consultant" ||
      formSlug === "consultor" ||
      formSlug === "form3" ||
      formSlug === "form-3" ||
      category === "consultant" ||
      /^Consultant-/i.test(refRaw))
  ) {
    return {
      formLabel: "Form 03 — Consultancy Firms & Specialists",
      formPath: "/register/consultant",
      portalUrl: `${baseUrl}/register/consultant`,
    };
  }

  if (!isForm1Ref && (formId === "RDA-SUPPLIER-Q" || formSlug === "supplier" || /^Supplier-/i.test(refRaw))) {
    return {
      formLabel: "Form 02 — Materials, Labour & Equipment Suppliers",
      formPath: "/register/supplier",
      portalUrl: `${baseUrl}/register/supplier`,
    };
  }

  const ref = encodeURIComponent(refRaw);
  return {
    formLabel:
      category === "supplier"
        ? "Form 01 — Material & Service Supplier Registration"
        : category === "government officer"
        ? "Form 01 — Government Stakeholder Registration"
        : "Form 01 — Civil Works Contractors",
    formPath: "/register",
    portalUrl: ref ? `${baseUrl}/register?ref=${ref}` : `${baseUrl}/register`,
  };
}

async function collectDraftRecipients(request: NextRequest) {
  await connectToDatabase();
  const baseUrl = getBaseUrl(request);

  const drafts = await Submission.find({
    status: "Draft",
    isDemoRecord: { $ne: true },
  })
    .populate("contractor")
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

  const seenEmails = new Set<string>();
  const recipients: ResolvedDraftRecipient[] = [];
  const excludedDrafts: ExcludedDraftItem[] = [];
  const rawDraftById = new Map<string, any>();
  let missingEmailCount = 0;
  let duplicateEmailCount = 0;

  for (const d of drafts as any[]) {
    const q = (d.questionnaireData || {}) as Record<string, any>;
    const contractor = (d.contractor || {}) as Record<string, any>;
    const email = extractDraftEmail(q, contractor);
    const orgName = String(
      q.organizationName ||
        q.supplierDetails?.companyName ||
        contractor.businessName ||
        "Unnamed Draft"
    ).trim();
    const { formLabel, formPath, portalUrl } = resolveFormMeta(d, q, baseUrl);
    const phone = extractDraftPhone(q, contractor);

    if (!email) {
      missingEmailCount++;
      excludedDrafts.push({
        id: String(d._id),
        reference: String(d.submissionReference || ""),
        organizationName: orgName,
        formLabel,
        phone,
        rawEmail: extractRawEmail(q, contractor),
        reason: "missing_or_invalid_email",
      });
      continue;
    }

    if (seenEmails.has(email)) {
      duplicateEmailCount++;
      excludedDrafts.push({
        id: String(d._id),
        reference: String(d.submissionReference || ""),
        organizationName: orgName,
        formLabel,
        phone,
        rawEmail: email,
        reason: "duplicate_email",
      });
      continue;
    }
    seenEmails.add(email);
    rawDraftById.set(String(d._id), d);

    recipients.push({
      id: String(d._id),
      contractorId: String(contractor._id || d.contractor?._id || d.contractor || ""),
      reference: String(d.submissionReference || ""),
      organizationName: orgName,
      email,
      formLabel,
      formPath,
      portalUrl,
      remindedAt: typeof q._deadlineReminderSentAt === "string" ? q._deadlineReminderSentAt : null,
      reminderProvider: typeof q._deadlineReminderProvider === "string" ? q._deadlineReminderProvider : null,
      reminderError: typeof q._deadlineReminderError === "string" ? q._deadlineReminderError : null,
      updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : new Date().toISOString(),
    });
  }

  const provider = await resolveEmailProvider();
  const configuredFrom = (process.env.RESEND_FROM || process.env.EMAIL_FROM || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const effectiveFrom = configuredFrom || "Road Development Authority <onboarding@resend.dev>";
  const isResendTestMode = provider === "resend" && effectiveFrom.toLowerCase().includes("resend.dev");
  const hasSmtpFallback = Boolean(
    (process.env.SMTP_USER || process.env.GMAIL_USER || "").trim() &&
      (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "").trim()
  );

  const gmailHealth = provider === "gmail" ? await verifyGmailAuthHealth() : null;

  const alreadyRemindedCount = recipients.filter((r) => Boolean(r.remindedAt)).length;
  const pendingCount = recipients.length - alreadyRemindedCount;

  return {
    baseUrl,
    rawDraftById,
    provider,
    isResendTestMode,
    hasSmtpFallback,
    gmailAuthValid: gmailHealth ? gmailHealth.valid : true,
    gmailAuthError: gmailHealth && !gmailHealth.valid ? gmailHealth.error || "Token has been expired or revoked." : null,
    gmailSenderEmail: gmailHealth?.senderEmail || null,
    gmailSource: gmailHealth?.source || null,
    registrationClosed: isRegistrationClosed(),
    deadlineLabel: REGISTRATION_DEADLINE_LONG,
    stats: {
      totalDrafts: drafts.length,
      eligibleCount: recipients.length,
      pendingCount,
      alreadyRemindedCount,
      missingEmailCount,
      duplicateEmailCount,
    },
    recipients,
    excludedDrafts,
  };
}

/**
 * GET /api/admin/draft-reminders
 * Previews all eligible Draft records that have a valid registrant email address.
 * If called with a valid CRON_SECRET Bearer token, behaves as an automated dispatch trigger.
 */
export async function GET(request: NextRequest) {
  try {
    const cronAuthorized = isAuthorizedCron(request);
    if (cronAuthorized) {
      return await handleSendReminders(request, { includeAlreadyReminded: false }, null, true);
    }

    const session = await getCurrentOfficerSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const { rawDraftById: _internalMap, baseUrl: _baseUrl, ...publicSummary } =
      await collectDraftRecipients(request);
    return NextResponse.json({
      success: true,
      ...publicSummary,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to inspect draft recipients.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

async function handleSendReminders(
  request: NextRequest,
  options: { includeAlreadyReminded?: boolean; submissionIds?: string[] },
  session: Awaited<ReturnType<typeof getCurrentOfficerSession>>,
  isCron = false
) {
  if (isCron && isRegistrationClosed()) {
    return NextResponse.json({
      success: true,
      skipped: true,
      message: "Registration deadline has already passed; automated draft reminder skipped.",
    });
  }

  const summary = await collectDraftRecipients(request);
  const selectedIds = Array.isArray(options.submissionIds) && options.submissionIds.length > 0
    ? new Set(options.submissionIds.map(String))
    : null;

  const targets = summary.recipients.filter((r) => {
    if (selectedIds && !selectedIds.has(r.id)) return false;
    if (!options.includeAlreadyReminded && r.remindedAt) return false;
    return true;
  });

  if (targets.length === 0) {
    return NextResponse.json({
      success: true,
      message: "No pending draft recipients require a reminder email.",
      provider: summary.provider,
      isResendTestMode: summary.isResendTestMode,
      sentCount: 0,
      simulatedCount: 0,
      failedCount: 0,
      results: [],
    });
  }

  if (summary.provider === "gmail" && !summary.gmailAuthValid && !summary.hasSmtpFallback) {
    return NextResponse.json(
      {
        success: false,
        authError: true,
        code: "GMAIL_AUTH_EXPIRED",
        provider: summary.provider,
        message: `Gmail authorization failed (${summary.gmailAuthError || "Token has been expired or revoked."}). Click "Reconnect Gmail Account Now" and try again.`,
        sentCount: 0,
        simulatedCount: 0,
        failedCount: targets.length,
        results: targets.slice(0, 5).map((t) => ({
          id: t.id,
          reference: t.reference,
          organizationName: t.organizationName,
          email: t.email,
          success: false,
          provider: "gmail",
          error: summary.gmailAuthError || "Token has been expired or revoked.",
        })),
      },
      { status: 400 }
    );
  }

  const results: Array<{
    id: string;
    reference: string;
    organizationName: string;
    email: string;
    success: boolean;
    simulated?: boolean;
    provider: string;
    sentTo?: string;
    error?: string;
  }> = [];

  let sentCount = 0;
  let simulatedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const draftDoc = summary.rawDraftById.get(target.id);

    // Issue an isolated cryptographic token scoped strictly to THIS draft only
    let personalPortalUrl = target.portalUrl;
    if (target.contractorId) {
      try {
        const privateToken = await issueDraftResumeTokenForSubmission(target.id, target.contractorId);
        personalPortalUrl = `${summary.baseUrl}${target.formPath}?token=${encodeURIComponent(privateToken)}`;
      } catch (tokErr) {
        console.error(`Failed to issue private resume token for ${target.reference}:`, tokErr);
      }
    }

    // Generate an official PDF summary strictly containing ONLY this recipient's draft data & link
    const safeFilename = `${(target.reference || "RDA-DRAFT").replace(/[^A-Za-z0-9_-]/g, "_")}_Draft_Form.pdf`;
    const pdfBuffer = await generateDraftFormPdfBuffer({
      reference: target.reference,
      organizationName: target.organizationName,
      formLabel: target.formLabel,
      portalUrl: personalPortalUrl,
      provincialOffice: draftDoc?.provincialOffice,
      updatedAt: draftDoc?.updatedAt || target.updatedAt,
      contractor: draftDoc?.contractor || null,
      questionnaireData: draftDoc?.questionnaireData || null,
    });

    const sendResult = await sendDraftDeadlineReminderEmail({
      to: target.email,
      reference: target.reference,
      businessName: target.organizationName,
      portalUrl: personalPortalUrl,
      formLabel: target.formLabel,
      attachments: [
        {
          filename: safeFilename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    const nowIso = new Date().toISOString();

    if (sendResult.success) {
      if (sendResult.simulated) {
        simulatedCount++;
      } else {
        sentCount++;
      }

      try {
        await Submission.updateOne(
          { _id: target.id },
          {
            $set: {
              ...(sendResult.simulated
                ? { "questionnaireData._deadlineReminderSimulatedAt": nowIso }
                : { "questionnaireData._deadlineReminderSentAt": nowIso }),
              "questionnaireData._deadlineReminderProvider": sendResult.provider,
              "questionnaireData._deadlineReminderSentTo": sendResult.sentTo || target.email,
              "questionnaireData._deadlineReminderMessageId": sendResult.messageId || null,
              "questionnaireData._deadlineReminderError": null,
            },
          }
        );
      } catch (dbErr) {
        console.error(`Failed to persist reminder status for ${target.reference}:`, dbErr);
      }
    } else {
      failedCount++;
      try {
        await Submission.updateOne(
          { _id: target.id },
          {
            $set: {
              "questionnaireData._deadlineReminderProvider": sendResult.provider,
              "questionnaireData._deadlineReminderError": sendResult.error || "Send failed",
            },
          }
        );
      } catch {
        // Ignore persistence error on failure tracking
      }
    }

    results.push({
      id: target.id,
      reference: target.reference,
      organizationName: target.organizationName,
      email: target.email,
      success: sendResult.success,
      simulated: sendResult.simulated,
      provider: sendResult.provider,
      sentTo: sendResult.sentTo,
      error: sendResult.error,
    });

    // Small throttle between sends to stay within SMTP/Gmail/Resend rate limits
    if (i < targets.length - 1) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  await recordActivityLog({
    action: "DRAFT_DEADLINE_REMINDERS_SENT",
    session,
    performerName: isCron ? "Automated Deadline Scheduler" : session?.fullName || "RDA Officer",
    performerRole: isCron ? "SYSTEM" : session?.role,
    targetType: "System",
    targetId: "DRAFT_DEADLINE_REMINDERS",
    description: `Dispatched deadline reminder emails to ${targets.length} draft registrant(s): ${sentCount} sent, ${simulatedCount} simulated, ${failedCount} failed (Provider: ${summary.provider}).`,
    metadata: {
      provider: summary.provider,
      isResendTestMode: summary.isResendTestMode,
      totalTargeted: targets.length,
      sentCount,
      simulatedCount,
      failedCount,
    },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({
    success: failedCount < targets.length || targets.length === 0,
    message:
      simulatedCount > 0
        ? `Processed ${targets.length} draft reminder(s) in simulated dev mode (no external mail provider active).`
        : `Dispatched ${sentCount} draft reminder email(s)${failedCount > 0 ? ` (${failedCount} failed)` : ""}.`,
    provider: summary.provider,
    isResendTestMode: summary.isResendTestMode,
    totalTargeted: targets.length,
    sentCount,
    simulatedCount,
    failedCount,
    results,
  });
}

/**
 * POST /api/admin/draft-reminders
 * Dispatches deadline reminder emails to draft holders before Sunday, 06 Dec 2026 11:00 AM.
 */
export async function POST(request: NextRequest) {
  try {
    const cronAuthorized = isAuthorizedCron(request);
    const session = cronAuthorized ? null : await getCurrentOfficerSession();

    if (!cronAuthorized && !session) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    return await handleSendReminders(
      request,
      {
        includeAlreadyReminded: Boolean(body?.includeAlreadyReminded),
        submissionIds: Array.isArray(body?.submissionIds) ? body.submissionIds : undefined,
      },
      session,
      cronAuthorized
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to send draft reminder emails.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

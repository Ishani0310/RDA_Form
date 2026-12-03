import { NextRequest, NextResponse } from "next/server";
import { getCurrentOfficerSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Submission } from "@/models/Submission";
import { FINANCIAL_YEARS } from "@/lib/questionnaire-types";
import { normalizeStakeholderCategory } from "@/lib/report-helpers";

export interface CompanyFinancialRecord {
  id: string;
  reference: string;
  companyName: string;
  phone: string;
  email: string;
  cidaGrade: string;
  category: string;
  province: string;
  district: string;
  attendance: string;
  status: string;
  submittedAt: string | null;
  hasFinancialData: boolean;

  // 5-Year Financial Metrics (full raw LKR numbers)
  metricsByYear: Record<
    string,
    {
      totalRevenue: number;
      profitBeforeTax: number;
      totalAssets: number;
      totalLiabilities: number;
      netWorth: number; // totalEquity ?? (totalAssets - totalLiabilities)
      currentAssets: number;
      currentLiabilities: number;
      workingCapital: number;
    }
  >;

  // Highlights for sorting
  latestRevenue: number;
  latestProfit: number;
  latestNetWorth: number;
  latestAssets: number;
  peakRevenue5Y: number;
  averageRevenue5Y: number;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getCurrentOfficerSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    await connectToDatabase();

    const searchParams = request.nextUrl.searchParams;
    const gradeParam = (searchParams.get("grade") || "ALL").trim();
    const metricParam = (searchParams.get("metric") || "revenue").trim(); // revenue, profit, assets, netWorth
    const yearParam = (searchParams.get("year") || "2024/2025").trim();
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    // Fetch official contractor submissions only (officers, suppliers, and consultants do not have financial tables)
    const filterQuery: Record<string, any> = {
      status: { $ne: "Draft" },
      submissionReference: { $not: /^(?:DFT-|Supplier-|Consultant-)/ },
      formId: { $nin: ["RDA-SUPPLIER-Q", "RDA-CONSULTANT-Q"] },
      isDemoRecord: { $ne: true },
    };

    if (gradeParam !== "ALL") {
      filterQuery["questionnaireData.cidaGrade"] = gradeParam;
    }

    const docs = await Submission.find(filterQuery)
      .select("submissionReference contractor provincialOffice status submittedAt createdAt formId formSlug questionnaireData")
      .lean();

    const companyRecords: CompanyFinancialRecord[] = [];

    // Summary Aggregates Grouped by CIDA Grade
    const gradeStatsMap = new Map<
      string,
      {
        grade: string;
        companyCount: number;
        totalRevenue: number;
        avgRevenue: number;
        highestRevenue: number;
        highestRevenueCompany: string;
        totalAssets: number;
        totalProfit: number;
      }
    >();

    for (const doc of docs) {
      const q = (doc as any).questionnaireData || {};
      const resolvedCategory = normalizeStakeholderCategory({
        id: doc._id.toString(),
        ref: doc.submissionReference,
        contractor: "",
        formId: (doc as any).formId,
        formSlug: (doc as any).formSlug,
        questionnaireData: q,
      });
      if (resolvedCategory !== "Contractor") {
        continue;
      }

      const companyName = q.organizationName || "Unnamed Company";
      if (companyName.toLowerCase().includes("testing") || companyName.toLowerCase().includes("dummy")) {
        continue;
      }

      const rawPhone =
        q.contactNumber ||
        q.participant1?.mobileNumber ||
        q.participant1?.mobile ||
        q.supplierDetails?.phone ||
        "";
      const phone =
        rawPhone && rawPhone !== "+94 11 000 0000" && rawPhone !== "N/A"
          ? String(rawPhone).trim()
          : "—";

      const rawEmail = q.email || q.participant1?.email || q.supplierDetails?.email || "";
      const email =
        rawEmail && rawEmail !== "contact@rda.gov.lk" && rawEmail !== "contact@contractor.lk"
          ? String(rawEmail).trim()
          : "—";

      const cidaGrade = (q.cidaGrade || "Unregistered").trim() || "Unregistered";
      const fin = q.financialStatements || {};

      const metricsByYear: CompanyFinancialRecord["metricsByYear"] = {};
      let peakRevenue5Y = 0;
      let revenueSum = 0;
      let validYearsCount = 0;
      let hasFinancialData = false;

      for (const y of FINANCIAL_YEARS) {
        const yData = fin[y] || {};
        const rev = Number(yData.totalRevenue) || 0;
        const pbt = Number(yData.profitBeforeTax) || 0;
        const assets = Number(yData.totalAssets) || 0;
        const liab = Number(yData.totalLiabilities) || 0;
        const ca = Number(yData.currentAssets) || 0;
        const cl = Number(yData.currentLiabilities) || 0;
        const netWorth =
          yData.totalEquity !== null && yData.totalEquity !== undefined && yData.totalEquity !== ""
            ? Number(yData.totalEquity) || 0
            : assets - liab;
        const workingCapital =
          yData.workingCapital !== null && yData.workingCapital !== undefined && yData.workingCapital !== ""
            ? Number(yData.workingCapital) || 0
            : ca - cl;

        if (
          rev !== 0 ||
          pbt !== 0 ||
          assets !== 0 ||
          liab !== 0 ||
          ca !== 0 ||
          cl !== 0 ||
          netWorth !== 0 ||
          workingCapital !== 0
        ) {
          hasFinancialData = true;
        }

        metricsByYear[y] = {
          totalRevenue: rev,
          profitBeforeTax: pbt,
          totalAssets: assets,
          totalLiabilities: liab,
          netWorth,
          currentAssets: ca,
          currentLiabilities: cl,
          workingCapital,
        };

        if (rev > peakRevenue5Y) peakRevenue5Y = rev;
        if (rev > 0 || assets > 0) {
          revenueSum += rev;
          validYearsCount++;
        }
      }

      const latestY = fin[yearParam] || fin["2024/2025"] || fin["2023/2024"] || {};
      const latestRevenue = Number(latestY.totalRevenue) || 0;
      const latestProfit = Number(latestY.profitBeforeTax) || 0;
      const latestAssets = Number(latestY.totalAssets) || 0;
      const latestLiabilities = Number(latestY.totalLiabilities) || 0;
      const latestNetWorth =
        latestY.totalEquity !== null && latestY.totalEquity !== undefined && latestY.totalEquity !== ""
          ? Number(latestY.totalEquity) || 0
          : latestAssets - latestLiabilities;
      const averageRevenue5Y = validYearsCount > 0 ? Math.round(revenueSum / validYearsCount) : 0;

      const record: CompanyFinancialRecord = {
        id: doc._id.toString(),
        reference: doc.submissionReference,
        companyName,
        phone,
        email,
        cidaGrade,
        category: q.participantCategory || "Contractor",
        province: (doc as any).provincialOffice || q.province || "—",
        district: q.district || "—",
        attendance: q.willParticipate || "—",
        status: doc.status || "Submitted",
        submittedAt: doc.submittedAt ? new Date(doc.submittedAt).toISOString() : null,
        hasFinancialData,
        metricsByYear,
        latestRevenue,
        latestProfit,
        latestNetWorth,
        latestAssets,
        peakRevenue5Y,
        averageRevenue5Y,
      };

      // Apply search filter if present
      if (search) {
        const matchesSearch =
          companyName.toLowerCase().includes(search) ||
          phone.toLowerCase().includes(search) ||
          cidaGrade.toLowerCase().includes(search) ||
          doc.submissionReference.toLowerCase().includes(search) ||
          record.province.toLowerCase().includes(search);
        if (!matchesSearch) continue;
      }

      companyRecords.push(record);

      // Aggregate into Grade Stats
      const existingGrade = gradeStatsMap.get(cidaGrade) || {
        grade: cidaGrade,
        companyCount: 0,
        totalRevenue: 0,
        avgRevenue: 0,
        highestRevenue: 0,
        highestRevenueCompany: "—",
        totalAssets: 0,
        totalProfit: 0,
      };

      existingGrade.companyCount += 1;
      existingGrade.totalRevenue += latestRevenue;
      existingGrade.totalAssets += latestAssets;
      existingGrade.totalProfit += latestProfit;

      if (latestRevenue > existingGrade.highestRevenue) {
        existingGrade.highestRevenue = latestRevenue;
        existingGrade.highestRevenueCompany = companyName;
      }

      gradeStatsMap.set(cidaGrade, existingGrade);
    }

    // Compute averages for grade stats
    const gradeSummary = Array.from(gradeStatsMap.values()).map((g) => ({
      ...g,
      avgRevenue: g.companyCount > 0 ? Math.round(g.totalRevenue / g.companyCount) : 0,
    }));

    // Sort company records descending by the selected primary financial metric
    companyRecords.sort((a, b) => {
      if (metricParam === "profit") {
        return b.latestProfit - a.latestProfit;
      }
      if (metricParam === "assets") {
        return b.latestAssets - a.latestAssets;
      }
      if (metricParam === "netWorth") {
        return b.latestNetWorth - a.latestNetWorth;
      }
      if (metricParam === "peak") {
        return b.peakRevenue5Y - a.peakRevenue5Y;
      }
      // default: revenue
      return b.latestRevenue - a.latestRevenue;
    });

    // Top 5 High-Value Companies Overall
    const topPerformers = companyRecords.slice(0, 10).map((c, index) => ({
      rank: index + 1,
      companyName: c.companyName,
      reference: c.reference,
      cidaGrade: c.cidaGrade,
      revenue: c.latestRevenue,
      profit: c.latestProfit,
      assets: c.latestAssets,
      netWorth: c.latestNetWorth,
      province: c.province,
    }));

    return NextResponse.json({
      success: true,
      year: yearParam,
      metric: metricParam,
      totalCompaniesWithFinancials: companyRecords.length,
      gradeSummary: gradeSummary.sort((a, b) => b.totalRevenue - a.totalRevenue),
      topPerformers,
      companies: companyRecords,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate financial analysis.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

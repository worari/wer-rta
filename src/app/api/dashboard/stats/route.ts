import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma";
import { getAuthenticatedUser } from "@/infrastructure/auth/rbac-guard";
import { militaryStore } from "@/infrastructure/database/repositories/MilitaryStoreManager";
import { storeManager } from "@/infrastructure/database/repositories/StoreManager";
import {
  buildDashboardAnalytics,
  parseDateRange,
  type RawDashboardInput,
} from "@/core/use-cases/analytics/dashboard-stats-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: กรุณาเข้าสู่ระบบก่อนดูรายงานภาพรวม",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const range = parseDateRange(startDateParam, endDateParam);

    if (range.error) {
      return NextResponse.json(
        { success: false, error: range.error },
        { status: 400 }
      );
    }

    const dateFilter =
      range.start || range.end
        ? {
            ...(range.start ? { gte: range.start } : {}),
            ...(range.end ? { lte: range.end } : {}),
          }
        : undefined;

    let rawInput: RawDashboardInput;

    try {
      const [
        personnel,
        spouseCount,
        childCount,
        studyingChildCount,
        heirCount,
        lossReports,
        estimates,
        trackings,
        claimsCount,
        reportsIssuedCount,
        rulesTotalCount,
        rulesActiveCount,
        usersTotalCount,
        usersPendingCount,
        auditLogsCount,
      ] = await Promise.all([
        prisma.militaryPersonnel.findMany({
          select: {
            id: true,
            normalUnit: true,
            fieldUnit: true,
            lossType: true,
            missionType: true,
            incidentDate: true,
            createdAt: true,
            salary: true,
            promotedSalary: true,
          },
        }),
        prisma.spouse.count(dateFilter ? { where: { createdAt: dateFilter } } : undefined),
        prisma.child.count(dateFilter ? { where: { createdAt: dateFilter } } : undefined),
        prisma.child.count({
          where: {
            isStudying: true,
            ...(dateFilter ? { createdAt: dateFilter } : {}),
          },
        }),
        prisma.heir.count(dateFilter ? { where: { createdAt: dateFilter } } : undefined),
        prisma.lossIncidentReport.findMany({
          where: dateFilter ? { incidentDate: dateFilter } : undefined,
          select: {
            id: true,
            reportType: true,
            incidentDate: true,
            province: true,
            district: true,
            enemyAction: true,
            eventSummary: true,
            createdAt: true,
            casualties: {
              select: {
                lossType: true,
                unit: true,
                fieldUnit: true,
                normalUnit: true,
                rankAbbr: true,
                fullName: true,
              },
            },
          },
          orderBy: { incidentDate: "desc" },
        }),
        prisma.militaryBenefitEstimate.findMany({
          where: dateFilter ? { calculationDate: dateFilter } : undefined,
          select: {
            id: true,
            estimateNumber: true,
            calculationDate: true,
            createdAt: true,
            lumpSumTotalEstimate: true,
            grandTotalLumpSum: true,
            insuranceTotalEstimate: true,
            funeralAssistanceEstimate: true,
            royalFuneralAidEstimate: true,
            monthlyPensionEstimate: true,
            childrenScholarshipTotal: true,
            heirJobSuccessorEligible: true,
            personnel: {
              select: {
                fieldUnit: true,
                normalUnit: true,
              },
            },
          },
          orderBy: { calculationDate: "desc" },
        }),
        prisma.benefitTracking.findMany({
          where: dateFilter ? { submissionDate: dateFilter } : undefined,
          select: {
            id: true,
            trackingNumber: true,
            benefitName: true,
            status: true,
            requestedAmount: true,
            approvedAmount: true,
            disbursedAmount: true,
            submissionDate: true,
            disbursementDate: true,
            createdAt: true,
            citizen: {
              select: {
                title: true,
                firstName: true,
                lastName: true,
                province: true,
              },
            },
          },
          orderBy: { submissionDate: "desc" },
        }),
        prisma.benefitClaimApplication.count(
          dateFilter ? { where: { submissionDate: dateFilter } } : undefined
        ),
        prisma.benefitReport.count(
          dateFilter ? { where: { issuedDate: dateFilter } } : undefined
        ),
        prisma.benefitRule.count(),
        prisma.benefitRule.count({ where: { isActive: true } }),
        prisma.user.count(),
        prisma.user.count({ where: { isActive: false } }),
        prisma.auditLog.count(
          dateFilter ? { where: { timestamp: dateFilter } } : undefined
        ),
      ]);

      rawInput = {
        source: "database",
        personnel,
        spouseCount,
        childCount,
        studyingChildCount,
        heirCount,
        lossReports,
        estimates: estimates.map((e) => ({
          id: e.id,
          estimateNumber: e.estimateNumber,
          calculationDate: e.calculationDate,
          createdAt: e.createdAt,
          lumpSumTotalEstimate: e.lumpSumTotalEstimate,
          grandTotalLumpSum: e.grandTotalLumpSum,
          insuranceTotalEstimate: e.insuranceTotalEstimate,
          funeralAssistanceEstimate: e.funeralAssistanceEstimate,
          royalFuneralAidEstimate: e.royalFuneralAidEstimate,
          monthlyPensionEstimate: e.monthlyPensionEstimate,
          childrenScholarshipTotal: e.childrenScholarshipTotal,
          heirJobSuccessorEligible: e.heirJobSuccessorEligible,
          unit: e.personnel?.fieldUnit || e.personnel?.normalUnit || null,
        })),
        trackings: trackings.map((t) => ({
          id: t.id,
          trackingNumber: t.trackingNumber,
          benefitName: t.benefitName,
          citizenName: t.citizen
            ? `${t.citizen.title}${t.citizen.firstName} ${t.citizen.lastName}`
            : null,
          province: t.citizen?.province || null,
          status: t.status,
          requestedAmount: t.requestedAmount,
          approvedAmount: t.approvedAmount,
          disbursedAmount: t.disbursedAmount,
          submissionDate: t.submissionDate,
          disbursementDate: t.disbursementDate,
          createdAt: t.createdAt,
        })),
        claimsCount,
        reportsIssuedCount,
        rulesActiveCount,
        rulesTotalCount,
        usersTotalCount,
        usersPendingCount,
        auditLogsCount,
      };
    } catch (dbErr) {
      console.warn(
        "[/api/dashboard/stats] Prisma query failed, using in-memory fallback:",
        (dbErr as Error)?.message
      );

      const fallbackPersonnel = militaryStore.personnelList || [];
      const fallbackSpouses = fallbackPersonnel.filter((p) => Boolean(p.spouse)).length;
      const fallbackChildren = fallbackPersonnel.flatMap((p) => p.children || []);
      const fallbackHeirs = fallbackPersonnel.flatMap((p) => p.heirs || []);
      const fallbackTrackings = storeManager.benefitTrackings || [];
      const fallbackUsers = storeManager.users || [];

      rawInput = {
        source: "fallback",
        personnel: fallbackPersonnel.map((p) => ({
          id: p.id,
          normalUnit: p.normalUnit,
          fieldUnit: p.fieldUnit,
          lossType: p.lossType,
          missionType: p.missionType,
          incidentDate: p.incidentDate,
          createdAt: p.createdAt,
          salary: p.salary,
          promotedSalary: p.promotedSalary,
        })),
        spouseCount: fallbackSpouses,
        childCount: fallbackChildren.length,
        studyingChildCount: fallbackChildren.filter((c) => c.isStudying).length,
        heirCount: fallbackHeirs.length,
        lossReports: fallbackPersonnel
          .filter((p) => Boolean(p.incidentDate))
          .map((p) => ({
            id: `lr-${p.id}`,
            reportType: "KP4",
            incidentDate: p.incidentDate!,
            province: p.fieldUnit || p.normalUnit,
            eventSummary: `${p.rankAbbr} ${p.firstName} ${p.lastName} (${p.fieldUnit || p.normalUnit})`,
            createdAt: p.createdAt,
            casualties: [
              {
                lossType: p.lossType,
                unit: p.fieldUnit || p.normalUnit,
                fieldUnit: p.fieldUnit,
                normalUnit: p.normalUnit,
                rankAbbr: p.rankAbbr,
                fullName: `${p.firstName} ${p.lastName}`,
              },
            ],
          })),
        estimates: (militaryStore.documents || []).map((doc) => ({
          id: `est-${doc.id}`,
          estimateNumber: doc.docNumber,
          calculationDate: doc.createdAt || new Date(),
          createdAt: doc.createdAt || new Date(),
          grandTotalLumpSum: doc.totalLumpSum || 0,
          monthlyPensionEstimate: doc.monthlyPension || 0,
          childrenScholarshipTotal: doc.annualScholarship || 0,
          heirJobSuccessorEligible: true,
          unit: doc.unit,
        })),
        trackings: fallbackTrackings.map((t) => ({
          id: t.id,
          trackingNumber: t.trackingNumber,
          benefitName: t.benefitName,
          citizenName: t.citizenName || null,
          province: t.citizenProvince || null,
          status: t.status,
          requestedAmount: t.requestedAmount,
          approvedAmount: t.approvedAmount ?? null,
          disbursedAmount: t.disbursedAmount ?? null,
          submissionDate: t.submissionDate,
          disbursementDate: t.disbursementDate ?? null,
          createdAt: t.createdAt,
        })),
        claimsCount: (storeManager.applications || []).length,
        reportsIssuedCount: (militaryStore.documents || []).length,
        rulesActiveCount: 0,
        rulesTotalCount: 0,
        usersTotalCount: fallbackUsers.length,
        usersPendingCount: fallbackUsers.filter((u) => !u.isActive).length,
        auditLogsCount: (storeManager.auditLogs || []).length,
      };
    }

    const payload = buildDashboardAnalytics(rawInput, range);
    return NextResponse.json({ success: true, data: payload });
  } catch (error: any) {
    console.error("[/api/dashboard/stats] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "ไม่สามารถโหลดข้อมูลสถิติภาพรวมได้",
      },
      { status: 500 }
    );
  }
}

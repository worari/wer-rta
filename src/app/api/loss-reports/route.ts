import { NextRequest, NextResponse } from "next/server";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { LossIncidentReportRepository } from "@/infrastructure/database/repositories/LossIncidentReportRepository";
import { NotificationRepository } from "@/infrastructure/database/repositories/NotificationRepository";
import { TelegramNotificationService } from "@/infrastructure/services/TelegramNotificationService";
import { LineNotificationService } from "@/infrastructure/services/LineNotificationService";
import * as mgrs from "mgrs";

export const dynamic = 'force-dynamic';

const lossReportRepo = new LossIncidentReportRepository();
const notificationRepo = new NotificationRepository();

function normalizeDate(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function toResponseModel(row: any) {
  return {
    id: row.id,
    personnelId: row.personnelId,
    militaryId: row.militaryId,
    rankAbbr: row.rankAbbr,
    fullName: row.fullName,
    incidentDate: normalizeDate(row.incidentDate),
    incidentTime: row.incidentTime,
    mgrsCoordinate: row.mgrsCoordinate,
    latitude: row.latitude,
    longitude: row.longitude,
    village: row.village,
    houseNo: row.houseNo,
    road: row.road,
    subdistrict: row.subdistrict,
    district: row.district,
    province: row.province,
    eventSummary: row.eventSummary,
    behaviorSummary: row.behaviorSummary,
    engagementBehavior: row.engagementBehavior,
    enemyAction: row.enemyAction,
    casualties: row.casualties || [],
    dispatchMeta: row.dispatchMeta || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toLatLon(mgrsText?: string): { latitude: number | null; longitude: number | null } {
  if (!mgrsText || !mgrsText.trim()) return { latitude: null, longitude: null };
  try {
    const point = mgrs.toPoint(mgrsText.trim());
    return { latitude: Number(point[1]), longitude: Number(point[0]) };
  } catch {
    return { latitude: null, longitude: null };
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const personnelId = searchParams.get("personnelId") || undefined;

    const rows = await lossReportRepo.findMany({ search, personnelId });

    return NextResponse.json({
      success: true,
      data: rows.map(toResponseModel),
      total: rows.length,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch loss reports" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER], req);
  if (!auth.authorized) return auth.response!;

  try {
    const body = await req.json();
    const isDraft = body.isDraft === true;
    if (!isDraft && (!body.incidentDate || !body.incidentTime || !body.mgrsCoordinate || !body.eventSummary)) {
      return NextResponse.json(
        { success: false, error: "กรุณากรอกข้อมูลสำคัญให้ครบ: วันเกิดเหตุ เวลา พิกัด MGRS และรายละเอียดเหตุการณ์" },
        { status: 400 }
      );
    }
    if (isDraft && !body.incidentDate) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุวันเกิดเหตุอย่างน้อย 1 รายการเพื่อบันทึกร่าง" },
        { status: 400 }
      );
    }
    const casualtiesToCheck = Array.isArray(body.casualties) && body.casualties.length > 0
      ? body.casualties
      : (body.personnelId || body.militaryId)
      ? [{ personnelId: body.personnelId, militaryId: body.militaryId, rankAbbr: body.rankAbbr, fullName: body.fullName }]
      : [];

    for (const c of casualtiesToCheck) {
      const existing = await lossReportRepo.findExistingReportForPersonnel(c.personnelId, c.militaryId);
      if (existing) {
        const nameDisplay = `${c.rankAbbr || ""} ${c.fullName || c.militaryId || ""}`.trim();
        return NextResponse.json(
          {
            success: false,
            error: `กำลังพล ${nameDisplay} ถูกรายงานการสูญเสียแล้วในระบบ (รายงานเลขที่ ${existing.id} ประจำวันที่ ${normalizeDate(existing.incidentDate)}) ไม่สามารถรายงานการสูญเสียซ้ำได้`,
          },
          { status: 400 }
        );
      }
    }

    const { latitude, longitude } = toLatLon(body.mgrsCoordinate);

    const rawBehavior = String(body.behaviorSummary || "").replace(/^\[DRAFT\]\s*/i, "").trim();
    const finalBehaviorSummary = isDraft
      ? `[DRAFT]${rawBehavior ? ` ${rawBehavior}` : ""}`
      : (rawBehavior || null);

    const created = await lossReportRepo.create({
      personnelId: body.personnelId || null,
      militaryId: body.militaryId || null,
      rankAbbr: body.rankAbbr || null,
      fullName: body.fullName || null,
      incidentDate: new Date(body.incidentDate),
      incidentTime: body.incidentTime || "00:00",
      mgrsCoordinate: body.mgrsCoordinate || "รอระบุพิกัด",
      latitude,
      longitude,
      village: body.village || null,
      houseNo: body.houseNo || null,
      road: body.road || null,
      subdistrict: body.subdistrict || null,
      district: body.district || null,
      province: body.province || null,
      eventSummary: body.eventSummary || "[ฉบับร่าง] รอข้อมูลรายละเอียดเหตุการณ์ครบถ้วน",
      behaviorSummary: finalBehaviorSummary,
      engagementBehavior: body.engagementBehavior || "อื่นๆ",
      enemyAction: body.enemyAction || "NO_ENEMY",
      casualties: Array.isArray(body.casualties) ? body.casualties : undefined,
      dispatchMeta: body.dispatchMeta && typeof body.dispatchMeta === "object" ? body.dispatchMeta : null,
      createdByUserId: auth.user?.id || null,
      createdByUserName: auth.user?.name || null,
      updatedByUserId: null,
      updatedByUserName: null,
    });

    await AuditLogger.log({
      action: "CREATE",
      resource: "LossIncidentReport",
      resourceId: created.id,
      details: {
        militaryId: created.militaryId,
        fullName: created.fullName,
        incidentDate: created.incidentDate,
        mgrsCoordinate: created.mgrsCoordinate,
      },
      req,
    });

    // Only send urgent alerts (In-System / Telegram / LINE) when officially submitted (skip for DRAFT)
    if (!isDraft) {
      // 1. Create In-System Notification
      try {
        const casualtiesCount = created.casualties?.length || 1;
        const deceasedCount = created.casualties?.filter((c) => c.lossType === "DECEASED").length || 0;
        const injuredCount = created.casualties?.filter((c) => c.lossType === "INJURED").length || 0;
        const disabledCount = created.casualties?.filter((c) => c.lossType === "DISABLED").length || 0;

        const stats = [
          deceasedCount > 0 ? `เสียชีวิต ${deceasedCount} นาย` : null,
          injuredCount > 0 ? `บาดเจ็บ ${injuredCount} นาย` : null,
          disabledCount > 0 ? `ทุพพลภาพ ${disabledCount} นาย` : null,
        ]
          .filter(Boolean)
          .join(", ");

        const locationSummary = [created.subdistrict, created.district, created.province]
          .filter(Boolean)
          .join(" ");

        const notifMessage = `เหตุการณ์เมื่อ ${normalizeDate(created.incidentDate)} ${created.incidentTime} น. พิกัด ${created.mgrsCoordinate}${locationSummary ? ` (${locationSummary})` : ""} - กำลังพลประสบเหตุ ${casualtiesCount} นาย${stats ? ` (${stats})` : ""}: ${created.eventSummary}`;

        await notificationRepo.create({
          title: `🚨 รายงานสูญเสียกำลังพลใหม่ (${casualtiesCount} นาย)`,
          message: notifMessage,
          type: "LOSS_INCIDENT",
          link: `/loss-reports?id=${created.id}`,
          metadata: {
            reportId: created.id,
            incidentDate: created.incidentDate,
            incidentTime: created.incidentTime,
            mgrsCoordinate: created.mgrsCoordinate,
            casualtiesCount,
            deceasedCount,
            injuredCount,
          },
        });
      } catch (notifErr) {
        console.error("Failed to create in-system notification:", notifErr);
      }

      // 2. Dispatch Telegram Alert Asynchronously
      try {
        TelegramNotificationService.sendLossIncidentAlert(created).catch((telegramErr) => {
          console.error("Failed to send Telegram alert:", telegramErr);
        });
      } catch (telegramErr) {
        console.error("Telegram alert dispatch error:", telegramErr);
      }

      // 3. Dispatch LINE Messaging API Alert Asynchronously
      try {
        LineNotificationService.sendLossIncidentAlert(created).catch((lineErr) => {
          console.error("Failed to send LINE alert:", lineErr);
        });
      } catch (lineErr) {
        console.error("LINE alert dispatch error:", lineErr);
      }
    }

    return NextResponse.json({ success: true, data: toResponseModel(created) }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to create loss report" }, { status: 400 });
  }
}

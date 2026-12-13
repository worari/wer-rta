import { NextRequest, NextResponse } from "next/server";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { LossIncidentReportRepository } from "@/infrastructure/database/repositories/LossIncidentReportRepository";
import * as mgrs from "mgrs";

export const dynamic = 'force-dynamic';

const lossReportRepo = new LossIncidentReportRepository();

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

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const report = await lossReportRepo.findById(id);

    if (!report) {
      return NextResponse.json({ success: false, error: "ไม่พบรายงานการสูญเสียที่ระบุ" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: toResponseModel(report) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch report" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER], req);
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await params;
    const body = await req.json();

    const isDraft = body.isDraft === true;
    if (!isDraft && (!body.incidentDate || !body.incidentTime || !body.mgrsCoordinate || !body.eventSummary)) {
      return NextResponse.json({ success: false, error: "กรุณากรอกข้อมูลสำคัญให้ครบ: วันเกิดเหตุ เวลา พิกัด MGRS และรายละเอียดเหตุการณ์" }, { status: 400 });
    }
    if (isDraft && !body.incidentDate) {
      return NextResponse.json({ success: false, error: "กรุณาระบุวันเกิดเหตุอย่างน้อย 1 รายการเพื่อบันทึกร่าง" }, { status: 400 });
    }

    // Check duplicate personnel in other existing loss reports
    const casualtiesToCheck = Array.isArray(body.casualties) && body.casualties.length > 0
      ? body.casualties
      : (body.personnelId || body.militaryId)
      ? [{ personnelId: body.personnelId, militaryId: body.militaryId, rankAbbr: body.rankAbbr, fullName: body.fullName }]
      : [];

    for (const c of casualtiesToCheck) {
      const existing = await lossReportRepo.findExistingReportForPersonnel(c.personnelId, c.militaryId, id);
      if (existing) {
        const nameDisplay = `${c.rankAbbr || ""} ${c.fullName || c.militaryId || ""}`.trim();
        return NextResponse.json(
          {
            success: false,
            error: `กำลังพล ${nameDisplay} ถูกรายงานการสูญเสียแล้วในรายงานอื่น (รายงานเลขที่ ${existing.id} ประจำวันที่ ${normalizeDate(existing.incidentDate)}) ไม่สามารถรายงานการสูญเสียซ้ำได้`,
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

    const updated = await lossReportRepo.update(id, {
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
      dispatchMeta: body.dispatchMeta && typeof body.dispatchMeta === "object" ? body.dispatchMeta : undefined,
      updatedByUserId: auth.user?.id || null,
      updatedByUserName: auth.user?.name || null,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: "ไม่พบรายงานการสูญเสียที่ระบุ" }, { status: 404 });
    }

    await AuditLogger.log({
      action: "UPDATE",
      resource: "LossIncidentReport",
      resourceId: updated.id,
      details: {
        militaryId: updated.militaryId,
        fullName: updated.fullName,
        incidentDate: updated.incidentDate,
      },
      req,
    });

    return NextResponse.json({ success: true, data: toResponseModel(updated) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to update report" }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF], req);
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await params;
    const deleted = await lossReportRepo.delete(id);

    if (!deleted) {
      return NextResponse.json({ success: false, error: "ไม่พบรายงานการสูญเสียที่ระบุ" }, { status: 404 });
    }

    await AuditLogger.log({
      action: "DELETE",
      resource: "LossIncidentReport",
      resourceId: deleted.id,
      details: {
        militaryId: deleted.militaryId,
        fullName: deleted.fullName,
      },
      req,
    });

    return NextResponse.json({ success: true, message: "ลบรายงานการสูญเสียสำเร็จ" });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to delete report" }, { status: 400 });
  }
}

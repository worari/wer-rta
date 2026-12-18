import { NextRequest, NextResponse } from "next/server";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import {
  FieldDutyHistoryRepository,
  sumFieldDutyDurations,
} from "@/infrastructure/database/repositories/FieldDutyHistoryRepository";

export const dynamic = "force-dynamic";

const repo = new FieldDutyHistoryRepository();

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeRoles(
    [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
    req
  );
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await params;
    const items = await repo.findByPersonnelId(id);
    const summary = sumFieldDutyDurations(items);
    return NextResponse.json({ success: true, data: items, summary, total: items.length });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถโหลดประวัติการช่วยราชการสนามได้" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER], req);
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await params;
    const body = await req.json();

    if (!body.startDate && !body.dutyOrderNo?.trim()) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุเลขที่คำสั่งปฏิบัติหน้าที่ หรือวันที่เริ่มปฏิบัติหน้าที่" },
        { status: 400 }
      );
    }

    const created = await repo.create({
      ...body,
      personnelId: id,
    });

    try {
      await AuditLogger.log({
        action: "CREATE",
        resource: "FieldDutyHistory",
        resourceId: created.id,
        details: {
          personnelId: id,
          fieldUnit: created.fieldUnit,
          dutyOrderNo: created.dutyOrderNo,
          startDate: created.startDate,
          releaseDate: created.releaseDate,
        },
        user: auth.user,
        req,
      });
    } catch {
      // non-blocking
    }

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถบันทึกประวัติการช่วยราชการสนามได้" },
      { status: 500 }
    );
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
    const recordId = String(body.recordId || body.id || "").trim();
    if (!recordId) {
      return NextResponse.json({ success: false, error: "กรุณาระบุ recordId ที่ต้องการแก้ไข" }, { status: 400 });
    }

    const updated = await repo.update(recordId, id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: "ไม่พบรายการประวัติที่ระบุ" }, { status: 404 });
    }

    try {
      await AuditLogger.log({
        action: "UPDATE",
        resource: "FieldDutyHistory",
        resourceId: updated.id,
        details: {
          personnelId: id,
          dutyOrderNo: updated.dutyOrderNo,
          status: updated.status,
        },
        user: auth.user,
        req,
      });
    } catch {
      // non-blocking
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถแก้ไขประวัติการช่วยราชการสนามได้" },
      { status: 500 }
    );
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
    const { searchParams } = new URL(req.url);
    const recordId = (searchParams.get("recordId") || "").trim();
    if (!recordId) {
      return NextResponse.json({ success: false, error: "กรุณาระบุ recordId ที่ต้องการลบ" }, { status: 400 });
    }

    const ok = await repo.delete(recordId, id);
    if (!ok) {
      return NextResponse.json({ success: false, error: "ไม่พบรายการประวัติที่ระบุ" }, { status: 404 });
    }

    try {
      await AuditLogger.log({
        action: "DELETE",
        resource: "FieldDutyHistory",
        resourceId: recordId,
        details: { personnelId: id },
        user: auth.user,
        req,
      });
    } catch {
      // non-blocking
    }

    return NextResponse.json({ success: true, message: "ลบรายการเรียบร้อยแล้ว" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถลบรายการได้" },
      { status: 500 }
    );
  }
}

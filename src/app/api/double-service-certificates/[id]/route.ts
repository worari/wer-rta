import { NextRequest, NextResponse } from "next/server";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { DoubleServiceCertificateRepository } from "@/infrastructure/database/repositories/DoubleServiceCertificateRepository";

export const dynamic = "force-dynamic";

const repo = new DoubleServiceCertificateRepository();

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
    const record = await repo.findById(id);
    if (!record) {
      return NextResponse.json({ success: false, error: "ไม่พบหนังสือรับรองที่ระบุ" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: record });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถโหลดข้อมูลได้" },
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
    const isDraft = body.status !== "ISSUED";

    if (!body.firstName?.trim() || !body.lastName?.trim()) {
      return NextResponse.json(
        { success: false, error: "กรุณากรอกชื่อและนามสกุลกำลังพล" },
        { status: 400 }
      );
    }

    if (!isDraft && (!body.rank?.trim() || !body.dutyOrderNo?.trim())) {
      return NextResponse.json(
        { success: false, error: "กรุณากรอกยศ และเลขที่คำสั่งปฏิบัติหน้าที่ให้ครบก่อนออกหนังสือรับรอง" },
        { status: 400 }
      );
    }

    const updated = await repo.update(id, {
      ...body,
      status: isDraft ? "DRAFT" : "ISSUED",
      updatedByUserId: auth.user?.id || null,
      updatedByUserName: auth.user?.name || null,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: "ไม่พบหนังสือรับรองที่ระบุ" }, { status: 404 });
    }

    try {
      await AuditLogger.log({
        action: "UPDATE",
        resource: "DoubleServiceCertificate",
        resourceId: updated.id,
        details: {
          certNumber: `${updated.certNumber || "-"}/${updated.certYearBE}`,
          fullName: `${updated.rank} ${updated.firstName} ${updated.lastName}`.trim(),
          caseType: updated.caseType,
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
      { success: false, error: error?.message || "ไม่สามารถอัปเดตหนังสือรับรองได้" },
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
    const deleted = await repo.delete(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "ไม่พบหนังสือรับรองที่ระบุ" }, { status: 404 });
    }

    try {
      await AuditLogger.log({
        action: "DELETE",
        resource: "DoubleServiceCertificate",
        resourceId: id,
        details: { message: "ลบรายการหนังสือรับรองวันทวีคูณ" },
        user: auth.user,
        req,
      });
    } catch {
      // non-blocking
    }

    return NextResponse.json({ success: true, message: "ลบหนังสือรับรองเรียบร้อยแล้ว" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถลบหนังสือรับรองได้" },
      { status: 500 }
    );
  }
}

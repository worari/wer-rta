import { NextRequest, NextResponse } from "next/server";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { DoubleServiceCertificateRepository } from "@/infrastructure/database/repositories/DoubleServiceCertificateRepository";

export const dynamic = "force-dynamic";

const repo = new DoubleServiceCertificateRepository();

export async function GET(req: NextRequest) {
  const auth = await authorizeRoles(
    [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
    req
  );
  if (!auth.authorized) return auth.response!;

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const status = searchParams.get("status") || undefined;
    const caseType = searchParams.get("caseType") || undefined;
    const personnelId = searchParams.get("personnelId") || undefined;

    const data = await repo.findMany({ search, status, caseType, personnelId });
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถโหลดรายการหนังสือรับรองวันทวีคูณได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER], req);
  if (!auth.authorized) return auth.response!;

  try {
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

    const created = await repo.create({
      ...body,
      rank: body.rank || "",
      firstName: body.firstName,
      lastName: body.lastName,
      status: isDraft ? "DRAFT" : "ISSUED",
      createdByUserId: auth.user?.id || null,
      createdByUserName: auth.user?.name || null,
    });

    try {
      await AuditLogger.log({
        action: "CREATE",
        resource: "DoubleServiceCertificate",
        resourceId: created.id,
        details: {
          certNumber: `${created.certNumber || "-"}/${created.certYearBE}`,
          fullName: `${created.rank} ${created.firstName} ${created.lastName}`.trim(),
          caseType: created.caseType,
          status: created.status,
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
      { success: false, error: error?.message || "ไม่สามารถบันทึกหนังสือรับรองวันทวีคูณได้" },
      { status: 500 }
    );
  }
}

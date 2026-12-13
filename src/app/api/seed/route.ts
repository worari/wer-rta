import { NextRequest, NextResponse } from "next/server";
import { storeManager } from "@/infrastructure/database/repositories/StoreManager";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { Role } from "@/core/domain/value-objects/enums";

export async function POST(req: NextRequest) {
  try {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Seed endpoint is disabled in production" },
        { status: 403 }
      );
    }

    const auth = await authorizeRoles([Role.SUPERADMIN], req);
    if (!auth.authorized) return auth.response!;

    storeManager.resetToDefault();

    await AuditLogger.log({
      action: "DEMO_DATA_RESET",
      resource: "Database",
      details: {
        message: "ระบบถูกรีเซ็ตข้อมูลตัวอย่างมาตรฐานกำลังพล กองทัพบก เรียบร้อยแล้ว",
      },
      user: auth.user,
      req,
    });

    return NextResponse.json({
      success: true,
      message: "รีเซ็ตข้อมูลตัวอย่างสำเร็จ (Demo Data Re-seeded Successfully)",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to reset seed data" },
      { status: 500 }
    );
  }
}

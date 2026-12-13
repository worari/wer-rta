import { NextRequest, NextResponse } from "next/server";
import { GetDashboardMetricsUseCase } from "@/core/use-cases/analytics/GetDashboardMetricsUseCase";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { Role } from "@/core/domain/value-objects/enums";

const metricsUseCase = new GetDashboardMetricsUseCase();

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRoles(
      [Role.SUPERADMIN, Role.ADMIN, Role.COMMANDER, Role.STAFF, Role.AUDITOR, Role.READONLY],
      req
    );
    if (!auth.authorized) return auth.response!;

    const metrics = await metricsUseCase.execute();
    return NextResponse.json({
      success: true,
      data: metrics,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate report metrics" },
      { status: 500 }
    );
  }
}

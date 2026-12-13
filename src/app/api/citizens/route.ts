import { NextRequest, NextResponse } from "next/server";
import { CitizenService } from "@/core/use-cases/citizens/CitizenService";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { Role } from "@/core/domain/value-objects/enums";

const citizenService = new CitizenService();

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRoles(
      [Role.SUPERADMIN, Role.ADMIN, Role.COMMANDER, Role.STAFF, Role.AUDITOR, Role.READONLY],
      req
    );
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const province = searchParams.get("province") || undefined;
    const vulnerabilityLevel = searchParams.get("vulnerabilityLevel") || undefined;

    const result = await citizenService.getCitizens({
      search,
      province,
      vulnerabilityLevel,
    });

    return NextResponse.json({
      success: true,
      data: result.citizens,
      total: result.total,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch citizens" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeRoles(
      [Role.SUPERADMIN, Role.ADMIN, Role.COMMANDER, Role.STAFF],
      req
    );
    if (!auth.authorized) return auth.response!;

    const body = await req.json();
    const created = await citizenService.createCitizen(body);

    return NextResponse.json({
      success: true,
      data: created,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create citizen" },
      { status: 400 }
    );
  }
}

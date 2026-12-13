import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { Role } from "@/core/domain/value-objects/enums";
import { authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { FamilyValidation } from "@/core/validation/FamilyValidation";
import { SpouseFormState, ChildFormState } from "@/core/validation/FamilyValidation";
import {
  ExtendedFamilyProfile,
  ExtendedFamilyMember,
  HousePhotoItem,
  parseExtendedFamilyJson,
} from "@/core/domain/entities/ExtendedFamily";

function sanitizeMember(m: any, defaultRelation: ExtendedFamilyMember["relation"], defaultOrder: number): ExtendedFamilyMember | null {
  if (!m || typeof m !== "object") return null;
  const firstName = String(m.firstName ?? "").trim();
  const lastName = String(m.lastName ?? "").trim();
  if (!firstName && !lastName) return null;
  return {
    id: String(m.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    relation: m.relation || defaultRelation,
    heirOrder: Number(m.heirOrder ?? defaultOrder),
    title: String(m.title ?? "").trim(),
    firstName,
    lastName,
    nationalId: String(m.nationalId ?? "").replace(/\D/g, "").slice(0, 13),
    age: m.age !== undefined && m.age !== "" ? Math.max(0, Number(m.age) || 0) : undefined,
    isAlive: m.isAlive !== false,
    educationLevel: String(m.educationLevel ?? "").trim(),
    occupation: String(m.occupation ?? "").trim(),
    monthlyIncome: Math.max(0, Number(m.monthlyIncome ?? 0) || 0),
    phone: String(m.phone ?? "").trim(),
    address: String(m.address ?? "").trim(),
    notes: String(m.notes ?? "").trim(),
  };
}

function sanitizeExtendedFamily(raw: any): ExtendedFamilyProfile {
  const father = sanitizeMember(raw?.father, "FATHER", 2);
  const mother = sanitizeMember(raw?.mother, "MOTHER", 2);
  const siblings: ExtendedFamilyMember[] = Array.isArray(raw?.siblings)
    ? raw.siblings
        .map((s: any) => sanitizeMember(s, "OLDER_BROTHER", 3))
        .filter((s: ExtendedFamilyMember | null): s is ExtendedFamilyMember => s !== null)
    : [];

  const validHousingStatuses = ["OWNED", "RENTED", "OFFICIAL_QUARTERS", "WITH_RELATIVES", "OTHER"] as const;
  const housingStatus = validHousingStatuses.includes(raw?.housingStatus) ? raw.housingStatus : "OWNED";

  const housePhotos: HousePhotoItem[] = Array.isArray(raw?.housePhotos)
    ? raw.housePhotos
        .slice(0, 3)
        .filter((p: any) => p && typeof p.url === "string" && (p.url.startsWith("data:image/") || p.url.startsWith("https://") || p.url.startsWith("/")))
        .map((p: any, idx: number) => ({
          id: String(p.id || `photo-${idx + 1}`),
          url: p.url,
          caption: String(p.caption ?? `ภาพถ่ายสภาพบ้านพัก ${idx + 1}`).trim(),
          uploadedAt: String(p.uploadedAt || new Date().toISOString()),
        }))
    : [];

  const spouseExtra = raw?.spouseExtra && typeof raw.spouseExtra === "object"
    ? {
        educationLevel: String(raw.spouseExtra.educationLevel ?? "").trim(),
        occupation: String(raw.spouseExtra.occupation ?? "").trim(),
        monthlyIncome: Math.max(0, Number(raw.spouseExtra.monthlyIncome ?? 0) || 0),
      }
    : {};

  const childrenExtra = Array.isArray(raw?.childrenExtra)
    ? raw.childrenExtra.map((ce: any) => ({
        occupation: String(ce?.occupation ?? "").trim(),
        monthlyIncome: Math.max(0, Number(ce?.monthlyIncome ?? 0) || 0),
        address: String(ce?.address ?? "").trim(),
      }))
    : [];

  return {
    father,
    mother,
    siblings,
    spouseExtra,
    childrenExtra,
    housingStatus,
    housingConditionNote: String(raw?.housingConditionNote ?? "").trim(),
    housePhotos,
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const personnel = await prisma.militaryPersonnel.findUnique({
      where: { id },
      include: { spouse: true, children: true },
    });

    if (!personnel) {
      return NextResponse.json({ success: false, error: "Personnel not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        personnelId: personnel.id,
        militaryId: personnel.militaryId,
        personnelName: `${personnel.rankAbbr} ${personnel.firstName} ${personnel.lastName}`,
        spouse: personnel.spouse,
        children: personnel.children,
        extendedFamily: parseExtendedFamilyJson(personnel.familyRecordsJson),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN, Role.STAFF], req);
    if (!auth.authorized) return auth.response!;

    const { id } = await params;
    const body = await req.json();

    const existing = await prisma.militaryPersonnel.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Personnel not found" }, { status: 404 });
    }

    // Validate family data using FamilyValidation
    const validationResult = FamilyValidation.validateAllFamily(body.spouse as SpouseFormState, body.children as ChildFormState[]);
    if (!validationResult.isValid) {
      return NextResponse.json(
        { success: false, error: validationResult.errors.join(", ") },
        { status: 400 }
      );
    }

    // Sanitize family data
    const sanitizedFamily = FamilyValidation.sanitizeFamily(body.spouse as SpouseFormState, body.children as ChildFormState[]);

    await prisma.$transaction(async (tx) => {
      // 1. Spouse
      if (body.spouse !== undefined) {
        if (body.spouse === null) {
          await tx.spouse.deleteMany({ where: { personnelId: id } });
        } else {
          const spouseData = {
            nationalId: body.spouse.nationalId || "",
            title: body.spouse.title || "",
            firstName: body.spouse.firstName || "",
            lastName: body.spouse.lastName || "",
            dateOfBirth: body.spouse.dateOfBirth ? new Date(body.spouse.dateOfBirth) : null,
            age: body.spouse.age !== undefined ? Number(body.spouse.age) : null,
            maritalStatus: body.spouse.maritalStatus || null,
            isAlive: body.spouse.isAlive ?? true,
            isLegallyMarried: body.spouse.isLegallyMarried ?? true,
            marriageCertNumber: body.spouse.marriageCertNumber || null,
            phone: body.spouse.phone || null,
            address: body.spouse.address || null,
            educationLevel: body.spouse.educationLevel || null,
            bankName: body.spouse.bankName || null,
            bankAccountNumber: body.spouse.bankAccountNumber || null,
            hasPensionRights: body.spouse.hasPensionRights ?? true,
            allocationPercentage: Number(body.spouse.allocationPercentage ?? 50),
          };
          await tx.spouse.upsert({
            where: { personnelId: id },
            create: { ...spouseData, personnelId: id },
            update: spouseData,
          });
        }
      }

      // 2. Children
      if (body.children !== undefined && Array.isArray(body.children)) {
        await tx.child.deleteMany({ where: { personnelId: id } });
        if (body.children.length > 0) {
          await tx.child.createMany({
            data: body.children.map((child: any) => ({
              personnelId: id,
              nationalId: child.nationalId || "",
              title: child.title || "",
              firstName: child.firstName || "",
              lastName: child.lastName || "",
              dateOfBirth: child.dateOfBirth ? new Date(child.dateOfBirth) : new Date(),
              age: Number(child.age ?? 0),
              isAlive: child.isAlive ?? true,
              isStudying: child.isStudying ?? true,
              educationLevel: child.educationLevel || null,
              phone: child.phone || null,
              address: child.address || null,
              scholarshipEligible: child.scholarshipEligible ?? true,
              annualScholarship: Number(child.annualScholarship ?? 15000),
              hasSuccessorRight: child.hasSuccessorRight ?? false,
              allocationPercentage: Number(child.allocationPercentage ?? 25),
            })),
          });
        }
      }
      // 3. Extended Family (Father, Mother, Siblings, Education/Occupation/Income, House Photos)
      if (body.extendedFamily !== undefined) {
        const cleanExtended = sanitizeExtendedFamily(body.extendedFamily);
        await tx.militaryPersonnel.update({
          where: { id },
          data: {
            familyRecordsJson: JSON.stringify(cleanExtended),
          },
        });
      }
    });

    const updated = await prisma.militaryPersonnel.findUnique({
      where: { id },
      include: { spouse: true, children: true },
    });

    const parsedExtended = parseExtendedFamilyJson(updated!.familyRecordsJson);

    await AuditLogger.log({
      action: "UPDATE",
      resource: "MilitaryPersonnelFamily",
      resourceId: existing.militaryId,
      details: {
        spouse: body.spouse ? `${body.spouse.firstName} ${body.spouse.lastName}` : "None",
        childrenCount: body.children?.length ?? 0,
        hasFather: !!parsedExtended.father,
        hasMother: !!parsedExtended.mother,
        siblingsCount: parsedExtended.siblings.length,
        housePhotosCount: parsedExtended.housePhotos.length,
      },
      user: auth.user,
      req,
    });

    return NextResponse.json({
      success: true,
      data: {
        personnelId: updated!.id,
        militaryId: updated!.militaryId,
        personnelName: `${updated!.rankAbbr} ${updated!.firstName} ${updated!.lastName}`,
        spouse: updated!.spouse,
        children: updated!.children,
        extendedFamily: parsedExtended,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

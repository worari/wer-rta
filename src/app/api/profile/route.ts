import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/infrastructure/auth/auth-options";
import { prisma } from "@/infrastructure/database/prisma";
import { storeManager } from "@/infrastructure/database/repositories/StoreManager";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";

export const dynamic = "force-dynamic";

const MAX_AVATAR_BYTES = 350 * 1024; // ~350 KB base64 data URI cap
const ALLOWED_DATA_URI_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const ALLOWED_HTTP_URL_RE = /^https?:\/\/[^\s]+$/i;

function isValidAvatarUrl(value: string): boolean {
  if (!value) return true;
  if (ALLOWED_DATA_URI_RE.test(value)) {
    return value.length <= MAX_AVATAR_BYTES;
  }
  if (ALLOWED_HTTP_URL_RE.test(value)) {
    return value.length <= 1024;
  }
  return false;
}

function toSafeProfile(user: any) {
  return {
    id: user.id,
    name: user.name || "",
    email: user.email || "",
    role: user.role,
    department: user.department || "",
    unit: user.unit || "",
    phone: user.phone || "",
    avatarUrl: user.avatarUrl || "",
    isActive: user.isActive ?? true,
  };
}

/**
 * GET /api/profile — fetch the currently signed-in user's full profile (including avatarUrl)
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as { id?: string; email?: string } | undefined;
    if (!sessionUser?.id && !sessionUser?.email) {
      return NextResponse.json({ success: false, error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
    }

    let dbUser: any = null;
    try {
      if (sessionUser.id) {
        dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });
      }
      if (!dbUser && sessionUser.email) {
        dbUser = await prisma.user.findUnique({ where: { email: sessionUser.email } });
      }
    } catch {
      // fallback to in-memory store in development
    }

    if (dbUser) {
      return NextResponse.json({ success: true, data: toSafeProfile(dbUser) });
    }

    if (process.env.NODE_ENV !== "production") {
      const memUser =
        storeManager.users.find((u) => u.id === sessionUser.id) ||
        storeManager.users.find((u) => u.email.toLowerCase() === (sessionUser.email || "").toLowerCase());
      if (memUser) {
        return NextResponse.json({ success: true, data: toSafeProfile(memUser) });
      }
    }

    return NextResponse.json({ success: false, error: "ไม่พบข้อมูลผู้ใช้งาน" }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/profile — update the currently signed-in user's own profile & optional password
 * Explicitly whitelists safe self-editable fields (role/email/isActive cannot be changed here).
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as { id?: string; email?: string; role?: string; name?: string } | undefined;
    if (!sessionUser?.id && !sessionUser?.email) {
      return NextResponse.json({ success: false, error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
    }

    const body = await req.json();

    const name = body.name !== undefined ? String(body.name).trim() : undefined;
    const department = body.department !== undefined ? String(body.department).trim() : undefined;
    const unit = body.unit !== undefined ? String(body.unit).trim() : undefined;
    const phone = body.phone !== undefined ? String(body.phone).trim() : undefined;
    const avatarUrl =
      body.avatarUrl !== undefined
        ? body.avatarUrl === null
          ? ""
          : String(body.avatarUrl).trim()
        : undefined;
    const currentPassword = body.currentPassword ? String(body.currentPassword) : "";
    const newPassword = body.newPassword ? String(body.newPassword) : "";

    if (name !== undefined && name.length < 2) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุชื่อ-นามสกุล อย่างน้อย 2 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (avatarUrl !== undefined && !isValidAvatarUrl(avatarUrl)) {
      return NextResponse.json(
        {
          success: false,
          error: "รูปแบบรูปโปรไฟล์ไม่ถูกต้อง หรือไฟล์ใหญ่เกินไป (รองรับเฉพาะ JPG, PNG, WebP ขนาดไม่เกิน ~250KB)",
        },
        { status: 400 }
      );
    }

    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: "กรุณากรอกรหัสผ่านปัจจุบันเพื่อยืนยันการเปลี่ยนรหัสผ่าน" },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { success: false, error: "รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร" },
          { status: 400 }
        );
      }
    }

    let updatedUser: any = null;
    let dbAvailable = false;

    try {
      const existing =
        (sessionUser.id ? await prisma.user.findUnique({ where: { id: sessionUser.id } }) : null) ||
        (sessionUser.email ? await prisma.user.findUnique({ where: { email: sessionUser.email } }) : null);

      if (existing) {
        dbAvailable = true;
        let nextPasswordHash: string | undefined;

        if (newPassword) {
          const valid = await bcrypt.compare(currentPassword, existing.passwordHash || "");
          if (!valid) {
            return NextResponse.json(
              { success: false, error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" },
              { status: 400 }
            );
          }
          nextPasswordHash = await bcrypt.hash(newPassword, 10);
        }

        updatedUser = await prisma.user.update({
          where: { id: existing.id },
          data: {
            ...(name !== undefined ? { name } : {}),
            ...(department !== undefined ? { department: department || null } : {}),
            ...(unit !== undefined ? { unit: unit || null } : {}),
            ...(phone !== undefined ? { phone: phone || null } : {}),
            ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
            ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          },
        });
      }
    } catch (err: any) {
      // Only fall back to in-memory store when not in production
      if (process.env.NODE_ENV === "production") {
        throw err;
      }
    }

    // Keep in-memory store in sync (or update it when running without DB in dev)
    if (process.env.NODE_ENV !== "production") {
      const memIdx = storeManager.users.findIndex(
        (u) =>
          u.id === sessionUser.id ||
          u.email.toLowerCase() === (sessionUser.email || "").toLowerCase()
      );
      if (memIdx >= 0) {
        const memUser = storeManager.users[memIdx];
        if (!dbAvailable && newPassword) {
          const valid = await bcrypt.compare(currentPassword, memUser.passwordHash || "");
          if (!valid) {
            return NextResponse.json(
              { success: false, error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" },
              { status: 400 }
            );
          }
          memUser.passwordHash = await bcrypt.hash(newPassword, 10);
        }
        if (name !== undefined) memUser.name = name;
        if (department !== undefined) memUser.department = department || null;
        if (unit !== undefined) (memUser as any).unit = unit || null;
        if (phone !== undefined) memUser.phone = phone || null;
        if (avatarUrl !== undefined) memUser.avatarUrl = avatarUrl || null;
        memUser.updatedAt = new Date();
        if (!updatedUser) {
          updatedUser = memUser;
        }
      }
    }

    if (!updatedUser) {
      return NextResponse.json({ success: false, error: "ไม่พบข้อมูลผู้ใช้งาน" }, { status: 404 });
    }

    try {
      await AuditLogger.log({
        action: "UPDATE_PROFILE",
        resource: "User",
        resourceId: updatedUser.id,
        details: {
          updatedFields: [
            name !== undefined ? "name" : null,
            department !== undefined ? "department" : null,
            unit !== undefined ? "unit" : null,
            phone !== undefined ? "phone" : null,
            avatarUrl !== undefined ? "avatarUrl" : null,
            newPassword ? "password" : null,
          ].filter(Boolean),
        },
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          role: updatedUser.role,
        },
        req,
      });
    } catch {
      // non-blocking audit log
    }

    return NextResponse.json({
      success: true,
      data: toSafeProfile(updatedUser),
      message: "บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้" },
      { status: 500 }
    );
  }
}

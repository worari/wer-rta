import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { PrismaUserRepository } from "../database/repositories/PrismaUserRepository";
import { PrismaAuditLogRepository } from "../database/repositories/PrismaAuditLogRepository";
import { Role } from "../../core/domain/value-objects/enums";

const userRepository = new PrismaUserRepository();
const auditLogRepository = new PrismaAuditLogRepository();

const isProduction = process.env.NODE_ENV === "production";
const nextAuthSecret = process.env.NEXTAUTH_SECRET;
if (isProduction && !nextAuthSecret && process.env.NEXT_PHASE !== "phase-production-build") {
  throw new Error("FATAL: NEXTAUTH_SECRET environment variable must be set in production.");
}
const cookiePrefix = isProduction ? "__Secure-" : "";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta";

export const authOptions: AuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  cookies: {
    sessionToken: {
      name: `${cookiePrefix}wer-rta.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction,
      },
    },
    callbackUrl: {
      name: `${cookiePrefix}wer-rta.callback-url`,
      options: {
        sameSite: "lax",
        path: "/",
        secure: isProduction,
      },
    },
    csrfToken: {
      name: `${cookiePrefix}wer-rta.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction,
      },
    },
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "admin@dop.go.th" },
        password: { label: "Password", type: "password" },
      },
async authorize(credentials, req) {
    try {
      if (!credentials?.email || !credentials?.password) {
        throw new Error("กรุณากรอกอีเมลและรหัสผ่าน");
      }

      const user = await userRepository.findByEmail(credentials.email);
      if (!user) {
        throw new Error("ไม่พบบัญชีผู้ใช้งานในระบบ");
      }

      if (!user.isActive) {
        throw new Error("ACCOUNT_PENDING_APPROVAL: บัญชีของท่านอยู่ระหว่างรอการอนุมัติสิทธิ์เข้าใช้งานจากผู้ดูแลระบบ");
      }

      const isPasswordValid = await bcrypt.compare(credentials.password, user.passwordHash ?? "");
      if (!isPasswordValid) {
        throw new Error("รหัสผ่านไม่ถูกต้อง");
      }

      // Record Audit Log for login
      try {
        const forwarded = req?.headers ? (req.headers as any)["x-forwarded-for"] : null;
        const ip = forwarded ? (Array.isArray(forwarded) ? forwarded[0] : forwarded.split(",")[0]) : "127.0.0.1";
        const userAgent = req?.headers ? (req.headers as any)["user-agent"] : "Unknown Browser";

        await auditLogRepository.create({
          userId: user.id,
          userName: user.name,
          role: user.role,
          action: "LOGIN",
          resource: "Auth",
          resourceId: user.id,
          detailsJson: JSON.stringify({ email: user.email, role: user.role, status: "SUCCESS" }),
          ipAddress: ip,
          userAgent: userAgent,
        });
      } catch {
        // non-blocking
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department || undefined,
        // Never embed base64 data URIs inside the JWT session cookie (4KB browser limit);
        // UserNav fetches the full avatarUrl from GET /api/profile.
        image: user.avatarUrl && !user.avatarUrl.startsWith("data:") ? user.avatarUrl : undefined,
        citizenId: user.citizenId || undefined,
        isActive: user.isActive,
      };
    } catch (error: any) {
      if (error?.message?.includes("ACCOUNT_PENDING_APPROVAL")) {
        throw new Error("บัญชีของท่านอยู่ระหว่างรอการอนุมัติสิทธิ์เข้าใช้งานจากผู้ดูแลระบบ (Admin) กรุณาติดต่อกรมกำลังพลทหารบก");
      }
      // Return null so NextAuth shows proper error page instead of 500
      return null;
    }
  },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role as Role;
        token.department = (user as any).department;
        token.citizenId = (user as any).citizenId;
        token.isActive = (user as any).isActive ?? true;
      }
      if (trigger === "update" && session) {
        if (typeof (session as any).name === "string") {
          token.name = (session as any).name;
        }
        if ((session as any).department !== undefined) {
          token.department = (session as any).department || undefined;
        }
        if ((session as any).image !== undefined) {
          const img = (session as any).image;
          token.picture = typeof img === "string" && !img.startsWith("data:") ? img || undefined : undefined;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        (session.user as any).id = token.id as string;
        (session.user as any).role = token.role as Role;
        (session.user as any).department = token.department as string;
        (session.user as any).citizenId = token.citizenId as string;
        (session.user as any).isActive = token.isActive as boolean;
      }
      return session;
    },
  },
  secret: isProduction ? nextAuthSecret : (nextAuthSecret || "sittidop-dev-only-jwt-secret-key-2026"),
};

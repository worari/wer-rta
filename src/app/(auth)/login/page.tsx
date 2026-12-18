"use client";

import React, { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../presentation/components/ui/card";
import { Button } from "../../../presentation/components/ui/button";
import { Input } from "../../../presentation/components/ui/input";
import { Label } from "../../../presentation/components/ui/label";
import { Badge } from "../../../presentation/components/ui/badge";
import { ValidatedField } from "../../../presentation/components/ui/validated-field";
import { toast } from "sonner";
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  KeyRound,
  RotateCcw,
  UserPlus,
  Eye,
  EyeOff,
  X,
  Clock,
  CheckCircle2,
} from "lucide-react";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-[#0f4c5c] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const isRegisteredPending = searchParams.get("registered") === "pending" || searchParams.get("registered") === "true";
  const rawCallbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const callbackUrl =
    rawCallbackUrl.startsWith("/") && !rawCallbackUrl.startsWith("//")
      ? rawCallbackUrl
      : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailValidationError =
    emailTouched && email.length > 0 && !isEmailValid
      ? "รูปแบบอีเมลไม่ถูกต้อง (เช่น name@army.mod.go.th)"
      : null;
  const emailState = !email
    ? "idle"
    : isEmailValid
    ? "valid"
    : emailTouched
    ? "error"
    : "idle";
  const passwordState = !password
    ? passwordTouched
      ? "error"
      : "idle"
    : password.length >= 4
    ? "valid"
    : "idle";
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);

  useEffect(() => {
    if (urlError === "PendingApproval") {
      setError("บัญชีของท่านอยู่ระหว่างรอการอนุมัติสิทธิ์เข้าใช้งานจากผู้ดูแลระบบ (Admin) กรุณารอการตรวจสอบและอนุมัติ");
    } else if (urlError === "CredentialsSignin") {
      setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีอยู่ระหว่างรอการอนุมัติจากผู้ดูแลระบบ");
    }
  }, [urlError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: email.trim().toLowerCase(),
        password,
      });

      if (res?.error) {
        if (res.error.includes("อนุมัติ") || res.error.includes("ACCOUNT_PENDING_APPROVAL")) {
          setError("บัญชีของท่านอยู่ระหว่างรอการอนุมัติสิทธิ์เข้าใช้งานจากผู้ดูแลระบบ (Admin) กรุณารอการตรวจสอบและอนุมัติ");
        } else {
          setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีอยู่ระหว่างรอการอนุมัติสิทธิ์");
        }
      } else {
        toast.success("เข้าสู่ระบบเรียบร้อยแล้ว กำลังเข้าสู่แดชบอร์ด...");
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.includes("@")) {
      setError("กรุณากรอกอีเมลให้ถูกต้อง");
      return;
    }
    setForgotLoading(true);
    setError(null);
    try {
      await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotSuccess(true);
    } catch {
      setError("เกิดข้อผิดพลาดในการส่งลิงค์รีเซ็ต");
    } finally {
      setForgotLoading(false);
    }
  };

  const resetForgotForm = () => {
    setShowForgotPassword(false);
    setForgotEmail("");
    setForgotSuccess(false);
  };

  // Forgot Password Modal
  const forgotPasswordModal = showForgotPassword ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 text-slate-900">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">รีเซ็ตรหัสผ่าน</h2>
          <button
            type="button"
            onClick={resetForgotForm}
            className="p-1.5 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-sm text-slate-600 mb-4">
          กรอกอีเมลที่ลงทะเบียนไว้ เราจะส่งลิงค์รีเซ็ตรหัสผ่านไปยังอีเมลนั้น
        </p>
        <div className="space-y-4">
          {!forgotSuccess ? (
            <div className="space-y-3">
              <Label htmlFor="forgot-email" className="block text-sm font-semibold text-slate-700">
                อีเมลที่ลงทะเบียน
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="pl-9 text-sm bg-white border-slate-300 text-slate-900"
                  placeholder="name@army.mod.go.th"
                />
              </div>
              {error && (
                <p className="text-xs text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {error}
                </p>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <p className="font-semibold">ส่งลิงค์รีเซ็ตรหัสผ่านเรียบร้อยแล้ว</p>
              </div>
              <p className="text-sm text-slate-600">
                กรุณาตรวจสอบอีเมล <strong className="font-mono text-slate-900">{forgotEmail}</strong> เพื่อดำเนินการต่อ
              </p>
            </div>
          )}
        </div>
        <div className="flex gap-2 mt-6">
          <Button variant="outline" onClick={resetForgotForm} className="flex-1 border-slate-300 text-slate-700 hover:bg-slate-50">
            {forgotSuccess ? "กลับสู่หน้าเข้าสู่ระบบ" : "ยกเลิก"}
          </Button>
          {!forgotSuccess && (
            <Button
              onClick={handleForgotPassword}
              loading={forgotLoading}
              loadingText="กำลังส่งลิงค์..."
              className="flex-1 bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white border-0"
            >
              ส่งลิงค์รีเซ็ต
            </Button>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-slate-900">
      <div className="w-full max-w-md space-y-5">
        {/* Branding Logo */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="relative h-20 w-20 rounded-full overflow-hidden border-2 border-[#0f4c5c]/25 bg-white mx-auto p-1 shadow-md">
              <Image
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`}
                alt="ตรากรมกำลังพลทหารบก"
                fill
                sizes="80px"
                className="object-contain p-0.5"
                priority
              />
            </div>
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            WeR-RTA (Welfare and Rights Royal Thai Army)
          </h1>
          <p className="text-xs font-medium text-slate-600 leading-relaxed">
            ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.)<br />
            และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
          </p>
        </div>

        {/* Login Form Card */}
        <Card className="border border-slate-200 bg-white shadow-lg rounded-xl overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f4c5c] via-[#154c79] to-[#1e3a8a] flex">
            <div className="h-full w-24 bg-amber-400" />
          </div>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-slate-900">เข้าสู่ระบบงานราชการ WeR-RTA</CardTitle>
            <CardDescription className="text-xs text-slate-500">
              กรอกบัญชีผู้ใช้งานทางราชการเพื่อเข้าสู่ระบบบริหารจัดการสิทธิและสวัสดิการกำลังพล
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {isRegisteredPending && (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                <p className="font-semibold flex items-center gap-1.5 text-amber-800">
                  <Clock className="h-4 w-4 text-amber-600" />
                  บันทึกการลงทะเบียนสำเร็จ (รอการอนุมัติ)
                </p>
                <p className="text-[11px] text-amber-800/90">
                  บัญชีของท่านอยู่ระหว่างรอผู้ดูแลระบบ (Admin) ตรวจสอบและอนุมัติสิทธิ์เข้าใช้งาน เมื่อได้รับการอนุมัติแล้ว ท่านจึงจะสามารถเข้าสู่ระบบได้
                </p>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <ValidatedField
                label="อีเมลผู้ใช้งาน (Email)"
                htmlFor="email"
                state={emailState}
                error={emailValidationError}
                successMessage="รูปแบบถูกต้อง"
              >
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    validationState={emailState}
                    onBlur={() => setEmailTouched(true)}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 text-xs font-mono h-9 rounded-md"
                    placeholder="name@army.mod.go.th"
                  />
                </div>
              </ValidatedField>

              <ValidatedField
                label="รหัสผ่าน (Password)"
                htmlFor="password"
                state={passwordState}
                error={passwordTouched && !password ? "กรุณากรอกรหัสผ่าน" : null}
              >
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    validationState={passwordState}
                    onBlur={() => setPasswordTouched(true)}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 pr-9 text-xs h-9 rounded-md"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition-colors press-feedback"
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </ValidatedField>

              <Button
                type="submit"
                loading={isLoading}
                loadingText="กำลังตรวจสอบความปลอดภัย..."
                className="w-full bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white font-semibold text-xs sm:text-sm py-2.5 shadow-sm rounded-md gap-1.5 border-0"
              >
                <KeyRound className="h-4 w-4 text-amber-300" />
                เข้าสู่ระบบงาน กองทัพบก
              </Button>
            </form>

            {/* Forgot Password & Register Links */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100">
              <div className="flex items-center gap-2 pt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto p-0 text-slate-600 hover:text-[#0f4c5c] hover:bg-transparent"
                  onClick={() => setShowForgotPassword(true)}
                >
                  ลืมรหัสผ่าน?
                </Button>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-md text-xs border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#0f4c5c] gap-1.5"
                  onClick={() => router.push("/register")}
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#0f4c5c]" />
                  ลงทะเบียนผู้ใช้
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Back Link */}
        <div className="text-center">
          <Link
            href="/"
            className="text-xs text-slate-600 hover:text-[#0f4c5c] font-medium inline-flex items-center gap-1 transition-colors"
          >
            ← กลับสู่หน้าหลักพอร์ทัลกำลังพล กองทัพบก
          </Link>
        </div>

        {forgotPasswordModal}
      </div>
    </div>
  );
}
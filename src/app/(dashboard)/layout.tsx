"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import Image from "next/image";
import { AppHeader } from "../../presentation/components/layout/AppHeader";
import { Sidebar } from "../../presentation/components/layout/Sidebar";
import { ShieldCheck, Loader2 } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("wer-rta-sidebar-collapsed");
      if (saved === "true") setSidebarCollapsed(true);
    } catch {}
  }, []);

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("wer-rta-sidebar-collapsed", String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      const redirectUrl = `/login?callbackUrl=${encodeURIComponent(pathname || "/dashboard")}`;
      router.replace(redirectUrl);
    } else if (status === "authenticated" && (session?.user as any)?.isActive === false) {
      router.replace("/login?error=PendingApproval");
    }
  }, [status, session, router, pathname]);

  // Loading state while checking authentication
  if (status === "loading") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f3f6fb] text-slate-800 p-4">
        <div className="relative mb-4 flex items-center justify-center">
          <div className="h-20 w-20 rounded-full border-2 border-blue-200 border-t-[#1e3a8a] animate-spin absolute" />
          <div className="relative h-14 w-14 rounded-full overflow-hidden p-0.5 bg-white border border-slate-200 shadow-sm">
            <Image
              src={`${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`}
              alt="ตรากรมกำลังพลทหารบก"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>
        <p className="text-sm font-semibold text-[#1e3a8a] flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#1d4ed8]" />
          กำลังตรวจสอบสิทธิ์การเข้าถึงระบบ WeR-RTA (Welfare and Rights Royal Thai Army)...
        </p>
        <p className="text-xs text-slate-500 mt-1 text-center">
          ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
        </p>
      </div>
    );
  }

  // If unauthenticated or pending approval, prevent showing any protected dashboard UI
  if (status === "unauthenticated" || (session?.user as any)?.isActive === false) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#e5f2f0] via-[#e9f2f7] to-[#e3ecfa] bg-fixed text-slate-900">
      {/* Top Application Header */}
      <AppHeader onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Collapsible Sidebar */}
        <Sidebar
          className="hidden md:flex shrink-0 sticky top-16"
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />

        {/* Mobile Slide-out Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <Sidebar
              className="relative z-50 w-72 h-full bg-white p-4 border-r border-slate-200 shadow-2xl"
              onNavigate={() => setSidebarOpen(false)}
            />
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-7 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

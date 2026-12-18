"use client";

import Link from "next/link";
import Image from "next/image";
import { UserNav } from "./UserNav";
import { NotificationBell } from "./NotificationBell";
import { Calculator, Menu } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";

interface AppHeaderProps {
  onToggleSidebar?: () => void;
}

export function AppHeader({ onToggleSidebar }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-gradient-to-r from-[#0f4c5c] via-[#154c79] to-[#1e3a8a] border-teal-900/30 shadow-md">
      {/* Official Royal Indigo & Gold Top Bar Stripe */}
      <div className="h-1 w-full bg-blue-400/40 flex">
        <div className="h-full w-32 bg-amber-400" />
      </div>

      <div className="flex h-16 items-center justify-between px-3 sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden text-white hover:bg-white/15"
            onClick={onToggleSidebar}
            aria-label="Toggle Sidebar"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <Link href="/dashboard" className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative h-10 w-10 sm:h-11 sm:w-11 rounded-full overflow-hidden border-2 border-white/70 bg-white shrink-0 shadow-sm">
              <Image
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`}
                alt="ตรากรมกำลังพลทหารบก"
                fill
                sizes="44px"
                className="object-contain p-0.5"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base tracking-tight text-white">
                  WeR-RTA
                </span>
                <span className="text-xs font-semibold text-blue-100 hidden xl:inline">
                  Welfare and Rights Royal Thai Army
                </span>
                <Badge variant="army" className="text-[10px] font-semibold tracking-wide py-0 px-2 bg-white/15 border-white/30 text-blue-100">
                  ฝกพ.ศปก.ทบ. • กสพ.สปบ.กพ.ทบ.
                </Badge>
              </div>
              <p className="text-[11px] text-slate-200 hidden sm:block leading-tight">
                ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
              </p>
            </div>
          </Link>
        </div>

        {/* Global Fast Estimate Quick Action & Navigation */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/calculator">
            <Button
              size="sm"
              className="bg-white/15 hover:bg-white/25 text-white flex items-center gap-1.5 text-xs sm:text-sm font-medium rounded-md shadow-xs border border-white/30"
            >
              <Calculator className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">คำนวณสิทธิ 4 หมวด</span>
              <span className="sm:hidden">คำนวณสิทธิ</span>
            </Button>
          </Link>

          {/* Notification Bell */}
          <NotificationBell />

          <UserNav />
        </div>
      </div>
    </header>
  );
}

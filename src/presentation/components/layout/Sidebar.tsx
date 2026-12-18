"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "../../lib/utils";
import {
  LayoutDashboard,
  Shield,
  Users2,
  HeartHandshake,
  MapPinned,
  Calculator,
  Sliders,
  FileBarChart,
  FileText,
  FileSpreadsheet,
  FileCheck,
  UserCog,
  History,
  ShieldCheck,
  ClipboardList,
  Send,
  PanelLeftClose,
  PanelLeftOpen,
  Award,
} from "lucide-react";
import { Badge } from "../ui/badge";
import { Role } from "../../../core/domain/value-objects/enums";

interface SidebarProps {
  className?: string;
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({ className, onNavigate, collapsed = false, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userRole = (session?.user as any)?.role as Role;
  const [personnelCount, setPersonnelCount] = useState<number | null>(null);

  const fetchPersonnelCount = async () => {
    try {
      const res = await fetch("/api/personnel?countOnly=true");
      const json = await res.json();
      if (json.success && typeof json.total === "number") {
        setPersonnelCount(json.total);
      }
    } catch (err) {
      console.error("Failed to fetch personnel count:", err);
    }
  };

  useEffect(() => {
    fetchPersonnelCount();

    // Listen to custom update event dispatched when personnel data changes
    const handleUpdate = () => fetchPersonnelCount();
    window.addEventListener("personnel-updated", handleUpdate);
    return () => window.removeEventListener("personnel-updated", handleUpdate);
  }, []);

  const navSections = [
    {
      label: "งานสารสนเทศและทะเบียน",
      items: [
        {
          title: "ภาพรวมสถิติ (Dashboard)",
          href: "/dashboard",
          icon: LayoutDashboard,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "ทะเบียนกำลังพล (Personnel)",
          href: "/personnel",
          icon: Shield,
          badge: personnelCount !== null ? `${personnelCount} นาย` : null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "ข้อมูลครอบครัว (Family)",
          href: "/family",
          icon: Users2,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "ข้อมูลทายาทและสัดส่วน",
          href: "/heirs",
          icon: HeartHandshake,
          badge: "%",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "หนังสือแสดงเจตนาทายาท",
          href: "/heirs/intent-form",
          icon: FileCheck,
          badge: "แบบ ทบ.",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "รายงานการสูญเสีย (กพ.3 / กพ.4)",
          href: "/loss-reports",
          icon: MapPinned,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
      ],
    },
    {
      label: "งานสิทธิและเงินสงเคราะห์",
      items: [
        {
          title: "คำนวณประมาณการสิทธิ 4 หมวด",
          href: "/calculator",
          icon: Calculator,
          badge: "4 หมวด",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "เสนอขอรับสิทธิและสวัสดิการ",
          href: "/claims",
          icon: Send,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "ติดตามสถานะสิทธิและเงินสงเคราะห์",
          href: "/benefit-tracking",
          icon: ClipboardList,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
      ],
    },
    {
      label: "งานเอกสารและรายงานราชการ",
      items: [
        {
          title: "สร้างหนังสือรับรองสิทธิ (กพ.ทบ.)",
          href: "/documents",
          icon: FileText,
          badge: "แบบพิมพ์",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "หนังสือรับรองวันทวีคูณ",
          href: "/double-service",
          icon: Award,
          badge: "ทวีคูณ",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR, Role.READONLY],
        },
        {
          title: "รายงาน & สถิติภาพรวม",
          href: "/reports",
          icon: FileBarChart,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.COMMANDER, Role.AUDITOR],
        },
        {
          title: "นำเข้าข้อมูล Excel",
          href: "/import",
          icon: FileSpreadsheet,
          badge: "Excel",
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF],
        },
      ],
    },
    {
      label: "งานบริหารและควบคุมระบบ",
      items: [
        {
          title: "สูตร & กฎเกณฑ์สิทธิประโยชน์",
          href: "/rules",
          icon: Sliders,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN, Role.STAFF, Role.AUDITOR],
        },
        {
          title: "จัดการผู้ใช้งาน (Users)",
          href: "/users",
          icon: UserCog,
          badge: null,
          roles: [Role.SUPERADMIN, Role.ADMIN],
        },
        {
          title: "ประวัติการทำงาน (Audit Trail)",
          href: "/audit-logs",
          icon: History,
          badge: "Audit",
          roles: [Role.SUPERADMIN, Role.AUDITOR],
        },
      ],
    },
  ];

  return (
    <aside
      className={cn(
        "flex flex-col h-[calc(100vh-4rem)] border-r bg-white border-slate-200/90 justify-between transition-all duration-200 shadow-xs",
        collapsed ? "w-[68px] p-2" : "w-64 p-3",
        className
      )}
    >
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Desktop Collapse / Expand Toggle */}
        {onToggleCollapse && (
          <div className={cn("flex items-center mb-2 pb-2 border-b border-slate-100", collapsed ? "justify-center" : "justify-between px-1")}>
            {!collapsed && (
              <span className="text-[11px] font-bold text-[#1e3a8a] tracking-wide">
                เมนูหลักระบบ
              </span>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? "ขยายแถบเมนูด้านข้าง" : "ย่อแถบเมนูด้านข้าง"}
              className="p-1.5 rounded-md text-slate-500 hover:text-[#1e3a8a] hover:bg-blue-50 transition-colors"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>
        )}

        <div className="space-y-3 overflow-y-auto pr-0.5 flex-1">
          {navSections.map((section, sIdx) => {
            const visibleItems = section.items.filter((item) => {
              if (!userRole) return true;
              return item.roles.includes(userRole);
            });

            if (visibleItems.length === 0) return null;

            return (
              <div key={section.label} className={cn("space-y-1", sIdx > 0 && "pt-2 border-t border-slate-200/80")}>
                {!collapsed && (
                  <div className="px-2 py-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#1e3a8a]/75">
                      {section.label}
                    </p>
                  </div>
                )}

                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.title : undefined}
                        className={cn(
                          "flex items-center rounded-lg py-2 text-xs font-medium transition-all group",
                          collapsed ? "justify-center px-2" : "justify-between px-2.5",
                          isActive
                            ? "bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] text-white font-semibold shadow-sm"
                            : "text-slate-700 hover:bg-teal-50/70 hover:text-[#0f4c5c]"
                        )}
                      >
                        <div className={cn("flex items-center truncate", collapsed ? "justify-center" : "gap-2.5")}>
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isActive
                                ? "text-amber-300"
                                : "text-[#1e3a8a]/70 group-hover:text-[#1e3a8a]"
                            )}
                          />
                          {!collapsed && <span className="truncate">{item.title}</span>}
                        </div>

                        {!collapsed && item.badge && (
                          <span
                            className={cn(
                              "text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0",
                              isActive
                                ? "bg-white/20 text-white"
                                : "bg-blue-50 text-[#1e3a8a] border border-blue-200/70"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Security & Branch Classification Banner */}
      {!collapsed && (
        <div className="rounded-lg border border-blue-200/80 bg-blue-50/70 p-2.5 space-y-1 mt-2 shadow-xs">
          <div className="flex items-center gap-1.5 text-[#1e3a8a] text-xs font-bold">
            <ShieldCheck className="h-4 w-4 text-[#1d4ed8] shrink-0" />
            <span>WeR-RTA • ฝกพ.ศปก.ทบ. / กสพ.สปบ.กพ.ทบ.</span>
          </div>
          <p className="text-[10px] text-slate-600 leading-tight">
            Welfare and Rights Royal Thai Army • ส่วนกำลังพล ฝกพ.ศปก.ทบ. และ กองสิทธิกำลังพล กสพ.สปบ.กพ.ทบ.
          </p>
        </div>
      )}
    </aside>
  );
}

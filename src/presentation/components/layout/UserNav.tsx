"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { UserPen, LogOut, ShieldCheck, Settings, Users, Building, Camera } from "lucide-react";
import { Role } from "../../../core/domain/value-objects/enums";
import { EditProfileModal, type UserProfileData } from "./EditProfileModal";

export function UserNav() {
  const { data: session } = useSession();
  const user = session?.user as any;

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  // Load full profile (including compressed avatarUrl kept out of the 4KB JWT cookie)
  useEffect(() => {
    if (!user?.id && !user?.email) return;
    let cancelled = false;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setProfile(json.data);
        }
      })
      .catch(() => {
        // fallback to session data
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.email]);

  const roleLabels: Record<Role, { label: string; badgeVariant: "army" | "gold" | "secondary" | "destructive" | "outline" | "info" | "warning" }> = {
    [Role.SUPERADMIN]: { label: "ผู้ดูแลระบบสูงสุด (Superadmin)", badgeVariant: "destructive" },
    [Role.ADMIN]: { label: "ผู้ดูแลระบบกำลังพล (Admin)", badgeVariant: "army" },
    [Role.COMMANDER]: { label: "ผู้บังคับบัญชา / ผู้อนุมัติ (Commander)", badgeVariant: "gold" },
    [Role.STAFF]: { label: "เจ้าหน้าที่กำลังพลและสิทธิ (Staff)", badgeVariant: "army" },
    [Role.AUDITOR]: { label: "ผู้ตรวจสอบภายใน (Auditor)", badgeVariant: "info" },
    [Role.READONLY]: { label: "กำลังพล / ทายาท (Personnel)", badgeVariant: "secondary" },
  };

  const currentRole = (user?.role as Role) || Role.ADMIN;
  const roleInfo = roleLabels[currentRole] || { label: currentRole, badgeVariant: "secondary" };

  const displayName = profile?.name || user?.name || "กำลังพลผู้ใช้งาน ทบ.";
  const displayEmail = profile?.email || user?.email || "-";
  const displayDepartment = profile ? profile.department : (user?.department || "");
  const displayAvatar = profile !== null ? profile.avatarUrl : (user?.image || "");

  const initials = displayName
    ? displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n: string) => n[0])
        .join("")
    : "ทบ";

  const initialProfileData: UserProfileData = {
    id: profile?.id || user?.id || "",
    name: displayName,
    email: displayEmail,
    role: currentRole,
    department: displayDepartment,
    unit: profile?.unit || "",
    phone: profile?.phone || "",
    avatarUrl: displayAvatar,
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-9 w-9 rounded-lg p-0 border border-white/35 bg-white/10 hover:bg-white/20 text-white">
            <Avatar className="h-8 w-8 rounded-md">
              <AvatarImage src={displayAvatar || ""} alt={displayName} className="object-cover" />
              <AvatarFallback className="bg-white text-[#0f4c5c] font-bold text-xs rounded-md">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72 rounded-xl bg-white border-slate-200 text-slate-900 shadow-xl" align="end" forceMount>
          <DropdownMenuLabel className="font-normal p-3">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="relative group shrink-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                title="คลิกเพื่อเปลี่ยนรูปโปรไฟล์"
              >
                <Avatar className="h-11 w-11 rounded-lg border border-slate-200">
                  <AvatarImage src={displayAvatar || ""} alt={displayName} className="object-cover" />
                  <AvatarFallback className="bg-gradient-to-br from-[#0f4c5c] to-[#1e3a8a] text-white font-bold text-xs rounded-lg">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute inset-0 rounded-lg bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="h-4 w-4 text-white" />
                </span>
              </button>
              <div className="flex flex-col space-y-0.5 min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 leading-tight truncate">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500 font-mono truncate">
                  {displayEmail}
                </p>
                {displayDepartment && (
                  <p className="text-[11px] text-slate-600 flex items-center gap-1 pt-0.5">
                    <Building className="h-3 w-3 text-slate-400 shrink-0" />
                    <span className="truncate">{displayDepartment}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="pt-2.5">
              <Badge variant={roleInfo.badgeVariant} className="text-[10px] font-semibold">
                <ShieldCheck className="h-3 w-3 mr-1 shrink-0" />
                {roleInfo.label}
              </Badge>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuGroup className="p-1">
            <DropdownMenuItem
              className="cursor-pointer text-xs rounded font-medium text-[#0f4c5c] focus:bg-teal-50 focus:text-[#0f4c5c]"
              onSelect={() => setEditOpen(true)}
            >
              <UserPen className="h-4 w-4 mr-2 text-[#0f4c5c]" />
              <span>แก้ไขโปรไฟล์ / รูปประจำตัว</span>
            </DropdownMenuItem>

            {(currentRole === Role.SUPERADMIN || currentRole === Role.ADMIN) && (
              <DropdownMenuItem asChild className="cursor-pointer text-xs rounded">
                <Link href="/users" className="flex items-center gap-2 w-full">
                  <Users className="h-4 w-4 text-slate-500" />
                  <span>จัดการผู้ใช้งานในระบบ (User Management)</span>
                </Link>
              </DropdownMenuItem>
            )}

            <DropdownMenuItem asChild className="cursor-pointer text-xs rounded">
              <Link href="/settings" className="flex items-center gap-2 w-full">
                <Settings className="h-4 w-4 text-slate-500" />
                <span>การตั้งค่าระบบ (System Settings)</span>
              </Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer text-xs text-red-600 focus:bg-red-50 focus:text-red-700 m-1 rounded"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>ออกจากระบบงาน (Sign Out)</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditProfileModal
        open={editOpen}
        onOpenChange={setEditOpen}
        initialProfile={initialProfileData}
        onSaved={(updated) => setProfile(updated)}
      />
    </>
  );
}

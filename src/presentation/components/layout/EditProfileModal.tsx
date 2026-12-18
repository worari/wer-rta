"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import {
  Camera,
  Trash2,
  User,
  Building,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Save,
  Shield,
  ChevronDown,
  ChevronUp,
  Upload,
} from "lucide-react";

export interface UserProfileData {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  unit: string;
  phone: string;
  avatarUrl: string;
}

interface EditProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProfile: UserProfileData | null;
  onSaved: (updated: UserProfileData) => void;
}

/**
 * Center-crop and compress an uploaded image file to a crisp 256x256 JPEG data URI (~15-25KB).
 */
function compressAvatarImage(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)"));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("ขนาดไฟล์รูปภาพต้องไม่เกิน 10 MB"));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์รูปภาพไม่ถูกต้อง"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ"));
          return;
        }

        // White background in case of transparent PNG
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, maxSize, maxSize);

        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function EditProfileModal({
  open,
  onOpenChange,
  initialProfile,
  onSaved,
}: EditProfileModalProps) {
  const { update: updateSession } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [unit, setUnit] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync latest profile when modal opens
  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowPasswordSection(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");

    if (initialProfile) {
      setName(initialProfile.name || "");
      setDepartment(initialProfile.department || "");
      setUnit(initialProfile.unit || "");
      setPhone(initialProfile.phone || "");
      setAvatarUrl(initialProfile.avatarUrl || "");
    }

    let cancelled = false;
    setLoading(true);
    fetch("/api/profile")
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setName(json.data.name || "");
          setDepartment(json.data.department || "");
          setUnit(json.data.unit || "");
          setPhone(json.data.phone || "");
          setAvatarUrl(json.data.avatarUrl || "");
        }
      })
      .catch(() => {
        // Keep initialProfile values if fetch fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialProfile]);

  const initials = name
    ? name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
    : "ทบ";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    try {
      const compressed = await compressAvatarImage(file, 256);
      setAvatarUrl(compressed);
      toast.success("อัปโหลดและย่อขนาดรูปโปรไฟล์พร้อมบันทึกแล้ว");
    } catch (err: any) {
      setError(err?.message || "ไม่สามารถอัปโหลดรูปโปรไฟล์ได้");
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("กรุณากรอกยศ ชื่อ-นามสกุล อย่างน้อย 2 ตัวอักษร");
      return;
    }

    if (showPasswordSection && (currentPassword || newPassword || confirmPassword)) {
      if (!currentPassword) {
        setError("กรุณากรอกรหัสผ่านปัจจุบัน");
        return;
      }
      if (newPassword.length < 6) {
        setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        name: name.trim(),
        department: department.trim(),
        unit: unit.trim(),
        phone: phone.trim(),
        avatarUrl: avatarUrl || "",
      };

      if (showPasswordSection && newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setError(json.error || "ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้");
        return;
      }

      const updated: UserProfileData = json.data;
      onSaved(updated);

      // Update NextAuth JWT session (skip base64 data URI to keep cookie < 4KB)
      try {
        await updateSession({
          name: updated.name,
          department: updated.department,
          image: updated.avatarUrl && !updated.avatarUrl.startsWith("data:") ? updated.avatarUrl : "",
        });
      } catch {
        // non-blocking
      }

      toast.success("บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว");
      onOpenChange(false);
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-white border-slate-200 text-slate-900 p-0 overflow-hidden">
        {/* Top brand stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0f4c5c] via-[#1e3a8a] to-amber-500" />

        <DialogHeader className="px-6 pt-5 pb-2">
          <DialogTitle className="text-base font-bold text-[#0f4c5c] flex items-center gap-2">
            <User className="h-5 w-5 text-[#0f4c5c]" />
            แก้ไขข้อมูลโปรไฟล์ (Edit Profile)
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            ปรับปรุงข้อมูลส่วนตัว รูปโปรไฟล์ หรือเปลี่ยนรหัสผ่านสำหรับบัญชีผู้ใช้งานของท่าน
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="px-6 pb-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Avatar Upload Section */}
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/80">
            <div className="relative group shrink-0">
              <Avatar className="h-20 w-20 rounded-xl border-2 border-white shadow-md">
                <AvatarImage src={avatarUrl || ""} alt={name || "User"} className="object-cover" />
                <AvatarFallback className="bg-gradient-to-br from-[#0f4c5c] to-[#1e3a8a] text-white font-bold text-xl rounded-xl">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full bg-[#0f4c5c] hover:bg-[#0b3946] text-white shadow-md flex items-center justify-center border-2 border-white transition-transform hover:scale-105"
                title="เปลี่ยนรูปโปรไฟล์"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-1.5">
              <p className="text-xs font-bold text-slate-800">รูปประจำตัวผู้ใช้งาน</p>
              <p className="text-[11px] text-slate-500">
                รองรับไฟล์ JPG, PNG, WebP (ระบบจะครอปสี่เหลี่ยมจัตุรัสและย่อขนาดอัตโนมัติ 256×256 px)
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-7 text-[11px] bg-white border-teal-300 text-[#0f4c5c] hover:bg-teal-50 font-semibold"
                >
                  <Upload className="h-3 w-3 mr-1" />
                  เลือกรูปโปรไฟล์
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleRemoveAvatar}
                    className="h-7 text-[11px] bg-white border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    ลบรูป
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Profile Info Fields */}
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="profile-email" className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                อีเมลผู้ใช้งาน (ไม่สามารถแก้ไขได้)
              </label>
              <Input
                id="profile-email"
                value={initialProfile?.email || ""}
                disabled
                className="h-9 text-xs font-mono bg-slate-100 text-slate-600 border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-name" className="font-semibold text-slate-700 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-[#0f4c5c]" />
                ยศ ชื่อ-นามสกุล <span className="text-red-500">*</span>
              </label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น พ.อ. ธนกร มนตรีภักดี"
                required
                disabled={loading}
                className="h-9 text-xs bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="profile-department" className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Building className="h-3.5 w-3.5 text-[#0f4c5c]" />
                  สังกัด / ส่วนราชการ
                </label>
                <Input
                  id="profile-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="เช่น กรมกำลังพลทหารบก (กพ.ทบ.)"
                  disabled={loading}
                  className="h-9 text-xs bg-white"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="profile-unit" className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-[#0f4c5c]" />
                  หน่วย / แผนก
                </label>
                <Input
                  id="profile-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="เช่น ฝกพ.ศปก.ทบ."
                  disabled={loading}
                  className="h-9 text-xs bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-phone" className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-[#0f4c5c]" />
                เบอร์โทรศัพท์ติดต่อ
              </label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="เช่น 02-297-7111 หรือ 08x-xxx-xxxx"
                disabled={loading}
                className="h-9 text-xs bg-white"
              />
            </div>

            {/* Collapsible Change Password Section */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPasswordSection((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#0f4c5c]" />
                  เปลี่ยนรหัสผ่าน (ไม่บังคับ)
                </span>
                {showPasswordSection ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showPasswordSection && (
                <div className="mt-2 p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="space-y-1">
                    <label htmlFor="profile-current-pw" className="font-semibold text-slate-700 text-[11px]">
                      รหัสผ่านปัจจุบัน
                    </label>
                    <div className="relative">
                      <Input
                        id="profile-current-pw"
                        type={showCurrentPw ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านปัจจุบัน"
                        className="h-8 pr-8 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                        tabIndex={-1}
                      >
                        {showCurrentPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="profile-new-pw" className="font-semibold text-slate-700 text-[11px]">
                        รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)
                      </label>
                      <div className="relative">
                        <Input
                          id="profile-new-pw"
                          type={showNewPw ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="รหัสผ่านใหม่"
                          className="h-8 pr-8 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((v) => !v)}
                          className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                          tabIndex={-1}
                        >
                          {showNewPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-confirm-pw" className="font-semibold text-slate-700 text-[11px]">
                        ยืนยันรหัสผ่านใหม่
                      </label>
                      <Input
                        id="profile-confirm-pw"
                        type={showNewPw ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="ยืนยันรหัสผ่านใหม่"
                        className="h-8 text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2 border-t border-slate-100 flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
              className="h-9 text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              disabled={saving || loading}
              className="h-9 text-xs bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0b3946] hover:to-[#172e6e] text-white font-semibold"
            >
              <Save className="h-3.5 w-3.5 mr-1.5" />
              {saving ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import React, { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Users,
  UserPlus,
  Trash2,
  Home,
  Camera,
  HeartPulse,
  Briefcase,
  GraduationCap,
  Wallet,
  Phone,
  MapPin,
  GitBranch,
  Image as ImageIcon,
  X,
  ZoomIn,
} from "lucide-react";
import {
  ExtendedFamilyProfile,
  ExtendedFamilyMember,
  FamilyMemberRelation,
  HousePhotoItem,
  MAX_HOUSE_PHOTOS,
  EDUCATION_OPTIONS,
  HOUSING_STATUS_LABELS,
  RELATION_LABELS,
} from "@/core/domain/entities/ExtendedFamily";

interface ExtendedFamilySectionProps {
  value: ExtendedFamilyProfile;
  onChange: (next: ExtendedFamilyProfile) => void;
  spouseName?: string;
  spouseMonthlyIncome?: number;
  childrenCount: number;
  childrenTotalIncome?: number;
}

function createEmptyMember(relation: FamilyMemberRelation): ExtendedFamilyMember {
  const defaultTitle =
    relation === "FATHER" || relation === "OLDER_BROTHER" || relation === "YOUNGER_BROTHER"
      ? "นาย"
      : relation === "MOTHER"
      ? "นาง"
      : "นางสาว";
  return {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    relation,
    heirOrder: RELATION_LABELS[relation].heirOrder,
    title: defaultTitle,
    firstName: "",
    lastName: "",
    nationalId: "",
    age: undefined,
    isAlive: true,
    educationLevel: "",
    occupation: "",
    monthlyIncome: 0,
    phone: "",
    address: "",
    notes: "",
  };
}

/** Compress uploaded image file to JPEG data URL (max 900px wide) */
function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("ไฟล์ที่เลือกไม่ใช่รูปภาพที่ถูกต้อง"));
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function MemberFormCard({
  member,
  titleLabel,
  badgeText,
  allowRelationChange,
  onUpdate,
  onRemove,
}: {
  member: ExtendedFamilyMember;
  titleLabel: string;
  badgeText: string;
  allowRelationChange?: boolean;
  onUpdate: (updated: ExtendedFamilyMember) => void;
  onRemove?: () => void;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
        member.isAlive
          ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70"
          : "border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/40 opacity-90"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{titleLabel}</span>
          <Badge
            variant="outline"
            className="text-[10px] px-1.5 py-0 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/40"
          >
            {badgeText}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Alive / Deceased Toggle */}
          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px]">
            <button
              type="button"
              onClick={() => onUpdate({ ...member, isAlive: true })}
              className={`px-2 py-1 font-semibold transition-colors ${
                member.isAlive
                  ? "bg-emerald-600 text-white"
                  : "bg-transparent text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              มีชีวิต
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ ...member, isAlive: false })}
              className={`px-2 py-1 font-semibold transition-colors ${
                !member.isAlive
                  ? "bg-rose-600 text-white"
                  : "bg-transparent text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              เสียชีวิต
            </button>
          </div>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="h-6 w-6 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="ลบรายชื่อนี้"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Row 1: Relation (for siblings), Title, FirstName, LastName, Age */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        {allowRelationChange && (
          <div className="sm:col-span-3 space-y-1">
            <Label className="text-[10px] text-muted-foreground">ความสัมพันธ์ / ลำดับทายาท</Label>
            <select
              value={member.relation}
              onChange={(e) => {
                const rel = e.target.value as FamilyMemberRelation;
                onUpdate({
                  ...member,
                  relation: rel,
                  heirOrder: RELATION_LABELS[rel].heirOrder,
                });
              }}
              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="OLDER_BROTHER">พี่ชาย (ลำดับ 3)</option>
              <option value="OLDER_SISTER">พี่สาว (ลำดับ 3)</option>
              <option value="YOUNGER_BROTHER">น้องชาย (ลำดับ 3)</option>
              <option value="YOUNGER_SISTER">น้องสาว (ลำดับ 3)</option>
            </select>
          </div>
        )}
        <div className={allowRelationChange ? "sm:col-span-2 space-y-1" : "sm:col-span-2 space-y-1"}>
          <Label className="text-[10px] text-muted-foreground">คำนำหน้า</Label>
          <select
            value={member.title}
            onChange={(e) => onUpdate({ ...member, title: e.target.value })}
            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="นาย">นาย</option>
            <option value="นาง">นาง</option>
            <option value="นางสาว">นางสาว</option>
            <option value="ด.ช.">ด.ช.</option>
            <option value="ด.ญ.">ด.ญ.</option>
            <option value="ว่าที่ ร.ต.">ว่าที่ ร.ต.</option>
            <option value="ร.ต.">ร.ต.</option>
            <option value="ส.อ.">ส.อ.</option>
            <option value="จ.ส.อ.">จ.ส.อ.</option>
          </select>
        </div>
        <div className={allowRelationChange ? "sm:col-span-3 space-y-1" : "sm:col-span-4 space-y-1"}>
          <Label className="text-[10px] text-muted-foreground">ชื่อ</Label>
          <Input
            value={member.firstName}
            onChange={(e) => onUpdate({ ...member, firstName: e.target.value })}
            placeholder="ระบุชื่อ"
            className="h-8 text-xs"
          />
        </div>
        <div className={allowRelationChange ? "sm:col-span-3 space-y-1" : "sm:col-span-4 space-y-1"}>
          <Label className="text-[10px] text-muted-foreground">นามสกุล</Label>
          <Input
            value={member.lastName}
            onChange={(e) => onUpdate({ ...member, lastName: e.target.value })}
            placeholder="ระบุนามสกุล"
            className="h-8 text-xs"
          />
        </div>
        <div className={allowRelationChange ? "sm:col-span-1 space-y-1" : "sm:col-span-2 space-y-1"}>
          <Label className="text-[10px] text-muted-foreground">อายุ (ปี)</Label>
          <Input
            type="number"
            min={0}
            max={120}
            value={member.age ?? ""}
            onChange={(e) =>
              onUpdate({ ...member, age: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })
            }
            placeholder="ปี"
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Row 2: Education, Occupation, Monthly Income */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
            <GraduationCap className="h-3 w-3 text-blue-500" />
            ระดับการศึกษา
          </Label>
          <select
            value={member.educationLevel}
            onChange={(e) => onUpdate({ ...member, educationLevel: e.target.value })}
            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">-- เลือกระดับการศึกษา --</option>
            {EDUCATION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Briefcase className="h-3 w-3 text-amber-500" />
            อาชีพ
          </Label>
          <Input
            value={member.occupation}
            onChange={(e) => onUpdate({ ...member, occupation: e.target.value })}
            placeholder="เช่น เกษตรกร, ค้าขาย, ข้าราชการ, นักศึกษา"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Wallet className="h-3 w-3 text-emerald-500" />
            รายได้ต่อเดือน (บาท)
          </Label>
          <Input
            type="number"
            min={0}
            step={500}
            value={member.monthlyIncome || ""}
            onChange={(e) =>
              onUpdate({ ...member, monthlyIncome: Math.max(0, Number(e.target.value) || 0) })
            }
            placeholder="0"
            className="h-8 text-xs font-mono"
          />
        </div>
      </div>

      {/* Row 3: Contact Phone & Address */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-4 space-y-1">
          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Phone className="h-3 w-3 text-sky-500" />
            เบอร์โทรศัพท์ติดต่อ
          </Label>
          <Input
            value={member.phone}
            onChange={(e) => onUpdate({ ...member, phone: e.target.value.replace(/[^\d-]/g, "").slice(0, 12) })}
            placeholder="08x-xxx-xxxx"
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="sm:col-span-8 space-y-1">
          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
            <MapPin className="h-3 w-3 text-rose-500" />
            ที่อยู่ปัจจุบัน / ข้อมูลติดต่อเพิ่มเติม
          </Label>
          <Input
            value={member.address}
            onChange={(e) => onUpdate({ ...member, address: e.target.value })}
            placeholder="บ้านเลขที่ หมู่ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
            className="h-8 text-xs"
          />
        </div>
      </div>
    </div>
  );
}

export function ExtendedFamilySection({
  value,
  onChange,
  spouseName,
  spouseMonthlyIncome = 0,
  childrenCount,
  childrenTotalIncome = 0,
}: ExtendedFamilySectionProps) {
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState<HousePhotoItem | null>(null);

  const father = value.father;
  const mother = value.mother;
  const siblings = value.siblings || [];
  const housePhotos = value.housePhotos || [];

  const totalHouseholdIncome =
    (spouseMonthlyIncome || 0) +
    (childrenTotalIncome || 0) +
    (father?.isAlive ? father.monthlyIncome || 0 : 0) +
    (mother?.isAlive ? mother.monthlyIncome || 0 : 0) +
    siblings.reduce((sum, s) => sum + (s.isAlive ? s.monthlyIncome || 0 : 0), 0);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setPhotoError("");

    const remainingSlots = MAX_HOUSE_PHOTOS - housePhotos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`แนบภาพถ่ายสภาพบ้านพักได้สูงสุด ${MAX_HOUSE_PHOTOS} รูปเท่านั้น (กรุณาลบรูปเดิมก่อนหากต้องการเปลี่ยน)`);
      e.target.value = "";
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    const defaultCaptions = [
      "ภาพถ่ายด้านหน้าบ้านพัก",
      "ภาพถ่ายภายในบ้านพัก",
      "สภาพแวดล้อมรอบบ้านพัก",
      "ภาพถ่ายบริเวณเพิ่มเติม / จุดที่ต้องการซ่อมแซม",
    ];

    try {
      setUploadingPhoto(true);
      const newPhotos: HousePhotoItem[] = [];
      for (let i = 0; i < toProcess.length; i++) {
        const f = toProcess[i];
        if (!f.type.startsWith("image/")) {
          setPhotoError("กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)");
          continue;
        }
        const dataUrl = await compressImageToDataUrl(f);
        const slotIdx = housePhotos.length + newPhotos.length;
        newPhotos.push({
          id: `house-photo-${Date.now()}-${slotIdx}`,
          url: dataUrl,
          caption: defaultCaptions[slotIdx] || `ภาพถ่ายสภาพบ้านพัก ${slotIdx + 1}`,
          uploadedAt: new Date().toISOString(),
        });
      }
      if (newPhotos.length > 0) {
        onChange({
          ...value,
          housePhotos: [...housePhotos, ...newPhotos].slice(0, MAX_HOUSE_PHOTOS),
        });
      }
    } catch (err: any) {
      setPhotoError(err?.message || "อัปโหลดรูปภาพไม่สำเร็จ");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Family Tree & Statutory Heir Order Summary Banner ── */}
      <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-gradient-to-r from-indigo-50/80 via-blue-50/60 to-sky-50/80 dark:from-indigo-950/40 dark:via-slate-900/80 dark:to-sky-950/30 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
              แผนผังสาแหรกครอบครัว &amp; ลำดับทายาทโดยธรรม (ป.พ.พ. มาตรา 1629)
            </span>
          </div>
          <Badge className="bg-emerald-600 text-white text-[10px] font-semibold">
            <Wallet className="h-3 w-3 mr-1" />
            รายได้รวมครัวเรือน: {totalHouseholdIncome.toLocaleString("th-TH")} บาท/เดือน
          </Badge>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 p-2">
            <p className="text-[10px] text-muted-foreground">ทายาทพิเศษ (คู่สมรส)</p>
            <p className="font-semibold truncate text-slate-800 dark:text-slate-100">
              {spouseName || "ไม่มีคู่สมรส"}
            </p>
          </div>
          <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 p-2">
            <p className="text-[10px] text-muted-foreground">ลำดับที่ 1 (บุตร)</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              {childrenCount > 0 ? `${childrenCount} คน` : "ไม่มีบุตร"}
            </p>
          </div>
          <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 p-2">
            <p className="text-[10px] text-muted-foreground">ลำดับที่ 2 (บิดา-มารดา)</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              บิดา: {father?.firstName ? (father.isAlive ? "มีชีวิต" : "เสียชีวิต") : "-"} / มารดา:{" "}
              {mother?.firstName ? (mother.isAlive ? "มีชีวิต" : "เสียชีวิต") : "-"}
            </p>
          </div>
          <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 p-2">
            <p className="text-[10px] text-muted-foreground">ลำดับที่ 3 (พี่น้อง)</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              {siblings.length > 0
                ? `${siblings.length} คน (มีชีวิต ${siblings.filter((s) => s.isAlive).length})`
                : "ยังไม่ระบุ"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Section 3: Father & Mother (Heir Order 2) ── */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                3. ข้อมูลบิดา และ มารดา (ทายาทลำดับที่ 2)
              </h4>
              <p className="text-[11px] text-muted-foreground">
                ระบุชื่อ-นามสกุล สถานะมีชีวิต/เสียชีวิต การศึกษา อาชีพ รายได้ และข้อมูลติดต่อ
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!father && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChange({ ...value, father: createEmptyMember("FATHER") })}
                className="h-7 text-xs border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300"
              >
                <UserPlus className="h-3.5 w-3.5 mr-1" />
                เพิ่มข้อมูลบิดา
              </Button>
            )}
            {!mother && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChange({ ...value, mother: createEmptyMember("MOTHER") })}
                className="h-7 text-xs border-pink-300 text-pink-700 hover:bg-pink-50 dark:border-pink-800 dark:text-pink-300"
              >
                <UserPlus className="h-3.5 w-3.5 mr-1" />
                เพิ่มข้อมูลมารดา
              </Button>
            )}
          </div>
        </div>

        {!father && !mother && (
          <div className="text-center py-4 text-xs text-muted-foreground bg-white/60 dark:bg-slate-900/40 rounded-lg border border-dashed border-slate-300 dark:border-slate-700">
            ยังไม่มีข้อมูลบิดา-มารดา คลิกปุ่ม &quot;เพิ่มข้อมูลบิดา&quot; หรือ &quot;เพิ่มข้อมูลมารดา&quot; ด้านบนเพื่อกรอกข้อมูล
          </div>
        )}

        <div className="space-y-3">
          {father && (
            <MemberFormCard
              member={father}
              titleLabel="ข้อมูลบิดา"
              badgeText="ทายาทลำดับที่ 2 (บิดามารดา)"
              onUpdate={(updated) => onChange({ ...value, father: updated })}
              onRemove={() => onChange({ ...value, father: null })}
            />
          )}
          {mother && (
            <MemberFormCard
              member={mother}
              titleLabel="ข้อมูลมารดา"
              badgeText="ทายาทลำดับที่ 2 (บิดามารดา)"
              onUpdate={(updated) => onChange({ ...value, mother: updated })}
              onRemove={() => onChange({ ...value, mother: null })}
            />
          )}
        </div>
      </div>

      {/* ── Section 4: Siblings (Heir Order 3) ── */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                4. ข้อมูลพี่น้อง (ทายาทลำดับที่ 3 — พี่น้องร่วมบิดามารดา)
              </h4>
              <p className="text-[11px] text-muted-foreground">
                เพิ่มรายชื่อพี่ชาย พี่สาว น้องชาย น้องสาว พร้อมการศึกษา อาชีพ รายได้ สถานะ และช่องทางติดต่อ
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onChange({
                ...value,
                siblings: [...siblings, createEmptyMember("OLDER_BROTHER")],
              })
            }
            className="h-7 text-xs border-teal-300 text-teal-700 hover:bg-teal-50 dark:border-teal-800 dark:text-teal-300"
          >
            <UserPlus className="h-3.5 w-3.5 mr-1" />
            เพิ่มรายชื่อพี่น้อง ({siblings.length})
          </Button>
        </div>

        {siblings.length === 0 ? (
          <div className="text-center py-4 text-xs text-muted-foreground bg-white/60 dark:bg-slate-900/40 rounded-lg border border-dashed border-slate-300 dark:border-slate-700">
            ยังไม่มีข้อมูลพี่น้อง คลิกปุ่ม &quot;เพิ่มรายชื่อพี่น้อง&quot; ด้านบนเพื่อบันทึกตามสาแหรกครอบครัว
          </div>
        ) : (
          <div className="space-y-3">
            {siblings.map((sib, idx) => (
              <MemberFormCard
                key={sib.id}
                member={sib}
                titleLabel={`พี่น้องคนที่ ${idx + 1} (${RELATION_LABELS[sib.relation]?.label || "พี่น้อง"})`}
                badgeText={RELATION_LABELS[sib.relation]?.heirOrderLabel || "ทายาทลำดับที่ 3 (พี่น้อง)"}
                allowRelationChange
                onUpdate={(updated) => {
                  const next = [...siblings];
                  next[idx] = updated;
                  onChange({ ...value, siblings: next });
                }}
                onRemove={() => {
                  onChange({
                    ...value,
                    siblings: siblings.filter((_, i) => i !== idx),
                  });
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Section 5: Housing Condition & up to 4 House Photos ── */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                5. สภาพบ้านพักอาศัย &amp; ภาพถ่ายสภาพบ้านพัก (แนบได้ {MAX_HOUSE_PHOTOS} รูป)
              </h4>
              <p className="text-[11px] text-muted-foreground">
                ใช้ประกอบการพิจารณาให้การสงเคราะห์ ปรับปรุงซ่อมแซมที่อยู่อาศัย และเยี่ยมเยียนครอบครัวกำลังพล
              </p>
            </div>
          </div>
          <Badge variant="outline" bumpKey={housePhotos.length} className="text-[10px] border-amber-400 text-amber-800 dark:text-amber-300">
            <Camera className="h-3 w-3 mr-1" />
            แนบแล้ว {housePhotos.length} / {MAX_HOUSE_PHOTOS} รูป
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 space-y-1">
            <Label className="text-[11px]">สถานภาพบ้านพักอาศัย</Label>
            <select
              value={value.housingStatus || "OWNED"}
              onChange={(e) =>
                onChange({
                  ...value,
                  housingStatus: e.target.value as ExtendedFamilyProfile["housingStatus"],
                })
              }
              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {Object.entries(HOUSING_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-7 space-y-1">
            <Label className="text-[11px]">หมายเหตุสภาพบ้านพัก / ความเป็นอยู่</Label>
            <Input
              value={value.housingConditionNote || ""}
              onChange={(e) => onChange({ ...value, housingConditionNote: e.target.value })}
              placeholder="เช่น บ้านไม้ยกพื้นชำรุด, ต้องการซ่อมแซมหลังคา, สภาพปกติแข็งแรง"
              className="h-8 text-xs"
            />
          </div>
        </div>

        {/* Upload Button */}
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors press-feedback ${
              housePhotos.length >= MAX_HOUSE_PHOTOS || uploadingPhoto
                ? "bg-slate-200 text-slate-500 cursor-not-allowed dark:bg-slate-800"
                : "bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>
              {uploadingPhoto
                ? "กำลังย่อและอัปโหลดรูปภาพ..."
                : housePhotos.length >= MAX_HOUSE_PHOTOS
                ? `ครบ ${MAX_HOUSE_PHOTOS} รูปแล้ว`
                : `อัปโหลดภาพถ่ายสภาพบ้านพัก (เหลืออีก ${MAX_HOUSE_PHOTOS - housePhotos.length} รูป)`}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={housePhotos.length >= MAX_HOUSE_PHOTOS || uploadingPhoto}
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
          <span className="text-[10px] text-muted-foreground">
            รองรับ .JPG / .PNG / .WEBP (แนบได้สูงสุด {MAX_HOUSE_PHOTOS} รูป: ด้านหน้าบ้าน, ภายในบ้าน, สภาพแวดล้อม, บริเวณเพิ่มเติม)
          </span>
        </div>

        {photoError && (
          <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">{photoError}</div>
        )}

        {/* Photo Gallery Preview Grid */}
        {housePhotos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {housePhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
              >
                <div className="relative h-32 bg-slate-100 dark:bg-slate-800 group">
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto(photo)}
                      className="p-1 rounded-md bg-black/60 hover:bg-black/80 text-white"
                      title="ดูภาพขนาดเต็ม"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...value,
                          housePhotos: housePhotos.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1 rounded-md bg-rose-600/90 hover:bg-rose-700 text-white"
                      title="ลบรูปนี้"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Badge className="absolute bottom-1.5 left-1.5 bg-black/65 text-white text-[9px] px-1.5 py-0">
                    รูปที่ {idx + 1}
                  </Badge>
                </div>
                <div className="p-2">
                  <Input
                    value={photo.caption}
                    onChange={(e) => {
                      const next = [...housePhotos];
                      next[idx] = { ...photo, caption: e.target.value };
                      onChange({ ...value, housePhotos: next });
                    }}
                    placeholder={`คำอธิบายภาพที่ ${idx + 1}`}
                    className="h-7 text-[11px]"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-5 text-xs text-muted-foreground bg-white/60 dark:bg-slate-900/40 rounded-lg border border-dashed border-amber-300 dark:border-amber-800/60">
            <ImageIcon className="h-6 w-6 text-amber-400 mb-1" />
            <span>ยังไม่มีภาพถ่ายสภาพบ้านพัก — คลิกปุ่มอัปโหลดด้านบนเพื่อแนบได้สูงสุด {MAX_HOUSE_PHOTOS} รูป</span>
          </div>
        )}
      </div>

      {/* Lightbox Modal for full-size house photo */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-slate-900 rounded-xl overflow-hidden border border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
              <span className="text-xs font-semibold text-white">{previewPhoto.caption}</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}

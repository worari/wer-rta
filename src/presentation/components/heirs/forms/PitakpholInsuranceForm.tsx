"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Printer,
  RotateCcw,
  User,
  Users,
  MapPin,
  FileSignature,
  Sparkles,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Search,
  X,
} from "lucide-react";
import { ThaiBuddhistDatePicker } from "@/presentation/components/calculator/ThaiBuddhistDatePicker";

const THAI_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

function toThaiDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

export interface PitakpholBeneficiary {
  fullName: string;
  houseNo: string;
  moo: string;
  road: string;
  subdistrict: string;
  district: string;
  province: string;
  shareParts: string;
}

export interface PitakpholFormData {
  writtenAt: string;
  day: string;
  month: string;
  yearBE: string;
  declarantFullName: string;
  birthplaceHouseNo: string;
  birthplaceMoo: string;
  birthplaceSubdistrict: string;
  birthplaceDistrict: string;
  birthplaceProvince: string;
  declarantOccupation: string;
  declarantPosition: string;
  declarantUnit: string;
  beneficiaries: [PitakpholBeneficiary, PitakpholBeneficiary, PitakpholBeneficiary];
  witness1Name: string;
  witness2Name: string;
}

function emptyBeneficiary(): PitakpholBeneficiary {
  return {
    fullName: "",
    houseNo: "",
    moo: "",
    road: "",
    subdistrict: "",
    district: "",
    province: "",
    shareParts: "",
  };
}

interface PitakpholInsuranceFormProps {
  dbPersonnelList: any[];
}

export function PitakpholInsuranceForm({ dbPersonnelList }: PitakpholInsuranceFormProps) {
  const now = new Date();
  const defaultDocIso = now.toISOString().slice(0, 10);
  const defaultYearBE = String(now.getFullYear() + 543);
  const defaultDay = String(now.getDate());
  const defaultMonth = THAI_MONTHS[now.getMonth()];

  const [docDateIso, setDocDateIso] = useState<string>(defaultDocIso);
  const [selectedPersonnelId, setSelectedPersonnelId] = useState<string>("");
  const [personnelQuery, setPersonnelQuery] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const comboboxRef = useRef<HTMLDivElement>(null);

  const [useThaiDigits, setUseThaiDigits] = useState<boolean>(true);
  const [fontSizePt, setFontSizePt] = useState<12 | 14 | 16>(12);
  const [previewScale, setPreviewScale] = useState<number>(0.78);
  const [activeBeneficiaryTab, setActiveBeneficiaryTab] = useState<0 | 1 | 2>(0);

  const [form, setForm] = useState<PitakpholFormData>({
    writtenAt: "",
    day: defaultDay,
    month: defaultMonth,
    yearBE: defaultYearBE,
    declarantFullName: "",
    birthplaceHouseNo: "",
    birthplaceMoo: "",
    birthplaceSubdistrict: "",
    birthplaceDistrict: "",
    birthplaceProvince: "",
    declarantOccupation: "รับราชการทหาร",
    declarantPosition: "",
    declarantUnit: "",
    beneficiaries: [emptyBeneficiary(), emptyBeneficiary(), emptyBeneficiary()],
    witness1Name: "",
    witness2Name: "",
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredPersonnel = useMemo(() => {
    const q = personnelQuery.trim().toLowerCase();
    if (!q) return dbPersonnelList.slice(0, 20);
    return dbPersonnelList
      .filter((p) => {
        const hay = [
          p.rankAbbr,
          p.firstName,
          p.lastName,
          p.militaryId,
          p.citizenId,
          p.normalUnit,
          p.fieldUnit,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 20);
  }, [dbPersonnelList, personnelQuery]);

  const fmt = (val: string) => (useThaiDigits ? toThaiDigits(val) : val);

  const fitFontSize = (text: string, maxChars: number): string | undefined => {
    const len = (text || "").trim().length;
    if (len <= maxChars) return undefined;
    const ratio = Math.max(0.74, maxChars / len);
    return `${(fontSizePt * ratio).toFixed(1)}pt`;
  };

  const titleFontSizePt = fontSizePt + 2;
  const bodyLineHeight = fontSizePt === 16 ? "1.22" : fontSizePt === 14 ? "1.34" : "1.46";

  const updateField = <K extends keyof PitakpholFormData>(key: K, val: PitakpholFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateBeneficiary = (idx: 0 | 1 | 2, patch: Partial<PitakpholBeneficiary>) => {
    setForm((prev) => {
      const next: [PitakpholBeneficiary, PitakpholBeneficiary, PitakpholBeneficiary] = [
        { ...prev.beneficiaries[0] },
        { ...prev.beneficiaries[1] },
        { ...prev.beneficiaries[2] },
      ];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, beneficiaries: next };
    });
  };

  const handleDocDateChange = (iso: string | undefined) => {
    setDocDateIso(iso || "");
    if (!iso) {
      setForm((prev) => ({ ...prev, day: "", month: "", yearBE: "" }));
      return;
    }
    const d = new Date(iso);
    if (!isNaN(d.getTime())) {
      setForm((prev) => ({
        ...prev,
        day: String(d.getDate()),
        month: THAI_MONTHS[d.getMonth()],
        yearBE: String(d.getFullYear() + 543),
      }));
    }
  };

  const handleSelectPersonnel = (personnelId: string) => {
    setSelectedPersonnelId(personnelId);
    const p = dbPersonnelList.find((item) => item.id === personnelId || item.militaryId === personnelId);
    if (!p) return;

    const fullName = `${p.rankAbbr || ""} ${p.firstName || ""} ${p.lastName || ""}`.trim();
    setPersonnelQuery(`${fullName} (${p.militaryId || ""})`);
    setDropdownOpen(false);
    setActiveIndex(-1);

    const unit = p.fieldUnit || p.normalUnit || "";
    const pos = p.fieldPosition || p.abbreviatedPosition || "";

    const autoList: PitakpholBeneficiary[] = [];
    if (Array.isArray(p.heirs) && p.heirs.length > 0) {
      for (const h of p.heirs.slice(0, 3)) {
        autoList.push({
          ...emptyBeneficiary(),
          fullName: h.fullName || "",
          shareParts: h.allocationPercentage ? `${h.allocationPercentage}%` : "",
        });
      }
    } else {
      if (p.spouse?.fullName) {
        autoList.push({
          ...emptyBeneficiary(),
          fullName: p.spouse.fullName,
          shareParts: p.spouse.allocationPercentage ? `${p.spouse.allocationPercentage}%` : "1",
        });
      }
      if (Array.isArray(p.children)) {
        for (const c of p.children) {
          if (autoList.length >= 3) break;
          if (c.fullName) {
            autoList.push({
              ...emptyBeneficiary(),
              fullName: c.fullName,
              shareParts: c.allocationPercentage ? `${c.allocationPercentage}%` : "",
            });
          }
        }
      }
    }
    while (autoList.length < 3) {
      autoList.push(emptyBeneficiary());
    }

    setForm((prev) => ({
      ...prev,
      writtenAt: unit || prev.writtenAt,
      declarantFullName: fullName,
      declarantOccupation: "รับราชการทหาร",
      declarantPosition: pos,
      declarantUnit: unit,
      beneficiaries: [autoList[0], autoList[1], autoList[2]],
    }));
  };

  const handleReset = () => {
    setSelectedPersonnelId("");
    setPersonnelQuery("");
    setDocDateIso(defaultDocIso);
    setForm({
      writtenAt: "",
      day: defaultDay,
      month: defaultMonth,
      yearBE: defaultYearBE,
      declarantFullName: "",
      birthplaceHouseNo: "",
      birthplaceMoo: "",
      birthplaceSubdistrict: "",
      birthplaceDistrict: "",
      birthplaceProvince: "",
      declarantOccupation: "รับราชการทหาร",
      declarantPosition: "",
      declarantUnit: "",
      beneficiaries: [emptyBeneficiary(), emptyBeneficiary(), emptyBeneficiary()],
      witness1Name: "",
      witness2Name: "",
    });
  };

  const activeBen = form.beneficiaries[activeBeneficiaryTab];

  return (
    <div className="space-y-4">
      {/* Dedicated A4 Print CSS */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html,
          body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #pitakphol-a4-print,
          #pitakphol-a4-print * {
            visibility: visible !important;
          }
          #pitakphol-a4-print {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 210mm !important;
            height: 297mm !important;
            max-height: 297mm !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 1.5cm 2cm 1.5cm 3cm !important;
            transform: none !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            color: #000000 !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>

      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <Sparkles className="h-4 w-4 text-blue-500 shrink-0" />
          <Label className="text-xs font-semibold shrink-0">ดึงข้อมูลจากฐานข้อมูลกำลังพล:</Label>
          <div ref={comboboxRef} className="relative flex-1 max-w-sm">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                value={personnelQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setPersonnelQuery(e.target.value);
                  setDropdownOpen(true);
                  setActiveIndex(-1);
                }}
                onKeyDown={(e) => {
                  if (!dropdownOpen) return;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((prev) => Math.min(prev + 1, filteredPersonnel.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((prev) => Math.max(prev - 1, 0));
                  } else if (e.key === "Enter" && activeIndex >= 0 && filteredPersonnel[activeIndex]) {
                    e.preventDefault();
                    handleSelectPersonnel(filteredPersonnel[activeIndex].id);
                  } else if (e.key === "Escape") {
                    setDropdownOpen(false);
                  }
                }}
                placeholder="พิมพ์ค้นหา ชื่อ, นามสกุล, เลขทหาร, หรือหน่วย..."
                className="h-8 pl-8 pr-7 text-xs"
              />
              {personnelQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPersonnelQuery("");
                    setSelectedPersonnelId("");
                    setDropdownOpen(true);
                  }}
                  className="absolute right-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPersonnel.length === 0 ? (
                  <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                    ไม่พบรายชื่อกำลังพลที่ตรงกับ &quot;{personnelQuery}&quot;
                  </div>
                ) : (
                  filteredPersonnel.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectPersonnel(p.id);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                        idx === activeIndex || p.id === selectedPersonnelId
                          ? "bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">
                          {p.rankAbbr} {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {p.fieldUnit || p.normalUnit || "ไม่ระบุหน่วย"}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">
                        {p.militaryId}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs">
            <span className="text-muted-foreground font-medium">ขนาดฟอนต์:</span>
            {([12, 14, 16] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setFontSizePt(pt)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                  fontSizePt === pt
                    ? "bg-[#1877F2] text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {pt} pt
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70">
            <input
              type="checkbox"
              checked={useThaiDigits}
              onChange={(e) => setUseThaiDigits(e.target.checked)}
              className="rounded"
            />
            <span>ใช้ตัวเลขไทย (๑๒๓)</span>
          </label>

          <Button type="button" variant="outline" size="sm" onClick={handleReset} className="h-8 text-xs gap-1">
            <RotateCcw className="h-3.5 w-3.5" />
            ล้างฟอร์ม
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-8 text-xs gap-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" />
            สั่งพิมพ์ A4 (TH Sarabun)
          </Button>
        </div>
      </div>

      {/* Main Split-Screen */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* ── LEFT: FORM INPUTS (5 cols) ── */}
        <div className="no-print xl:col-span-5 space-y-4">
          {/* Section 1: Header */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                <MapPin className="h-3.5 w-3.5" />
                1. สถานที่และวันที่ทำหนังสือ
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">เขียน (สถานที่)</Label>
                <Input
                  value={form.writtenAt}
                  onChange={(e) => updateField("writtenAt", e.target.value)}
                  placeholder="เช่น บก.ร.19 พัน.1"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">วันที่ทำหนังสือ (พ.ศ.)</Label>
                <ThaiBuddhistDatePicker
                  value={docDateIso || undefined}
                  onChange={handleDocDateChange}
                  placeholder="เลือกวันที่ (พ.ศ.)"
                  inputClassName="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Declarant */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <User className="h-3.5 w-3.5" />
                2. ข้อมูลผู้แสดงเจตนา (กำลังพล)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 space-y-1">
                  <Label className="text-[11px]">ข้าพเจ้า (ยศ ชื่อ-นามสกุล)</Label>
                  <Input
                    value={form.declarantFullName}
                    onChange={(e) => updateField("declarantFullName", e.target.value)}
                    placeholder="เช่น จ.ส.อ. สมชาย รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px]">ภูมิลำเนาบ้านเกิด (บ้านเลขที่)</Label>
                  <Input
                    value={form.birthplaceHouseNo}
                    onChange={(e) => updateField("birthplaceHouseNo", e.target.value)}
                    placeholder="123/4"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-2 space-y-1">
                  <Label className="text-[11px]">หมู่ที่</Label>
                  <Input
                    value={form.birthplaceMoo}
                    onChange={(e) => updateField("birthplaceMoo", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">ตำบล/แขวง</Label>
                  <Input
                    value={form.birthplaceSubdistrict}
                    onChange={(e) => updateField("birthplaceSubdistrict", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">อำเภอ/เขต</Label>
                  <Input
                    value={form.birthplaceDistrict}
                    onChange={(e) => updateField("birthplaceDistrict", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">จังหวัด</Label>
                  <Input
                    value={form.birthplaceProvince}
                    onChange={(e) => updateField("birthplaceProvince", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">อาชีพ</Label>
                  <Input
                    value={form.declarantOccupation}
                    onChange={(e) => updateField("declarantOccupation", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">ตำแหน่ง</Label>
                  <Input
                    value={form.declarantPosition}
                    onChange={(e) => updateField("declarantPosition", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">สังกัด</Label>
                  <Input
                    value={form.declarantUnit}
                    onChange={(e) => updateField("declarantUnit", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: 3 Beneficiaries */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <Users className="h-3.5 w-3.5" />
                3. ผู้รับเงินค่าสินไหมทดแทนประกันชีวิต (สูงสุด 3 คน)
              </CardTitle>
              <div className="flex items-center gap-1.5 mt-2">
                {([0, 1, 2] as const).map((idx) => {
                  const hasName = !!form.beneficiaries[idx].fullName.trim();
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveBeneficiaryTab(idx)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                        activeBeneficiaryTab === idx
                          ? "bg-purple-600 text-white border-purple-600"
                          : hasName
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                          : "bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      ({idx + 1}) {hasName ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-[11px]">ชื่อ-นามสกุล ผู้รับเงิน ({activeBeneficiaryTab + 1})</Label>
                <Input
                  value={activeBen.fullName}
                  onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { fullName: e.target.value })}
                  placeholder="เช่น นางสมหญิง รักชาติ"
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">บ้านเลขที่</Label>
                  <Input
                    value={activeBen.houseNo}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { houseNo: e.target.value })}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">หมู่ที่</Label>
                  <Input
                    value={activeBen.moo}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { moo: e.target.value })}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px]">ถนน</Label>
                  <Input
                    value={activeBen.road}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { road: e.target.value })}
                    placeholder="-"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">ตำบล</Label>
                  <Input
                    value={activeBen.subdistrict}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { subdistrict: e.target.value })}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">อำเภอ</Label>
                  <Input
                    value={activeBen.district}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { district: e.target.value })}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">จังหวัด</Label>
                  <Input
                    value={activeBen.province}
                    onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { province: e.target.value })}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">อัตราส่วน (ส่วน)</Label>
                <Input
                  value={activeBen.shareParts}
                  onChange={(e) => updateBeneficiary(activeBeneficiaryTab, { shareParts: e.target.value })}
                  placeholder="เช่น 1 หรือ 50%"
                  className="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Witnesses */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <FileSignature className="h-3.5 w-3.5" />
                4. ข้อมูลพยาน (ต้องเป็นผู้บังคับบัญชาตามลำดับชั้นอย่างน้อย 1 คน)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px]">พยานคนที่ 1 (ผู้บังคับบัญชา)</Label>
                <Input
                  value={form.witness1Name}
                  onChange={(e) => updateField("witness1Name", e.target.value)}
                  placeholder="เช่น ร.อ. ภาคิน ดำรงไทย"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">พยานคนที่ 2</Label>
                <Input
                  value={form.witness2Name}
                  onChange={(e) => updateField("witness2Name", e.target.value)}
                  placeholder="เช่น ส.อ. อนุชา ชัยมงคล"
                  className="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── RIGHT: LIVE REAL-TIME A4 PREVIEW (7 cols) ── */}
        <div className="xl:col-span-7 space-y-2">
          <div className="no-print flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
              <CheckCircle2 className="h-3 w-3" />
              พรีวิวเรียลไทม์ (พิทักษ์พล กห. • TH Sarabun New {fontSizePt}pt • ขอบ 3/2/1.5 ซม.)
            </Badge>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewScale((s) => Math.max(0.55, Number((s - 0.1).toFixed(2))))}
                className="h-7 w-7 p-0"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="text-[11px] font-mono w-10 text-center">{Math.round(previewScale * 100)}%</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewScale((s) => Math.min(1.0, Number((s + 0.1).toFixed(2))))}
                className="h-7 w-7 p-0"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-200/80 dark:bg-slate-950/80 p-4 flex justify-center">
            <div
              style={{
                width: `${Math.round(794 * previewScale)}px`,
                height: `${Math.round(1123 * previewScale)}px`,
              }}
              className="relative shrink-0"
            >
              {/* Actual A4 Sheet */}
              <div
                id="pitakphol-a4-print"
                style={{
                  width: "210mm",
                  height: "297mm",
                  padding: "1.5cm 2cm 1.5cm 3cm",
                  fontFamily: "'TH Sarabun New', 'THSarabunNew', 'Sarabun', sans-serif",
                  fontSize: `${fontSizePt}pt`,
                  lineHeight: bodyLineHeight,
                  transform: `scale(${previewScale})`,
                  transformOrigin: "top left",
                }}
                className="bg-white text-black shadow-2xl border border-slate-300 box-border select-text overflow-hidden"
              >
                {/* Title */}
                <div className="text-center font-bold mb-2 whitespace-nowrap" style={{ fontSize: `${titleFontSizePt}pt` }}>
                  หนังสือแสดงเจตนาระบุตัวผู้รับเงินค่าสินไหมทดแทนประกันชีวิต
                </div>

                {/* Written At & Date */}
                <div className="flex flex-col items-end mb-2 space-y-0.5">
                  <div className="flex items-baseline w-[46%]">
                    <span className="shrink-0 whitespace-nowrap mr-1">เขียน</span>
                    <span
                      style={{ fontSize: fitFontSize(form.writtenAt, 26) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.writtenAt)}
                    </span>
                  </div>
                  <div className="flex items-baseline w-[56%]">
                    <span className="shrink-0 whitespace-nowrap mr-1">วันที่</span>
                    <span className="w-[16%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.day)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">เดือน</span>
                    <span className="w-[34%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {form.month}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">พ.ศ.</span>
                    <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.yearBE)}
                    </span>
                  </div>
                </div>

                {/* Declarant Info */}
                <div className="space-y-0.5">
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap pl-10 mr-1">ข้าพเจ้า</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantFullName, 32) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantFullName)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ภูมิลำเนาบ้านเกิด</span>
                    <span className="w-[22%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden">
                      {fmt(form.birthplaceHouseNo)}
                    </span>
                  </div>

                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">หมู่ที่</span>
                    <span className="w-[8%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.birthplaceMoo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ตำบล/แขวง</span>
                    <span
                      style={{ fontSize: fitFontSize(form.birthplaceSubdistrict, 14) }}
                      className="flex-1 min-w-0 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.birthplaceSubdistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อำเภอ/เขต</span>
                    <span
                      style={{ fontSize: fitFontSize(form.birthplaceDistrict, 14) }}
                      className="flex-1 min-w-0 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.birthplaceDistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">จังหวัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.birthplaceProvince, 14) }}
                      className="flex-1 min-w-0 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.birthplaceProvince)}
                    </span>
                  </div>

                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">อาชีพ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantOccupation, 24) }}
                      className="w-[42%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantOccupation)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ตำแหน่ง</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantPosition, 28) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantPosition)}
                    </span>
                  </div>

                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">สังกัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantUnit, 28) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantUnit)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap ml-1">
                      ขอแสดงเจตนาระบุตัวผู้รับเงินค่าสินไหมทดแทน
                    </span>
                  </div>

                  <div
                    className="leading-snug"
                    style={{ textAlign: "justify", textJustify: "inter-character" }}
                  >
                    ประกันชีวิตโดยหนังสือนี้ว่า ในกรณีที่ข้าพเจ้าถึงแก่ความตายในระหว่างรับราชการ และทางราชการจะต้องจ่ายเงินค่าสินไหมทดแทนประกันชีวิตตามระเบียบที่กำหนด ข้าพเจ้าประสงค์ให้จ่ายเงินค่าสินไหมทดแทนประกันชีวิตให้แก่
                  </div>
                </div>

                {/* 3 Beneficiaries (๑), (๒), (๓) */}
                <div className="mt-1.5 space-y-1">
                  {form.beneficiaries.map((b, idx) => {
                    const numLabel = useThaiDigits ? toThaiDigits(idx + 1) : String(idx + 1);
                    return (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap mr-1">({numLabel})</span>
                          <span
                            style={{ fontSize: fitFontSize(b.fullName, 28) }}
                            className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(b.fullName)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap mx-1">ซึ่งมีภูมิลำเนาบ้านเลขที่</span>
                          <span className="w-[15%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden">
                            {fmt(b.houseNo)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap mx-1">หมู่ที่</span>
                          <span className="w-[10%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                            {fmt(b.moo)}
                          </span>
                        </div>

                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap mr-1">ถนน</span>
                          <span
                            style={{ fontSize: fitFontSize(b.road, 18) }}
                            className="w-[28%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(b.road)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap mx-1">ตำบล</span>
                          <span
                            style={{ fontSize: fitFontSize(b.subdistrict, 18) }}
                            className="w-[28%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(b.subdistrict)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap mx-1">อำเภอ</span>
                          <span
                            style={{ fontSize: fitFontSize(b.district, 18) }}
                            className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(b.district)}
                          </span>
                        </div>

                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap mr-1">จังหวัด</span>
                          <span
                            style={{ fontSize: fitFontSize(b.province, 26) }}
                            className="w-[46%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(b.province)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap mx-1">อัตราส่วน</span>
                          <span className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap">
                            {fmt(b.shareParts)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap ml-1">ส่วน</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ฯลฯ */}
                <div className="text-center mt-0.5">ฯลฯ</div>

                {/* Signature Block (Right-aligned, 3 signers) */}
                <div className="mt-1 flex justify-end">
                  <div className="w-[66%] space-y-1.5">
                    {[
                      { role: "ผู้แสดงเจตนา", name: form.declarantFullName },
                      { role: "พยาน", name: form.witness1Name },
                      { role: "พยาน", name: form.witness2Name },
                    ].map((s, idx) => (
                      <div key={idx}>
                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap mr-1">(ลงชื่อ)</span>
                          <span className="flex-1 border-b border-dotted border-black min-w-[120px]" />
                          <span className="shrink-0 whitespace-nowrap ml-1.5 w-[96px]">{s.role}</span>
                        </div>
                        <div className="flex items-baseline pl-10 pr-[102px]">
                          <span className="shrink-0">(</span>
                          <span
                            style={{ fontSize: fitFontSize(s.name, 24) }}
                            className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(s.name)}
                          </span>
                          <span className="shrink-0">)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5 Official Footnotes */}
                <div
                  className="mt-2 space-y-0.5 leading-snug"
                  style={{ fontSize: `${Math.max(10.5, fontSizePt - 1)}pt` }}
                >
                  <div className="font-bold underline decoration-1 underline-offset-2">หมายเหตุ</div>
                  <div className="pl-6">
                    {fmt("1")}. ให้ระบุชื่อผู้รับเงินค่าสินไหมทดแทนประกันชีวิต ถ้าประสงค์จะระบุตัวผู้รับเงินเกินกว่า {fmt("1")} คน ขอให้ระบุอัตราส่วนที่จะให้แต่ละคนรับด้วย
                  </div>
                  <div className="pl-6">
                    {fmt("2")}. ผู้ที่ลงชื่อเป็นพยานจะต้องเป็นผู้บังคับบัญชาตามลำดับชั้นอย่างน้อย {fmt("1")} คน
                  </div>
                  <div className="pl-6">
                    {fmt("3")}. หนังสือแสดงเจตนาให้หน่วยต้นสังกัดระดับกองพันหรือเทียบเท่าเป็นหน่วยดำเนินการและเก็บรักษาไว้เป็นหลักฐาน โดยเก็บไว้ในสมุดประวัติหรือแฟ้มประวัติ และเมื่อมีการย้ายหน่วยก็ให้ส่งหนังสือดังกล่าวตามไปด้วย
                  </div>
                  <div className="pl-6">
                    {fmt("4")}. การเปลี่ยนแปลงผู้รับเงินค่าสินไหมทดแทนภายหลังให้ทำโดยวิธีเขียนคำร้องขอเปลี่ยนแปลงตัวผู้รับเงินค่าสินไหมทดแทน
                  </div>
                  <div className="pl-6">
                    {fmt("5")}. หนังสือแสดงเจตนาระบุตัวผู้รับเงินค่าสินไหมทดแทนประกันชีวิตสามารถใช้ได้ทั้ง {fmt("4")} กรมธรรม์ (พิทักษ์พล, พิทักษ์พลพิเศษ, ภัยสงคราม และพิทักษ์พล กห.)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

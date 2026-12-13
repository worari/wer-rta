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

const SUCCESSION_RELATION_OPTIONS = [
  "บุตรโดยชอบด้วยกฎหมาย",
  "บุตรบุญธรรม",
  "คู่สมรส",
  "บิดา",
  "มารดา",
];

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

function toThaiDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

export interface SuccessionCandidate {
  fullName: string;
  relationship: string;
  isCustomRelation?: boolean;
}

export interface AnnexKhorFormData {
  writtenAt: string;
  day: string;
  month: string;
  yearBE: string;
  recipientCommander: string;
  pronoun: "กระผม" | "ดิฉัน";
  declarantFullName: string;
  declarantPosition: string;
  declarantUnit: string;
  unitDistrict: string;
  unitProvince: string;
  unitPostalCode: string;
  contactHouseNo: string;
  contactMoo: string;
  contactRoad: string;
  contactSoi: string;
  contactSubdistrict: string;
  contactDistrict: string;
  contactProvince: string;
  contactPostalCode: string;
  phone: string;
  candidates: [
    SuccessionCandidate,
    SuccessionCandidate,
    SuccessionCandidate,
    SuccessionCandidate,
    SuccessionCandidate
  ];
  witness1Name: string;
  witness2Name: string;
}

function emptyCandidate(): SuccessionCandidate {
  return { fullName: "", relationship: "", isCustomRelation: false };
}

interface AnnexKhorSuccessionFormProps {
  dbPersonnelList: any[];
}

export function AnnexKhorSuccessionForm({ dbPersonnelList }: AnnexKhorSuccessionFormProps) {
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

  const [form, setForm] = useState<AnnexKhorFormData>({
    writtenAt: "",
    day: defaultDay,
    month: defaultMonth,
    yearBE: defaultYearBE,
    recipientCommander: "",
    pronoun: "กระผม",
    declarantFullName: "",
    declarantPosition: "",
    declarantUnit: "",
    unitDistrict: "",
    unitProvince: "",
    unitPostalCode: "",
    contactHouseNo: "",
    contactMoo: "",
    contactRoad: "",
    contactSoi: "",
    contactSubdistrict: "",
    contactDistrict: "",
    contactProvince: "",
    contactPostalCode: "",
    phone: "",
    candidates: [
      emptyCandidate(),
      emptyCandidate(),
      emptyCandidate(),
      emptyCandidate(),
      emptyCandidate(),
    ],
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
  const bodyLineHeight = fontSizePt === 16 ? "1.52" : fontSizePt === 14 ? "1.65" : "1.80";

  const updateField = <K extends keyof AnnexKhorFormData>(key: K, val: AnnexKhorFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateCandidate = (idx: 0 | 1 | 2 | 3 | 4, patch: Partial<SuccessionCandidate>) => {
    setForm((prev) => {
      const next = prev.candidates.map((c, i) => (i === idx ? { ...c, ...patch } : c)) as AnnexKhorFormData["candidates"];
      return { ...prev, candidates: next };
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
    const isFemale = (p.rankAbbr || "").includes("หญิง");

    // Auto-populate up to 5 eligible succession candidates (children -> spouse -> father -> mother)
    const autoList: SuccessionCandidate[] = [];
    if (Array.isArray(p.children)) {
      for (const c of p.children) {
        if (autoList.length >= 5) break;
        if (c.fullName) {
          autoList.push({ fullName: c.fullName, relationship: "บุตรโดยชอบด้วยกฎหมาย" });
        }
      }
    }
    if (autoList.length < 5 && p.spouse?.fullName) {
      autoList.push({ fullName: p.spouse.fullName, relationship: "คู่สมรส" });
    }
    if (autoList.length < 5 && p.extendedFamily?.father?.firstName) {
      const f = p.extendedFamily.father;
      autoList.push({
        fullName: `${f.title || "นาย"}${f.firstName} ${f.lastName}`.trim(),
        relationship: "บิดา",
      });
    }
    if (autoList.length < 5 && p.extendedFamily?.mother?.firstName) {
      const m = p.extendedFamily.mother;
      autoList.push({
        fullName: `${m.title || "นาง"}${m.firstName} ${m.lastName}`.trim(),
        relationship: "มารดา",
      });
    }
    while (autoList.length < 5) {
      autoList.push(emptyCandidate());
    }

    setForm((prev) => ({
      ...prev,
      writtenAt: unit || prev.writtenAt,
      pronoun: isFemale ? "ดิฉัน" : "กระผม",
      declarantFullName: fullName,
      declarantPosition: pos,
      declarantUnit: unit,
      phone: (p.phone || "").replace(/\D/g, "").slice(0, 10) || prev.phone,
      candidates: [autoList[0], autoList[1], autoList[2], autoList[3], autoList[4]],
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
      recipientCommander: "",
      pronoun: "กระผม",
      declarantFullName: "",
      declarantPosition: "",
      declarantUnit: "",
      unitDistrict: "",
      unitProvince: "",
      unitPostalCode: "",
      contactHouseNo: "",
      contactMoo: "",
      contactRoad: "",
      contactSoi: "",
      contactSubdistrict: "",
      contactDistrict: "",
      contactProvince: "",
      contactPostalCode: "",
      phone: "",
      candidates: [
        emptyCandidate(),
        emptyCandidate(),
        emptyCandidate(),
        emptyCandidate(),
        emptyCandidate(),
      ],
      witness1Name: "",
      witness2Name: "",
    });
  };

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
          #annex-khor-a4-print,
          #annex-khor-a4-print * {
            visibility: visible !important;
          }
          #annex-khor-a4-print {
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
          {/* Section 1: Header & Recipient */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                <MapPin className="h-3.5 w-3.5" />
                1. หัวหนังสือและผู้รับเรียน
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">เขียนที่</Label>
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
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">เรียน (ผบ.หน่วย ระดับกองร้อยอิสระหรือเทียบเท่าขึ้นไป)</Label>
                <Input
                  value={form.recipientCommander}
                  onChange={(e) => updateField("recipientCommander", e.target.value)}
                  placeholder="เช่น ผบ.ร.19 พัน.1 หรือ ผบ.ฉก.นราธิวาส"
                  className="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Declarant & Contact Address */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <User className="h-3.5 w-3.5" />
                2. ข้อมูลผู้ทำหนังสือ &amp; ที่อยู่ที่ติดต่อได้
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">สรรพนาม</Label>
                  <select
                    value={form.pronoun}
                    onChange={(e) => updateField("pronoun", e.target.value as "กระผม" | "ดิฉัน")}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="กระผม">กระผม</option>
                    <option value="ดิฉัน">ดิฉัน</option>
                  </select>
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px]">ยศ ชื่อ-นามสกุล</Label>
                  <Input
                    value={form.declarantFullName}
                    onChange={(e) => updateField("declarantFullName", e.target.value)}
                    placeholder="จ.ส.อ. สมชาย รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">ตำแหน่ง</Label>
                  <Input
                    value={form.declarantPosition}
                    onChange={(e) => updateField("declarantPosition", e.target.value)}
                    placeholder="ผบ.หมู่ ปล."
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">สังกัด</Label>
                  <Input
                    value={form.declarantUnit}
                    onChange={(e) => updateField("declarantUnit", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">อำเภอ (หน่วย)</Label>
                  <Input
                    value={form.unitDistrict}
                    onChange={(e) => updateField("unitDistrict", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">จังหวัด (หน่วย)</Label>
                  <Input
                    value={form.unitProvince}
                    onChange={(e) => updateField("unitProvince", e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-[11px]">ปณ.</Label>
                  <Input
                    value={form.unitPostalCode}
                    onChange={(e) => updateField("unitPostalCode", e.target.value.replace(/\D/g, "").slice(0, 5))}
                    placeholder="71190"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-2">
                <p className="text-[10px] font-semibold text-muted-foreground">ที่อยู่ที่ติดต่อได้</p>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-3 space-y-1">
                    <Label className="text-[11px]">บ้านเลขที่</Label>
                    <Input
                      value={form.contactHouseNo}
                      onChange={(e) => updateField("contactHouseNo", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[11px]">หมู่ที่</Label>
                    <Input
                      value={form.contactMoo}
                      onChange={(e) => updateField("contactMoo", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-4 space-y-1">
                    <Label className="text-[11px]">ถนน</Label>
                    <Input
                      value={form.contactRoad}
                      onChange={(e) => updateField("contactRoad", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-3 space-y-1">
                    <Label className="text-[11px]">ซอย</Label>
                    <Input
                      value={form.contactSoi}
                      onChange={(e) => updateField("contactSoi", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-3 space-y-1">
                    <Label className="text-[11px]">ตำบล</Label>
                    <Input
                      value={form.contactSubdistrict}
                      onChange={(e) => updateField("contactSubdistrict", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-3 space-y-1">
                    <Label className="text-[11px]">อำเภอ</Label>
                    <Input
                      value={form.contactDistrict}
                      onChange={(e) => updateField("contactDistrict", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-4 space-y-1">
                    <Label className="text-[11px]">จังหวัด</Label>
                    <Input
                      value={form.contactProvince}
                      onChange={(e) => updateField("contactProvince", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[11px]">ปณ.</Label>
                    <Input
                      value={form.contactPostalCode}
                      onChange={(e) => updateField("contactPostalCode", e.target.value.replace(/\D/g, "").slice(0, 5))}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">โทรศัพท์ติดต่อ (ตัวเลข 10 หลัก)</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="08xxxxxxxx"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: 5 Ranked Succession Candidates */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <Users className="h-3.5 w-3.5" />
                3. ลำดับความเร่งด่วนผู้รับสิทธิบรรจุทายาท (ลำดับที่ 1–5)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              {([0, 1, 2, 3, 4] as const).map((idx) => {
                const cand = form.candidates[idx];
                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-1 pt-2 text-xs font-bold text-purple-700 dark:text-purple-400 text-center">
                      {idx + 1}.
                    </div>
                    <div className="col-span-6">
                      <Input
                        value={cand.fullName}
                        onChange={(e) => updateCandidate(idx, { fullName: e.target.value })}
                        placeholder={`ชื่อ-นามสกุล ทายาทลำดับที่ ${idx + 1}`}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="col-span-5 space-y-1">
                      <select
                        value={
                          cand.isCustomRelation
                            ? "__OTHER__"
                            : SUCCESSION_RELATION_OPTIONS.includes(cand.relationship)
                            ? cand.relationship
                            : cand.relationship
                            ? "__OTHER__"
                            : ""
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "__OTHER__") {
                            updateCandidate(idx, { isCustomRelation: true, relationship: "" });
                          } else {
                            updateCandidate(idx, { isCustomRelation: false, relationship: val });
                          }
                        }}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="">-- เกี่ยวข้องเป็น --</option>
                        {SUCCESSION_RELATION_OPTIONS.map((rel) => (
                          <option key={rel} value={rel}>{rel}</option>
                        ))}
                        <option value="__OTHER__">อื่นๆ (ระบุเอง)</option>
                      </select>
                      {cand.isCustomRelation && (
                        <Input
                          value={cand.relationship}
                          onChange={(e) => updateCandidate(idx, { relationship: e.target.value })}
                          placeholder="ระบุความสัมพันธ์"
                          className="h-7 text-xs"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Section 4: Witnesses */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <FileSignature className="h-3.5 w-3.5" />
                4. พยานลงลายมือชื่อ (2 คน)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px]">ชื่อ-สกุล พยานคนที่ 1</Label>
                <Input
                  value={form.witness1Name}
                  onChange={(e) => updateField("witness1Name", e.target.value)}
                  placeholder="เช่น ร.อ. ภาคิน ดำรงไทย"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">ชื่อ-สกุล พยานคนที่ 2</Label>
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
              พรีวิวเรียลไทม์ (A4 • TH Sarabun New {fontSizePt}pt • หน้า 3 ซม. หลัง 2 ซม. บน-ล่าง 1.5 ซม.)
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
                id="annex-khor-a4-print"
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
                <div className="text-center mb-3">
                  <span
                    className="font-bold underline decoration-1 underline-offset-4 whitespace-nowrap"
                    style={{ fontSize: `${titleFontSizePt}pt` }}
                  >
                    ผนวก ข หนังสือแสดงเจตนาระบุการรับสิทธิบรรจุทายาท
                  </span>
                </div>

                {/* Written At & Date */}
                <div className="flex flex-col items-end mb-3 space-y-0.5">
                  <div className="flex items-baseline w-[46%]">
                    <span className="shrink-0 whitespace-nowrap mr-1">เขียนที่</span>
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
                    <span className="w-[32%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {form.month}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">พ.ศ.</span>
                    <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.yearBE)}
                    </span>
                  </div>
                </div>

                {/* Subject & Recipient */}
                <div className="space-y-1 mb-2">
                  <div>เรื่อง การแสดงเจตนาการรับสิทธิบรรจุทายาท</div>
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1.5">เรียน</span>
                    <span
                      style={{ fontSize: fitFontSize(form.recipientCommander, 28) }}
                      className="w-[38%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.recipientCommander)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap ml-1">
                      (ผบ.หน่วย ระดับกองร้อยอิสระหรือเทียบเท่าขึ้นไป)
                    </span>
                  </div>
                </div>

                {/* Body Paragraph */}
                <div className="space-y-0.5">
                  {/* Line 1: กระผม ... ตำแหน่ง ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap pl-10 mr-1">{form.pronoun}</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantFullName, 30) }}
                      className="w-[46%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantFullName)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ตำแหน่ง</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantPosition, 24) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantPosition)}
                    </span>
                  </div>

                  {/* Line 2: สังกัด ... อำเภอ ... จังหวัด ... รหัสไปรษณีย์ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">สังกัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantUnit, 18) }}
                      className="w-[24%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantUnit)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อำเภอ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.unitDistrict, 15) }}
                      className="w-[18%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.unitDistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">จังหวัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.unitProvince, 15) }}
                      className="w-[18%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.unitProvince)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">รหัสไปรษณีย์</span>
                    <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.unitPostalCode)}
                    </span>
                  </div>

                  {/* Line 3: ที่อยู่ที่ติดต่อไปบ้านเลขที่ ... หมู่ที่ ... ถนน ... ซอย ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">ที่อยู่ที่ติดต่อไปบ้านเลขที่</span>
                    <span className="w-[18%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden">
                      {fmt(form.contactHouseNo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">หมู่ที่</span>
                    <span className="w-[10%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.contactMoo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ถนน</span>
                    <span
                      style={{ fontSize: fitFontSize(form.contactRoad, 16) }}
                      className="w-[20%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.contactRoad)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ซอย</span>
                    <span
                      style={{ fontSize: fitFontSize(form.contactSoi, 16) }}
                      className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.contactSoi)}
                    </span>
                  </div>

                  {/* Line 4: ตำบล ... อำเภอ ... จังหวัด ... รหัสไปรษณีย์ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">ตำบล</span>
                    <span
                      style={{ fontSize: fitFontSize(form.contactSubdistrict, 16) }}
                      className="w-[22%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.contactSubdistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อำเภอ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.contactDistrict, 16) }}
                      className="w-[20%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.contactDistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">จังหวัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.contactProvince, 16) }}
                      className="w-[20%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.contactProvince)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">รหัสไปรษณีย์</span>
                    <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.contactPostalCode)}
                    </span>
                  </div>

                  {/* Line 5: โทรศัพท์ ... + Narrative */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">โทรศัพท์</span>
                    <span className="w-[26%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.phone)}
                    </span>
                    <span className="ml-1">
                      ได้ดำเนินการจัดทำหนังสือรับรองทายาทเรียบร้อยแล้ว และขอแสดงเจตนาระบุตัว
                    </span>
                  </div>

                  <div className="leading-snug">
                    ผู้รับสิทธิในการบรรจุทายาท ตามหลักเกณฑ์ทางราชการกำหนดโดยหนังสือนี้ ว่าในกรณีที่ข้าพเจ้าได้รับความช่วยเหลือจากทางราชการให้ได้รับสิทธิในการบรรจุทายาทเข้ารับราชการ ข้าพเจ้าประสงค์จะมอบสิทธิการบรรจุทายาทเข้ารับราชการตามลำดับความเร่งด่วนดังนี้
                  </div>
                </div>

                {/* 5 Ranked Candidates */}
                <div className="mt-2 space-y-1">
                  {form.candidates.map((c, idx) => {
                    const numLabel = useThaiDigits ? toThaiDigits(idx + 1) : String(idx + 1);
                    return (
                      <div key={idx} className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap pl-10 mr-1.5">{numLabel}.</span>
                        <span
                          style={{ fontSize: fitFontSize(c.fullName, 34) }}
                          className="w-[50%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(c.fullName)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap mx-1">เกี่ยวข้องเป็น</span>
                        <span
                          style={{ fontSize: fitFontSize(c.relationship, 24) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(c.relationship)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Signature Block (Right-aligned: ผู้ทำหนังสือ + 2 พยาน) */}
                <div className="mt-8 flex justify-end">
                  <div className="w-[66%] space-y-3">
                    <div>
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">(ลงชื่อ)</span>
                        <span className="flex-1 border-b border-dotted border-black min-w-[140px]" />
                        <span className="shrink-0 whitespace-nowrap ml-1.5 w-[96px]">ผู้ทำหนังสือ</span>
                      </div>
                      <div className="flex items-baseline pl-10 pr-[102px] mt-0.5">
                        <span className="shrink-0">(</span>
                        <span
                          style={{ fontSize: fitFontSize(form.declarantFullName, 26) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.declarantFullName)}
                        </span>
                        <span className="shrink-0">)</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">(ลงชื่อ)</span>
                        <span className="flex-1 border-b border-dotted border-black min-w-[140px]" />
                        <span className="shrink-0 whitespace-nowrap ml-1.5 w-[96px]">พยาน</span>
                      </div>
                      <div className="flex items-baseline pl-10 pr-[102px] mt-0.5">
                        <span className="shrink-0">(</span>
                        <span
                          style={{ fontSize: fitFontSize(form.witness1Name, 26) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.witness1Name)}
                        </span>
                        <span className="shrink-0">)</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">(ลงชื่อ)</span>
                        <span className="flex-1 border-b border-dotted border-black min-w-[140px]" />
                        <span className="shrink-0 whitespace-nowrap ml-1.5 w-[96px]">พยาน</span>
                      </div>
                      <div className="flex items-baseline pl-10 pr-[102px] mt-0.5">
                        <span className="shrink-0">(</span>
                        <span
                          style={{ fontSize: fitFontSize(form.witness2Name, 26) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.witness2Name)}
                        </span>
                        <span className="shrink-0">)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Official Footnote */}
                <div className="mt-8 leading-snug">
                  <span className="font-bold underline decoration-1 underline-offset-2 mr-1">หมายเหตุ</span>
                  ทายาทที่ระบุตามหนังสือนี้ ต้องเกี่ยวข้องกับผู้ทำหนังสือโดยเป็นบุตรโดยชอบด้วยกฎหมาย, บุตรบุญธรรม, คู่สมรส, บิดาหรือมารดาของผู้ทำหนังสือทั้งนี้ต้องมีคุณสมบัติครบถ้วนตามหลักเกณฑ์ในการบรรจุของทางราชการ
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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

const RELATIONSHIP_OPTIONS = [
  "คู่สมรส",
  "ภรรยา",
  "สามี",
  "บิดา",
  "มารดา",
  "บุตร",
  "บุตรชาย",
  "บุตรสาว",
  "พี่ชาย",
  "พี่สาว",
  "น้องชาย",
  "น้องสาว",
  "ปู่",
  "ย่า",
  "ตา",
  "ยาย",
  "ญาติ",
];

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

function toThaiDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

export interface MoraleFundFormData {
  writtenAt: string;
  day: string;
  month: string;
  yearBE: string;
  declarantFullName: string;
  declarantAge: string;
  declarantPosition: string;
  declarantUnit: string;
  declarantHouseNo: string;
  declarantMoo: string;
  declarantSubdistrict: string;
  declarantDistrict: string;
  declarantProvince: string;
  beneficiaryPrefix: "นาย" | "นาง" | "นางสาว";
  beneficiaryFullName: string;
  beneficiaryRelationship: string;
  beneficiaryHouseNo: string;
  beneficiaryMoo: string;
  beneficiaryRoad: string;
  beneficiarySubdistrict: string;
  beneficiaryDistrict: string;
  beneficiaryProvince: string;
  beneficiaryOccupation: string;
  witness1Name: string;
  witness2Name: string;
}

interface MoraleFundIntentFormProps {
  dbPersonnelList: any[];
  variant?: "MORALE_FUND" | "ROYAL_GRANT";
}

const VARIANT_CONFIG = {
  MORALE_FUND: {
    docTitle: "หนังสือแสดงเจตนาระบุผู้รับเงินบำรุงขวัญ",
    declarationLine: "ขอแสดงเจตนาระบุผู้รับเงินบำรุงขวัญ โดยข้าพเจ้า ฯ มีความประสงค์ให้จ่ายเงินบำรุงขวัญแก่",
    beneficiarySectionTitle: "3. ข้อมูลผู้รับเงินบำรุงขวัญ",
    beneficiaryNameLabel: "ชื่อ-นามสกุล ผู้รับเงินบำรุงขวัญ",
  },
  ROYAL_GRANT: {
    docTitle: "หนังสือแสดงเจตนาระบุผู้รับเงินพระราชทาน",
    declarationLine: "ขอแสดงเจตนาระบุผู้รับเงินพระราชทาน โดยข้าพเจ้า ฯ มีความประสงค์ให้จ่ายเงินพระราชทานแก่",
    beneficiarySectionTitle: "3. ข้อมูลผู้รับเงินพระราชทาน",
    beneficiaryNameLabel: "ชื่อ-นามสกุล ผู้รับเงินพระราชทาน",
  },
} as const;

export function MoraleFundIntentForm({ dbPersonnelList, variant = "MORALE_FUND" }: MoraleFundIntentFormProps) {
  const cfg = VARIANT_CONFIG[variant];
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
  const [isCustomRelation, setIsCustomRelation] = useState<boolean>(false);

  const [useThaiDigits, setUseThaiDigits] = useState<boolean>(true);
  const [fontSizePt, setFontSizePt] = useState<12 | 14 | 16>(12);
  const [previewScale, setPreviewScale] = useState<number>(0.78);
  const printAreaRef = useRef<HTMLDivElement>(null);

  // Close autocomplete dropdown on outside click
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

  const [form, setForm] = useState<MoraleFundFormData>({
    writtenAt: "",
    day: defaultDay,
    month: defaultMonth,
    yearBE: defaultYearBE,
    declarantFullName: "",
    declarantAge: "",
    declarantPosition: "",
    declarantUnit: "",
    declarantHouseNo: "",
    declarantMoo: "",
    declarantSubdistrict: "",
    declarantDistrict: "",
    declarantProvince: "",
    beneficiaryPrefix: "นาง",
    beneficiaryFullName: "",
    beneficiaryRelationship: "คู่สมรส",
    beneficiaryHouseNo: "",
    beneficiaryMoo: "",
    beneficiaryRoad: "",
    beneficiarySubdistrict: "",
    beneficiaryDistrict: "",
    beneficiaryProvince: "",
    beneficiaryOccupation: "",
    witness1Name: "",
    witness2Name: "",
  });

  const updateField = <K extends keyof MoraleFundFormData>(key: K, val: MoraleFundFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const fmt = (val: string) => (useThaiDigits ? toThaiDigits(val) : val);

  // Auto-shrink slightly only if a name/text in a narrow slot is very long so it never wraps to 2 lines
  const fitFontSize = (text: string, maxChars: number): string | undefined => {
    const len = (text || "").trim().length;
    if (len <= maxChars) return undefined;
    const ratio = Math.max(0.76, maxChars / len);
    return `${(fontSizePt * ratio).toFixed(1)}pt`;
  };

  const titleFontSizePt = fontSizePt + 2;
  const bodyLineHeight = fontSizePt === 16 ? "1.75" : fontSizePt === 14 ? "1.85" : "1.95";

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

    // Pick first available beneficiary (spouse -> first heir -> father/mother)
    let benPrefix: "นาย" | "นาง" | "นางสาว" = "นาง";
    let benName = "";
    let benRel = "";
    let benOcc = "";

    if (p.spouse?.fullName) {
      const raw = p.spouse.fullName.trim();
      if (raw.startsWith("นางสาว")) {
        benPrefix = "นางสาว";
        benName = raw.replace(/^นางสาว\s*/, "");
      } else if (raw.startsWith("น.ส.")) {
        benPrefix = "นางสาว";
        benName = raw.replace(/^น\.ส\.\s*/, "");
      } else if (raw.startsWith("นาง")) {
        benPrefix = "นาง";
        benName = raw.replace(/^นาง\s*/, "");
      } else if (raw.startsWith("นาย")) {
        benPrefix = "นาย";
        benName = raw.replace(/^นาย\s*/, "");
      } else {
        benName = raw;
      }
      benRel = "คู่สมรส";
      benOcc = p.extendedFamily?.spouseExtra?.occupation || "";
    } else if (p.extendedFamily?.mother?.firstName) {
      const m = p.extendedFamily.mother;
      benPrefix = "นาง";
      benName = `${m.firstName} ${m.lastName}`.trim();
      benRel = "มารดา";
      benOcc = m.occupation || "";
    } else if (p.extendedFamily?.father?.firstName) {
      const f = p.extendedFamily.father;
      benPrefix = "นาย";
      benName = `${f.firstName} ${f.lastName}`.trim();
      benRel = "บิดา";
      benOcc = f.occupation || "";
    }

    if (benRel) {
      setIsCustomRelation(!RELATIONSHIP_OPTIONS.includes(benRel));
    }

    setForm((prev) => ({
      ...prev,
      writtenAt: unit || prev.writtenAt,
      declarantFullName: fullName,
      declarantAge: p.age ? String(p.age) : prev.declarantAge,
      declarantPosition: pos,
      declarantUnit: unit,
      beneficiaryPrefix: benPrefix,
      beneficiaryFullName: benName || prev.beneficiaryFullName,
      beneficiaryRelationship: benRel || prev.beneficiaryRelationship,
      beneficiaryOccupation: benOcc || prev.beneficiaryOccupation,
    }));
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

  const handleReset = () => {
    setSelectedPersonnelId("");
    setPersonnelQuery("");
    setIsCustomRelation(false);
    setDocDateIso(defaultDocIso);
    setForm({
      writtenAt: "",
      day: defaultDay,
      month: defaultMonth,
      yearBE: defaultYearBE,
      declarantFullName: "",
      declarantAge: "",
      declarantPosition: "",
      declarantUnit: "",
      declarantHouseNo: "",
      declarantMoo: "",
      declarantSubdistrict: "",
      declarantDistrict: "",
      declarantProvince: "",
      beneficiaryPrefix: "นาง",
      beneficiaryFullName: "",
      beneficiaryRelationship: "",
      beneficiaryHouseNo: "",
      beneficiaryMoo: "",
      beneficiaryRoad: "",
      beneficiarySubdistrict: "",
      beneficiaryDistrict: "",
      beneficiaryProvince: "",
      beneficiaryOccupation: "",
      witness1Name: "",
      witness2Name: "",
    });
  };

  const handlePrint = () => {
    window.print();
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
          #morale-fund-a4-print,
          #morale-fund-a4-print * {
            visibility: visible !important;
          }
          #morale-fund-a4-print {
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
                  title="ล้างคำค้นหา"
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
          {/* Font size selector: 12 (default), 14, 16 pt */}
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
            onClick={handlePrint}
            className="h-8 text-xs gap-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" />
            สั่งพิมพ์ A4 (TH Sarabun)
          </Button>
        </div>
      </div>

      {/* Main Split-Screen: Left = Form Inputs | Right = Live Real-Time A4 Preview */}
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
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-[11px]">เขียนที่</Label>
                <Input
                  value={form.writtenAt}
                  onChange={(e) => updateField("writtenAt", e.target.value)}
                  placeholder="เช่น บก.ร.19 พัน.1 หรือ ฉก.นราธิวาส"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">วันที่ทำหนังสือ (พ.ศ.)</Label>
                <ThaiBuddhistDatePicker
                  value={docDateIso || undefined}
                  onChange={handleDocDateChange}
                  placeholder="เลือกวันที่ทำหนังสือ (พ.ศ.)"
                  inputClassName="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Declarant (กำลังพลผู้แสดงเจตนา) */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <User className="h-3.5 w-3.5" />
                2. ข้อมูลผู้แสดงเจตนา (กำลังพล)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-9 space-y-1">
                  <Label className="text-[11px]">ข้าพเจ้า (ยศ ชื่อ-นามสกุล)</Label>
                  <Input
                    value={form.declarantFullName}
                    onChange={(e) => updateField("declarantFullName", e.target.value)}
                    placeholder="เช่น จ.ส.อ. สมชาย รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">อายุ (ปี)</Label>
                  <Input
                    value={form.declarantAge}
                    onChange={(e) => updateField("declarantAge", e.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="35"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">ตำแหน่ง</Label>
                  <Input
                    value={form.declarantPosition}
                    onChange={(e) => updateField("declarantPosition", e.target.value)}
                    placeholder="เช่น ผบ.หมู่ ปล."
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">สังกัด</Label>
                  <Input
                    value={form.declarantUnit}
                    onChange={(e) => updateField("declarantUnit", e.target.value)}
                    placeholder="เช่น ร.19 พัน.1"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">บ้านเลขที่</Label>
                  <Input
                    value={form.declarantHouseNo}
                    onChange={(e) => updateField("declarantHouseNo", e.target.value)}
                    placeholder="123/4"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">หมู่ที่</Label>
                  <Input
                    value={form.declarantMoo}
                    onChange={(e) => updateField("declarantMoo", e.target.value)}
                    placeholder="5"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px]">ตำบล / แขวง</Label>
                  <Input
                    value={form.declarantSubdistrict}
                    onChange={(e) => updateField("declarantSubdistrict", e.target.value)}
                    placeholder="ลาดหญ้า"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">อำเภอ / เขต</Label>
                  <Input
                    value={form.declarantDistrict}
                    onChange={(e) => updateField("declarantDistrict", e.target.value)}
                    placeholder="เมืองกาญจนบุรี"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">จังหวัด</Label>
                  <Input
                    value={form.declarantProvince}
                    onChange={(e) => updateField("declarantProvince", e.target.value)}
                    placeholder="กาญจนบุรี"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Beneficiary (ผู้รับเงินบำรุงขวัญ) */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <Users className="h-3.5 w-3.5" />
                {cfg.beneficiarySectionTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">คำนำหน้า</Label>
                  <select
                    value={form.beneficiaryPrefix}
                    onChange={(e) => updateField("beneficiaryPrefix", e.target.value as "นาย" | "นาง" | "นางสาว")}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="นาย">นาย</option>
                    <option value="นาง">นาง</option>
                    <option value="นางสาว">นางสาว</option>
                  </select>
                </div>
                <div className="col-span-8 space-y-1">
                  <Label className="text-[11px]">{cfg.beneficiaryNameLabel}</Label>
                  <Input
                    value={form.beneficiaryFullName}
                    onChange={(e) => updateField("beneficiaryFullName", e.target.value)}
                    placeholder="เช่น สมหญิง รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px]">เกี่ยวข้องเป็น</Label>
                  <select
                    value={
                      isCustomRelation
                        ? "__OTHER__"
                        : RELATIONSHIP_OPTIONS.includes(form.beneficiaryRelationship)
                        ? form.beneficiaryRelationship
                        : form.beneficiaryRelationship
                        ? "__OTHER__"
                        : ""
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__OTHER__") {
                        setIsCustomRelation(true);
                        updateField("beneficiaryRelationship", "");
                      } else {
                        setIsCustomRelation(false);
                        updateField("beneficiaryRelationship", val);
                      }
                    }}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="">-- เลือกความสัมพันธ์ --</option>
                    {RELATIONSHIP_OPTIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                    <option value="__OTHER__">อื่นๆ (ระบุเอง)</option>
                  </select>
                  {isCustomRelation && (
                    <Input
                      value={form.beneficiaryRelationship}
                      onChange={(e) => updateField("beneficiaryRelationship", e.target.value)}
                      placeholder="ระบุความสัมพันธ์ เช่น ลุง, ป้า, น้า, อา"
                      className="h-7 text-xs mt-1"
                    />
                  )}
                </div>
                <div className="col-span-4 space-y-1">
                  <Label className="text-[11px]">บ้านเลขที่</Label>
                  <Input
                    value={form.beneficiaryHouseNo}
                    onChange={(e) => updateField("beneficiaryHouseNo", e.target.value)}
                    placeholder="123/4"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">หมู่ที่</Label>
                  <Input
                    value={form.beneficiaryMoo}
                    onChange={(e) => updateField("beneficiaryMoo", e.target.value)}
                    placeholder="5"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">ถนน</Label>
                  <Input
                    value={form.beneficiaryRoad}
                    onChange={(e) => updateField("beneficiaryRoad", e.target.value)}
                    placeholder="-"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">ตำบล / แขวง</Label>
                  <Input
                    value={form.beneficiarySubdistrict}
                    onChange={(e) => updateField("beneficiarySubdistrict", e.target.value)}
                    placeholder="ลาดหญ้า"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">อำเภอ / เขต</Label>
                  <Input
                    value={form.beneficiaryDistrict}
                    onChange={(e) => updateField("beneficiaryDistrict", e.target.value)}
                    placeholder="เมือง"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">จังหวัด</Label>
                  <Input
                    value={form.beneficiaryProvince}
                    onChange={(e) => updateField("beneficiaryProvince", e.target.value)}
                    placeholder="กาญจนบุรี"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">อาชีพ</Label>
                  <Input
                    value={form.beneficiaryOccupation}
                    onChange={(e) => updateField("beneficiaryOccupation", e.target.value)}
                    placeholder="เช่น ค้าขาย, รับราชการ, แม่บ้าน"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Witnesses */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <FileSignature className="h-3.5 w-3.5" />
                4. ข้อมูลพยานลงลายมือชื่อ (2 คน)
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
          {/* Preview Zoom & Status Toolbar */}
          <div className="no-print flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                <CheckCircle2 className="h-3 w-3" />
                พรีวิวเรียลไทม์ (A4 • TH Sarabun New {fontSizePt}pt • หน้า 3 ซม. หลัง 2 ซม. บน-ล่าง 1.5 ซม.)
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewScale((s) => Math.max(0.55, Number((s - 0.1).toFixed(2))))}
                className="h-7 w-7 p-0"
                title="ย่อ"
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
                title="ขยาย"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Scrollable Paper Stage */}
          <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-200/80 dark:bg-slate-950/80 p-4 flex justify-center">
            <div
              style={{
                width: `${Math.round(794 * previewScale)}px`,
                height: `${Math.round(1123 * previewScale)}px`,
              }}
              className="relative shrink-0"
            >
              {/* Actual A4 Sheet (210mm x 297mm, Margins: Top 1.5cm, Right 2cm, Bottom 1.5cm, Left 3cm) */}
              <div
                id="morale-fund-a4-print"
                ref={printAreaRef}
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
                <div className="text-center mb-5">
                  <span
                    className="font-bold underline decoration-1 underline-offset-4 whitespace-nowrap"
                    style={{ fontSize: `${titleFontSizePt}pt` }}
                  >
                    {cfg.docTitle}
                  </span>
                </div>

                {/* Written At & Date (Right-aligned like official form) */}
                <div className="flex flex-col items-end mb-4 space-y-1">
                  <div className="flex items-baseline w-[56%]">
                    <span className="shrink-0 whitespace-nowrap mr-1">เขียนที่</span>
                    <span
                      style={{ fontSize: fitFontSize(form.writtenAt, 32) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center min-h-[1.35em] leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.writtenAt)}
                    </span>
                  </div>
                  <div className="flex items-baseline w-[60%]">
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

                {/* Body Lines — Matching Official Template Line by Line */}
                <div className="space-y-1">
                  {/* Line 1: ข้าพเจ้า ... อายุ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap pl-12 mr-1">ข้าพเจ้า</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantFullName, 38) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantFullName)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อายุ</span>
                    <span className="w-[13%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.declarantAge)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap ml-1">ปี</span>
                  </div>

                  {/* Line 2: ตำแหน่ง ... สังกัด ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">ตำแหน่ง</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantPosition, 26) }}
                      className="w-[45%] border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantPosition)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">สังกัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantUnit, 28) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantUnit)}
                    </span>
                  </div>

                  {/* Line 3: ภูมิลำเนาอยู่บ้านเลขที่ ... หมู่ที่ ... ตำบล ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">ภูมิลำเนาอยู่บ้านเลขที่</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantHouseNo, 18) }}
                      className="w-[28%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantHouseNo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">หมู่ที่</span>
                    <span className="w-[12%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.declarantMoo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ตำบล</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantSubdistrict, 22) }}
                      className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantSubdistrict)}
                    </span>
                  </div>

                  {/* Line 4: อำเภอ ... จังหวัด ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">อำเภอ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantDistrict, 24) }}
                      className="w-[40%] border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantDistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">จังหวัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.declarantProvince, 28) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.declarantProvince)}
                    </span>
                  </div>

                  {/* Line 5: Declaration */}
                  <div className="pt-1 whitespace-nowrap">
                    {cfg.declarationLine}
                  </div>

                  {/* Line 6: นาย, นาง, นางสาว ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">
                      <span className={form.beneficiaryPrefix !== "นาย" ? "line-through text-slate-400" : "font-bold"}>
                        นาย
                      </span>
                      ,{" "}
                      <span className={form.beneficiaryPrefix !== "นาง" ? "line-through text-slate-400" : "font-bold"}>
                        นาง
                      </span>
                      ,{" "}
                      <span className={form.beneficiaryPrefix !== "นางสาว" ? "line-through text-slate-400" : "font-bold"}>
                        นางสาว
                      </span>
                    </span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryFullName, 40) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryFullName)}
                    </span>
                  </div>

                  {/* Line 7: เกี่ยวข้องเป็น ... ซึ่งมีภูมิลำเนาอยู่บ้านเลขที่ ... หมู่ที่ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">เกี่ยวข้องเป็น</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryRelationship, 16) }}
                      className="w-[22%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryRelationship)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ซึ่งมีภูมิลำเนาอยู่บ้านเลขที่</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryHouseNo, 16) }}
                      className="w-[20%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryHouseNo)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">หมู่ที่</span>
                    <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                      {fmt(form.beneficiaryMoo)}
                    </span>
                  </div>

                  {/* Line 8: ถนน ... ตำบล ... อำเภอ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">ถนน</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryRoad, 16) }}
                      className="w-[24%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryRoad)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">ตำบล</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiarySubdistrict, 18) }}
                      className="w-[26%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiarySubdistrict)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อำเภอ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryDistrict, 20) }}
                      className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryDistrict)}
                    </span>
                  </div>

                  {/* Line 9: จังหวัด ... อาชีพ ... */}
                  <div className="flex items-baseline">
                    <span className="shrink-0 whitespace-nowrap mr-1">จังหวัด</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryProvince, 20) }}
                      className="w-[32%] border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryProvince)}
                    </span>
                    <span className="shrink-0 whitespace-nowrap mx-1">อาชีพ</span>
                    <span
                      style={{ fontSize: fitFontSize(form.beneficiaryOccupation, 30) }}
                      className="flex-1 border-b border-dotted border-black px-2 text-center leading-tight whitespace-nowrap overflow-hidden"
                    >
                      {fmt(form.beneficiaryOccupation)}
                    </span>
                  </div>
                </div>

                {/* Signature Block (Right-aligned, 3 signers — single-line safe, never wraps) */}
                <div className="mt-12 flex justify-end">
                  <div className="w-[66%] space-y-4">
                    {/* Declarant Signature */}
                    <div>
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">(ลงชื่อ)</span>
                        <span className="flex-1 border-b border-dotted border-black min-w-[140px]" />
                        <span className="shrink-0 whitespace-nowrap ml-1.5 w-[96px]">ผู้แสดงเจตนา</span>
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

                    {/* Witness 1 Signature */}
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

                    {/* Witness 2 Signature */}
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
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

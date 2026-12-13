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
  Landmark,
  FileSignature,
  Sparkles,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Search,
  X,
  ShieldCheck,
} from "lucide-react";
import { ThaiBuddhistDatePicker } from "@/presentation/components/calculator/ThaiBuddhistDatePicker";

const THAI_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

const BENEFIT_TYPE_OPTIONS = [
  "เบี้ยหวัดบำเหน็จบำนาญ",
  "บำเหน็จตกทอด",
  "บำนาญพิเศษ",
  "เงินช่วยพิเศษกรณีถึงแก่กรรม",
  "เงินค่าทดแทน",
];

const BANK_OPTIONS = [
  "กรุงไทย",
  "ทหารไทยธนชาต (ttb)",
  "ออมสิน",
  "เพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)",
  "กรุงเทพ",
  "กสิกรไทย",
  "ไทยพาณิชย์",
  "กรุงศรีอยุธยา",
];

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

function toThaiDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

function formatCitizenId(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 13);
  if (d.length <= 1) return d;
  if (d.length <= 5) return `${d.slice(0, 1)}-${d.slice(1)}`;
  if (d.length <= 10) return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10)}`;
  return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12)}`;
}

export interface Sjr2FormData {
  day: string;
  month: string;
  yearBE: string;
  entitledPersonName: string;
  entitledPersonNationalId: string;
  benefitTypeName: string;
  isCustomBenefitType: boolean;
  bankName: string;
  bankBranch: string;
  accountType: "SAVINGS" | "DEPOSIT_SAVINGS" | "CALL_DEPOSIT" | "CURRENT";
  accountName: string;
  accountNumber: string;
  accountOwnership: "SELF_OR_OTHER" | "OTHER_ONLY";
  reason: string;
  accountOwnerName: string;
  witness1Name: string;
  witness2Name: string;
  agencyHeadName: string;
  agencyHeadPosition: string;
}

interface Sjr2PensionTransferFormProps {
  dbPersonnelList: any[];
}

export function Sjr2PensionTransferForm({ dbPersonnelList }: Sjr2PensionTransferFormProps) {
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
  const [previewScale, setPreviewScale] = useState<number>(0.76);

  const [form, setForm] = useState<Sjr2FormData>({
    day: defaultDay,
    month: defaultMonth,
    yearBE: defaultYearBE,
    entitledPersonName: "",
    entitledPersonNationalId: "",
    benefitTypeName: "บำเหน็จตกทอด",
    isCustomBenefitType: false,
    bankName: "กรุงไทย",
    bankBranch: "",
    accountType: "SAVINGS",
    accountName: "",
    accountNumber: "",
    accountOwnership: "OTHER_ONLY",
    reason: "",
    accountOwnerName: "",
    witness1Name: "",
    witness2Name: "",
    agencyHeadName: "",
    agencyHeadPosition: "",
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

  const titleFontSizePt = fontSizePt === 16 ? 13 : fontSizePt === 14 ? 12.5 : 12;
  // Slightly tighter line-height so the entire boxed form with 5 signers fits strictly in Page 1 A4 even at 14-16pt
  const bodyLineHeight = fontSizePt === 16 ? "1.32" : fontSizePt === 14 ? "1.45" : "1.58";

  const updateField = <K extends keyof Sjr2FormData>(key: K, val: Sjr2FormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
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

    // Account owner from spouse if available
    const spouseName = p.spouse?.fullName || "";
    const spouseBank = p.spouse?.bankName || "กรุงไทย";
    const spouseAcc = (p.spouse?.bankAccountNumber || "").replace(/\D/g, "").slice(0, 15);

    setForm((prev) => ({
      ...prev,
      entitledPersonName: fullName,
      entitledPersonNationalId: (p.citizenId || "").replace(/\D/g, "").slice(0, 13),
      bankName: spouseBank || prev.bankName,
      accountName: spouseName || prev.accountName,
      accountOwnerName: spouseName || prev.accountOwnerName,
      accountNumber: spouseAcc || prev.accountNumber,
    }));
  };

  const handleReset = () => {
    setSelectedPersonnelId("");
    setPersonnelQuery("");
    setDocDateIso(defaultDocIso);
    setForm({
      day: defaultDay,
      month: defaultMonth,
      yearBE: defaultYearBE,
      entitledPersonName: "",
      entitledPersonNationalId: "",
      benefitTypeName: "บำเหน็จตกทอด",
      isCustomBenefitType: false,
      bankName: "กรุงไทย",
      bankBranch: "",
      accountType: "SAVINGS",
      accountName: "",
      accountNumber: "",
      accountOwnership: "OTHER_ONLY",
      reason: "",
      accountOwnerName: "",
      witness1Name: "",
      witness2Name: "",
      agencyHeadName: "",
      agencyHeadPosition: "",
    });
  };

  const CheckboxBox = ({ checked }: { checked: boolean }) => (
    <span className="inline-flex items-center justify-center w-[12px] h-[12px] border border-black mr-1 text-[10px] leading-none font-bold align-middle">
      {checked ? "✓" : ""}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Dedicated 2-Page A4 Print CSS */}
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
          #sjr2-a4-print,
          #sjr2-a4-print * {
            visibility: visible !important;
          }
          #sjr2-a4-print {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #sjr2-a4-print .sjr2-page-wrapper {
            width: 210mm !important;
            height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #sjr2-a4-print .sjr2-page {
            width: 210mm !important;
            height: 297mm !important;
            max-height: 297mm !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 1.5cm 1.5cm 1.5cm 2.2cm !important;
            transform: none !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            color: #000000 !important;
            page-break-after: always !important;
            break-after: page !important;
          }
          #sjr2-a4-print .sjr2-page-last {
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
            สั่งพิมพ์ A4 (2 หน้า)
          </Button>
        </div>
      </div>

      {/* Main Split-Screen */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* ── LEFT: FORM INPUTS (5 cols) ── */}
        <div className="no-print xl:col-span-5 space-y-4">
          {/* Section 1: Entitled Person */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                <User className="h-3.5 w-3.5" />
                1. วันที่ทำหนังสือ &amp; ผู้มีสิทธิได้รับเงิน (๑)–(๒)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-[11px]">วันที่ทำหนังสือ (พ.ศ.)</Label>
                <ThaiBuddhistDatePicker
                  value={docDateIso || undefined}
                  onChange={handleDocDateChange}
                  placeholder="เลือกวันที่ (พ.ศ.)"
                  inputClassName="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">ชื่อผู้มีสิทธิได้รับเงิน (๑)</Label>
                  <Input
                    value={form.entitledPersonName}
                    onChange={(e) => updateField("entitledPersonName", e.target.value)}
                    placeholder="เช่น จ.ส.อ. สมชาย รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">เลขประจำตัวประชาชน (13 หลัก)</Label>
                  <Input
                    value={form.entitledPersonNationalId}
                    onChange={(e) =>
                      updateField("entitledPersonNationalId", e.target.value.replace(/\D/g, "").slice(0, 13))
                    }
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="1100xxxxxxxxx"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">ประเภทเงินที่มีสิทธิได้รับ (๒)</Label>
                <select
                  value={
                    form.isCustomBenefitType
                      ? "__OTHER__"
                      : BENEFIT_TYPE_OPTIONS.includes(form.benefitTypeName)
                      ? form.benefitTypeName
                      : "__OTHER__"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "__OTHER__") {
                      setForm((prev) => ({ ...prev, isCustomBenefitType: true, benefitTypeName: "" }));
                    } else {
                      setForm((prev) => ({ ...prev, isCustomBenefitType: false, benefitTypeName: val }));
                    }
                  }}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {BENEFIT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                  <option value="__OTHER__">อื่นๆ (ระบุเอง)</option>
                </select>
                {form.isCustomBenefitType && (
                  <Input
                    value={form.benefitTypeName}
                    onChange={(e) => updateField("benefitTypeName", e.target.value)}
                    placeholder="ระบุประเภทเงินที่มีสิทธิได้รับ"
                    className="h-7 text-xs mt-1"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Bank Account Details */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <Landmark className="h-3.5 w-3.5" />
                2. ข้อมูลบัญชีเงินฝากธนาคารที่ให้โอนเข้า (๓)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">ธนาคาร</Label>
                  <select
                    value={BANK_OPTIONS.includes(form.bankName) ? form.bankName : "กรุงไทย"}
                    onChange={(e) => updateField("bankName", e.target.value)}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {BANK_OPTIONS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">สาขา</Label>
                  <Input
                    value={form.bankBranch}
                    onChange={(e) => updateField("bankBranch", e.target.value)}
                    placeholder="เช่น สาขากาญจนบุรี"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">ประเภทบัญชี</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: "SAVINGS", label: "ออมทรัพย์" },
                    { id: "DEPOSIT_SAVINGS", label: "สะสมทรัพย์" },
                    { id: "CALL_DEPOSIT", label: "เผื่อเรียก" },
                    { id: "CURRENT", label: "กระแสรายวัน" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField("accountType", opt.id as Sjr2FormData["accountType"])}
                      className={`py-1.5 px-2 rounded-md border text-[11px] font-semibold transition-colors ${
                        form.accountType === opt.id
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">ชื่อบัญชี</Label>
                  <Input
                    value={form.accountName}
                    onChange={(e) => {
                      updateField("accountName", e.target.value);
                      if (!form.accountOwnerName) updateField("accountOwnerName", e.target.value);
                    }}
                    placeholder="เช่น นางสมหญิง รักชาติ"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">เลขที่บัญชี (ตัวเลข 10–15 หลัก)</Label>
                  <Input
                    value={form.accountNumber}
                    onChange={(e) => updateField("accountNumber", e.target.value.replace(/\D/g, "").slice(0, 15))}
                    inputMode="numeric"
                    maxLength={15}
                    placeholder="0123456789"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">สถานะความเป็นเจ้าของบัญชี</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateField("accountOwnership", "SELF_OR_OTHER")}
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-semibold transition-colors ${
                      form.accountOwnership === "SELF_OR_OTHER"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    บัญชีของข้าพเจ้าและหรือผู้อื่น
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField("accountOwnership", "OTHER_ONLY")}
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-semibold transition-colors ${
                      form.accountOwnership === "OTHER_ONLY"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    บัญชีของผู้อื่น
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">เนื่องจาก (เหตุผลที่ขอโอนเข้าบัญชีบุคคลอื่น)</Label>
                <Input
                  value={form.reason}
                  onChange={(e) => updateField("reason", e.target.value)}
                  placeholder="เช่น เป็นคู่สมรสผู้ดูแลครอบครัว / ปฏิบัติราชการสนามไม่สะดวกดำเนินการ"
                  className="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Signers (Owner + 2 Witnesses) */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <FileSignature className="h-3.5 w-3.5" />
                3. เจ้าของบัญชีและพยานลงลายมือชื่อ
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">ชื่อ-สกุล เจ้าของบัญชี</Label>
                <Input
                  value={form.accountOwnerName}
                  onChange={(e) => updateField("accountOwnerName", e.target.value)}
                  placeholder="เช่น นางสมหญิง รักชาติ"
                  className="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">พยานคนที่ 1</Label>
                  <Input
                    value={form.witness1Name}
                    onChange={(e) => updateField("witness1Name", e.target.value)}
                    placeholder="ร.อ. ภาคิน ดำรงไทย"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">พยานคนที่ 2</Label>
                  <Input
                    value={form.witness2Name}
                    onChange={(e) => updateField("witness2Name", e.target.value)}
                    placeholder="ส.อ. อนุชา ชัยมงคล"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Agency Head Certification */}
          <Card className="border-slate-200 dark:border-slate-800">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                4. หัวหน้าส่วนราชการผู้เบิกผู้รับรอง (๔)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">ยศ ชื่อ-สกุล หัวหน้าส่วนราชการผู้เบิก</Label>
                <Input
                  value={form.agencyHeadName}
                  onChange={(e) => updateField("agencyHeadName", e.target.value)}
                  placeholder="เช่น พ.อ. ธนกร มนตรีภักดี"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">ตำแหน่ง</Label>
                <Input
                  value={form.agencyHeadPosition}
                  onChange={(e) => updateField("agencyHeadPosition", e.target.value)}
                  placeholder="เช่น ผบ.ร.19 พัน.1"
                  className="h-8 text-xs"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── RIGHT: LIVE REAL-TIME 2-PAGE A4 PREVIEW (7 cols) ── */}
        <div className="xl:col-span-7 space-y-2">
          <div className="no-print flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
              <CheckCircle2 className="h-3 w-3" />
              พรีวิวเรียลไทม์ 2 หน้า (แบบ สรจ.2 • TH Sarabun New {fontSizePt}pt • ขอบ 3/2/1.5 ซม.)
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

          <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-200/80 dark:bg-slate-950/80 p-4 flex flex-col items-center gap-5">
            <div id="sjr2-a4-print" className="flex flex-col items-center gap-5">
              {/* ════════ PAGE 1 / 2 ════════ */}
              <div className="flex flex-col items-center gap-1.5">
                <span className="no-print text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  หน้าที่ 1 / 2 (แบบ สรจ.2)
                </span>
                <div
                  className="sjr2-page-wrapper relative shrink-0"
                  style={{
                    width: `${Math.round(794 * previewScale)}px`,
                    height: `${Math.round(1123 * previewScale)}px`,
                  }}
                >
                  <div
                    className="sjr2-page bg-white text-black shadow-2xl border border-slate-300 box-border select-text overflow-hidden"
                    style={{
                      width: "210mm",
                      height: "297mm",
                      padding: "1.5cm 1.5cm 1.5cm 2.2cm",
                      fontFamily: "'TH Sarabun New', 'THSarabunNew', 'Sarabun', sans-serif",
                      fontSize: `${fontSizePt}pt`,
                      lineHeight: bodyLineHeight,
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    {/* Top-right Form Code */}
                    <div className="text-right font-bold mb-1">(แบบ สรจ.2)</div>

                    {/* Centered Bold Title (fitted cleanly inside A4 width) */}
                    <div
                      className="text-center font-bold mb-2 leading-snug"
                      style={{ fontSize: `${titleFontSizePt}pt` }}
                    >
                      หนังสือแสดงเจตนาขอให้โอนเงินเบี้ยหวัดบำเหน็จบำนาญเข้าบัญชีเงินฝากธนาคารของบุคคลอื่น
                    </div>

                    {/* Main Bordered Box (wider to prevent any text overflow) */}
                    <div className="border border-black px-3 py-2.5 space-y-1 overflow-hidden">
                      {/* Right-aligned Date */}
                      <div className="flex justify-end mb-1">
                        <div className="flex items-baseline w-[52%]">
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

                      {/* Entitled Person */}
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap pl-8 mr-1">ข้าพเจ้า นาย/นาง/นางสาว/ยศ</span>
                        <span
                          style={{ fontSize: fitFontSize(form.entitledPersonName, 24) }}
                          className="w-[30%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.entitledPersonName)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap mx-0.5">(๑)เลขประจำตัวประชาชน</span>
                        <span className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap">
                          {fmt(formatCitizenId(form.entitledPersonNationalId))}
                        </span>
                      </div>

                      {/* Benefit Type */}
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">เป็นผู้มีสิทธิได้รับเงิน</span>
                        <span
                          style={{ fontSize: fitFontSize(form.benefitTypeName, 34) }}
                          className="w-[46%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.benefitTypeName)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap ml-1">(๒)</span>
                      </div>

                      <div>มีความประสงค์ให้กรมบัญชีกลางโอนเงินซึ่งข้าพเจ้ามีสิทธิได้รับ</div>

                      {/* Bank & Branch */}
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">เข้าบัญชีเงินฝากธนาคาร</span>
                        <span
                          style={{ fontSize: fitFontSize(form.bankName, 24) }}
                          className="w-[38%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.bankName)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap mx-1">สาขา</span>
                        <span
                          style={{ fontSize: fitFontSize(form.bankBranch, 24) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.bankBranch)}
                        </span>
                      </div>

                      {/* Account Type Checkboxes */}
                      <div className="flex items-center flex-wrap gap-x-5">
                        <span className="shrink-0">ประเภท</span>
                        <span className="whitespace-nowrap">
                          <CheckboxBox checked={form.accountType === "SAVINGS"} />ออมทรัพย์
                        </span>
                        <span className="whitespace-nowrap">
                          <CheckboxBox checked={form.accountType === "DEPOSIT_SAVINGS"} />สะสมทรัพย์
                        </span>
                        <span className="whitespace-nowrap">
                          <CheckboxBox checked={form.accountType === "CALL_DEPOSIT"} />เผื่อเรียก
                        </span>
                        <span className="whitespace-nowrap">
                          <CheckboxBox checked={form.accountType === "CURRENT"} />กระแสรายวัน
                        </span>
                      </div>

                      {/* Account Name & Number */}
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">ชื่อบัญชี</span>
                        <span
                          style={{ fontSize: fitFontSize(form.accountName, 26) }}
                          className="w-[42%] border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.accountName)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap mx-1">บัญชีเลขที่</span>
                        <span className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap">
                          {fmt(form.accountNumber)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap ml-0.5">(๓)</span>
                      </div>

                      {/* Ownership */}
                      <div>ซึ่งเป็น</div>
                      <div className="pl-10 space-y-0.5">
                        <div>
                          <CheckboxBox checked={form.accountOwnership === "SELF_OR_OTHER"} />
                          บัญชีของข้าพเจ้าและหรือผู้อื่น
                        </div>
                        <div>
                          <CheckboxBox checked={form.accountOwnership === "OTHER_ONLY"} />
                          บัญชีของผู้อื่น
                        </div>
                      </div>

                      {/* Reason */}
                      <div className="flex items-baseline">
                        <span className="shrink-0 whitespace-nowrap mr-1">เนื่องจาก</span>
                        <span
                          style={{ fontSize: fitFontSize(form.reason, 56) }}
                          className="flex-1 border-b border-dotted border-black px-1.5 leading-tight whitespace-nowrap overflow-hidden"
                        >
                          {fmt(form.reason)}
                        </span>
                      </div>

                      <div className="pl-10">โดยข้าพเจ้าได้รับความยินยอมจากเจ้าของบัญชีเงินฝากธนาคารดังกล่าวแล้ว</div>

                      {/* 4 Signers Block */}
                      <div className="pt-1 flex justify-end">
                        <div className="w-[68%] space-y-1">
                          {[
                            { role: "ผู้มีสิทธิได้รับเงิน", name: form.entitledPersonName },
                            { role: "เจ้าของบัญชี", name: form.accountOwnerName },
                            { role: "พยาน", name: form.witness1Name },
                            { role: "พยาน", name: form.witness2Name },
                          ].map((s, idx) => (
                            <div key={idx}>
                              <div className="flex items-baseline">
                                <span className="shrink-0 whitespace-nowrap mr-1">ลงชื่อ</span>
                                <span className="flex-1 border-b border-dotted border-black min-w-[90px]" />
                                <span className="shrink-0 whitespace-nowrap ml-1.5 w-[118px]">{s.role}</span>
                              </div>
                              <div className="flex items-baseline pl-7 pr-[124px]">
                                <span className="shrink-0">(</span>
                                <span
                                  style={{ fontSize: fitFontSize(s.name, 22) }}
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

                      {/* Certification by Agency Head */}
                      <div className="pt-1.5 space-y-0.5">
                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap pl-10 mr-1">
                            ข้าพเจ้าได้ตรวจสอบแล้ว ขอรับรองว่า นาย/นาง/นางสาว/ยศ
                          </span>
                          <span
                            style={{ fontSize: fitFontSize(form.entitledPersonName, 26) }}
                            className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(form.entitledPersonName)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap ml-0.5">(๑)</span>
                        </div>
                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap mr-1">เป็นผู้มีสิทธิได้รับเงิน</span>
                          <span
                            style={{ fontSize: fitFontSize(form.benefitTypeName, 44) }}
                            className="flex-1 border-b border-dotted border-black px-1.5 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(form.benefitTypeName)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap ml-0.5">(๒)</span>
                        </div>
                        <div>จึงขอให้กรมบัญชีกลางโอนเงินเข้าบัญชีเงินฝากธนาคารตามที่ระบุไว้ข้างต้น</div>
                        <div className="flex items-baseline">
                          <span className="shrink-0 whitespace-nowrap pl-10 mr-1">กรณีที่</span>
                          <span
                            style={{ fontSize: fitFontSize(form.entitledPersonName, 24) }}
                            className="w-[34%] border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                          >
                            {fmt(form.entitledPersonName)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap ml-1">
                            (๑) ถึงแก่กรรมก่อนได้รับเงินจะแจ้งให้กรมบัญชีกลาง
                          </span>
                        </div>
                        <div>(สำนักบริหารการรับ – จ่ายเงินภาครัฐ) ทราบทันที</div>
                      </div>

                      {/* Agency Head Signature */}
                      <div className="pt-2 flex justify-end">
                        <div className="w-[78%] space-y-0.5">
                          <div className="flex items-baseline">
                            <span className="shrink-0 whitespace-nowrap mr-1">ลงชื่อ</span>
                            <span className="flex-1 border-b border-dotted border-black min-w-[90px]" />
                            <span className="shrink-0 whitespace-nowrap ml-1.5">หัวหน้าส่วนราชการผู้เบิก (๔)</span>
                          </div>
                          <div className="flex items-baseline pl-7 pr-[168px]">
                            <span className="shrink-0">(</span>
                            <span
                              style={{ fontSize: fitFontSize(form.agencyHeadName, 22) }}
                              className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                            >
                              {fmt(form.agencyHeadName)}
                            </span>
                            <span className="shrink-0">)</span>
                          </div>
                          <div className="flex items-baseline pr-[110px]">
                            <span className="shrink-0 whitespace-nowrap mr-1">ตำแหน่ง</span>
                            <span
                              style={{ fontSize: fitFontSize(form.agencyHeadPosition, 26) }}
                              className="flex-1 border-b border-dotted border-black px-1 text-center leading-tight whitespace-nowrap overflow-hidden"
                            >
                              {fmt(form.agencyHeadPosition)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Box Footnote */}
                      <div className="pt-2">
                        หมายเหตุ : ให้ส่วนราชการเก็บรักษาแบบ และหลักฐานที่เกี่ยวข้องไว้เพื่อใช้ในการตรวจสอบต่อไป
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ════════ PAGE 2 / 2 ════════ */}
              <div className="flex flex-col items-center gap-1.5">
                <span className="no-print text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  หน้าที่ 2 / 2 (หมายเหตุประกอบแบบ สรจ.2)
                </span>
                <div
                  className="sjr2-page-wrapper relative shrink-0"
                  style={{
                    width: `${Math.round(794 * previewScale)}px`,
                    height: `${Math.round(1123 * previewScale)}px`,
                  }}
                >
                  <div
                    className="sjr2-page sjr2-page-last bg-white text-black shadow-2xl border border-slate-300 box-border select-text overflow-hidden"
                    style={{
                      width: "210mm",
                      height: "297mm",
                      padding: "1.5cm 2cm 1.5cm 3cm",
                      fontFamily: "'TH Sarabun New', 'THSarabunNew', 'Sarabun', sans-serif",
                      fontSize: `${fontSizePt}pt`,
                      lineHeight: "1.85",
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    <div className="mt-4 space-y-2">
                      <div className="flex items-start gap-3">
                        <span className="font-bold underline decoration-1 underline-offset-2 shrink-0 w-16">
                          หมายเหตุ
                        </span>
                        <div className="space-y-1.5 flex-1">
                          <div>({fmt("1")}) ชื่อผู้มีสิทธิได้รับเงิน</div>
                          <div>({fmt("2")}) ประเภทเงินที่มีสิทธิได้รับ</div>
                          <div style={{ textAlign: "justify", textJustify: "inter-character" }}>
                            ({fmt("3")}) ระบุและแนบสำเนาสมุดบัญชีเงินฝากธนาคาร หน้าที่มีชื่อธนาคาร ชื่อบัญชี และเลขที่บัญชีเงินฝากธนาคาร เฉพาะประเภทออมทรัพย์/สะสมทรัพย์/เผื่อเรียก/กระแสรายวัน และสำเนาบัตรประจำตัวประชาชนของผู้มีสิทธิได้รับเงิน เจ้าของบัญชี และพยาน
                          </div>
                          <div>
                            ({fmt("4")}) หมายถึง หัวหน้าส่วนราชการผู้ขอ หรือ ส่วนราชการผู้เบิก หรือผู้ที่ได้รับมอบหมาย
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
      </div>
    </div>
  );
}

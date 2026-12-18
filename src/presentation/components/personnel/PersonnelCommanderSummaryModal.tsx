"use client";

import React, { useState } from "react";
import { MilitaryPersonnelRecord } from "@/infrastructure/database/repositories/MilitaryStoreManager";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Printer,
  FileSpreadsheet,
  X,
  ZoomIn,
  ZoomOut,
  User,
  Home,
} from "lucide-react";
import {
  HOUSING_STATUS_LABELS,
  RELATION_LABELS,
} from "@/core/domain/entities/ExtendedFamily";
import { HEIR_INTENT_DOC_DEFINITIONS } from "@/core/domain/entities/HeirIntentDocument";
import { exportCommanderSummaryExcel } from "@/presentation/lib/commander-excel-export";

interface PersonnelCommanderSummaryModalProps {
  personnel: MilitaryPersonnelRecord | null;
  onClose: () => void;
}

const HEIR_REL_THAI: Record<string, string> = {
  SPOUSE_LEGAL: "คู่สมรสชอบด้วยกฎหมาย",
  SPOUSE_DE_FACTO: "คู่สมรสพฤตินัย",
  CHILD_LEGITIMATE: "บุตรโดยชอบด้วยกฎหมาย",
  CHILD_ADOPTED: "บุตรบุญธรรม",
  FATHER: "บิดา",
  MOTHER: "มารดา",
  OTHER_HEIR: "ทายาทอื่น",
};

function formatThaiDateShort(iso?: string | Date | null): string {
  if (!iso) return "-";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (isNaN(d.getTime())) return "-";
  const months = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
}

export function PersonnelCommanderSummaryModal({
  personnel,
  onClose,
}: PersonnelCommanderSummaryModalProps) {
  const [scale, setScale] = useState<number>(0.82);

  if (!personnel) return null;

  const p = personnel;
  const ext = p.extendedFamily;
  const housePhotos = (ext?.housePhotos || []).slice(0, 4);

  // Build unified family rows for display
  const familyRows: Array<{
    relation: string;
    heirOrder: string;
    name: string;
    isAlive: boolean;
    age: string;
    education: string;
    occupation: string;
    income: number;
    contact: string;
  }> = [];

  if (p.spouse) {
    const spAny = p.spouse as any;
    const extraSpouses = ext?.additionalSpouses || [];
    familyRows.push({
      relation: extraSpouses.length > 0 ? "คู่สมรสคนที่ 1 (หลัก)" : "คู่สมรส",
      heirOrder: "ทายาทพิเศษ",
      name: p.spouse.fullName,
      isAlive: spAny.isAlive !== false,
      age: spAny.age ? `${spAny.age} ปี` : "-",
      education: ext?.spouseExtra?.educationLevel || spAny.educationLevel || "-",
      occupation: ext?.spouseExtra?.occupation || "-",
      income: Number(ext?.spouseExtra?.monthlyIncome || 0),
      contact: spAny.phone || "-",
    });
    extraSpouses.forEach((sp, sIdx) => {
      familyRows.push({
        relation: `คู่สมรสคนที่ ${sIdx + 2} (ศาสนาอิสลาม)`,
        heirOrder: "ทายาทพิเศษ",
        name: `${sp.title || ""}${sp.firstName} ${sp.lastName}`.trim(),
        isAlive: sp.isAlive !== false,
        age: sp.age ? `${sp.age} ปี` : "-",
        education: sp.educationLevel || "-",
        occupation: sp.occupation || "-",
        income: Number(sp.monthlyIncome || 0),
        contact: sp.phone || "-",
      });
    });
  }

  (p.children || []).forEach((c, idx) => {
    const cAny = c as any;
    const ce = ext?.childrenExtra?.[idx];
    familyRows.push({
      relation: `บุตรคนที่ ${idx + 1}`,
      heirOrder: "ลำดับ 1",
      name: c.fullName,
      isAlive: cAny.isAlive !== false,
      age: c.age ? `${c.age} ปี` : "-",
      education: c.educationLevel || "-",
      occupation: ce?.occupation || (c.isStudying ? "กำลังศึกษา" : "-"),
      income: Number(ce?.monthlyIncome || 0),
      contact: cAny.phone || "-",
    });
  });

  if (ext?.father) {
    const f = ext.father;
    familyRows.push({
      relation: "บิดา",
      heirOrder: "ลำดับ 2",
      name: `${f.title}${f.firstName} ${f.lastName}`.trim(),
      isAlive: f.isAlive,
      age: f.age ? `${f.age} ปี` : "-",
      education: f.educationLevel || "-",
      occupation: f.occupation || "-",
      income: Number(f.monthlyIncome || 0),
      contact: f.phone || "-",
    });
  }

  if (ext?.mother) {
    const m = ext.mother;
    familyRows.push({
      relation: "มารดา",
      heirOrder: "ลำดับ 2",
      name: `${m.title}${m.firstName} ${m.lastName}`.trim(),
      isAlive: m.isAlive,
      age: m.age ? `${m.age} ปี` : "-",
      education: m.educationLevel || "-",
      occupation: m.occupation || "-",
      income: Number(m.monthlyIncome || 0),
      contact: m.phone || "-",
    });
  }

  (ext?.siblings || []).forEach((s) => {
    familyRows.push({
      relation: RELATION_LABELS[s.relation]?.label || "พี่น้อง",
      heirOrder: "ลำดับ 3",
      name: `${s.title}${s.firstName} ${s.lastName}`.trim(),
      isAlive: s.isAlive,
      age: s.age ? `${s.age} ปี` : "-",
      education: s.educationLevel || "-",
      occupation: s.occupation || "-",
      income: Number(s.monthlyIncome || 0),
      contact: s.phone || "-",
    });
  });

  const totalHouseholdIncome = familyRows.reduce(
    (sum, r) => sum + (r.isAlive ? r.income : 0),
    0
  );

  const attachedDocsCount = HEIR_INTENT_DOC_DEFINITIONS.filter((def) =>
    p.intentDocuments?.some((d) => d.intentDocType === def.type)
  ).length;

  const printDateThai = formatThaiDateShort(new Date());

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-xs flex flex-col"
      onClick={onClose}
    >
      {/* Dedicated Print CSS */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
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
          #commander-summary-a4-print,
          #commander-summary-a4-print * {
            visibility: visible !important;
          }
          #commander-summary-a4-print {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 190mm !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
        }
      `}</style>

      {/* Top Action Toolbar */}
      <div
        className="no-print flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900 border-b border-slate-700 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5">
          <Badge className="bg-[#1877F2] text-white text-xs">ใบสรุปนำเสนอ ผบช. (A4)</Badge>
          <span className="text-sm font-bold">
            {p.rankAbbr} {p.firstName} {p.lastName} ({p.militaryId})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-slate-800 rounded-md px-1.5 py-0.5 border border-slate-700">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setScale((s) => Math.max(0.55, Number((s - 0.1).toFixed(2))))}
              className="h-6 w-6 p-0 text-slate-200 hover:bg-slate-700"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="text-[11px] font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setScale((s) => Math.min(1.1, Number((s + 0.1).toFixed(2))))}
              className="h-6 w-6 p-0 text-slate-200 hover:bg-slate-700"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              exportCommanderSummaryExcel(
                [p],
                `WeR-RTA_สรุปประวัติ_${p.militaryId}`
              )
            }
            className="h-8 text-xs gap-1.5 border-emerald-500 text-emerald-300 bg-emerald-950/40 hover:bg-emerald-900/60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            ส่งออก Excel (รายบุคคล)
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-8 text-xs gap-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold"
          >
            <Printer className="h-3.5 w-3.5" />
            สั่งพิมพ์ A4 นำเสนอ ผบช.
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0 text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Scrollable A4 Preview Stage */}
      <div
        className="flex-1 overflow-auto p-6 flex justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            width: `${Math.round(794 * scale)}px`,
            minHeight: `${Math.round(1123 * scale)}px`,
          }}
          className="relative shrink-0"
        >
          {/* Printable A4 Executive Briefing Sheet */}
          <div
            id="commander-summary-a4-print"
            style={{
              width: "210mm",
              minHeight: "297mm",
              padding: "14mm 15mm",
              fontFamily: "'TH Sarabun New', 'THSarabunNew', 'Sarabun', sans-serif",
              fontSize: "13pt",
              lineHeight: "1.45",
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
            className="bg-white text-black shadow-2xl border border-slate-300 box-border"
          >
            {/* Header Banner */}
            <div className="border-b-2 border-slate-800 pb-2 mb-3 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900" style={{ fontSize: "16pt" }}>
                  แบบสรุปข้อมูลกำลังพล ครอบครัว ทายาท และสภาพความเป็นอยู่ (นำเสนอ ผบช.)
                </div>
                <div className="text-slate-600" style={{ fontSize: "11.5pt" }}>
                  ระบบบริหารจัดการสิทธิและสวัสดิการกำลังพล กองทัพบก (WeR-RTA • ศปก.ทบ. / กพ.ทบ.)
                </div>
              </div>
              <div className="text-right text-slate-700" style={{ fontSize: "11pt" }}>
                <div className="font-bold">เลขประจำตัว: {p.militaryId}</div>
                <div>วันที่พิมพ์: {printDateThai}</div>
              </div>
            </div>

            {/* Section 1: Personnel Profile + Portrait */}
            <div className="mb-3">
              <div className="font-bold bg-slate-100 border-l-4 border-slate-800 px-2.5 py-0.5 mb-2" style={{ fontSize: "13.5pt" }}>
                1. ข้อมูลกำลังพลและภารกิจราชการสนาม
              </div>
              <div className="flex items-start gap-4">
                <div className="shrink-0">
                  {p.profilePhotoUrl ? (
                    <img
                      src={p.profilePhotoUrl}
                      alt={p.firstName}
                      className="w-[28mm] h-[34mm] object-cover border border-slate-400 rounded"
                    />
                  ) : (
                    <div className="w-[28mm] h-[34mm] border border-dashed border-slate-400 rounded flex flex-col items-center justify-center text-slate-400 bg-slate-50">
                      <User className="h-7 w-7" />
                      <span style={{ fontSize: "10pt" }}>ไม่มีรูปถ่าย</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 grid grid-cols-3 gap-x-3 gap-y-1" style={{ fontSize: "12pt" }}>
                  <div>
                    <span className="text-slate-500">ยศ-ชื่อ-สกุล: </span>
                    <span className="font-bold">{p.rankAbbr} {p.firstName} {p.lastName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">เลขบัตร ปชช.: </span>
                    <span className="font-semibold">{p.citizenId || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">วันเกิด / อายุ: </span>
                    <span>{formatThaiDateShort(p.dateOfBirth)} ({p.age || "-"} ปี)</span>
                  </div>
                  <div>
                    <span className="text-slate-500">หน่วยปกติ: </span>
                    <span className="font-semibold">{p.normalUnit || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ตำแหน่งปกติ: </span>
                    <span>{p.abbreviatedPosition || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">โทรศัพท์: </span>
                    <span>{p.phone || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">หน่วยสนาม: </span>
                    <span className="font-semibold">{p.fieldUnit || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ตำแหน่งสนาม: </span>
                    <span>{p.fieldPosition || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">คำสั่ง ศปก.ทบ.: </span>
                    <span>{p.fieldDutyOrderNo || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ชั้น/ขั้นเงินเดือน: </span>
                    <span>{p.salaryLevel} ขั้น {p.salaryStep}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">เงินเดือน: </span>
                    <span className="font-bold">{Number(p.salary || 0).toLocaleString("th-TH")} บาท</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ค่าตอบแทน/เงินเพิ่ม: </span>
                    <span>{(Number(p.compensationAmount || 0) + Number(p.additionalPay || 0)).toLocaleString("th-TH")} บาท</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Extended Family Tree Table */}
            <div className="mb-3">
              <div className="flex items-center justify-between bg-slate-100 border-l-4 border-slate-800 px-2.5 py-0.5 mb-1.5">
                <span className="font-bold" style={{ fontSize: "13.5pt" }}>
                  2. ข้อมูลครอบครัวและสาแหรกครอบครัว ({familyRows.length} คน)
                </span>
                <span className="font-bold text-emerald-800" style={{ fontSize: "11.5pt" }}>
                  รายได้รวมครัวเรือน: {totalHouseholdIncome.toLocaleString("th-TH")} บาท/เดือน
                </span>
              </div>
              {familyRows.length === 0 ? (
                <div className="text-slate-500 italic px-2 py-1" style={{ fontSize: "11.5pt" }}>
                  ยังไม่มีข้อมูลครอบครัวในระบบ
                </div>
              ) : (
                <table className="w-full border-collapse border border-slate-400" style={{ fontSize: "11pt" }}>
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">ความสัมพันธ์</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">ชื่อ-นามสกุล</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-center">สถานะ</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-center">อายุ</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">การศึกษา</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">อาชีพ</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-right">รายได้/เดือน</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">ติดต่อ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {familyRows.map((r, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-1.5 py-0.5 font-semibold whitespace-nowrap">{r.relation}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{r.name}</td>
                        <td className={`border border-slate-400 px-1.5 py-0.5 text-center font-semibold ${r.isAlive ? "text-emerald-700" : "text-rose-700"}`}>
                          {r.isAlive ? "มีชีวิต" : "เสียชีวิต"}
                        </td>
                        <td className="border border-slate-400 px-1.5 py-0.5 text-center whitespace-nowrap">{r.age}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{r.education}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{r.occupation}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap">
                          {r.income > 0 ? r.income.toLocaleString("th-TH") : "-"}
                        </td>
                        <td className="border border-slate-400 px-1.5 py-0.5 whitespace-nowrap">{r.contact}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Section 3: Heirs & 7 Intent Documents */}
            <div className="mb-3">
              <div className="flex items-center justify-between bg-slate-100 border-l-4 border-slate-800 px-2.5 py-0.5 mb-1.5">
                <span className="font-bold" style={{ fontSize: "13.5pt" }}>
                  3. ข้อมูลทายาทผู้รับสิทธิ ({p.heirs?.length || 0} คน) &amp; หนังสือแสดงเจตนา
                </span>
                <span className="font-bold" style={{ fontSize: "11.5pt" }}>
                  แนบแล้ว {attachedDocsCount}/{HEIR_INTENT_DOC_DEFINITIONS.length} ฉบับ (ยังไม่แนบ {HEIR_INTENT_DOC_DEFINITIONS.length - attachedDocsCount} ฉบับ)
                </span>
              </div>

              {(p.heirs?.length || 0) > 0 ? (
                <table className="w-full border-collapse border border-slate-400 mb-2" style={{ fontSize: "11pt" }}>
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-1.5 py-0.5 text-center w-10">ลำดับ</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">ชื่อ-นามสกุล ทายาท</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">ความสัมพันธ์</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-left">เลขบัตร ปชช.</th>
                      <th className="border border-slate-400 px-1.5 py-0.5 text-right w-24">สัดส่วน (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.heirs!.map((h, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-400 px-1.5 py-0.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5 font-semibold">{h.fullName}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">
                          {HEIR_REL_THAI[h.relationship] || h.relationship}
                        </td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{h.nationalId || "-"}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5 text-right font-bold">
                          {Number(h.allocationPercentage || 0).toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="text-slate-500 italic px-2 py-1 mb-1.5" style={{ fontSize: "11.5pt" }}>
                  ยังไม่มีข้อมูลทายาทผู้รับสิทธิ
                </div>
              )}

              {/* 7 Intent Docs Checklist Grid */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 border border-slate-300 rounded p-2" style={{ fontSize: "10.5pt" }}>
                {HEIR_INTENT_DOC_DEFINITIONS.map((def) => {
                  const hasDoc = p.intentDocuments?.some((d) => d.intentDocType === def.type);
                  return (
                    <div key={def.type} className="flex items-center justify-between gap-1">
                      <span className="truncate">{def.order}. {def.shortTitle}</span>
                      <span className={`font-bold shrink-0 ${hasDoc ? "text-emerald-700" : "text-rose-700"}`}>
                        {hasDoc ? "✓ แนบแล้ว" : "✕ ยังไม่แนบ"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 4: Housing Condition & up to 4 House Photos */}
            <div>
              <div className="flex items-center justify-between bg-slate-100 border-l-4 border-slate-800 px-2.5 py-0.5 mb-1.5">
                <span className="font-bold" style={{ fontSize: "13.5pt" }}>
                  4. สภาพบ้านพักอาศัย &amp; ภาพถ่ายสภาพบ้านพัก ({housePhotos.length} / 4 รูป)
                </span>
                <span className="font-semibold" style={{ fontSize: "11.5pt" }}>
                  {ext?.housingStatus ? HOUSING_STATUS_LABELS[ext.housingStatus] : "ยังไม่ระบุสถานภาพบ้านพัก"}
                </span>
              </div>

              {ext?.housingConditionNote && (
                <div className="mb-2 px-1" style={{ fontSize: "11.5pt" }}>
                  <span className="font-bold">หมายเหตุสภาพบ้านพัก: </span>
                  <span>{ext.housingConditionNote}</span>
                </div>
              )}

              {housePhotos.length > 0 ? (
                <div className={housePhotos.length === 4 ? "grid grid-cols-2 gap-2.5" : "grid grid-cols-3 gap-2.5"}>
                  {housePhotos.map((photo, idx) => (
                    <div key={photo.id || idx} className="border border-slate-300 rounded overflow-hidden">
                      <img
                        src={photo.url}
                        alt={photo.caption}
                        className="w-full h-[36mm] object-cover bg-slate-100"
                      />
                      <div className="text-center px-1.5 py-0.5 bg-slate-50 border-t border-slate-200 truncate" style={{ fontSize: "10pt" }}>
                        รูปที่ {idx + 1}: {photo.caption || "สภาพบ้านพัก"}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-slate-300 rounded p-4 flex items-center justify-center gap-2 text-slate-400" style={{ fontSize: "11.5pt" }}>
                  <Home className="h-4 w-4" />
                  <span>ยังไม่มีภาพถ่ายสภาพบ้านพัก (สามารถแนบได้สูงสุด 4 รูปในเมนู ข้อมูลครอบครัว)</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useRef, useState } from "react";
import { Printer, Type, Check, FileText, X } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import {
  MISSION_META,
  type RtaBenefitLineItem,
  type RtaLossCase,
  type RtaMissionBenefitResult,
  type RtaMissionType,
  type RtaPersonnelGroup,
} from "@/core/use-cases/estimation/RtaMissionBenefitMatrix";

export interface BenefitEstimatePrintModalProps {
  open: boolean;
  onClose: () => void;
  missionType: RtaMissionType;
  personnelGroup: RtaPersonnelGroup;
  lossCase: RtaLossCase;
  rankLabel: string;
  unitLabel: string;
  salary: number;
  salaryLevel?: string;
  salaryStep?: number;
  compensationStep?: number;
  compensationAmount?: number;
  normalYears: number;
  multiplierYears: number;
  appointmentDate?: string;
  childrenCount: number;
  result: RtaMissionBenefitResult;
}

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

function toThaiDigits(val: string | number | null | undefined, enabled: boolean): string {
  const s = String(val ?? "");
  if (!enabled) return s;
  return s.replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] ?? d);
}

function formatMoney(amount: number, useThaiNum: boolean, decimals = 0): string {
  const formatted = amount.toLocaleString("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return toThaiDigits(formatted, useThaiNum);
}

function formatThaiShortDate(iso?: string, useThaiNum = true): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return toThaiDigits(iso, useThaiNum);
  return toThaiDigits(
    `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()] || ""} ${d.getFullYear() + 543}`,
    useThaiNum
  );
}

const PERSONNEL_GROUP_FULL: Record<RtaPersonnelGroup, string> = {
  OFFICER: "นายทหารสัญญาบัตร",
  NCO: "นายทหารประทวน",
  ENLISTED: "ทหารกองประจำการ",
  RANGER: "อาสาสมัครทหารพราน",
};

const LOSS_CASE_LABEL: Record<RtaLossCase, string> = {
  DEATH: "เสียชีวิต",
  DISABILITY: "พิการทุพพลภาพ",
  INJURY: "บาดเจ็บ",
};

export function BenefitEstimatePrintModal({
  open,
  onClose,
  missionType,
  personnelGroup,
  lossCase,
  rankLabel,
  unitLabel,
  salary,
  salaryLevel,
  salaryStep,
  compensationStep,
  compensationAmount,
  normalYears,
  multiplierYears,
  appointmentDate,
  childrenCount,
  result,
}: BenefitEstimatePrintModalProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [fontSizePt, setFontSizePt] = useState<11 | 12 | 13>(12);
  const [useThaiNum, setUseThaiNum] = useState(true);

  // Optional editable header fields for clean printing from the quick simulator
  const [fullName, setFullName] = useState("");
  const [fieldUnit, setFieldUnit] = useState(unitLabel);
  const [incidentDateStr, setIncidentDateStr] = useState("");
  const [promotionSteps, setPromotionSteps] = useState(
    missionType === "ROUTINE_SERVICE" || lossCase === "INJURY" ? "ไม่ปูน" : "ตามพฤติกรรม"
  );
  const [summaryBehavior, setSummaryBehavior] = useState("");

  if (!open) return null;

  const n = (val: string | number | null | undefined) => toThaiDigits(val, useThaiNum);

  const inArmyItems: RtaBenefitLineItem[] = result.lumpSumItems.filter((i) => i.agency === "ทบ.");
  const outsideArmyItems: RtaBenefitLineItem[] = result.lumpSumItems.filter((i) => i.agency !== "ทบ.");
  const totalInArmy = inArmyItems.reduce((s, i) => s + i.amount, 0);
  const totalOutsideArmy = outsideArmyItems.reduce((s, i) => s + i.amount, 0);
  const grandTotalLumpSum = totalInArmy + totalOutsideArmy;

  const maxRows = Math.max(inArmyItems.length, outsideArmyItems.length, 1);

  const totalServiceYearsFloat = Math.max(0, (normalYears || 0) + (multiplierYears || 0));
  const totalWholeYears = Math.floor(totalServiceYearsFloat);
  const totalRemainMonths = Math.round((totalServiceYearsFloat - totalWholeYears) * 12);

  const normWholeYears = Math.floor(Math.max(0, normalYears || 0));
  const normRemainMonths = Math.round((Math.max(0, normalYears || 0) - normWholeYears) * 12);

  const multWholeYears = Math.floor(Math.max(0, multiplierYears || 0));
  const multRemainMonths = Math.round((Math.max(0, multiplierYears || 0) - multWholeYears) * 12);

  const hasSuccession = result.nonMonetaryItems.some((i) => i.id === "nm-heir-succession");
  const isSouthern = missionType === "SOUTHERN_BORDER";

  const handlePrint = () => {
    const html = printRef.current?.innerHTML;
    if (!html) return;

    const win = window.open("", "_blank", "width=950,height=1150");
    if (!win) {
      window.print();
      return;
    }

    win.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>แบบประมาณการสิทธิกำลังพล (${LOSS_CASE_LABEL[lossCase]})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,600;0,700;1,400&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 1.0cm 1.2cm 1.0cm 1.4cm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: "TH Sarabun New", "TH SarabunPSK", "Sarabun", sans-serif;
    }
    .est-a4-sheet {
      width: 100% !important;
      min-height: 274mm !important;
      max-height: 276mm !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      overflow: hidden !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
  </style>
</head>
<body>
  ${html}
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.focus();
        window.print();
      }, 450);
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  const shadedCell: React.CSSProperties = {
    backgroundColor: "#e2e8f0",
    padding: "1px 6px",
    fontWeight: 600,
    minWidth: "40px",
    display: "inline-block",
    textAlign: "center",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-300">
        {/* Top Modal Header */}
        <div className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-amber-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">
                พรีวิวใบประมาณการสิทธิและสวัสดิการกำลังพล (A4)
              </h3>
              <p className="text-[11px] text-blue-100">
                ภารกิจ: {MISSION_META[missionType].label} • {PERSONNEL_GROUP_FULL[personnelGroup]} • กรณี{LOSS_CASE_LABEL[lossCase]}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Font size */}
            <div className="flex items-center gap-0.5 bg-white/15 rounded-md p-0.5">
              <Type className="h-3.5 w-3.5 text-blue-100 ml-1" />
              {([11, 12, 13] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setFontSizePt(pt)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    fontSizePt === pt ? "bg-white text-[#0f4c5c]" : "text-white hover:bg-white/15"
                  }`}
                >
                  {pt}pt
                </button>
              ))}
            </div>

            {/* Thai digits */}
            <button
              type="button"
              onClick={() => setUseThaiNum((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold ${
                useThaiNum
                  ? "bg-white text-[#0f4c5c] border-white"
                  : "bg-white/10 text-white border-white/30"
              }`}
            >
              {useThaiNum && <Check className="h-3 w-3" />}
              เลขไทย (๑๒๓)
            </button>

            <Button
              type="button"
              size="sm"
              onClick={handlePrint}
              className="h-8 text-xs bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold"
            >
              <Printer className="h-3.5 w-3.5 mr-1.5" />
              พิมพ์ A4
            </Button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-white/20 text-white"
              title="ปิดหน้าต่าง"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Optional Quick-Fill Bar */}
        <div className="bg-white border-b border-slate-200 px-4 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
          <div className="sm:col-span-3">
            <label className="text-[10px] font-semibold text-slate-500">ยศ ชื่อ-สกุล (พิมพ์เพิ่มก่อนพิมพ์)</label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={`${rankLabel} ...`}
              className="h-7 text-xs mt-0.5"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="text-[10px] font-semibold text-slate-500">สังกัดในสนาม</label>
            <Input
              value={fieldUnit}
              onChange={(e) => setFieldUnit(e.target.value)}
              placeholder="เช่น ฉก.นราธิวาส"
              className="h-7 text-xs mt-0.5"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[10px] font-semibold text-slate-500">วันที่เกิดเหตุ</label>
            <Input
              type="date"
              value={incidentDateStr}
              onChange={(e) => setIncidentDateStr(e.target.value)}
              className="h-7 text-xs mt-0.5"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="text-[10px] font-semibold text-slate-500">พฤติกรรมโดยสรุป</label>
            <Input
              value={summaryBehavior}
              onChange={(e) => setSummaryBehavior(e.target.value)}
              placeholder="ระบุเหตุการณ์ย่อสำหรับแสดงในใบประมาณการ..."
              className="h-7 text-xs mt-0.5"
            />
          </div>
        </div>

        {/* A4 Live Preview Viewport */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-200">
          <div ref={printRef} className="flex justify-center">
            <div
              className="est-a4-sheet bg-white text-black shadow-xl border border-slate-300"
              style={{
                width: "210mm",
                minHeight: "297mm",
                padding: "12mm 14mm 12mm 16mm",
                fontFamily: '"TH Sarabun New", "TH SarabunPSK", "Sarabun", sans-serif',
                fontSize: `${fontSizePt}pt`,
                lineHeight: 1.38,
                color: "#000000",
              }}
            >
              {/* Title */}
              <div
                style={{
                  textAlign: "center",
                  fontWeight: 700,
                  fontSize: `${fontSizePt + 2}pt`,
                  marginBottom: "8px",
                }}
              >
                แบบประมาณการสิทธิกำลังพลกรณี{LOSS_CASE_LABEL[lossCase]}จากการปฏิบัติหน้าที่ของ{" "}
                {PERSONNEL_GROUP_FULL[personnelGroup]}
              </div>
              <div
                style={{
                  textAlign: "center",
                  fontSize: `${fontSizePt - 1}pt`,
                  color: "#334155",
                  marginBottom: "8px",
                }}
              >
                ประเภทภารกิจ: <strong>{MISSION_META[missionType].shortLabel}</strong>{" "}
                (อ้างอิงตารางสรุปสิทธิกำลังพลภายใน กห. : ทบ. / ทท. / กห.)
              </div>

              {/* Profile Grid matching official shaded layout */}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "8px" }}>
                {/* Row 1: ยศ ชื่อ สกุล | สังกัดปกติ | สังกัดในสนาม */}
                <div style={{ display: "grid", gridTemplateColumns: "auto 1.5fr auto 1fr auto 1fr", gap: "6px", alignItems: "center" }}>
                  <span style={{ fontWeight: 700 }}>ยศ ชื่อ สกุล</span>
                  <span style={{ ...shadedCell, textAlign: "left", padding: "2px 8px" }}>
                    {fullName.trim() || `${rankLabel} ................................`}
                  </span>
                  <span style={{ fontWeight: 700 }}>สังกัดปกติ</span>
                  <span style={shadedCell}>{unitLabel || "-"}</span>
                  <span style={{ fontWeight: 700 }}>สังกัดในสนาม</span>
                  <span style={shadedCell}>{fieldUnit || "-"}</span>
                </div>

                {/* Row 2: รับเงินเดือน (ระดับ / ชั้น / จำนวนเงิน / เยียวยา ตามคำสั่ง กห.160/2560) */}
                <div style={{ display: "grid", gridTemplateColumns: "auto auto 0.6fr auto 0.5fr auto 0.8fr auto auto 0.5fr", gap: "5px", alignItems: "center" }}>
                  <span style={{ fontWeight: 700 }}>รับเงินเดือน</span>
                  <span>ระดับ</span>
                  <span style={shadedCell}>{salaryLevel || "-"}</span>
                  <span>ชั้น</span>
                  <span style={shadedCell}>{salaryStep ? n(salaryStep) : "-"}</span>
                  <span>จำนวนเงิน</span>
                  <span style={shadedCell}>{formatMoney(salary, useThaiNum)}</span>
                  <span>บาท</span>
                  <span>เยียวยา</span>
                  <span style={shadedCell}>
                    {compensationStep && compensationStep > 0 ? n(compensationStep) : "0"}
                  </span>
                </div>
                {compensationAmount && compensationAmount > 0 ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: `${fontSizePt - 0.5}pt`, color: "#1e3a8a" }}>
                    <span style={{ fontWeight: 700 }}>เงินเยียวยา (กห.ที่ ๑๖๐/๒๕๖๐):</span>
                    <span style={shadedCell}>{formatMoney(compensationAmount, useThaiNum)}</span>
                    <span>บาท/เดือน</span>
                  </div>
                ) : null}

                {/* Row 3: วันบรรจุ / วันที่เกิดเหตุ */}
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto 1fr", gap: "6px", alignItems: "center" }}>
                  <span style={{ fontWeight: 700 }}>วัน เดือน ปี บรรจุ</span>
                  <span style={shadedCell}>
                    {appointmentDate ? formatThaiShortDate(appointmentDate, useThaiNum) : "-"}
                  </span>
                  <span style={{ fontWeight: 700 }}>
                    {lossCase === "DEATH" ? "วันที่เสียชีวิต" : "วันที่เกิดเหตุ"}
                  </span>
                  <span style={shadedCell}>
                    {incidentDateStr ? formatThaiShortDate(incidentDateStr, useThaiNum) : "-"}
                  </span>
                </div>

                {/* Row 4: เวลาราชการปกติ */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, minWidth: "95px" }}>เวลาราชการปกติ</span>
                  <span style={shadedCell}>{n(normWholeYears)}</span><span>ปี</span>
                  <span style={shadedCell}>{n(normRemainMonths)}</span><span>เดือน</span>
                  <span style={shadedCell}>{n(0)}</span><span>วัน</span>
                </div>

                {/* Row 5: วันทวีคูณ */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, minWidth: "95px" }}>วันทวีคูณ</span>
                  <span style={shadedCell}>{n(multWholeYears)}</span><span>ปี</span>
                  <span style={shadedCell}>{n(multRemainMonths)}</span><span>เดือน</span>
                  <span style={shadedCell}>{n(0)}</span><span>วัน</span>
                </div>

                {/* Row 6: รวมเวลาราชการ */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, minWidth: "95px" }}>รวมเวลาราชการ</span>
                  <span style={shadedCell}>{n(totalWholeYears)}</span><span>ปี</span>
                  <span style={shadedCell}>{n(totalRemainMonths)}</span><span>เดือน</span>
                  <span style={shadedCell}>{n(0)}</span><span>วัน</span>
                </div>

                {/* Row 7: พฤติกรรมโดยสรุป */}
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "2px" }}>
                  <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>พฤติกรรมโดยสรุป :</span>
                  <span
                    style={{
                      flex: 1,
                      borderBottom: "1px dotted #64748b",
                      minHeight: "18px",
                    }}
                  >
                    {summaryBehavior.trim() ||
                      `กำลังพลปฏิบัติภารกิจ${MISSION_META[missionType].shortLabel} กรณี${LOSS_CASE_LABEL[lossCase]}จากการปฏิบัติหน้าที่`}
                  </span>
                </div>
              </div>

              {/* การปูนบำเหน็จพิเศษ */}
              <div
                style={{
                  textAlign: "center",
                  fontWeight: 700,
                  margin: "6px 0 4px",
                  borderTop: "1px solid #cbd5e1",
                  paddingTop: "4px",
                }}
              >
                การปูนบำเหน็จพิเศษ และ พ.ส.ร.
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                <span style={{ fontWeight: 700 }}>ปูนบำเหน็จพิเศษ</span>
                <span style={shadedCell}>{promotionSteps}</span>
                <span style={{ color: "#334155" }}>{result.promotionNote}</span>
              </div>

              {/* ประมาณการรายการสิทธิกำลังพล — 2-column Table (ทบ. | นอก ทบ.) */}
              <div style={{ textAlign: "center", fontWeight: 700, fontSize: `${fontSizePt + 0.5}pt`, marginBottom: "3px" }}>
                ประมาณการรายการสิทธิกำลังพล
              </div>
              <div style={{ fontWeight: 700, marginBottom: "3px" }}>การช่วยเหลือจ่ายครั้งเดียว</div>

              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  border: "1.5px solid #000",
                  fontSize: `${fontSizePt - 0.5}pt`,
                  marginBottom: "8px",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#f8fafc" }}>
                    <th
                      style={{
                        border: "1px solid #000",
                        padding: "3px 6px",
                        width: "50%",
                        textAlign: "center",
                        fontWeight: 700,
                      }}
                    >
                      ทบ.
                    </th>
                    <th
                      style={{
                        border: "1px solid #000",
                        padding: "3px 6px",
                        width: "50%",
                        textAlign: "center",
                        fontWeight: 700,
                      }}
                    >
                      นอก ทบ. (ทท. / กห.)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: maxRows }).map((_, idx) => {
                    const left = inArmyItems[idx];
                    const right = outsideArmyItems[idx];
                    return (
                      <tr key={idx}>
                        <td
                          style={{
                            borderLeft: "1px solid #000",
                            borderRight: "1px solid #000",
                            padding: "2px 8px",
                            verticalAlign: "top",
                          }}
                        >
                          {left ? (
                            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                              <span>
                                {n(idx + 1)}. {left.name}
                              </span>
                              <span style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                                {formatMoney(left.amount, useThaiNum)}&nbsp;&nbsp;บาท
                              </span>
                            </div>
                          ) : (
                            <span>&nbsp;</span>
                          )}
                        </td>
                        <td
                          style={{
                            borderRight: "1px solid #000",
                            padding: "2px 8px",
                            verticalAlign: "top",
                          }}
                        >
                          {right ? (
                            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                              <span>
                                {n(idx + 1)}. {right.name} ({right.agency})
                              </span>
                              <span style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                                {formatMoney(right.amount, useThaiNum)}&nbsp;&nbsp;บาท
                              </span>
                            </div>
                          ) : (
                            <span>&nbsp;</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Padding empty row for crisp official visual balance */}
                  <tr style={{ height: "18px" }}>
                    <td style={{ borderLeft: "1px solid #000", borderRight: "1px solid #000" }} />
                    <td style={{ borderRight: "1px solid #000" }} />
                  </tr>

                  {/* Subtotals row */}
                  <tr style={{ borderTop: "1px solid #000", backgroundColor: "#f8fafc" }}>
                    <td style={{ border: "1px solid #000", padding: "3px 8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                        <span>รวม (ทบ.)</span>
                        <span>{formatMoney(totalInArmy, useThaiNum, 2)}&nbsp;&nbsp;บาท</span>
                      </div>
                    </td>
                    <td style={{ border: "1px solid #000", padding: "3px 8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                        <span>รวม (นอก ทบ.)</span>
                        <span>{formatMoney(totalOutsideArmy, useThaiNum, 2)}&nbsp;&nbsp;บาท</span>
                      </div>
                    </td>
                  </tr>

                  {/* Grand Total Row */}
                  <tr style={{ backgroundColor: "#e2e8f0" }}>
                    <td colSpan={2} style={{ border: "1px solid #000", padding: "4px 8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: `${fontSizePt + 0.5}pt` }}>
                        <span>รวมทั้งสิ้น (การช่วยเหลือจ่ายครั้งเดียว)</span>
                        <span>{formatMoney(grandTotalLumpSum, useThaiNum, 2)}&nbsp;&nbsp;บาท</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* การช่วยเหลือจ่ายรายเดือน */}
              <div style={{ fontWeight: 700, marginBottom: "2px" }}>การช่วยเหลือจ่ายรายเดือน</div>
              <div style={{ paddingLeft: "12px", marginBottom: "6px", fontSize: `${fontSizePt - 0.5}pt` }}>
                {result.monthlyItems.length === 0 ? (
                  <div>- ไม่มีรายการช่วยเหลือรายเดือนตามตารางสิทธิในกรณีนี้</div>
                ) : (
                  result.monthlyItems.map((m) => (
                    <div key={m.id} style={{ display: "flex", justifyContent: "space-between", maxWidth: "85%" }}>
                      <span>
                        • {m.name} <span style={{ color: "#475569" }}>({m.note})</span>
                      </span>
                      <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                        {formatMoney(m.amount, useThaiNum)} บาท/เดือน
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* การบรรจุทายาททดแทน & สิทธิมิใช่ตัวเงิน */}
              <div style={{ marginBottom: "4px", fontSize: `${fontSizePt - 0.5}pt` }}>
                <span style={{ fontWeight: 700 }}>การบรรจุทายาททดแทน : </span>
                <span>
                  {hasSuccession
                    ? "มีสิทธิได้รับการบรรจุทายาททดแทน (๑ : ๑)"
                    : "ไม่มีสิทธิในกรณีนี้"}
                </span>
              </div>

              <div style={{ marginBottom: "4px", fontSize: `${fontSizePt - 0.5}pt` }}>
                <span style={{ fontWeight: 700 }}>การช่วยเหลือด้านที่พักอาศัย / รักษาพยาบาลทายาท : </span>
                <span>
                  {missionType !== "ROUTINE_SERVICE" && lossCase !== "INJURY"
                    ? "บ้านพักหน่วย • สิทธิรักษาพยาบาล บิดา มารดา คู่สมรส บุตร"
                    : "-"}
                </span>
              </div>

              {/* ทุนการศึกษา */}
              <div style={{ marginBottom: "3px", fontSize: `${fontSizePt - 0.5}pt` }}>
                <span style={{ fontWeight: 700 }}>ทุนการศึกษาบุตรของ ทบ. : </span>
                <span>
                  {missionType !== "ROUTINE_SERVICE" && lossCase !== "INJURY"
                    ? `อนุบาล-ม.ต้น ๖,๐๐๐/ปี  ม.ปลาย/ปวช./ปวส./ปวท. ๙,๐๐๐/ปี  ป.ตรี ๑๕,๐๐๐/ปี (ไม่เกิน ๓ ราย${
                        childrenCount > 0 ? ` • บุตรที่ระบุ ${n(Math.min(3, childrenCount))} ราย` : ""
                      })`
                    : "-"}
                </span>
              </div>

              {isSouthern && (
                <div style={{ marginBottom: "3px", fontSize: `${fontSizePt - 0.5}pt` }}>
                  <span style={{ fontWeight: 700 }}>ทุนการศึกษา จชต. (ทท.) : </span>
                  <span>
                    {lossCase !== "INJURY"
                      ? "อนุบาล-ม.ต้น ๗,๕๐๐/ปี  ประถม ๑๒,๕๐๐/ปี  มัธยม ๑๘,๕๐๐/ปี  อุดมศึกษา ๒๕,๐๐๐/ปี"
                      : "-"}
                  </span>
                </div>
              )}

              {/* Footer Disclaimer */}
              <div
                style={{
                  marginTop: "14px",
                  paddingTop: "6px",
                  borderTop: "1px dashed #94a3b8",
                  fontSize: `${Math.max(9.5, fontSizePt - 2)}pt`,
                  color: "#475569",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>
                  หมายเหตุ: เอกสารนี้เป็นการประมาณการสิทธิเบื้องต้นตามตารางสิทธิ กห./ทบ./ทท. (ระบบ WeR-RTA)
                </span>
                <span>
                  พิมพ์เมื่อ {formatThaiShortDate(new Date().toISOString(), useThaiNum)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

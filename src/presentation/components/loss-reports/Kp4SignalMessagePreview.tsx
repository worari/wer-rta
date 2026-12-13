"use client";

import React, { useRef, useState } from "react";
import { Printer, FileText, Type, Copy, Check, FileDown } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { exportKp4ToDocx, shouldSplitKp4IntoTwoPages } from "@/presentation/lib/kp4-docx-export";
import type {
  IncidentCasualty,
  LossReportDispatchMeta,
} from "@/infrastructure/database/repositories/LossIncidentReportRepository";

export interface Kp4ReportData {
  id?: string;
  incidentDate?: string;
  incidentTime?: string;
  mgrsCoordinate?: string;
  village?: string | null;
  houseNo?: string | null;
  road?: string | null;
  subdistrict?: string | null;
  district?: string | null;
  province?: string | null;
  eventSummary?: string;
  behaviorSummary?: string | null;
  engagementBehavior?: string;
  enemyAction?: "ENEMY" | "NO_ENEMY" | string;
  casualties: IncidentCasualty[];
}

interface Kp4SignalMessagePreviewProps {
  report: Kp4ReportData;
  dispatchMeta: LossReportDispatchMeta;
  onSaveDraft?: () => void;
  saving?: boolean;
  compactToolbar?: boolean;
}

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

function toThaiDigits(input: string | number | null | undefined, enabled = true): string {
  const s = String(input ?? "");
  if (!enabled) return s;
  return s.replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] ?? d);
}

function formatThaiShortDate(value?: string, useThaiNum = true): string {
  if (!value) return "........";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return toThaiDigits(value, useThaiNum);
  const day = d.getDate();
  const month = THAI_MONTHS_SHORT[d.getMonth()] || "";
  const yearBE = d.getFullYear() + 543;
  return toThaiDigits(`${day} ${month} ${yearBE}`, useThaiNum);
}

function formatMilitaryDTG(dateStr?: string, timeStr?: string, useThaiNum = true): string {
  if (!dateStr) return "....................";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return toThaiDigits(`${timeStr || ""} ${dateStr}`, useThaiNum);
  const day = String(d.getDate()).padStart(2, "0");
  const hhmm = (timeStr || "00:00").replace(":", "").slice(0, 4).padEnd(4, "0");
  const month = THAI_MONTHS_SHORT[d.getMonth()] || "";
  const yearShort = String((d.getFullYear() + 543) % 100).padStart(2, "0");
  return toThaiDigits(`${day}${hhmm} ${month} ${yearShort}`, useThaiNum);
}

function cleanRefNumber(ref?: string): string {
  const raw = (ref || "").trim();
  if (!raw) return "";
  return raw.replace(/^ที่\s*กห\.?\s*/i, "").replace(/^กห\.?\s*/i, "").trim();
}

export function Kp4SignalMessagePreview({
  report,
  dispatchMeta,
  onSaveDraft,
  saving = false,
  compactToolbar = false,
}: Kp4SignalMessagePreviewProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [fontSizePt, setFontSizePt] = useState<12 | 14 | 16>(12);
  const [pageMode, setPageMode] = useState<"both" | "original" | "copy">("both");
  const [splitMode, setSplitMode] = useState<"auto" | "single" | "split">("auto");
  const [useThaiNum, setUseThaiNum] = useState(true);
  const [exportingDocx, setExportingDocx] = useState(false);

  const splitTwo = shouldSplitKp4IntoTwoPages(report, fontSizePt, splitMode);

  const handleExportDocx = async () => {
    setExportingDocx(true);
    try {
      await exportKp4ToDocx(report, dispatchMeta, {
        fontSizePt,
        pageMode,
        useThaiNum,
        splitMode,
      });
    } catch (err) {
      console.error("Failed to export KP4 DOCX:", err);
      alert("ไม่สามารถส่งออกไฟล์ Word (.docx) ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExportingDocx(false);
    }
  };

  const n = (val: string | number | null | undefined) => toThaiDigits(val, useThaiNum);

  const casualties = report.casualties || [];
  const totalCas = casualties.length;
  const deadC = casualties.filter((c) => c.lossType === "DECEASED").length;
  const injC = casualties.filter((c) => c.lossType === "INJURED").length;
  const disC = casualties.filter((c) => c.lossType === "DISABLED").length;

  const locParts = [
    report.houseNo ? `บ้านเลขที่ ${report.houseNo}` : "",
    report.village ? `บ.${report.village}` : "",
    report.road ? `ถ.${report.road}` : "",
    report.subdistrict ? `ต.${report.subdistrict}` : "",
    report.district ? `อ.${report.district}` : "",
    report.province ? `จ.${report.province}` : "",
  ].filter(Boolean);
  const loc = locParts.join(" ");

  const cleanEventSummary = (report.eventSummary || "")
    .replace(/^\[ฉบับร่าง\]\s*/i, "")
    .trim();
  const cleanBehaviorSummary = (report.behaviorSummary || "")
    .replace(/^\[DRAFT\]\s*/i, "")
    .trim();

  const dateThai = formatThaiShortDate(report.incidentDate, useThaiNum);
  const dtg = formatMilitaryDTG(report.incidentDate, report.incidentTime, useThaiNum);

  const isClassified =
    Boolean(dispatchMeta.classification) && dispatchMeta.classification !== "ไม่จัด";

  const kinds: Array<"original" | "copy"> =
    pageMode === "both"
      ? ["original", "copy"]
      : pageMode === "original"
      ? ["original"]
      : ["copy"];

  const pagesToRender: Array<{
    kind: "original" | "copy";
    contentPart: "all" | "part1" | "part2";
    pageNo: number;
    totalPages: number;
  }> = [];

  for (const kind of kinds) {
    if (splitTwo) {
      pagesToRender.push({ kind, contentPart: "part1", pageNo: 1, totalPages: 2 });
      pagesToRender.push({ kind, contentPart: "part2", pageNo: 2, totalPages: 2 });
    } else {
      pagesToRender.push({ kind, contentPart: "all", pageNo: 1, totalPages: 1 });
    }
  }

  const handlePrintA4 = () => {
    const content = printAreaRef.current?.innerHTML;
    if (!content) return;

    const printWin = window.open("", "_blank", "width=950,height=1150");
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>แบบฟอร์มรายงานการสูญเสีย กพ.๔ (แบบ สส.๖ ทบ.๔๖๓-๐๐๗)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,600;0,700;1,400&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 1.0cm 1.3cm 1.0cm 1.6cm;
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
    .kp4-a4-sheet {
      width: 100% !important;
      height: 276mm !important;
      min-height: 276mm !important;
      max-height: 276mm !important;
      padding: 0 !important;
      margin: 0 !important;
      box-shadow: none !important;
      border: none !important;
      overflow: hidden !important;
      page-break-after: always;
      break-after: page;
    }
    .kp4-a4-sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .kp4-footer-table {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
  </style>
</head>
<body>
  ${content}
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
    printWin.document.close();
  };

  const renderSheet = (
    kind: "original" | "copy",
    contentPart: "all" | "part1" | "part2",
    pageNo: number,
    totalPages: number
  ) => {
    const isCopy = kind === "copy";
    const isLastPageOfDoc = contentPart === "all" || contentPart === "part2";
    const refCleaned = cleanRefNumber(dispatchMeta.referenceNumber);
    const bodyFontSize = `${fontSizePt}pt`;
    const smallFontSize = `${Math.max(10, fontSizePt - 2)}pt`;
    const tinyFontSize = `${Math.max(8.5, fontSizePt - 3.5)}pt`;

    return (
      <div
        key={`${kind}-${contentPart}`}
        className="kp4-a4-sheet bg-white text-black shadow-lg border border-slate-300 mx-auto"
        style={{
          width: "210mm",
          height: "297mm",
          padding: "10mm 13mm 10mm 16mm",
          fontFamily: '"TH Sarabun New", "TH SarabunPSK", "Sarabun", sans-serif',
          fontSize: bodyFontSize,
          lineHeight: 1.32,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
          color: "#000000",
        }}
      >
        {/* TOP + MIDDLE CONTENT */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          {/* Top-most Copy Marker */}
          <div
            style={{
              textAlign: "center",
              fontSize: smallFontSize,
              minHeight: "16px",
              marginBottom: "2px",
            }}
          >
            {isCopy ? "- สำเนาคู่ฉบับ -" : ""}
          </div>

          {/* Official Form Header Row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1.2fr 1fr",
              alignItems: "start",
              marginBottom: "4px",
            }}
          >
            <div style={{ fontSize: smallFontSize, lineHeight: 1.3, paddingTop: "10px" }}>
              <div>แบบ สส.๖</div>
              <div>สำหรับเจ้าหน้าที่ศูนย์การสื่อสาร</div>
            </div>
            <div
              style={{
                textAlign: "center",
                fontWeight: 700,
                fontSize: `${fontSizePt + 5}pt`,
                letterSpacing: "0.02em",
                paddingTop: "2px",
              }}
            >
              กระดาษเขียนข่าว
            </div>
            <div
              style={{
                textAlign: "right",
                fontSize: smallFontSize,
                lineHeight: 1.35,
                paddingTop: "4px",
              }}
            >
              <div>ทบ.๔๖๓-๐๐๗</div>
              <div>
                ที่{" "}
                <span
                  style={{
                    display: "inline-block",
                    minWidth: "92px",
                    borderBottom: "1px dotted #000",
                    textAlign: "center",
                  }}
                >
                  {dispatchMeta.formNumber ? n(dispatchMeta.formNumber) : "\u00A0"}
                </span>
              </div>
            </div>
          </div>

          {/* Double Dashed Separator (Exact match to แบบ สส.๖ PDF) */}
          <div
            style={{
              borderTop: "1px dashed #000",
              borderBottom: "1px dashed #000",
              height: "3px",
              marginBottom: "1px",
            }}
          />

          {/* 4-Column Signal Precedence & DTG Header */}
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              tableLayout: "fixed",
              fontSize: smallFontSize,
              color: "#000",
            }}
          >
            <tbody>
              <tr>
                <td
                  style={{
                    width: "25%",
                    borderRight: "1px solid #000",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px 6px",
                    verticalAlign: "top",
                    height: "46px",
                  }}
                >
                  <div style={{ textAlign: "center" }}>ความเร่งด่วน – ผู้รับปฏิบัติ</div>
                  <div
                    style={{
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: `${fontSizePt + 2}pt`,
                      color: dispatchMeta.urgency === "ด่วนที่สุด" ? "#b91c1c" : "#000",
                      marginTop: "2px",
                    }}
                  >
                    {dispatchMeta.urgency || "ด่วนที่สุด"}
                  </div>
                </td>
                <td
                  style={{
                    width: "25%",
                    borderRight: "1px solid #000",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <div style={{ textAlign: "center" }}>ความเร่งด่วน – ผู้รับทราบ</div>
                  <div
                    style={{
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: `${fontSizePt + 1}pt`,
                      marginTop: "2px",
                    }}
                  >
                    {dispatchMeta.infoUrgency || "ด่วน"}
                  </div>
                </td>
                <td
                  style={{
                    width: "26%",
                    borderRight: "1px solid #000",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <div>หมู่ วัน - เวลา</div>
                  <div style={{ textAlign: "center", fontWeight: 600, marginTop: "2px" }}>
                    {dtg}
                  </div>
                </td>
                <td
                  style={{
                    width: "24%",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <div>คำแนะนำ</div>
                  <div style={{ marginTop: "2px" }}>{n(dispatchMeta.instructions || "")}</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Routing Header (จาก / ผู้รับปฏิบัติ / ผู้รับทราบ | หมู่/คำ / ประเภทเอกสาร / ที่ของผู้ให้ข่าว) */}
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              tableLayout: "fixed",
              fontSize: smallFontSize,
              color: "#000",
              marginBottom: "8px",
            }}
          >
            <tbody>
              {/* Row 1: จาก | หมู่/คำ */}
              <tr>
                <td
                  style={{
                    width: "76%",
                    borderRight: "1px solid #000",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <span style={{ fontWeight: 700, marginRight: "10px" }}>จาก</span>
                  <span>{n(dispatchMeta.fromUnit || "กพ.ทบ.")}</span>
                </td>
                <td
                  style={{
                    width: "24%",
                    borderBottom: "1px solid #000",
                    padding: "3px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <div>หมู่/คำ {dispatchMeta.wordGroupCount ? n(dispatchMeta.wordGroupCount) : ""}</div>
                </td>
              </tr>

              {/* Row 2: ผู้รับปฏิบัติ | ประเภทเอกสาร */}
              <tr>
                <td
                  style={{
                    borderRight: "1px solid #000",
                    padding: "4px 6px",
                    verticalAlign: "top",
                    minHeight: "46px",
                  }}
                >
                  <div style={{ display: "flex", gap: "8px" }}>
                    <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>ผู้รับปฏิบัติ</span>
                    <span>{n(dispatchMeta.toUnit || "ผบ.ศปก.ทบ.")}</span>
                  </div>
                </td>
                <td
                  style={{
                    borderBottom: "1px solid #000",
                    padding: "4px 6px",
                    verticalAlign: "top",
                    height: "48px",
                  }}
                >
                  <div>ประเภทเอกสาร</div>
                  <div
                    style={{
                      fontWeight: 700,
                      color: isClassified ? "#b91c1c" : "#000",
                      marginTop: "2px",
                    }}
                  >
                    {dispatchMeta.classification || "ลับมาก"}
                  </div>
                </td>
              </tr>

              {/* Row 3: ผู้รับทราบ | ที่ของผู้ให้ข่าว */}
              <tr>
                <td
                  style={{
                    borderRight: "1px solid #000",
                    padding: "4px 6px 8px",
                    verticalAlign: "top",
                    minHeight: "48px",
                  }}
                >
                  <div style={{ display: "flex", gap: "8px" }}>
                    <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>ผู้รับทราบ</span>
                    <span style={{ wordBreak: "break-word" }}>
                      {n(dispatchMeta.infoUnits || "-")}
                    </span>
                  </div>
                </td>
                <td
                  style={{
                    borderBottom: "1px solid #000",
                    padding: "4px 6px 6px",
                    verticalAlign: "top",
                  }}
                >
                  <div>ที่ของผู้ให้ข่าว</div>
                  <div style={{ marginTop: "2px" }}>
                    ที่ กห {refCleaned ? n(refCleaned) : "...................."}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* MESSAGE BODY (เนื้อหาข่าว กพ.๔) */}
          <div style={{ flex: 1, padding: "2px 4px", fontSize: bodyFontSize, overflow: "hidden" }}>
            <div
              style={{
                textAlign: "center",
                fontWeight: 700,
                fontSize: `${fontSizePt + 2}pt`,
                marginBottom: "4px",
              }}
            >
              {contentPart === "part2" ? "รายงานการสูญเสีย (กพ.๔) (ต่อ)" : "รายงานการสูญเสีย (กพ.๔)"}
            </div>

            {/* ข้อ ๑ และรายนามกำลังพล (แสดงหน้า ๑ เมื่อแบ่ง ๒ หน้า หรือแสดงทั้งหมดเมื่อ ๑ หน้า) */}
            {(contentPart === "all" || contentPart === "part1") && (
              <>
                <p style={{ margin: "0 0 4px", textIndent: "2.2em", textAlign: "justify" }}>
                  {n("1.")} เมื่อ {n(report.incidentTime || "....:....")} น. {dateThai}{" "}
                  {dispatchMeta.fromUnit ? `หน่วย ${n(dispatchMeta.fromUnit)} ` : ""}
                  {dispatchMeta.missionForce ? `จัดกำลัง ${n(dispatchMeta.missionForce)} ` : ""}
                  ปฏิบัติภารกิจ{report.engagementBehavior ? ` (${n(report.engagementBehavior)})` : ""}{" "}
                  บริเวณ {loc ? n(loc) : ".........................."}{" "}
                  {report.mgrsCoordinate && report.mgrsCoordinate !== "รอระบุพิกัด"
                    ? `พิกัด ${n(report.mgrsCoordinate)} `
                    : ""}
                  {report.enemyAction === "ENEMY"
                    ? "ถูกฝ่ายตรงข้าม / ข้าศึก ลอบโจมตี"
                    : "เกิดเหตุการณ์ขณะปฏิบัติหน้าที่ราชการ (มิใช่ข้าศึก)"}{" "}
                  ทำให้มีกำลังพลสูญเสียรวม {n(totalCas)} นาย
                  {deadC > 0 || injC > 0 || disC > 0 ? " (" : ""}
                  {[
                    deadC > 0 ? `เสียชีวิต ${n(deadC)} นาย` : "",
                    injC > 0 ? `บาดเจ็บ ${n(injC)} นาย` : "",
                    disC > 0 ? `พิการ ${n(disC)} นาย` : "",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  {deadC > 0 || injC > 0 || disC > 0 ? ")" : ""} ดังนี้
                </p>

                {/* รายนามกำลังพลสูญเสีย */}
                {casualties.length === 0 ? (
                  <div
                    style={{
                      paddingLeft: "2.2em",
                      fontStyle: "italic",
                      color: "#475569",
                      marginBottom: "4px",
                    }}
                  >
                    - อยู่ระหว่างรวบรวมรายนามกำลังพล -
                  </div>
                ) : (
                  casualties.map((c, idx) => {
                    const lossLabel =
                      c.lossType === "DECEASED"
                        ? "เสียชีวิต"
                        : c.lossType === "DISABLED"
                        ? "พิการทุพพลภาพ"
                        : "บาดเจ็บ";
                    return (
                      <div
                        key={c.id || idx}
                        style={{ paddingLeft: "2.2em", marginBottom: "3px" }}
                      >
                        <div>
                          <strong>
                            {n(`1.${idx + 1}`)} {c.rankAbbr} {c.fullName}
                          </strong>{" "}
                          เลขประจำตัวทหาร {n(c.militaryId || "-")}
                          {c.citizenId ? ` เลขประจำตัวประชาชน ${n(c.citizenId)}` : ""}
                          {c.bloodGroup ? ` หมู่โลหิต ${c.bloodGroup}` : ""}
                        </div>
                        <div style={{ paddingLeft: "1.4em" }}>
                          ตำแหน่งปกติ {n(c.normalPosition || c.unit || "-")}{" "}
                          สังกัด {n(c.normalUnit || c.unit || "-")}
                          {c.fieldPosition || c.fieldUnit
                            ? ` / ตำแหน่งในสนาม ${n(c.fieldPosition || "-")} หน่วย ${n(c.fieldUnit || "-")}`
                            : ""}
                        </div>
                        <div style={{ paddingLeft: "1.4em" }}>
                          <strong>{lossLabel}</strong>
                          {c.lossSeverity ? ` (${n(c.lossSeverity)})` : ""}
                          {c.injuryDetails ? ` ${n(c.injuryDetails)}` : ""}
                          {c.hospital
                            ? ` ปัจจุบันส่งรักษา ณ รพ.${n(c.hospital)}`
                            : c.lossType === "DECEASED"
                            ? " เสียชีวิตในที่เกิดเหตุ"
                            : ""}
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* ข้อ ๒ และ ข้อ ๓ (ยกไปแสดงหน้า ๒ อัตโนมัติเมื่อข้อความเกิน หรือแสดงหน้าเดียวกันเมื่อพอดี ๑ หน้า) */}
            {(contentPart === "all" || contentPart === "part2") && (
              <>
                {cleanEventSummary && (
                  <p style={{ margin: "5px 0 4px", textIndent: "2.2em", textAlign: "justify" }}>
                    {n("2.")} {n(cleanEventSummary)}
                  </p>
                )}

                {cleanBehaviorSummary && (
                  <p style={{ margin: "4px 0", textIndent: "2.2em", textAlign: "justify" }}>
                    {n("3.")} {n(cleanBehaviorSummary)}
                  </p>
                )}
              </>
            )}
          </div>

          {/* "อนุมัติ – ส่งข่าวได้" แสดงเฉพาะหน้าสุดท้ายของเอกสาร (ต้นฉบับ) ขยับสูงขึ้นประมาณค่อนกลางกระดาษ */}
          <div
            style={{
              paddingLeft: "14mm",
              marginTop: "6px",
              marginBottom: !isCopy && isLastPageOfDoc ? (contentPart === "part2" ? "42mm" : "18mm") : "5px",
              minHeight: "18px",
              fontSize: bodyFontSize,
            }}
          >
            {!isCopy && isLastPageOfDoc ? "อนุมัติ – ส่งข่าวได้" : ""}
          </div>
        </div>

        {/* BOTTOM FOOTER TABLE (Exact match to แบบ สส.๖ PDF — locked inside A4) */}
        <div className="kp4-footer-table" style={{ flexShrink: 0 }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              tableLayout: "fixed",
              border: "1px solid #000",
              fontSize: tinyFontSize,
              color: "#000",
            }}
          >
            <tbody>
              {/* Upper Footer Row */}
              <tr>
                {/* หน้า ๑ ใน ๑ หน้า */}
                <td
                  colSpan={3}
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "center",
                    verticalAlign: "middle",
                    fontSize: smallFontSize,
                    width: "18%",
                  }}
                >
                  หน้า {n(pageNo)} ใน {n(totalPages)} หน้า
                </td>

                {/* อ้างถึงข่าว + จัดประเภทเอกสาร */}
                <td
                  colSpan={3}
                  style={{
                    border: "1px solid #000",
                    padding: 0,
                    verticalAlign: "top",
                    width: "18%",
                  }}
                >
                  <div
                    style={{
                      borderBottom: "1px solid #000",
                      padding: "2px 4px",
                      textAlign: "center",
                      minHeight: "20px",
                    }}
                  >
                    อ้างถึงข่าว {dispatchMeta.refNews ? n(dispatchMeta.refNews) : ""}
                  </div>
                  <div style={{ padding: "3px 4px", textAlign: "center" }}>
                    <div style={{ marginBottom: "3px" }}>จัดประเภทเอกสาร</div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-around",
                        alignItems: "center",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "14px",
                            height: "14px",
                            border: "1px solid #000",
                            fontWeight: 700,
                            lineHeight: 1,
                          }}
                        >
                          {isClassified ? "✓" : ""}
                        </span>
                        <span>จัด</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "14px",
                            height: "14px",
                            border: "1px solid #000",
                            fontWeight: 700,
                            lineHeight: 1,
                          }}
                        >
                          {!isClassified ? "✓" : ""}
                        </span>
                        <span>ไม่</span>
                      </div>
                    </div>
                  </div>
                </td>

                {/* ชื่อผู้เขียนข่าว */}
                <td
                  colSpan={3}
                  style={{
                    border: "1px solid #000",
                    padding: "3px 5px",
                    verticalAlign: "top",
                    textAlign: "center",
                    width: "26%",
                  }}
                >
                  <div>ชื่อผู้เขียนข่าว</div>
                  <div style={{ marginTop: "8px", fontWeight: 600, fontSize: smallFontSize }}>
                    {n(dispatchMeta.writerName || "")}
                  </div>
                </td>

                {/* หน่วย */}
                <td
                  colSpan={2}
                  style={{
                    border: "1px solid #000",
                    padding: "3px 5px",
                    verticalAlign: "top",
                    textAlign: "center",
                    width: "14%",
                  }}
                >
                  <div>หน่วย</div>
                  <div style={{ marginTop: "8px", fontWeight: 600 }}>
                    {n(dispatchMeta.writerUnit || "")}
                  </div>
                </td>

                {/* โทร. / โทร.ทบ. */}
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "3px 6px",
                    verticalAlign: "top",
                    width: "24%",
                  }}
                >
                  <div style={{ textAlign: "center" }}>โทร.</div>
                  <div style={{ textAlign: "center", minHeight: "14px" }}>
                    {n(dispatchMeta.writerPhone || "")}
                  </div>
                  <div style={{ marginTop: "4px" }}>
                    โทร.ทบ. {n(dispatchMeta.writerRtaPhone || "")}
                  </div>
                </td>
              </tr>

              {/* Lower Footer Row: สำหรับพนักงาน + 10 Comms cols + รับรองว่าเป็นข่าวราชการ */}
              <tr style={{ height: "66px" }}>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "2px",
                    width: "4.5%",
                    textAlign: "center",
                    verticalAlign: "middle",
                  }}
                >
                  <div
                    style={{
                      writingMode: "vertical-rl",
                      transform: "rotate(180deg)",
                      fontWeight: 700,
                      margin: "0 auto",
                      whiteSpace: "nowrap",
                    }}
                  >
                    สำหรับพนักงาน
                  </div>
                </td>
                {[
                  "รับเมื่อ",
                  "วันที่",
                  "เวลา",
                  "ระบบ\nเครื่อง\nสื่อสาร",
                  "ชื่อ\nพนักงาน",
                  "ส่ง\nเสร็จ",
                  "วันที่",
                  "เวลา",
                  "ระบบ\nเครื่อง\nสื่อสาร",
                  "ชื่อ\nพนักงาน",
                ].map((label, idx) => (
                  <td
                    key={idx}
                    style={{
                      border: "1px solid #000",
                      padding: "3px 1px",
                      textAlign: "center",
                      verticalAlign: "top",
                      whiteSpace: "pre-line",
                      lineHeight: 1.15,
                      width: idx === 3 || idx === 4 || idx === 8 || idx === 9 ? "8%" : "6.5%",
                    }}
                  >
                    {label}
                  </td>
                ))}
                {/* รับรองว่าเป็นข่าวราชการ */}
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "center",
                    verticalAlign: "top",
                    fontSize: smallFontSize,
                  }}
                >
                  <div>รับรองว่าเป็นข่าวราชการ</div>
                  <div style={{ marginTop: "16px", whiteSpace: "nowrap" }}>
                    (
                    <span
                      style={{
                        display: "inline-block",
                        minWidth: "96px",
                        padding: "0 4px",
                        fontWeight: 600,
                      }}
                    >
                      {dispatchMeta.approverRank || dispatchMeta.approverName
                        ? `${dispatchMeta.approverRank || ""} ${dispatchMeta.approverName || ""}`.trim()
                        : "\u00A0"}
                    </span>
                    )
                  </div>
                  <div style={{ marginTop: "8px" }}>นายทหารผู้อนุมัติข่าว</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 shadow-sm ${
          compactToolbar ? "text-xs" : "text-sm"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#0f4c5c] flex items-center gap-1.5 text-xs">
            <FileText className="h-4 w-4 text-[#0f4c5c]" />
            พรีวิวแบบฟอร์ม กพ.๔ (แบบ สส.๖ / ทบ.๔๖๓-๐๐๗)
          </span>

          {/* Font size selector (12 / 14 / 16 pt) */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200">
            <Type className="h-3.5 w-3.5 text-slate-500 ml-1" />
            {([12, 14, 16] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setFontSizePt(pt)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  fontSizePt === pt
                    ? "bg-[#0f4c5c] text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {pt}pt
              </button>
            ))}
          </div>

          {/* Page mode selector */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200">
            <Copy className="h-3.5 w-3.5 text-slate-500 ml-1" />
            {(
              [
                { id: "both", label: "ต้นฉบับ+สำเนา" },
                { id: "original", label: "ต้นฉบับ" },
                { id: "copy", label: "สำเนาคู่ฉบับ" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPageMode(m.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  pageMode === m.id
                    ? "bg-[#1e3a8a] text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Smart 1/2 Page Split Selector */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200">
            {(
              [
                { id: "auto", label: splitTwo ? "แบ่งหน้า: อัตโนมัติ (2 หน้า)" : "แบ่งหน้า: อัตโนมัติ (1 หน้า)" },
                { id: "single", label: "1 หน้า" },
                { id: "split", label: "2 หน้า (ยกข้อ ๒-๓)" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSplitMode(s.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  splitMode === s.id
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Thai digits toggle */}
          <button
            type="button"
            onClick={() => setUseThaiNum((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
              useThaiNum
                ? "bg-teal-50 border-teal-300 text-[#0f4c5c]"
                : "bg-white border-slate-300 text-slate-600"
            }`}
          >
            {useThaiNum && <Check className="h-3 w-3" />}
            เลขไทย (๑๒๓)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSaveDraft && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={onSaveDraft}
              className="h-8 text-xs border-amber-500 text-amber-800 bg-amber-50 hover:bg-amber-100 font-semibold"
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              {saving ? "กำลังบันทึก..." : "บันทึกร่างฟอร์ม"}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingDocx}
            onClick={handleExportDocx}
            className="h-8 text-xs border-blue-600 text-blue-800 bg-blue-50 hover:bg-blue-100 font-semibold shadow-sm"
          >
            <FileDown className="h-3.5 w-3.5 mr-1.5" />
            {exportingDocx ? "กำลังสร้างไฟล์ Word..." : "ส่งออก Word (.docx)"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handlePrintA4}
            className="h-8 text-xs bg-[#0f4c5c] hover:bg-[#0b3946] text-white font-semibold shadow-sm"
          >
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            พิมพ์ กพ.๔ (A4)
          </Button>
        </div>
      </div>

      {/* Live A4 Preview Viewport */}
      <div className="rounded-xl border border-slate-300 bg-slate-200/80 p-3 sm:p-5 overflow-x-auto max-h-[78vh] overflow-y-auto">
        <div ref={printAreaRef} className="flex flex-col gap-6 items-center">
          {pagesToRender.map((p) => renderSheet(p.kind, p.contentPart, p.pageNo, p.totalPages))}
        </div>
      </div>
    </div>
  );
}

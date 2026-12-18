import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from "docx";
import { withBasePath } from "@/presentation/lib/utils";
import type { DoubleServiceCaseType } from "@/infrastructure/database/repositories/DoubleServiceCertificateRepository";

export interface DoubleServiceFormValues {
  id?: string;
  personnelId?: string | null;
  certNumber: string;
  certYearBE: string;
  issuingOffice: string;
  issueDate: string; // YYYY-MM-DD
  militaryId: string;
  citizenId: string;
  rank: string;
  firstName: string;
  lastName: string;
  position: string;
  unit: string;
  dutyOrderNo: string;
  dutyOrderDate: string; // YYYY-MM-DD
  dutyStartDate: string; // YYYY-MM-DD
  caseType: DoubleServiceCaseType;
  eventDate: string; // YYYY-MM-DD
  periodStartDate: string; // YYYY-MM-DD
  periodEndDate: string; // YYYY-MM-DD
  totalYears: number;
  totalMonths: number;
  totalDays: number;
  signerRank: string;
  signerName: string;
  signerPosition1: string;
  signerPosition2: string;
  status: "DRAFT" | "ISSUED";
  remarks: string;
}

export const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
export const THAI_MONTHS_FULL = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
export const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export function toThaiDigits(val: string | number | null | undefined, enabled = true): string {
  const s = String(val ?? "");
  if (!enabled) return s;
  return s.replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] ?? d);
}

function parseIsoDate(iso?: string | null): Date | null {
  if (!iso || !iso.trim()) return null;
  const parts = iso.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function toIsoString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Subtract 1 calendar day from an ISO date string.
 * Per RTA PDF rule for จบภารกิจ: "ถึง (ลดลงมา 1 วัน ตามคำสั่งพ้นหน้าที่)"
 */
export function subtractOneDayIso(iso?: string | null): string {
  const d = parseIsoDate(iso);
  if (!d) return "";
  d.setDate(d.getDate() - 1);
  return toIsoString(d);
}

/**
 * Calculate inclusive service duration (years, months, days) between start and end dates
 * following standard Thai government calendar-month counting.
 * Example: 1 Oct 2025 to 30 Sep 2026 => 1 year, 0 months, 0 days.
 */
export function calculateDoubleServiceDuration(
  startIso?: string | null,
  endIso?: string | null
): { years: number; months: number; days: number } {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end || end < start) {
    return { years: 0, months: 0, days: 0 };
  }

  // Inclusive: add 1 day to end date before subtracting start date
  const endPlus = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);

  let years = endPlus.getFullYear() - start.getFullYear();
  let months = endPlus.getMonth() - start.getMonth();
  let days = endPlus.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(endPlus.getFullYear(), endPlus.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
  };
}

export function formatThaiDateParts(iso?: string | null, useThaiNum = true) {
  const d = parseIsoDate(iso);
  if (!d) return { day: "", monthFull: "", monthShort: "", yearBE: "" };
  return {
    day: toThaiDigits(d.getDate(), useThaiNum),
    monthFull: THAI_MONTHS_FULL[d.getMonth()] || "",
    monthShort: THAI_MONTHS_SHORT[d.getMonth()] || "",
    yearBE: toThaiDigits(d.getFullYear() + 543, useThaiNum),
  };
}

export function formatThaiDateShort(iso?: string | null, useThaiNum = true): string {
  const p = formatThaiDateParts(iso, useThaiNum);
  if (!p.day) return "";
  return `${p.day} ${p.monthShort} ${p.yearBE}`;
}

export function formatThaiDateFull(iso?: string | null, useThaiNum = true): string {
  const p = formatThaiDateParts(iso, useThaiNum);
  if (!p.day) return "";
  return `${p.day} ${p.monthFull} ${p.yearBE}`;
}

const FONT = "TH Sarabun New";
const BORDER_NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

function r(
  text: string,
  opts?: { sizePt?: number; bold?: boolean; underline?: boolean; dotted?: boolean }
): TextRun {
  return new TextRun({
    text,
    font: FONT,
    size: Math.round((opts?.sizePt ?? 15) * 2),
    bold: opts?.bold,
    color: "000000",
    underline: opts?.underline
      ? { type: UnderlineType.SINGLE, color: "000000" }
      : opts?.dotted
      ? { type: UnderlineType.DOTTED, color: "000000" }
      : undefined,
  });
}

function padFill(text: string, minChars: number): string {
  const clean = text.trim();
  if (!clean) return "\u00A0".repeat(minChars);
  const padTotal = Math.max(2, minChars - clean.length);
  const left = Math.floor(padTotal / 2);
  const right = padTotal - left;
  return `${"\u00A0".repeat(left)}${clean}${"\u00A0".repeat(right)}`;
}

export const CUSTOM_GARUDA_STORAGE_KEY = "wer_rta_custom_garuda_dataurl";

export function getSavedCustomGaruda(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CUSTOM_GARUDA_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function saveCustomGaruda(dataUrl: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (dataUrl) {
      window.localStorage.setItem(CUSTOM_GARUDA_STORAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(CUSTOM_GARUDA_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function dataUrlToPngBytes(dataUrl: string): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const maxH = 360;
      const scale = img.height > maxH ? maxH / img.height : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        blob.arrayBuffer().then((ab) => resolve(new Uint8Array(ab))).catch(() => resolve(null));
      }, "image/png");
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function fetchGarudaBytes(customDataUrl?: string | null): Promise<Uint8Array | null> {
  const custom = customDataUrl !== undefined ? customDataUrl : getSavedCustomGaruda();
  if (custom && custom.startsWith("data:")) {
    const converted = await dataUrlToPngBytes(custom);
    if (converted) return converted;
  }
  try {
    const src = custom && /^https?:\/\//i.test(custom) ? custom : withBasePath("/images/garuda.png");
    const res = await fetch(src);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export async function exportDoubleServiceToDocx(
  data: DoubleServiceFormValues,
  options?: { fontSizePt?: 12 | 14 | 16; useThaiNum?: boolean; customGarudaDataUrl?: string | null }
): Promise<void> {
  const fontSizePt = options?.fontSizePt ?? 14;
  const useThaiNum = options?.useThaiNum ?? true;
  const n = (v: string | number | null | undefined) => toThaiDigits(v, useThaiNum);

  const issue = formatThaiDateParts(data.issueDate, useThaiNum);
  const orderDateStr = formatThaiDateShort(data.dutyOrderDate, useThaiNum);
  const dutyStartStr = formatThaiDateShort(data.dutyStartDate, useThaiNum);
  const eventDateStr = formatThaiDateShort(data.eventDate, useThaiNum);
  const periodStartStr = formatThaiDateShort(data.periodStartDate, useThaiNum);
  const periodEndStr = formatThaiDateShort(data.periodEndDate, useThaiNum);

  const isDeceased = data.caseType === "DECEASED";
  const isDisabled = data.caseType === "DISABLED";
  const isCompleted = data.caseType === "COMPLETED";

  const garudaBytes = await fetchGarudaBytes(options?.customGarudaDataUrl);

  const headerCells: TableCell[] = [
    new TableCell({
      width: { size: 3000, type: WidthType.DXA },
      borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
      children: [new Paragraph({ children: [r("", { sizePt: fontSizePt })] })],
    }),
    new TableCell({
      width: { size: 3000, type: WidthType.DXA },
      borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: garudaBytes
            ? [
                new ImageRun({
                  data: garudaBytes,
                  transformation: { width: 98, height: 108 }, // ~3cm official Thai Garuda
                  type: "png",
                }),
              ]
            : [r("[ ตราครุฑ ]", { sizePt: fontSizePt, bold: true })],
        }),
      ],
    }),
    new TableCell({
      width: { size: 3000, type: WidthType.DXA },
      borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 1100, after: 0 },
          children: [
            r("เลขที่ ", { sizePt: fontSizePt }),
            r(padFill(n(data.certNumber), 12), { sizePt: fontSizePt, dotted: true }),
            r(`/${n(data.certYearBE || "2569")}`, { sizePt: fontSizePt }),
          ],
        }),
      ],
    }),
  ];

  const makeCaseBlock = (
    checked: boolean,
    label: string,
    middleText: string,
    active: boolean
  ): Paragraph => {
    const ev = active ? (eventDateStr || "") : "-";
    const ps = active ? (periodStartStr || "") : "-";
    const pe = active ? (periodEndStr || "") : "-";
    const yr = active ? n(data.totalYears) : "-";
    const mo = active ? n(data.totalMonths) : "-";
    const dy = active ? n(data.totalDays) : "-";

    return new Paragraph({
      alignment: AlignmentType.BOTH,
      indent: { firstLine: 720 },
      spacing: { before: 80, after: 40, line: 300 },
      children: [
        r(checked ? "[ / ]  " : "[   ]  ", { sizePt: fontSizePt }),
        r(`${label} เมื่อ `, { sizePt: fontSizePt }),
        r(padFill(ev, 20), { sizePt: fontSizePt, dotted: true }),
        r(` ${middleText} ตั้งแต่ `, { sizePt: fontSizePt }),
        r(padFill(ps, 16), { sizePt: fontSizePt, dotted: true }),
        r(" ถึง ", { sizePt: fontSizePt }),
        r(padFill(pe, 16), { sizePt: fontSizePt, dotted: true }),
        r(" รวม ", { sizePt: fontSizePt }),
        r(padFill(yr, 8), { sizePt: fontSizePt, dotted: true }),
        r(" ปี ", { sizePt: fontSizePt }),
        r(padFill(mo, 8), { sizePt: fontSizePt, dotted: true }),
        r(" เดือน ", { sizePt: fontSizePt }),
        r(padFill(dy, 8), { sizePt: fontSizePt, dotted: true }),
        r(" วัน", { sizePt: fontSizePt }),
      ],
    });
  };

  const doc = new Document({
    creator: "WeR-RTA System (ฝกพ.ศปก.ทบ. / กพ.ทบ.)",
    title: "หนังสือรับรองการปฏิบัติราชการและรับรองเวลาราชการเป็นทวีคูณ",
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: {
              top: 850,    // 1.5 cm
              bottom: 850, // 1.5 cm
              left: 1701,  // 3.0 cm
              right: 1134, // 2.0 cm
            },
          },
        },
        children: [
          // Top Garuda + Cert Number
          new Table({
            width: { size: 9070, type: WidthType.DXA },
            borders: {
              top: BORDER_NONE,
              bottom: BORDER_NONE,
              left: BORDER_NONE,
              right: BORDER_NONE,
              insideHorizontal: BORDER_NONE,
              insideVertical: BORDER_NONE,
            },
            rows: [new TableRow({ children: headerCells })],
          }),

          // Title Block
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 20 },
            children: [
              r("หนังสือรับรองการปฏิบัติราชการและรับรองเวลาราชการเป็นทวีคูณ", {
                sizePt: fontSizePt,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 20 },
            children: [
              r("ตามหนังสือสำนักเลขาธิการคณะรัฐมนตรี ที่ สร.๐๒๐๓/๑๒๔๕๐", {
                sizePt: fontSizePt,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            children: [r("ลงวันที่ ๒๓ กรกฎาคม ๒๕๑๙", { sizePt: fontSizePt })],
          }),

          // Issuing office (right-aligned)
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 140 },
            children: [
              r(data.issuingOffice || "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก", {
                sizePt: fontSizePt,
              }),
            ],
          }),

          // Issue Date (right-aligned)
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 220 },
            children: [
              r("วันที่ ", { sizePt: fontSizePt }),
              r(padFill(issue.day, 10), { sizePt: fontSizePt, dotted: true }),
              r(" เดือน ", { sizePt: fontSizePt }),
              r(padFill(issue.monthFull, 14), { sizePt: fontSizePt, dotted: true }),
              r(" พ.ศ. ", { sizePt: fontSizePt }),
              r(padFill(issue.yearBE || n(data.certYearBE || "2569"), 8), {
                sizePt: fontSizePt,
                dotted: true,
              }),
            ],
          }),

          // Body: ข้าพเจ้าขอรับรองว่า...
          new Paragraph({
            alignment: AlignmentType.BOTH,
            indent: { firstLine: 720 },
            spacing: { before: 0, after: 40, line: 300 },
            children: [
              r("ข้าพเจ้าขอรับรองว่า ยศ ", { sizePt: fontSizePt }),
              r(padFill(n(data.rank), 18), { sizePt: fontSizePt, dotted: true }),
              r(" ชื่อ ", { sizePt: fontSizePt }),
              r(padFill(n(data.firstName), 18), { sizePt: fontSizePt, dotted: true }),
              r(" สกุล ", { sizePt: fontSizePt }),
              r(padFill(n(data.lastName), 18), { sizePt: fontSizePt, dotted: true }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.BOTH,
            spacing: { before: 0, after: 40, line: 300 },
            children: [
              r("ตำแหน่ง ", { sizePt: fontSizePt }),
              r(padFill(n(data.position), 68), { sizePt: fontSizePt, dotted: true }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.BOTH,
            spacing: { before: 0, after: 40, line: 300 },
            children: [
              r("สังกัด ", { sizePt: fontSizePt }),
              r(padFill(n(data.unit), 70), { sizePt: fontSizePt, dotted: true }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.BOTH,
            spacing: { before: 0, after: 40, line: 300 },
            children: [
              r("ได้ไปปฏิบัติราชการ ตามคำสั่ง ", { sizePt: fontSizePt }),
              r(padFill(n(data.dutyOrderNo), 52), { sizePt: fontSizePt, dotted: true }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.BOTH,
            spacing: { before: 0, after: 120, line: 300 },
            children: [
              r("ลง ", { sizePt: fontSizePt }),
              r(padFill(orderDateStr, 26), { sizePt: fontSizePt, dotted: true }),
              r(" ตั้งแต่ ", { sizePt: fontSizePt }),
              r(padFill(dutyStartStr, 26), { sizePt: fontSizePt, dotted: true }),
              r(" และบุคคลผู้นี้ได้", { sizePt: fontSizePt }),
            ],
          }),

          // 3 Case Checkboxes
          makeCaseBlock(
            isDeceased,
            "เสียชีวิต",
            "เนื่องจากปฏิบัติหน้าที่จริง และมีสิทธิได้นับเวลาราชการเป็นทวีคูณ ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔",
            isDeceased
          ),
          makeCaseBlock(
            isDisabled,
            "ทุพพลภาพ",
            "เนื่องจากปฏิบัติหน้าที่จริงและมีสิทธิได้นับเวลาราชการเป็นทวีคูณ ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔",
            isDisabled
          ),
          makeCaseBlock(
            isCompleted,
            "จบภารกิจ",
            "มีสิทธิได้นับเวลาราชการเป็นทวีคูณ ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔",
            isCompleted
          ),

          // Signature Block (right half of page — tightened so everything fits on 1 A4 page)
          new Paragraph({
            indent: { left: 2600 },
            spacing: { before: 280, after: 120 },
            children: [r(data.signerRank || "พันเอก", { sizePt: fontSizePt })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            indent: { left: 1800 },
            spacing: { before: 0, after: 20 },
            children: [r(`(${data.signerName || "ธราทร ชาญแก่นจันทร์"})`, { sizePt: fontSizePt })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            indent: { left: 1800 },
            spacing: { before: 0, after: 10 },
            children: [
              r(
                data.signerPosition1 ||
                  "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน",
                { sizePt: fontSizePt }
              ),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            indent: { left: 1800 },
            spacing: { before: 0, after: 280 },
            children: [r(data.signerPosition2 || "เจ้ากรมกำลังพลทหารบก", { sizePt: fontSizePt })],
          }),

          // Footnote (หมายเหตุ)
          new Paragraph({
            spacing: { before: 120, after: 20 },
            children: [
              r("หมายเหตุ", { sizePt: fontSizePt, bold: true, underline: true }),
              r("   เขียนเครื่องหมาย  /  ใน  [  ]  ที่ใช้", { sizePt: fontSizePt }),
            ],
          }),
          new Paragraph({
            indent: { left: 980 },
            spacing: { before: 0, after: 0 },
            children: [
              r("หนังสือฉบับนี้เป็นเอกสารสิทธิกำลังพลต้องแนบอยู่กับสมุดประวัติ", {
                sizePt: fontSizePt,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = `${data.firstName || "กำลังพล"}_${data.lastName || ""}`.trim().replace(/\s+/g, "_");
  const fileName = `หนังสือรับรองวันทวีคูณ_${safeName || "draft"}.docx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

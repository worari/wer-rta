import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextDirection,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type {
  IncidentCasualty,
  LossReportDispatchMeta,
} from "@/infrastructure/database/repositories/LossIncidentReportRepository";

export interface Kp4DocxReportInput {
  id?: string;
  incidentDate?: Date | string;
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
  enemyAction?: string;
  casualties?: IncidentCasualty[];
}

export interface Kp4DocxOptions {
  fontSizePt?: 12 | 14 | 16;
  pageMode?: "both" | "original" | "copy";
  useThaiNum?: boolean;
  /** "auto" (default): auto-move ข้อ 2-3 to page 2 when content would overflow; "single": force 1 page; "split": force 2 pages */
  splitMode?: "auto" | "single" | "split";
}

const FONT_NAME = "TH Sarabun New";
const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

// A4 width = 11906 twips; margins Left 1.6cm (907) + Right 1.3cm (737) => usable ~10262 twips
const CONTENT_WIDTH_DXA = 10200;

const BORDER_THIN = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
const BORDER_NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const BORDER_DASHED = { style: BorderStyle.DASHED, size: 6, color: "000000" };

function toThaiDigits(input: string | number | null | undefined, enabled = true): string {
  const s = String(input ?? "");
  if (!enabled) return s;
  return s.replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] ?? d);
}

function parseDate(val?: Date | string): Date | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatThaiShortDate(value?: Date | string, useThaiNum = true): string {
  const d = parseDate(value);
  if (!d) return "........";
  const day = d.getDate();
  const month = THAI_MONTHS_SHORT[d.getMonth()] || "";
  const yearBE = d.getFullYear() + 543;
  return toThaiDigits(`${day} ${month} ${yearBE}`, useThaiNum);
}

function formatMilitaryDTG(dateVal?: Date | string, timeStr?: string, useThaiNum = true): string {
  const d = parseDate(dateVal);
  if (!d) return "....................";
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

/**
 * Shared heuristic to determine whether ข้อ 2 and ข้อ 3 should be moved to Page 2
 * so that the footer table NEVER overflows or splits across the A4 page boundary.
 */
export function shouldSplitKp4IntoTwoPages(
  report: Kp4DocxReportInput,
  fontSizePt: 12 | 14 | 16 = 12,
  splitMode: "auto" | "single" | "split" = "auto"
): boolean {
  const cleanEvent = (report.eventSummary || "").replace(/^\[ฉบับร่าง\]\s*/i, "").trim();
  const cleanBehavior = (report.behaviorSummary || "").replace(/^\[DRAFT\]\s*/i, "").trim();
  const hasSection2Or3 = Boolean(cleanEvent || cleanBehavior);

  if (!hasSection2Or3) return false;
  if (splitMode === "single") return false;
  if (splitMode === "split") return true;

  const casualties = report.casualties || [];
  // With 3+ casualties and ข้อ 2/3 present, moving ข้อ 2-3 to page 2 guarantees clean A4 fit
  if (casualties.length >= 3) return true;

  const charsPerLine = fontSizePt === 16 ? 58 : fontSizePt === 14 ? 68 : 82;
  const maxLinesSinglePage = fontSizePt === 16 ? 13 : fontSizePt === 14 ? 17 : 21;

  // Estimate body line usage: title (1.5) + para1 (~3.5) + casualties (3.2 each) + event + behavior
  const para1Lines = 3.5;
  const casualtyLines = casualties.length > 0 ? casualties.length * 3.2 : 1;
  const eventLines = cleanEvent ? Math.ceil(cleanEvent.length / charsPerLine) + 0.8 : 0;
  const behaviorLines = cleanBehavior ? Math.ceil(cleanBehavior.length / charsPerLine) + 0.8 : 0;

  const totalEstimatedLines = 1.5 + para1Lines + casualtyLines + eventLines + behaviorLines;
  return totalEstimatedLines > maxLinesSinglePage;
}

function run(
  text: string,
  opts?: { sizePt?: number; bold?: boolean; italics?: boolean; color?: string }
): TextRun {
  return new TextRun({
    text,
    font: FONT_NAME,
    size: Math.round((opts?.sizePt ?? 12) * 2), // docx uses half-points
    bold: opts?.bold,
    italics: opts?.italics,
    color: opts?.color ?? "000000",
  });
}

function buildKp4PageChildren(
  report: Kp4DocxReportInput,
  dispatchMeta: LossReportDispatchMeta,
  kind: "original" | "copy",
  contentPart: "all" | "part1" | "part2",
  pageNo: number,
  totalPages: number,
  options: Required<Kp4DocxOptions>,
  includePageBreakBefore: boolean
): Array<Paragraph | Table> {
  const { fontSizePt, useThaiNum } = options;
  const n = (val: string | number | null | undefined) => toThaiDigits(val, useThaiNum);
  const isCopy = kind === "copy";
  const isLastPageOfDoc = contentPart === "all" || contentPart === "part2";

  const smallPt = Math.max(10, fontSizePt - 2);
  const tinyPt = Math.max(8.5, fontSizePt - 3);
  const titlePt = fontSizePt + 4;

  const casualties = report.casualties || [];
  const totalCas = casualties.length;
  const deadC = casualties.filter((c) => c.lossType === "DECEASED").length;
  const injC = casualties.filter((c) => c.lossType === "INJURED").length;
  const disC = casualties.filter((c) => c.lossType === "DISABLED").length;

  const loc = [
    report.houseNo ? `บ้านเลขที่ ${report.houseNo}` : "",
    report.village ? `บ.${report.village}` : "",
    report.road ? `ถ.${report.road}` : "",
    report.subdistrict ? `ต.${report.subdistrict}` : "",
    report.district ? `อ.${report.district}` : "",
    report.province ? `จ.${report.province}` : "",
  ]
    .filter(Boolean)
    .join(" ");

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
  const refCleaned = cleanRefNumber(dispatchMeta.referenceNumber);

  const children: Array<Paragraph | Table> = [];

  if (includePageBreakBefore) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // 1. Copy marker at very top
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [run(isCopy ? "- สำเนาคู่ฉบับ -" : " ", { sizePt: smallPt })],
    })
  );

  // 2. Top Header 3-column borderless table (แบบ สส.๖ | กระดาษเขียนข่าว | ทบ.๔๖๓-๐๐๗)
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      borders: {
        top: BORDER_NONE,
        bottom: BORDER_NONE,
        left: BORDER_NONE,
        right: BORDER_NONE,
        insideHorizontal: BORDER_NONE,
        insideVertical: BORDER_NONE,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 3250, type: WidthType.DXA },
              borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
              children: [
                new Paragraph({ spacing: { before: 40, after: 0 }, children: [run("แบบ สส.๖", { sizePt: smallPt })] }),
                new Paragraph({ spacing: { before: 0, after: 20 }, children: [run("สำหรับเจ้าหน้าที่ศูนย์การสื่อสาร", { sizePt: smallPt })] }),
              ],
            }),
            new TableCell({
              width: { size: 3700, type: WidthType.DXA },
              borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [run("กระดาษเขียนข่าว", { sizePt: titlePt, bold: true })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 3250, type: WidthType.DXA },
              borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 10, after: 0 },
                  children: [run("ทบ.๔๖๓-๐๐๗", { sizePt: smallPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 20 },
                  children: [
                    run(
                      `ที่ ${dispatchMeta.formNumber ? n(dispatchMeta.formNumber) : "..........................."}`,
                      { sizePt: smallPt }
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // 3. Double dashed separator line
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 20, line: 60 },
      border: {
        top: BORDER_DASHED,
        bottom: BORDER_DASHED,
      },
      children: [run("", { sizePt: 4 })],
    })
  );

  // 4. 4-column Signal Precedence & DTG table
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 2550, type: WidthType.DXA },
              margins: { top: 30, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_NONE, right: BORDER_THIN, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [run("ความเร่งด่วน – ผู้รับปฏิบัติ", { sizePt: smallPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(dispatchMeta.urgency || "ด่วนที่สุด", {
                      sizePt: fontSizePt + 2,
                      bold: true,
                      color: dispatchMeta.urgency === "ด่วนที่สุด" ? "B91C1C" : "000000",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2550, type: WidthType.DXA },
              margins: { top: 30, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_THIN, right: BORDER_THIN, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [run("ความเร่งด่วน – ผู้รับทราบ", { sizePt: smallPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(dispatchMeta.infoUrgency || "ด่วน", {
                      sizePt: fontSizePt + 1,
                      bold: true,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2650, type: WidthType.DXA },
              margins: { top: 30, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_THIN, right: BORDER_THIN, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [run("หมู่ วัน - เวลา", { sizePt: smallPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [run(dtg, { sizePt: smallPt, bold: true })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2450, type: WidthType.DXA },
              margins: { top: 30, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_THIN, right: BORDER_NONE, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [run("คำแนะนำ", { sizePt: smallPt })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [run(n(dispatchMeta.instructions || ""), { sizePt: smallPt })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // 5. Signal Routing Table (จาก / ผู้รับปฏิบัติ / ผู้รับทราบ | หมู่/คำ / ประเภทเอกสาร / ที่ของผู้ให้ข่าว)
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 7750, type: WidthType.DXA },
              margins: { top: 30, bottom: 30, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_NONE, right: BORDER_THIN, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run("จาก   ", { sizePt: smallPt, bold: true }),
                    run(n(dispatchMeta.fromUnit || "กพ.ทบ."), { sizePt: smallPt }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2450, type: WidthType.DXA },
              margins: { top: 30, bottom: 30, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_THIN, right: BORDER_NONE, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(`หมู่/คำ ${dispatchMeta.wordGroupCount ? n(dispatchMeta.wordGroupCount) : ""}`, {
                      sizePt: smallPt,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 7750, type: WidthType.DXA },
              margins: { top: 35, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_THIN, left: BORDER_NONE, right: BORDER_THIN, bottom: BORDER_NONE },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run("ผู้รับปฏิบัติ   ", { sizePt: smallPt, bold: true }),
                    run(n(dispatchMeta.toUnit || "ผบ.ศปก.ทบ."), { sizePt: smallPt }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2450, type: WidthType.DXA },
              margins: { top: 35, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_THIN, left: BORDER_THIN, right: BORDER_NONE, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 10 },
                  children: [run("ประเภทเอกสาร", { sizePt: smallPt })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(dispatchMeta.classification || "ลับมาก", {
                      sizePt: smallPt,
                      bold: true,
                      color: isClassified ? "B91C1C" : "000000",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 7750, type: WidthType.DXA },
              margins: { top: 35, bottom: 60, left: 70, right: 70 },
              borders: { top: BORDER_NONE, left: BORDER_NONE, right: BORDER_THIN, bottom: BORDER_NONE },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run("ผู้รับทราบ   ", { sizePt: smallPt, bold: true }),
                    run(n(dispatchMeta.infoUnits || "-"), { sizePt: smallPt }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 2450, type: WidthType.DXA },
              margins: { top: 35, bottom: 50, left: 70, right: 70 },
              borders: { top: BORDER_THIN, left: BORDER_THIN, right: BORDER_NONE, bottom: BORDER_THIN },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 10 },
                  children: [run("ที่ของผู้ให้ข่าว", { sizePt: smallPt })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(`ที่ กห ${refCleaned ? n(refCleaned) : "...................."}`, {
                      sizePt: smallPt,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // 6. Message Body Heading
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 60 },
      children: [
        run(
          contentPart === "part2" ? "รายงานการสูญเสีย (กพ.๔) (ต่อ)" : "รายงานการสูญเสีย (กพ.๔)",
          { sizePt: fontSizePt + 2, bold: true }
        ),
      ],
    })
  );

  // PART 1 CONTENT: ข้อ ๑ + รายนามกำลังพลสูญเสีย
  if (contentPart === "all" || contentPart === "part1") {
    const summaryCounts = [
      deadC > 0 ? `เสียชีวิต ${n(deadC)} นาย` : "",
      injC > 0 ? `บาดเจ็บ ${n(injC)} นาย` : "",
      disC > 0 ? `พิการ ${n(disC)} นาย` : "",
    ]
      .filter(Boolean)
      .join(", ");

    const para1Text =
      `${n("1.")} เมื่อ ${n(report.incidentTime || "....:....")} น. ${dateThai} ` +
      `${dispatchMeta.fromUnit ? `หน่วย ${n(dispatchMeta.fromUnit)} ` : ""}` +
      `${dispatchMeta.missionForce ? `จัดกำลัง ${n(dispatchMeta.missionForce)} ` : ""}` +
      `ปฏิบัติภารกิจ${report.engagementBehavior ? ` (${n(report.engagementBehavior)})` : ""} ` +
      `บริเวณ ${loc ? n(loc) : ".........................."} ` +
      `${report.mgrsCoordinate && report.mgrsCoordinate !== "รอระบุพิกัด" ? `พิกัด ${n(report.mgrsCoordinate)} ` : ""}` +
      `${report.enemyAction === "ENEMY" ? "ถูกฝ่ายตรงข้าม / ข้าศึก ลอบโจมตี" : "เกิดเหตุการณ์ขณะปฏิบัติหน้าที่ราชการ (มิใช่ข้าศึก)"} ` +
      `ทำให้มีกำลังพลสูญเสียรวม ${n(totalCas)} นาย${summaryCounts ? ` (${summaryCounts})` : ""} ดังนี้`;

    children.push(
      new Paragraph({
        alignment: AlignmentType.BOTH,
        indent: { firstLine: 520 },
        spacing: { before: 0, after: 40 },
        children: [run(para1Text, { sizePt: fontSizePt })],
      })
    );

    if (casualties.length === 0) {
      children.push(
        new Paragraph({
          indent: { left: 520 },
          spacing: { before: 0, after: 60 },
          children: [run("- อยู่ระหว่างรวบรวมรายนามกำลังพล -", { sizePt: fontSizePt, italics: true, color: "475569" })],
        })
      );
    } else {
      casualties.forEach((c, idx) => {
        const lossLabel =
          c.lossType === "DECEASED"
            ? "เสียชีวิต"
            : c.lossType === "DISABLED"
            ? "พิการทุพพลภาพ"
            : "บาดเจ็บ";

        children.push(
          new Paragraph({
            indent: { left: 520 },
            spacing: { before: 15, after: 0 },
            children: [
              run(`${n(`1.${idx + 1}`)} ${c.rankAbbr || ""} ${c.fullName || "-"} `, {
                sizePt: fontSizePt,
                bold: true,
              }),
              run(
                `เลขประจำตัวทหาร ${n(c.militaryId || "-")}` +
                  `${c.citizenId ? ` เลขประจำตัวประชาชน ${n(c.citizenId)}` : ""}` +
                  `${c.bloodGroup ? ` หมู่โลหิต ${c.bloodGroup}` : ""}`,
                { sizePt: fontSizePt }
              ),
            ],
          })
        );

        children.push(
          new Paragraph({
            indent: { left: 820 },
            spacing: { before: 0, after: 0 },
            children: [
              run(
                `ตำแหน่งปกติ ${n(c.normalPosition || c.unit || "-")} สังกัด ${n(c.normalUnit || c.unit || "-")}` +
                  `${c.fieldPosition || c.fieldUnit ? ` / ตำแหน่งในสนาม ${n(c.fieldPosition || "-")} หน่วย ${n(c.fieldUnit || "-")}` : ""}`,
                { sizePt: fontSizePt }
              ),
            ],
          })
        );

        children.push(
          new Paragraph({
            indent: { left: 820 },
            spacing: { before: 0, after: 40 },
            children: [
              run(lossLabel, { sizePt: fontSizePt, bold: true }),
              run(
                `${c.lossSeverity ? ` (${n(c.lossSeverity)})` : ""}` +
                  `${c.injuryDetails ? ` ${n(c.injuryDetails)}` : ""}` +
                  `${
                    c.hospital
                      ? ` ปัจจุบันส่งรักษา ณ รพ.${n(c.hospital)}`
                      : c.lossType === "DECEASED"
                      ? " เสียชีวิตในที่เกิดเหตุ"
                      : ""
                  }`,
                { sizePt: fontSizePt }
              ),
            ],
          })
        );
      });
    }
  }

  // PART 2 CONTENT: ข้อ ๒ และ ข้อ ๓ (on Page 2 when split, or same page when single)
  if (contentPart === "all" || contentPart === "part2") {
    if (cleanEventSummary) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          indent: { firstLine: 520 },
          spacing: { before: 40, after: 40 },
          children: [run(`${n("2.")} ${n(cleanEventSummary)}`, { sizePt: fontSizePt })],
        })
      );
    }

    if (cleanBehaviorSummary) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          indent: { firstLine: 520 },
          spacing: { before: 20, after: 60 },
          children: [run(`${n("3.")} ${n(cleanBehaviorSummary)}`, { sizePt: fontSizePt })],
        })
      );
    }
  }

  // Approval stamp line ("อนุมัติ – ส่งข่าวได้") ONLY on the LAST page of the Original document
  // Positioned higher up (~ค่อนกลางกระดาษ) with signature breathing space above the footer table
  children.push(
    new Paragraph({
      indent: { left: 760 },
      spacing:
        !isCopy && isLastPageOfDoc
          ? contentPart === "part2"
            ? { before: 360, after: 1600 } // ~2.8cm above footer table on Page 2 (ค่อนกลางกระดาษ)
            : { before: 160, after: 520 }  // ~0.9cm above footer table on 1-page doc
          : { before: 100, after: 80 },
      keepNext: true,
      children: [run(!isCopy && isLastPageOfDoc ? "อนุมัติ – ส่งข่าวได้" : " ", { sizePt: fontSizePt })],
    })
  );

  // 7. Bottom Footer Comms & Approval Table (12-column grid = 10200 DXA)
  // Every row has cantSplit: true so Word NEVER splits the box across page boundaries
  const colWidths = [460, 630, 630, 630, 770, 770, 630, 630, 630, 770, 770, 2880];

  const commsLabels = [
    "รับเมื่อ",
    "วันที่",
    "เวลา",
    "ระบบเครื่องสื่อสาร",
    "ชื่อพนักงาน",
    "ส่งเสร็จ",
    "วันที่",
    "เวลา",
    "ระบบเครื่องสื่อสาร",
    "ชื่อพนักงาน",
  ];

  const approverFull = `${dispatchMeta.approverRank || ""} ${dispatchMeta.approverName || ""}`.trim();

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: colWidths,
      rows: [
        // Upper Footer Row
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              columnSpan: 3,
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 40, bottom: 40, left: 40, right: 40 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [run(`หน้า ${n(pageNo)} ใน ${n(totalPages)} หน้า`, { sizePt: smallPt })],
                }),
              ],
            }),
            new TableCell({
              columnSpan: 3,
              margins: { top: 30, bottom: 30, left: 40, right: 40 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 30 },
                  border: { bottom: BORDER_THIN },
                  children: [
                    run(`อ้างถึงข่าว ${dispatchMeta.refNews ? n(dispatchMeta.refNews) : ""}`, {
                      sizePt: tinyPt,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 15, after: 15 },
                  children: [run("จัดประเภทเอกสาร", { sizePt: tinyPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    run(isClassified ? "☑ จัด   ☐ ไม่" : "☐ จัด   ☑ ไม่", {
                      sizePt: tinyPt,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              columnSpan: 3,
              margins: { top: 30, bottom: 30, left: 40, right: 40 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 50 },
                  children: [run("ชื่อผู้เขียนข่าว", { sizePt: tinyPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [run(n(dispatchMeta.writerName || ""), { sizePt: smallPt, bold: true })],
                }),
              ],
            }),
            new TableCell({
              columnSpan: 2,
              margins: { top: 30, bottom: 30, left: 40, right: 40 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 50 },
                  children: [run("หน่วย", { sizePt: tinyPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [run(n(dispatchMeta.writerUnit || ""), { sizePt: tinyPt, bold: true })],
                }),
              ],
            }),
            new TableCell({
              margins: { top: 30, bottom: 30, left: 50, right: 50 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 15 },
                  children: [run("โทร.", { sizePt: tinyPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 25 },
                  children: [run(n(dispatchMeta.writerPhone || ""), { sizePt: tinyPt })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [run(`โทร.ทบ. ${n(dispatchMeta.writerRtaPhone || "")}`, { sizePt: tinyPt })],
                }),
              ],
            }),
          ],
        }),

        // Lower Footer Row: สำหรับพนักงาน + 10 Comms cols + รับรองว่าเป็นข่าวราชการ
        new TableRow({
          cantSplit: true,
          height: { value: 920, rule: "atLeast" },
          children: [
            new TableCell({
              textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 30, bottom: 30, left: 20, right: 20 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [run("สำหรับพนักงาน", { sizePt: tinyPt, bold: true })],
                }),
              ],
            }),
            ...commsLabels.map(
              (label) =>
                new TableCell({
                  margins: { top: 30, bottom: 30, left: 15, right: 15 },
                  borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [run(label, { sizePt: Math.max(8, tinyPt - 1) })],
                    }),
                  ],
                })
            ),
            new TableCell({
              margins: { top: 30, bottom: 30, left: 50, right: 50 },
              borders: { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 150 },
                  children: [run("รับรองว่าเป็นข่าวราชการ", { sizePt: smallPt })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 80 },
                  children: [
                    run(
                      approverFull ? `(  ${approverFull}  )` : "(                                    )",
                      { sizePt: smallPt, bold: Boolean(approverFull) }
                    ),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [run("นายทหารผู้อนุมัติข่าว", { sizePt: smallPt })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  return children;
}

/**
 * Build a native Microsoft Word (.docx) Document matching แบบฟอร์มรายงานการสูญเสีย กพ.4 (แบบ สส.๖ / ทบ.๔๖๓-๐๐๗)
 * Automatically splits ข้อ 2 and ข้อ 3 onto Page 2 when content would overflow Page 1,
 * placing "อนุมัติ – ส่งข่าวได้" on the final page and keeping all borders cleanly inside A4.
 */
export function buildKp4DocxDocument(
  report: Kp4DocxReportInput,
  dispatchMeta: LossReportDispatchMeta,
  options?: Kp4DocxOptions
): Document {
  const resolved: Required<Kp4DocxOptions> = {
    fontSizePt: options?.fontSizePt ?? 12,
    pageMode: options?.pageMode ?? "both",
    useThaiNum: options?.useThaiNum ?? true,
    splitMode: options?.splitMode ?? "auto",
  };

  const splitTwo = shouldSplitKp4IntoTwoPages(report, resolved.fontSizePt, resolved.splitMode);
  const kinds: Array<"original" | "copy"> =
    resolved.pageMode === "both"
      ? ["original", "copy"]
      : resolved.pageMode === "original"
      ? ["original"]
      : ["copy"];

  const pageSpecs: Array<{
    kind: "original" | "copy";
    contentPart: "all" | "part1" | "part2";
    pageNo: number;
    totalPages: number;
  }> = [];

  for (const kind of kinds) {
    if (splitTwo) {
      pageSpecs.push({ kind, contentPart: "part1", pageNo: 1, totalPages: 2 });
      pageSpecs.push({ kind, contentPart: "part2", pageNo: 2, totalPages: 2 });
    } else {
      pageSpecs.push({ kind, contentPart: "all", pageNo: 1, totalPages: 1 });
    }
  }

  const allChildren: Array<Paragraph | Table> = [];
  pageSpecs.forEach((spec, idx) => {
    const pageChildren = buildKp4PageChildren(
      report,
      dispatchMeta,
      spec.kind,
      spec.contentPart,
      spec.pageNo,
      spec.totalPages,
      resolved,
      idx > 0
    );
    allChildren.push(...pageChildren);
  });

  return new Document({
    creator: "WeR-RTA System (ศปก.ทบ. / กพ.ทบ.)",
    title: "แบบฟอร์มรายงานการสูญเสีย กพ.๔ (แบบ สส.๖ ทบ.๔๖๓-๐๐๗)",
    description: "กระดาษเขียนข่าว แบบ สส.๖ สำหรับรายงานการสูญเสีย กพ.๔",
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 210mm in twips
              height: 16838, // A4 297mm in twips
            },
            margin: {
              top: 567,    // ~1.0 cm (keeps footer well inside A4)
              bottom: 567, // ~1.0 cm
              left: 907,   // ~1.6 cm
              right: 737,  // ~1.3 cm
            },
          },
        },
        children: allChildren,
      },
    ],
  });
}

/**
 * Browser helper: generate and download .docx file immediately
 */
export async function exportKp4ToDocx(
  report: Kp4DocxReportInput,
  dispatchMeta: LossReportDispatchMeta,
  options?: Kp4DocxOptions
): Promise<void> {
  const doc = buildKp4DocxDocument(report, dispatchMeta, options);
  const blob = await Packer.toBlob(doc);

  const dateTag =
    report.incidentDate
      ? String(report.incidentDate).slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  const fileName = `กพ4_แบบสส6_${dateTag}.docx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

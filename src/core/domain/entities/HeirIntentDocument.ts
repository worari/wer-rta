export type HeirIntentDocType =
  | "MORALE_FUND"
  | "ROYAL_GRANT"
  | "WAR_RISK_INSURANCE"
  | "ANNEX_KHOR_SUCCESSION"
  | "BTC_4_COMPENSATION"
  | "SJR_2_PENSION_TRANSFER"
  | "PITAKPHOL_MOD_INSURANCE";

export interface HeirIntentDocDefinition {
  type: HeirIntentDocType;
  order: number;
  title: string;
  shortTitle: string;
  formCode?: string;
}

export interface HeirIntentAttachment {
  intentDocType: HeirIntentDocType;
  fileName: string;
  mimeType: string;
  fileSize: number;
  dataUrl: string;
  documentNo?: string;
  note?: string;
  uploadedAt: string;
}

export const HEIR_INTENT_DOC_DEFINITIONS: HeirIntentDocDefinition[] = [
  {
    type: "MORALE_FUND",
    order: 1,
    title: "หนังสือแสดงเจตนาระบุผู้รับเงินบำรุงขวัญ",
    shortTitle: "เงินบำรุงขวัญ",
  },
  {
    type: "ROYAL_GRANT",
    order: 2,
    title: "หนังสือแสดงเจตนาระบุผู้รับเงินพระราชทาน",
    shortTitle: "เงินพระราชทาน",
  },
  {
    type: "WAR_RISK_INSURANCE",
    order: 3,
    title: 'หนังสือแสดงเจตนาระบุผู้รับเงินค่าสินไหมทดแทนประกันชีวิต โครงการประกันชีวิตทหาร "แบบภัยสงคราม"',
    shortTitle: 'ประกันชีวิต "แบบภัยสงคราม"',
  },
  {
    type: "ANNEX_KHOR_SUCCESSION",
    order: 4,
    title: "ผนวก ข หนังสือแสดงเจตนาระบุการรับสิทธิบรรจุทายาท",
    shortTitle: "ผนวก ข บรรจุทายาท",
    formCode: "ผนวก ข",
  },
  {
    type: "BTC_4_COMPENSATION",
    order: 5,
    title: "หนังสือแสดงเจตนาระบุตัวผู้รับเงินค่าทดแทน (แบบ บ.ท.ช.๔)",
    shortTitle: "เงินค่าทดแทน (บ.ท.ช.๔)",
    formCode: "แบบ บ.ท.ช.๔",
  },
  {
    type: "SJR_2_PENSION_TRANSFER",
    order: 6,
    title: "หนังสือแสดงเจตนาขอให้โอนเงินเบี้ยหวัดบำเหน็จบำนาญเข้าบัญชีฝากธนาคารของบุคคลอื่น (แบบ สจร.๒)",
    shortTitle: "โอนเบี้ยหวัดบำเหน็จฯ (สจร.๒)",
    formCode: "แบบ สจร.๒",
  },
  {
    type: "PITAKPHOL_MOD_INSURANCE",
    order: 7,
    title: "หนังสือแสดงเจตนาระบุผู้รับเงิน (สินไหม พิทักษ์พล กห.)",
    shortTitle: "สินไหม พิทักษ์พล กห.",
    formCode: "พิทักษ์พล กห.",
  },
];

const VALID_INTENT_TYPES = new Set<string>(HEIR_INTENT_DOC_DEFINITIONS.map((d) => d.type));

export function extractHeirIntentDocuments(rawJson: string | null | undefined): HeirIntentAttachment[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: any) =>
        item &&
        typeof item === "object" &&
        typeof item.intentDocType === "string" &&
        VALID_INTENT_TYPES.has(item.intentDocType) &&
        typeof item.dataUrl === "string"
    );
  } catch {
    return [];
  }
}

export function mergeHeirIntentDocuments(
  existingRawJson: string | null | undefined,
  newIntentDocs: HeirIntentAttachment[]
): string {
  let existingOthers: any[] = [];
  if (existingRawJson) {
    try {
      const parsed = JSON.parse(existingRawJson);
      if (Array.isArray(parsed)) {
        existingOthers = parsed.filter(
          (item: any) => !(item && typeof item === "object" && typeof item.intentDocType === "string" && VALID_INTENT_TYPES.has(item.intentDocType))
        );
      }
    } catch {
      existingOthers = [];
    }
  }

  const sanitizedIntent = (newIntentDocs || [])
    .filter(
      (d) =>
        d &&
        VALID_INTENT_TYPES.has(d.intentDocType) &&
        typeof d.dataUrl === "string" &&
        (d.dataUrl.startsWith("data:image/") || d.dataUrl.startsWith("data:application/pdf"))
    )
    .map((d) => ({
      intentDocType: d.intentDocType,
      fileName: String(d.fileName || "document").slice(0, 200),
      mimeType: String(d.mimeType || "application/octet-stream"),
      fileSize: Math.max(0, Number(d.fileSize || 0)),
      dataUrl: d.dataUrl,
      documentNo: String(d.documentNo || "").trim().slice(0, 100),
      note: String(d.note || "").trim().slice(0, 300),
      uploadedAt: String(d.uploadedAt || new Date().toISOString()),
    }));

  // Deduplicate by intentDocType (keep latest)
  const byType = new Map<HeirIntentDocType, HeirIntentAttachment>();
  for (const item of sanitizedIntent) {
    byType.set(item.intentDocType, item);
  }

  return JSON.stringify([...existingOthers, ...Array.from(byType.values())]);
}

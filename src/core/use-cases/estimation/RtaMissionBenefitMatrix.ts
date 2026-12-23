/**
 * RtaMissionBenefitMatrix
 *
 * Single source of truth encoding the official RTA Benefit Summary Table:
 * "ตารางสรุปสิทธิ กำลังพล (จชต.).pdf" (สิทธิภายใน กห. : ทบ. / ทท. / กห.)
 *
 * Covers all 3 Mission Types:
 *   1. ROUTINE_SERVICE  — ปกติ
 *   2. BORDER_DEFENSE   — แผนป้องกันประเทศ
 *   3. SOUTHERN_BORDER  — จชต.
 *
 * Covers 4 Personnel Categories (grouped in PDF as น./ส. and พลฯ/อส.ทพ.):
 *   - OFFICER  (นายทหารสัญญาบัตร)
 *   - NCO      (นายทหารประทวน)
 *   - ENLISTED (พลทหาร / ทหารกองประจำการ)
 *   - RANGER   (อส.ทพ. / อาสาสมัครทหารพราน)
 *
 * Covers 3 Loss Types:
 *   - DEATH      (เสียชีวิต)
 *   - DISABILITY (พิการทุพพลภาพ)
 *   - INJURY     (บาดเจ็บ)
 */

export type RtaMissionType = "ROUTINE_SERVICE" | "BORDER_DEFENSE" | "SOUTHERN_BORDER";
export type RtaPersonnelGroup = "OFFICER" | "NCO" | "ENLISTED" | "RANGER";
export type RtaLossCase = "DEATH" | "DISABILITY" | "INJURY";
export type BenefitAgency = "ทบ." | "ทท." | "กห.";

export interface RtaBenefitLineItem {
  id: string;
  agency: BenefitAgency;
  name: string;
  amount: number;
  note: string;
  category: "LUMP_SUM" | "MONTHLY" | "ANNUAL" | "NON_MONETARY";
}

export interface RtaMissionBenefitInput {
  missionType: RtaMissionType;
  personnelGroup: RtaPersonnelGroup;
  lossCase: RtaLossCase;
  salary: number;
  normalYears: number;
  multiplierYears: number;
  childrenCount: number;
  /** พักรักษาตัวเกิน 20 วัน (มีผลกับเงินบำรุงขวัญ +10,000 และเงินสงเคราะห์ อส.ทพ. กรณีบาดเจ็บ +2,000) */
  hospitalOver20Days?: boolean;
  /** กรณีฝึก/เสี่ยงภัย สำหรับภารกิจ "ปกติ" (สินไหมทดแทน 300,000 vs เสียชีวิตปกติ 60,000) */
  isTrainingOrRisk?: boolean;
  /** ระดับทุนการศึกษาต่อบุตร 1 คน สำหรับคำนวณยอดรวมรายปี */
  scholarshipTier?: "PRIMARY" | "SECONDARY" | "UNIVERSITY";
}

export interface RtaMissionBenefitResult {
  lumpSumItems: RtaBenefitLineItem[];
  monthlyItems: RtaBenefitLineItem[];
  annualItems: RtaBenefitLineItem[];
  nonMonetaryItems: RtaBenefitLineItem[];
  totalLumpSum: number;
  totalMonthly: number;
  totalAnnual: number;
  promotionNote: string;
}

export const MISSION_META: Record<
  RtaMissionType,
  { id: RtaMissionType; order: number; label: string; shortLabel: string; description: string }
> = {
  ROUTINE_SERVICE: {
    id: "ROUTINE_SERVICE",
    order: 1,
    label: "1. ปกติ",
    shortLabel: "ปกติ",
    description: "การปฏิบัติราชการปกติ / กรณีฝึกหรือเสี่ยงภัย",
  },
  BORDER_DEFENSE: {
    id: "BORDER_DEFENSE",
    order: 2,
    label: "2. แผนป้องกันประเทศ",
    shortLabel: "แผนป้องกันประเทศ",
    description: "กองกำลังป้องกันชายแดนตามแผนป้องกันประเทศ",
  },
  SOUTHERN_BORDER: {
    id: "SOUTHERN_BORDER",
    order: 3,
    label: "3. จชต.",
    shortLabel: "จชต.",
    description: "จังหวัดชายแดนภาคใต้ (สิทธิ ทบ. + ทท. + กห.)",
  },
};

export const RTA_SCHOLARSHIP_RATES = {
  PRIMARY: { label: "อนุบาล-ม.ต้น", army: 6000, southern: 7500 },
  SECONDARY: { label: "ม.ปลาย/ปวช./ปวส.", army: 9000, southern: 18500 },
  UNIVERSITY: { label: "ป.ตรี / อุดมศึกษา", army: 15000, southern: 25000 },
} as const;

export function calculateRtaMissionBenefits(
  input: RtaMissionBenefitInput
): RtaMissionBenefitResult {
  const {
    missionType,
    personnelGroup,
    lossCase,
    salary,
    normalYears,
    multiplierYears,
    childrenCount,
    hospitalOver20Days = false,
    isTrainingOrRisk = false,
    scholarshipTier = "SECONDARY",
  } = input;

  const isRanger = personnelGroup === "RANGER";
  const isEnlisted = personnelGroup === "ENLISTED";
  const isOfficerOrNco = personnelGroup === "OFFICER" || personnelGroup === "NCO";
  const isSouthern = missionType === "SOUTHERN_BORDER";
  const isBorder = missionType === "BORDER_DEFENSE";
  const isRoutine = missionType === "ROUTINE_SERVICE";
  const isFieldMission = isSouthern || isBorder;

  const safeSalary = Math.max(0, Number(salary) || 0);
  const totalServiceYears = Math.max(0, (Number(normalYears) || 0) + (Number(multiplierYears) || 0));
  const cappedChildren = Math.min(3, Math.max(0, Math.floor(Number(childrenCount) || 0)));

  const lumpSumItems: RtaBenefitLineItem[] = [];
  const monthlyItems: RtaBenefitLineItem[] = [];
  const annualItems: RtaBenefitLineItem[] = [];
  const nonMonetaryItems: RtaBenefitLineItem[] = [];

  // ── การปูนบำเหน็จพิเศษ และ พ.ส.ร. ─────────────────────────────────────────
  let promotionNote = "ไม่มีการปูนบำเหน็จพิเศษ (ภารกิจปกติ)";
  if (isFieldMission) {
    promotionNote =
      lossCase === "INJURY"
        ? "ได้รับเป็น พ.ส.ร. (ตามพฤติกรรม)"
        : "เลื่อนชั้นเงินเดือน ยศ เครื่องราชฯ (ตามพฤติกรรม)";
  }

  // ── 1. เงินบำรุงขวัญตามพฤติกรรม (ทบ.) ─────────────────────────────────────
  if (isFieldMission) {
    if (lossCase === "DEATH") {
      lumpSumItems.push({
        id: "morale-grant",
        agency: "ทบ.",
        name: "เงินบำรุงขวัญตามพฤติกรรม",
        amount: 40000,
        note: "กรณีเสียชีวิตจากการปฏิบัติหน้าที่",
        category: "LUMP_SUM",
      });
    } else {
      const amount = hospitalOver20Days ? 20000 : 10000;
      lumpSumItems.push({
        id: "morale-grant",
        agency: "ทบ.",
        name: "เงินบำรุงขวัญตามพฤติกรรม",
        amount,
        note: hospitalOver20Days
          ? "10,000 + รักษาตัวเกิน 20 วัน รับเพิ่ม 10,000 บาท"
          : "พื้นฐาน 10,000 บาท (รักษาตัวเกิน 20 วัน รับเพิ่ม 10,000)",
        category: "LUMP_SUM",
      });
    }
  }

  // ── 2. เงินพระราชทานตามพฤติกรรม (ทบ.) ───────────────────────────────────
  if (isFieldMission) {
    lumpSumItems.push({
      id: "royal-grant",
      agency: "ทบ.",
      name: "เงินพระราชทานตามพฤติกรรม",
      amount: lossCase === "DEATH" ? 50000 : 30000,
      note:
        lossCase === "DEATH"
          ? "กรณีเสียชีวิตจากการปฏิบัติหน้าที่"
          : "สูญเสียอวัยวะ/บาดเจ็บ ได้รับทันที",
      category: "LUMP_SUM",
    });
  }

  // ── 3. เงินฌาปนกิจฯ สมาชิก (ทบ.) ──────────────────────────────────────────
  if (lossCase === "DEATH") {
    lumpSumItems.push({
      id: "cremation-fund",
      agency: "ทบ.",
      name: "เงินฌาปนกิจฯ (สมาชิก)",
      amount: 210000,
      note: "จ่ายแก่ทายาทกรณีเสียชีวิต (ทุกภารกิจ)",
      category: "LUMP_SUM",
    });
  }

  // ── 4. สินไหมทดแทนประกันชีวิต (ทบ.) ──────────────────────────────────────
  if (lossCase === "DEATH" || lossCase === "DISABILITY") {
    if (isFieldMission) {
      lumpSumItems.push({
        id: "insurance-rta",
        agency: "ทบ.",
        name: "สินไหมทดแทน (ทบ.)",
        amount: 800000,
        note: lossCase === "DISABILITY" ? "จ่ายเมื่อปลดพิการทุพพลภาพ" : "กรณีเสียชีวิตจากการปฏิบัติหน้าที่",
        category: "LUMP_SUM",
      });
    } else if (isRoutine) {
      const amt = isTrainingOrRisk ? 300000 : 60000;
      lumpSumItems.push({
        id: "insurance-rta",
        agency: "ทบ.",
        name: "สินไหมทดแทน (ทบ.)",
        amount: amt,
        note: `${lossCase === "DISABILITY" ? "เมื่อปลดพิการ • " : ""}${
          isTrainingOrRisk ? "กรณีฝึก/เสี่ยงภัย 300,000 บาท" : "เสียชีวิต/พิการปกติ 60,000 บาท"
        }`,
        category: "LUMP_SUM",
      });
    }
  }

  // ── 5. เงิน ชทค. (ทบ.) — ยกเว้น พลทหาร (ENLISTED) ─────────────────────────
  if (isFieldMission && !isEnlisted) {
    const chotokAmount = lossCase === "DEATH" ? Math.max(3000, safeSalary) : 500;
    lumpSumItems.push({
      id: "chotok-aid",
      agency: "ทบ.",
      name: "เงิน ชทค. (ช่วยเหลือกำลังพล)",
      amount: chotokAmount,
      note:
        lossCase === "DEATH"
          ? "เท่าเงินเดือนรายเดือน แต่ไม่น้อยกว่า 3,000 บาท"
          : "อัตรา 500 บาท (ยกเว้น พลฯ)",
      category: "LUMP_SUM",
    });
  }

  // ── 6. เงินสงเคราะห์ อส.ทพ. (ทบ.) — เฉพาะ อส.ทพ. ─────────────────────────
  if (isRanger) {
    if (lossCase === "DEATH" || lossCase === "DISABILITY") {
      lumpSumItems.push({
        id: "ranger-welfare-rta",
        agency: "ทบ.",
        name: "เงินสงเคราะห์ อส.ทพ.",
        amount: 20000,
        note: isFieldMission ? "เพิ่มเติมจากสินไหม (เฉพาะ อส.ทพ.)" : "เฉพาะ อส.ทพ.",
        category: "LUMP_SUM",
      });
    } else if (lossCase === "INJURY" && hospitalOver20Days) {
      lumpSumItems.push({
        id: "ranger-welfare-rta",
        agency: "ทบ.",
        name: "เงินสงเคราะห์ อส.ทพ.",
        amount: 2000,
        note: "รักษาตัวเกิน 20 วัน ได้เพิ่ม 2,000 บาท (เฉพาะ อส.ทพ.)",
        category: "LUMP_SUM",
      });
    }
  }

  // ── 7. สินไหมทดแทน (ทท.) — เฉพาะภารกิจ จชต. ──────────────────────────────
  if (isSouthern && (lossCase === "DEATH" || lossCase === "DISABILITY")) {
    lumpSumItems.push({
      id: "insurance-rtarf",
      agency: "ทท.",
      name: "สินไหมทดแทน (ทท.)",
      amount: 500000,
      note: "สิทธิเฉพาะพื้นที่ จชต.",
      category: "LUMP_SUM",
    });
  }

  // ── 8. เงินช่วยเหลือ อส.ทพ. (กห.) = เงินเดือน × เวลาทำงานทวีคูณ ───────────
  if (isRanger && (lossCase === "DEATH" || lossCase === "DISABILITY")) {
    const modRangerAid = Math.round(safeSalary * totalServiceYears);
    lumpSumItems.push({
      id: "ranger-mod-aid",
      agency: "กห.",
      name: "เงินช่วยเหลือ อส.ทพ. (กห.)",
      amount: modRangerAid,
      note: `เงินเดือน × เวลาทำงานทวีคูณ (${totalServiceYears.toFixed(1)} ปี) เฉพาะ อส.ทพ.`,
      category: "LUMP_SUM",
    });
  }

  // ── 9. เงินช่วยเหลือฯ รายเดือน (ทบ.) — กรณีพิการทุพพลภาพในสนาม ───────────
  if (isFieldMission && lossCase === "DISABILITY") {
    monthlyItems.push({
      id: "monthly-disability-aid",
      agency: "ทบ.",
      name: "เงินช่วยเหลือฯ กำลังพลปลดพิการ",
      amount: 2000,
      note: "เดือนละ 2,000 บาท",
      category: "MONTHLY",
    });
  }

  // ── 10. เงินช่วยเหลือครอบครัวที่มาดูแลฯ ณ รพ.รร.6 (ทบ.) ────────────────────
  if (isFieldMission && (lossCase === "DISABILITY" || lossCase === "INJURY")) {
    const familyAid =
      isBorder && (lossCase === "INJURY" || (!isOfficerOrNco && lossCase === "DISABILITY"))
        ? 2000
        : 1000;
    monthlyItems.push({
      id: "hospital-family-aid",
      agency: "ทบ.",
      name: "เงินช่วยเหลือครอบครัวที่มาดูแลฯ ณ รพ.รร.6",
      amount: familyAid,
      note: `ครอบครัว ${familyAid.toLocaleString("th-TH")}/เดือน`,
      category: "MONTHLY",
    });
    monthlyItems.push({
      id: "hospital-food-aid",
      agency: "ทบ.",
      name: "ค่าอาหารผู้ดูแลฯ ณ รพ.รร.6 (ประมาณ 30 วัน)",
      amount: 120 * 30,
      note: "อาหาร 120 บาท/วัน (ประมาณการต่อเดือน)",
      category: "MONTHLY",
    });
    monthlyItems.push({
      id: "hospital-personnel-aid",
      agency: "ทบ.",
      name: "เงินช่วยเหลือกำลังพล ณ รพ.รร.6",
      amount: 4000,
      note: "กำลังพล 4,000 บาท/เดือน",
      category: "MONTHLY",
    });
  }

  // ── 11. ทุนการศึกษา ทบ. (ไม่เกิน 3 ราย) ────────────────────────────────────
  if (isFieldMission && (lossCase === "DEATH" || lossCase === "DISABILITY") && cappedChildren > 0) {
    const rate = RTA_SCHOLARSHIP_RATES[scholarshipTier];
    annualItems.push({
      id: "scholarship-rta",
      agency: "ทบ.",
      name: `ทุนการศึกษา ทบ. (${cappedChildren} ราย • ไม่เกิน 3 ราย)`,
      amount: rate.army * cappedChildren,
      note: "อนุบาล-ม.ต้น 6,000 / ม.ปลาย-ปวส. 9,000 / ป.ตรี 15,000 ต่อปี",
      category: "ANNUAL",
    });
  }

  // ── 12. ทุนการศึกษา จชต. (ทท.) — เฉพาะภารกิจ จชต. ────────────────────────
  if (isSouthern && (lossCase === "DEATH" || lossCase === "DISABILITY") && cappedChildren > 0) {
    const rate = RTA_SCHOLARSHIP_RATES[scholarshipTier];
    annualItems.push({
      id: "scholarship-rtarf-south",
      agency: "ทท.",
      name: `ทุนการศึกษา จชต. (${cappedChildren} ราย)`,
      amount: rate.southern * cappedChildren,
      note: "อนุบาล-ม.ต้น 7,500 / ประถม 12,500 / มัธยม 18,500 / อุดมศึกษา 25,000 ต่อปี",
      category: "ANNUAL",
    });
  }

  // ── 13. สิทธิประโยชน์มิใช่ตัวเงิน (ทบ.) ────────────────────────────────────
  if (isFieldMission && (lossCase === "DEATH" || lossCase === "DISABILITY")) {
    nonMonetaryItems.push(
      {
        id: "nm-promotion",
        agency: "ทบ.",
        name: "การปูนบำเหน็จพิเศษ และ พ.ส.ร.",
        amount: 0,
        note: promotionNote,
        category: "NON_MONETARY",
      },
      {
        id: "nm-heir-succession",
        agency: "ทบ.",
        name: "บรรจุทายาททดแทน (1 : 1)",
        amount: 0,
        note: "เข้ารับราชการทดแทน 1 อัตราต่อกำลังพล 1 นาย",
        category: "NON_MONETARY",
      },
      {
        id: "nm-housing",
        agency: "ทบ.",
        name: "การช่วยเหลือด้านที่พักอาศัย",
        amount: 0,
        note: "สิทธิบ้านพักหน่วย",
        category: "NON_MONETARY",
      },
      {
        id: "nm-medical",
        agency: "ทบ.",
        name: "สิทธิรักษาพยาบาลทายาท",
        amount: 0,
        note: "บิดา มารดา คู่สมรส บุตร",
        category: "NON_MONETARY",
      }
    );
  } else if (isFieldMission && lossCase === "INJURY") {
    nonMonetaryItems.push({
      id: "nm-promotion",
      agency: "ทบ.",
      name: "การปูนบำเหน็จพิเศษ และ พ.ส.ร.",
      amount: 0,
      note: promotionNote,
      category: "NON_MONETARY",
    });
  }

  const totalLumpSum = lumpSumItems.reduce((sum, item) => sum + item.amount, 0);
  const totalMonthly = monthlyItems.reduce((sum, item) => sum + item.amount, 0);
  const totalAnnual = annualItems.reduce((sum, item) => sum + item.amount, 0);

  return {
    lumpSumItems,
    monthlyItems,
    annualItems,
    nonMonetaryItems,
    totalLumpSum,
    totalMonthly,
    totalAnnual,
    promotionNote,
  };
}

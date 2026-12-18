export type FamilyMemberRelation =
  | "FATHER"
  | "MOTHER"
  | "OLDER_BROTHER"
  | "OLDER_SISTER"
  | "YOUNGER_BROTHER"
  | "YOUNGER_SISTER";

export interface ExtendedFamilyMember {
  id: string;
  relation: FamilyMemberRelation;
  /** ลำดับทายาทโดยธรรมตาม ป.พ.พ. มาตรา 1629: 2 = บิดา-มารดา, 3 = พี่น้องร่วมบิดามารดา, 4 = พี่น้องร่วมบิดาหรือมารดา */
  heirOrder: number;
  title: string;
  firstName: string;
  lastName: string;
  nationalId?: string;
  age?: number;
  isAlive: boolean;
  educationLevel: string;
  occupation: string;
  monthlyIncome: number;
  phone: string;
  address: string;
  notes?: string;
}

export const MAX_HOUSE_PHOTOS = 4;
export const MAX_ISLAMIC_SPOUSES = 4;

export interface HousePhotoItem {
  id: string;
  url: string;
  caption: string;
  uploadedAt: string;
}

export interface SpouseExtraInfo {
  educationLevel?: string;
  occupation?: string;
  monthlyIncome?: number;
}

export interface AdditionalSpouseRecord {
  id: string;
  spouseOrder: number; // 2, 3, 4
  nationalId: string;
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  age?: number;
  isAlive: boolean;
  isLegallyMarried: boolean;
  marriageCertNumber?: string;
  educationLevel?: string;
  occupation?: string;
  monthlyIncome?: number;
  phone?: string;
  address?: string;
  bankName?: string;
  bankAccountNumber?: string;
  hasPensionRights?: boolean;
  allocationPercentage: number;
}

export interface ChildExtraInfo {
  occupation?: string;
  monthlyIncome?: number;
  address?: string;
}

export interface ExtendedFamilyProfile {
  father?: ExtendedFamilyMember | null;
  mother?: ExtendedFamilyMember | null;
  siblings: ExtendedFamilyMember[];
  spouseExtra?: SpouseExtraInfo;
  /** เคสพิเศษ: กำลังพลศาสนาอิสลามสามารถมีคู่สมรสตามกฎหมายได้มากกว่า 1 คน (สูงสุด 4 คน) */
  isIslamicPolygamyCase?: boolean;
  /** ข้อมูลคู่สมรสเพิ่มเติม (คนที่ 2 - 4) */
  additionalSpouses?: AdditionalSpouseRecord[];
  childrenExtra?: ChildExtraInfo[];
  housingStatus?: "OWNED" | "RENTED" | "OFFICIAL_QUARTERS" | "WITH_RELATIVES" | "OTHER";
  housingConditionNote?: string;
  housePhotos: HousePhotoItem[];
}

/**
 * Distributes total spouse allocation percentage (default 50%) evenly across N spouses,
 * ensuring the rounded 2-decimal shares sum exactly to totalQuota.
 */
export function distributeSpouseAllocations(
  count: number,
  totalQuota = 50
): number[] {
  if (count <= 0) return [];
  const base = Math.floor((totalQuota * 100) / count) / 100;
  const shares = Array.from({ length: count }, () => base);
  const remainderCents = Math.round(totalQuota * 100) - Math.round(base * 100) * count;
  for (let i = 0; i < remainderCents; i++) {
    shares[i] = Number((shares[i] + 0.01).toFixed(2));
  }
  return shares;
}

export const RELATION_LABELS: Record<FamilyMemberRelation, { label: string; heirOrder: number; heirOrderLabel: string }> = {
  FATHER: { label: "บิดา", heirOrder: 2, heirOrderLabel: "ทายาทลำดับที่ 2 (บิดามารดา)" },
  MOTHER: { label: "มารดา", heirOrder: 2, heirOrderLabel: "ทายาทลำดับที่ 2 (บิดามารดา)" },
  OLDER_BROTHER: { label: "พี่ชาย", heirOrder: 3, heirOrderLabel: "ทายาทลำดับที่ 3 (พี่น้อง)" },
  OLDER_SISTER: { label: "พี่สาว", heirOrder: 3, heirOrderLabel: "ทายาทลำดับที่ 3 (พี่น้อง)" },
  YOUNGER_BROTHER: { label: "น้องชาย", heirOrder: 3, heirOrderLabel: "ทายาทลำดับที่ 3 (พี่น้อง)" },
  YOUNGER_SISTER: { label: "น้องสาว", heirOrder: 3, heirOrderLabel: "ทายาทลำดับที่ 3 (พี่น้อง)" },
};

export const HOUSING_STATUS_LABELS: Record<NonNullable<ExtendedFamilyProfile["housingStatus"]>, string> = {
  OWNED: "บ้านพักของตนเอง / ครอบครัว",
  RENTED: "บ้านเช่า / ห้องเช่า",
  OFFICIAL_QUARTERS: "บ้านพักข้าราชการ / บ้านพักทหาร",
  WITH_RELATIVES: "อาศัยอยู่กับญาติ",
  OTHER: "อื่นๆ",
};

export const EDUCATION_OPTIONS = [
  "ไม่ได้ศึกษา",
  "ประถมศึกษา",
  "มัธยมศึกษาตอนต้น",
  "มัธยมศึกษาตอนปลาย / ปวช.",
  "อนุปริญญา / ปวส.",
  "ปริญญาตรี",
  "ปริญญาโท",
  "ปริญญาเอก",
  "กำลังศึกษา",
];

export function parseExtendedFamilyJson(raw: string | null | undefined): ExtendedFamilyProfile {
  const empty: ExtendedFamilyProfile = {
    father: null,
    mother: null,
    siblings: [],
    spouseExtra: {},
    isIslamicPolygamyCase: false,
    additionalSpouses: [],
    childrenExtra: [],
    housingStatus: "OWNED",
    housingConditionNote: "",
    housePhotos: [],
  };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return empty;
    const additionalSpouses: AdditionalSpouseRecord[] = Array.isArray(parsed.additionalSpouses)
      ? parsed.additionalSpouses.slice(0, MAX_ISLAMIC_SPOUSES - 1)
      : [];
    return {
      father: parsed.father ?? null,
      mother: parsed.mother ?? null,
      siblings: Array.isArray(parsed.siblings) ? parsed.siblings : [],
      spouseExtra: parsed.spouseExtra && typeof parsed.spouseExtra === "object" ? parsed.spouseExtra : {},
      isIslamicPolygamyCase: Boolean(parsed.isIslamicPolygamyCase) || additionalSpouses.length > 0,
      additionalSpouses,
      childrenExtra: Array.isArray(parsed.childrenExtra) ? parsed.childrenExtra : [],
      housingStatus: parsed.housingStatus || "OWNED",
      housingConditionNote: parsed.housingConditionNote || "",
      housePhotos: Array.isArray(parsed.housePhotos) ? parsed.housePhotos.slice(0, MAX_HOUSE_PHOTOS) : [],
    };
  } catch {
    return empty;
  }
}

import { prisma } from "@/infrastructure/database/prisma";

export type DoubleServiceCaseType = "DECEASED" | "DISABLED" | "COMPLETED";
export type DoubleServiceStatus = "DRAFT" | "ISSUED";

export interface DoubleServiceCertificateRecord {
  id: string;
  personnelId: string | null;
  certNumber: string | null;
  certYearBE: string;
  issuingOffice: string;
  issueDate: string | null; // YYYY-MM-DD
  militaryId: string | null;
  citizenId: string | null;
  rank: string;
  firstName: string;
  lastName: string;
  position: string | null;
  unit: string | null;
  dutyOrderNo: string | null;
  dutyOrderDate: string | null; // YYYY-MM-DD
  dutyStartDate: string | null; // YYYY-MM-DD
  caseType: DoubleServiceCaseType;
  eventDate: string | null; // YYYY-MM-DD
  periodStartDate: string | null; // YYYY-MM-DD
  periodEndDate: string | null; // YYYY-MM-DD
  totalYears: number;
  totalMonths: number;
  totalDays: number;
  signerRank: string;
  signerName: string;
  signerPosition1: string;
  signerPosition2: string;
  status: DoubleServiceStatus;
  remarks: string | null;
  createdByUserId: string | null;
  createdByUserName: string | null;
  updatedByUserId: string | null;
  updatedByUserName: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DoubleServiceCertificateInput = {
  personnelId?: string | null;
  certNumber?: string | null;
  certYearBE?: string;
  issuingOffice?: string;
  issueDate?: string | null;
  militaryId?: string | null;
  citizenId?: string | null;
  rank: string;
  firstName: string;
  lastName: string;
  position?: string | null;
  unit?: string | null;
  dutyOrderNo?: string | null;
  dutyOrderDate?: string | null;
  dutyStartDate?: string | null;
  caseType?: DoubleServiceCaseType;
  eventDate?: string | null;
  periodStartDate?: string | null;
  periodEndDate?: string | null;
  totalYears?: number;
  totalMonths?: number;
  totalDays?: number;
  signerRank?: string;
  signerName?: string;
  signerPosition1?: string;
  signerPosition2?: string;
  status?: DoubleServiceStatus;
  remarks?: string | null;
  createdByUserId?: string | null;
  createdByUserName?: string | null;
  updatedByUserId?: string | null;
  updatedByUserName?: string | null;
};

const globalStore = globalThis as unknown as {
  __werRtaDoubleServiceStore?: DoubleServiceCertificateRecord[];
};

const fallbackStore = globalStore.__werRtaDoubleServiceStore ?? [];
if (process.env.NODE_ENV !== "production") {
  globalStore.__werRtaDoubleServiceStore = fallbackStore;
}

function toIsoDate(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function toDateObj(val: Date | string | null | undefined): Date | null {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  const d = val instanceof Date ? val : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toSafeInt(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function normalize(row: any): DoubleServiceCertificateRecord {
  const ct = String(row.caseType || "COMPLETED").toUpperCase();
  const caseType: DoubleServiceCaseType =
    ct === "DECEASED" || ct === "DISABLED" || ct === "COMPLETED" ? ct : "COMPLETED";
  const st = String(row.status || "DRAFT").toUpperCase();
  const status: DoubleServiceStatus = st === "ISSUED" ? "ISSUED" : "DRAFT";

  return {
    id: String(row.id),
    personnelId: row.personnelId ?? null,
    certNumber: row.certNumber ?? null,
    certYearBE: String(row.certYearBE || new Date().getFullYear() + 543),
    issuingOffice: String(row.issuingOffice || "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก"),
    issueDate: toIsoDate(row.issueDate),
    militaryId: row.militaryId ?? null,
    citizenId: row.citizenId ?? null,
    rank: String(row.rank || ""),
    firstName: String(row.firstName || ""),
    lastName: String(row.lastName || ""),
    position: row.position ?? null,
    unit: row.unit ?? null,
    dutyOrderNo: row.dutyOrderNo ?? null,
    dutyOrderDate: toIsoDate(row.dutyOrderDate),
    dutyStartDate: toIsoDate(row.dutyStartDate),
    caseType,
    eventDate: toIsoDate(row.eventDate),
    periodStartDate: toIsoDate(row.periodStartDate),
    periodEndDate: toIsoDate(row.periodEndDate),
    totalYears: toSafeInt(row.totalYears),
    totalMonths: toSafeInt(row.totalMonths),
    totalDays: toSafeInt(row.totalDays),
    signerRank: String(row.signerRank || "พันเอก"),
    signerName: String(row.signerName || "ธราทร ชาญแก่นจันทร์"),
    signerPosition1: String(
      row.signerPosition1 || "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน"
    ),
    signerPosition2: String(row.signerPosition2 || "เจ้ากรมกำลังพลทหารบก"),
    status,
    remarks: row.remarks ?? null,
    createdByUserId: row.createdByUserId ?? null,
    createdByUserName: row.createdByUserName ?? null,
    updatedByUserId: row.updatedByUserId ?? null,
    updatedByUserName: row.updatedByUserName ?? null,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function getModel(): any {
  return (prisma as any).doubleServiceCertificate;
}

export class DoubleServiceCertificateRepository {
  async findMany(params?: {
    search?: string;
    status?: string;
    caseType?: string;
    personnelId?: string;
  }): Promise<DoubleServiceCertificateRecord[]> {
    let rows: DoubleServiceCertificateRecord[] = [];
    const model = getModel();

    if (model?.findMany) {
      try {
        const dbRows = await model.findMany({ orderBy: { createdAt: "desc" } });
        rows = dbRows.map(normalize);
      } catch {
        rows = [];
      }
    }

    if (process.env.NODE_ENV !== "production") {
      const seen = new Set(rows.map((r) => r.id));
      for (const fb of fallbackStore) {
        if (!seen.has(fb.id)) rows.push(fb);
      }
    }

    if (params?.personnelId) {
      rows = rows.filter((r) => r.personnelId === params.personnelId);
    }
    if (params?.status && params.status !== "ALL") {
      rows = rows.filter((r) => r.status === params.status);
    }
    if (params?.caseType && params.caseType !== "ALL") {
      rows = rows.filter((r) => r.caseType === params.caseType);
    }
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      rows = rows.filter((r) =>
        [
          r.certNumber,
          `${r.certNumber || ""}/${r.certYearBE}`,
          r.rank,
          r.firstName,
          r.lastName,
          `${r.rank} ${r.firstName} ${r.lastName}`,
          r.militaryId,
          r.citizenId,
          r.unit,
          r.position,
          r.dutyOrderNo,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return rows;
  }

  async findById(id: string): Promise<DoubleServiceCertificateRecord | null> {
    const model = getModel();
    if (model?.findUnique) {
      try {
        const row = await model.findUnique({ where: { id } });
        if (row) return normalize(row);
      } catch {
        // fallback
      }
    }
    if (process.env.NODE_ENV !== "production") {
      return fallbackStore.find((r) => r.id === id) ?? null;
    }
    return null;
  }

  async create(input: DoubleServiceCertificateInput): Promise<DoubleServiceCertificateRecord> {
    let validPersonnelId = input.personnelId || null;
    if (validPersonnelId && (prisma as any).militaryPersonnel?.findUnique) {
      try {
        const exists = await (prisma as any).militaryPersonnel.findUnique({
          where: { id: validPersonnelId },
          select: { id: true },
        });
        if (!exists) validPersonnelId = null;
      } catch {
        validPersonnelId = null;
      }
    }

    const dbPayload = {
      personnelId: validPersonnelId,
      certNumber: input.certNumber?.trim() || null,
      certYearBE: String(input.certYearBE || new Date().getFullYear() + 543).trim(),
      issuingOffice: input.issuingOffice?.trim() || "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก",
      issueDate: toDateObj(input.issueDate),
      militaryId: input.militaryId?.trim() || null,
      citizenId: input.citizenId?.trim() || null,
      rank: input.rank.trim(),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      position: input.position?.trim() || null,
      unit: input.unit?.trim() || null,
      dutyOrderNo: input.dutyOrderNo?.trim() || null,
      dutyOrderDate: toDateObj(input.dutyOrderDate),
      dutyStartDate: toDateObj(input.dutyStartDate),
      caseType: input.caseType || "COMPLETED",
      eventDate: toDateObj(input.eventDate),
      periodStartDate: toDateObj(input.periodStartDate),
      periodEndDate: toDateObj(input.periodEndDate),
      totalYears: toSafeInt(input.totalYears),
      totalMonths: toSafeInt(input.totalMonths),
      totalDays: toSafeInt(input.totalDays),
      signerRank: input.signerRank?.trim() || "พันเอก",
      signerName: input.signerName?.trim() || "ธราทร ชาญแก่นจันทร์",
      signerPosition1:
        input.signerPosition1?.trim() ||
        "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน",
      signerPosition2: input.signerPosition2?.trim() || "เจ้ากรมกำลังพลทหารบก",
      status: input.status === "ISSUED" ? "ISSUED" : "DRAFT",
      remarks: input.remarks?.trim() || null,
      createdByUserId: input.createdByUserId ?? null,
      createdByUserName: input.createdByUserName ?? null,
      updatedByUserId: input.updatedByUserId ?? null,
      updatedByUserName: input.updatedByUserName ?? null,
    };

    const model = getModel();
    if (model?.create) {
      try {
        const created = await model.create({ data: dbPayload });
        return normalize(created);
      } catch (err) {
        if (process.env.NODE_ENV === "production") throw err;
      }
    }

    const now = new Date();
    const record = normalize({
      ...dbPayload,
      id: `dsc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    });
    fallbackStore.unshift(record);
    return record;
  }

  async update(
    id: string,
    input: Partial<DoubleServiceCertificateInput>
  ): Promise<DoubleServiceCertificateRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const dbPayload: Record<string, any> = {};
    if (input.personnelId !== undefined) dbPayload.personnelId = input.personnelId || null;
    if (input.certNumber !== undefined) dbPayload.certNumber = input.certNumber?.trim() || null;
    if (input.certYearBE !== undefined) dbPayload.certYearBE = String(input.certYearBE).trim();
    if (input.issuingOffice !== undefined) dbPayload.issuingOffice = input.issuingOffice.trim();
    if (input.issueDate !== undefined) dbPayload.issueDate = toDateObj(input.issueDate);
    if (input.militaryId !== undefined) dbPayload.militaryId = input.militaryId?.trim() || null;
    if (input.citizenId !== undefined) dbPayload.citizenId = input.citizenId?.trim() || null;
    if (input.rank !== undefined) dbPayload.rank = input.rank.trim();
    if (input.firstName !== undefined) dbPayload.firstName = input.firstName.trim();
    if (input.lastName !== undefined) dbPayload.lastName = input.lastName.trim();
    if (input.position !== undefined) dbPayload.position = input.position?.trim() || null;
    if (input.unit !== undefined) dbPayload.unit = input.unit?.trim() || null;
    if (input.dutyOrderNo !== undefined) dbPayload.dutyOrderNo = input.dutyOrderNo?.trim() || null;
    if (input.dutyOrderDate !== undefined) dbPayload.dutyOrderDate = toDateObj(input.dutyOrderDate);
    if (input.dutyStartDate !== undefined) dbPayload.dutyStartDate = toDateObj(input.dutyStartDate);
    if (input.caseType !== undefined) dbPayload.caseType = input.caseType;
    if (input.eventDate !== undefined) dbPayload.eventDate = toDateObj(input.eventDate);
    if (input.periodStartDate !== undefined) dbPayload.periodStartDate = toDateObj(input.periodStartDate);
    if (input.periodEndDate !== undefined) dbPayload.periodEndDate = toDateObj(input.periodEndDate);
    if (input.totalYears !== undefined) dbPayload.totalYears = toSafeInt(input.totalYears);
    if (input.totalMonths !== undefined) dbPayload.totalMonths = toSafeInt(input.totalMonths);
    if (input.totalDays !== undefined) dbPayload.totalDays = toSafeInt(input.totalDays);
    if (input.signerRank !== undefined) dbPayload.signerRank = input.signerRank.trim();
    if (input.signerName !== undefined) dbPayload.signerName = input.signerName.trim();
    if (input.signerPosition1 !== undefined) dbPayload.signerPosition1 = input.signerPosition1.trim();
    if (input.signerPosition2 !== undefined) dbPayload.signerPosition2 = input.signerPosition2.trim();
    if (input.status !== undefined) dbPayload.status = input.status === "ISSUED" ? "ISSUED" : "DRAFT";
    if (input.remarks !== undefined) dbPayload.remarks = input.remarks?.trim() || null;
    if (input.updatedByUserId !== undefined) dbPayload.updatedByUserId = input.updatedByUserId;
    if (input.updatedByUserName !== undefined) dbPayload.updatedByUserName = input.updatedByUserName;

    const model = getModel();
    if (model?.update) {
      try {
        const updated = await model.update({ where: { id }, data: dbPayload });
        const normalized = normalize(updated);
        const idx = fallbackStore.findIndex((r) => r.id === id);
        if (idx >= 0) fallbackStore[idx] = normalized;
        return normalized;
      } catch (err) {
        if (process.env.NODE_ENV === "production") throw err;
      }
    }

    const idx = fallbackStore.findIndex((r) => r.id === id);
    if (idx < 0) return null;
    const next = normalize({ ...fallbackStore[idx], ...dbPayload, updatedAt: new Date() });
    fallbackStore[idx] = next;
    return next;
  }

  async delete(id: string): Promise<boolean> {
    const model = getModel();
    let deleted = false;
    if (model?.delete) {
      try {
        await model.delete({ where: { id } });
        deleted = true;
      } catch {
        // fallback
      }
    }
    const idx = fallbackStore.findIndex((r) => r.id === id);
    if (idx >= 0) {
      fallbackStore.splice(idx, 1);
      deleted = true;
    }
    return deleted;
  }
}

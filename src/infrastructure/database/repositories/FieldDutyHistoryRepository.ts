import { prisma } from "@/infrastructure/database/prisma";

export type FieldDutyStatus = "ACTIVE" | "COMPLETED";

export interface FieldDutyHistoryRecord {
  id: string;
  personnelId: string;
  fieldPosition: string | null;
  fieldUnit: string | null;
  missionCategory: string | null;
  dutyOrderNo: string | null;
  dutyOrderDate: string | null; // YYYY-MM-DD
  startDate: string | null; // YYYY-MM-DD (วันที่เริ่มปฏิบัติหน้าที่ตามคำสั่ง)
  releaseOrderNo: string | null; // เลขที่คำสั่งพ้นหน้าที่
  releaseOrderDate: string | null; // YYYY-MM-DD
  releaseDate: string | null; // YYYY-MM-DD (วันที่พ้นตามคำสั่งพ้นหน้าที่)
  countedEndDate: string | null; // YYYY-MM-DD (ลดลงมา 1 วัน ตามคำสั่งพ้นหน้าที่)
  totalYears: number;
  totalMonths: number;
  totalDays: number;
  status: FieldDutyStatus;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FieldDutyHistoryInput {
  personnelId: string;
  fieldPosition?: string | null;
  fieldUnit?: string | null;
  missionCategory?: string | null;
  dutyOrderNo?: string | null;
  dutyOrderDate?: string | null;
  startDate?: string | null;
  releaseOrderNo?: string | null;
  releaseOrderDate?: string | null;
  releaseDate?: string | null;
  countedEndDate?: string | null;
  totalYears?: number;
  totalMonths?: number;
  totalDays?: number;
  status?: FieldDutyStatus;
  remarks?: string | null;
}

const globalStore = globalThis as unknown as {
  __werRtaFieldDutyStore?: FieldDutyHistoryRecord[];
};
const fallbackStore = globalStore.__werRtaFieldDutyStore ?? [];
if (process.env.NODE_ENV !== "production") {
  globalStore.__werRtaFieldDutyStore = fallbackStore;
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

function subtractOneDayServer(iso: string | null): string | null {
  if (!iso) return null;
  const parts = iso.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function calcInclusiveDuration(startIso: string | null, endIso: string | null) {
  if (!startIso || !endIso) return { years: 0, months: 0, days: 0 };
  const s = startIso.slice(0, 10).split("-").map(Number);
  const e = endIso.slice(0, 10).split("-").map(Number);
  if (s.length !== 3 || e.length !== 3) return { years: 0, months: 0, days: 0 };
  const start = new Date(s[0], s[1] - 1, s[2]);
  const end = new Date(e[0], e[1] - 1, e[2]);
  if (end < start) return { years: 0, months: 0, days: 0 };

  const endPlus = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  let years = endPlus.getFullYear() - start.getFullYear();
  let months = endPlus.getMonth() - start.getMonth();
  let days = endPlus.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(endPlus.getFullYear(), endPlus.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years: Math.max(0, years), months: Math.max(0, months), days: Math.max(0, days) };
}

function normalize(row: any): FieldDutyHistoryRecord {
  const st = String(row.status || (row.releaseDate ? "COMPLETED" : "ACTIVE")).toUpperCase();
  return {
    id: String(row.id),
    personnelId: String(row.personnelId),
    fieldPosition: row.fieldPosition ?? null,
    fieldUnit: row.fieldUnit ?? null,
    missionCategory: row.missionCategory ?? null,
    dutyOrderNo: row.dutyOrderNo ?? null,
    dutyOrderDate: toIsoDate(row.dutyOrderDate),
    startDate: toIsoDate(row.startDate),
    releaseOrderNo: row.releaseOrderNo ?? null,
    releaseOrderDate: toIsoDate(row.releaseOrderDate),
    releaseDate: toIsoDate(row.releaseDate),
    countedEndDate: toIsoDate(row.countedEndDate),
    totalYears: toSafeInt(row.totalYears),
    totalMonths: toSafeInt(row.totalMonths),
    totalDays: toSafeInt(row.totalDays),
    status: st === "COMPLETED" ? "COMPLETED" : "ACTIVE",
    remarks: row.remarks ?? null,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };
}

/**
 * Sum multiple field duty durations (30 days = 1 month, 12 months = 1 year per Thai pension rules)
 */
export function sumFieldDutyDurations(items: FieldDutyHistoryRecord[]) {
  let years = 0;
  let months = 0;
  let days = 0;
  for (const item of items) {
    years += item.totalYears || 0;
    months += item.totalMonths || 0;
    days += item.totalDays || 0;
  }
  if (days >= 30) {
    months += Math.floor(days / 30);
    days = days % 30;
  }
  if (months >= 12) {
    years += Math.floor(months / 12);
    months = months % 12;
  }
  return { years, months, days };
}

function getModel(): any {
  return (prisma as any).fieldDutyHistory;
}

export class FieldDutyHistoryRepository {
  async findByPersonnelId(personnelId: string): Promise<FieldDutyHistoryRecord[]> {
    let rows: FieldDutyHistoryRecord[] = [];
    const model = getModel();

    if (model?.findMany) {
      try {
        const dbRows = await model.findMany({
          where: { personnelId },
          orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
        });
        rows = dbRows.map(normalize);
      } catch {
        rows = [];
      }
    }

    if (process.env.NODE_ENV !== "production") {
      const seen = new Set(rows.map((r) => r.id));
      for (const fb of fallbackStore) {
        if (fb.personnelId === personnelId && !seen.has(fb.id)) rows.push(fb);
      }
    }

    rows.sort((a, b) => {
      const da = a.startDate ? new Date(a.startDate).getTime() : 0;
      const db = b.startDate ? new Date(b.startDate).getTime() : 0;
      return db - da;
    });
    return rows;
  }

  async create(input: FieldDutyHistoryInput): Promise<FieldDutyHistoryRecord> {
    const startIso = toIsoDate(input.startDate);
    const releaseIso = toIsoDate(input.releaseDate);
    const countedEndIso =
      toIsoDate(input.countedEndDate) || (releaseIso ? subtractOneDayServer(releaseIso) : null);

    const hasExplicitDuration =
      input.totalYears !== undefined ||
      input.totalMonths !== undefined ||
      input.totalDays !== undefined;
    const autoDur = calcInclusiveDuration(startIso, countedEndIso);

    const dbPayload = {
      personnelId: input.personnelId,
      fieldPosition: input.fieldPosition?.trim() || null,
      fieldUnit: input.fieldUnit?.trim() || null,
      missionCategory: input.missionCategory?.trim() || null,
      dutyOrderNo: input.dutyOrderNo?.trim() || null,
      dutyOrderDate: toDateObj(input.dutyOrderDate),
      startDate: toDateObj(startIso),
      releaseOrderNo: input.releaseOrderNo?.trim() || null,
      releaseOrderDate: toDateObj(input.releaseOrderDate),
      releaseDate: toDateObj(releaseIso),
      countedEndDate: toDateObj(countedEndIso),
      totalYears: hasExplicitDuration ? toSafeInt(input.totalYears) : autoDur.years,
      totalMonths: hasExplicitDuration ? toSafeInt(input.totalMonths) : autoDur.months,
      totalDays: hasExplicitDuration ? toSafeInt(input.totalDays) : autoDur.days,
      status: input.status || (releaseIso ? "COMPLETED" : "ACTIVE"),
      remarks: input.remarks?.trim() || null,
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
      id: `fdh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    });
    fallbackStore.unshift(record);
    return record;
  }

  async update(
    id: string,
    personnelId: string,
    input: Partial<FieldDutyHistoryInput>
  ): Promise<FieldDutyHistoryRecord | null> {
    const startIso = input.startDate !== undefined ? toIsoDate(input.startDate) : undefined;
    const releaseIso = input.releaseDate !== undefined ? toIsoDate(input.releaseDate) : undefined;
    const countedEndIso =
      input.countedEndDate !== undefined
        ? toIsoDate(input.countedEndDate)
        : releaseIso !== undefined
        ? releaseIso
          ? subtractOneDayServer(releaseIso)
          : null
        : undefined;

    const dbPayload: Record<string, any> = {};
    if (input.fieldPosition !== undefined) dbPayload.fieldPosition = input.fieldPosition?.trim() || null;
    if (input.fieldUnit !== undefined) dbPayload.fieldUnit = input.fieldUnit?.trim() || null;
    if (input.missionCategory !== undefined) dbPayload.missionCategory = input.missionCategory?.trim() || null;
    if (input.dutyOrderNo !== undefined) dbPayload.dutyOrderNo = input.dutyOrderNo?.trim() || null;
    if (input.dutyOrderDate !== undefined) dbPayload.dutyOrderDate = toDateObj(input.dutyOrderDate);
    if (startIso !== undefined) dbPayload.startDate = toDateObj(startIso);
    if (input.releaseOrderNo !== undefined) dbPayload.releaseOrderNo = input.releaseOrderNo?.trim() || null;
    if (input.releaseOrderDate !== undefined) dbPayload.releaseOrderDate = toDateObj(input.releaseOrderDate);
    if (releaseIso !== undefined) dbPayload.releaseDate = toDateObj(releaseIso);
    if (countedEndIso !== undefined) dbPayload.countedEndDate = toDateObj(countedEndIso);
    if (input.totalYears !== undefined) dbPayload.totalYears = toSafeInt(input.totalYears);
    if (input.totalMonths !== undefined) dbPayload.totalMonths = toSafeInt(input.totalMonths);
    if (input.totalDays !== undefined) dbPayload.totalDays = toSafeInt(input.totalDays);
    if (input.status !== undefined) dbPayload.status = input.status;
    if (input.remarks !== undefined) dbPayload.remarks = input.remarks?.trim() || null;

    const model = getModel();
    if (model?.update) {
      try {
        const updated = await model.update({
          where: { id },
          data: dbPayload,
        });
        if (updated.personnelId !== personnelId) return null;
        return normalize(updated);
      } catch (err) {
        if (process.env.NODE_ENV === "production") throw err;
      }
    }

    const idx = fallbackStore.findIndex((r) => r.id === id && r.personnelId === personnelId);
    if (idx < 0) return null;
    const next = normalize({ ...fallbackStore[idx], ...dbPayload, updatedAt: new Date() });
    fallbackStore[idx] = next;
    return next;
  }

  async delete(id: string, personnelId: string): Promise<boolean> {
    const model = getModel();
    let deleted = false;
    if (model?.deleteMany) {
      try {
        const res = await model.deleteMany({ where: { id, personnelId } });
        deleted = res.count > 0;
      } catch {
        // fallback
      }
    }
    const idx = fallbackStore.findIndex((r) => r.id === id && r.personnelId === personnelId);
    if (idx >= 0) {
      fallbackStore.splice(idx, 1);
      deleted = true;
    }
    return deleted;
  }
}

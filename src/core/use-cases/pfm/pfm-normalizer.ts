export interface PfmNormalizedPersonnel {
  recordKey: string;
  personnelId: string;
  transactionId?: string;
  militaryId?: string;
  citizenId?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  rank: string;
  rankAbbr: string;
  slotType?: string;
  slotTypeLabel?: string;
  fieldPosition?: string;
  fieldUnit: string;
  normalUnit?: string;
  orderName?: string;
  orderNo?: string;
  orderDate?: string;
  assignedAt?: string;
  dateOfBirth?: string;
  age?: number;
  remarks?: string;
  source: "pfm_live";
  /** Precomputed lowercase strings for sub-15ms search over 90k+ records */
  _fn?: string;
  _ln?: string;
  _full?: string;
  _mil?: string;
}

/**
 * Normalizes any PFM date string (CE/BE YYYY-MM-DD, ISO timestamp, DD/MM/YYYY) into YYYY-MM-DD (CE).
 */
export function normalizePfmDateToIso(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;

  // Strip ISO time component if present (e.g. 2026-10-01T00:00:00.000Z)
  const datePart = trimmed.includes("T") ? trimmed.split("T")[0] : trimmed.split(" ")[0];

  // Match YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(datePart);
  if (isoMatch) {
    let year = parseInt(isoMatch[1], 10);
    const month = isoMatch[2].padStart(2, "0");
    const day = isoMatch[3].padStart(2, "0");
    if (year > 2400) year -= 543;
    if (year >= 1900 && year <= 2200) {
      return `${year}-${month}-${day}`;
    }
  }

  // Match DD/MM/YYYY
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(datePart);
  if (slashMatch) {
    let year = parseInt(slashMatch[3], 10);
    const month = slashMatch[2].padStart(2, "0");
    const day = slashMatch[1].padStart(2, "0");
    if (year > 2400) year -= 543;
    if (year >= 1900 && year <= 2200) {
      return `${year}-${month}-${day}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return undefined;
}

export function normalizePfmUnitPersonnel(
  raw: any,
  unitInfo: { id?: string; name?: string; groupName?: string },
  index: number
): PfmNormalizedPersonnel {
  const fullNameRaw = String(raw?.fullName || "").trim();
  const parts = fullNameRaw ? fullNameRaw.split(/\s+/) : [];
  const fn = String(raw?.firstName || parts[0] || "").trim();
  const ln = String(raw?.lastName || parts.slice(1).join(" ") || "").trim();
  const fullName = fullNameRaw || `${fn} ${ln}`.trim();
  const rank = String(raw?.rank || raw?.rankAbbr || "").trim();
  const personnelId = String(raw?.personnelId || raw?.id || "").trim();
  const transactionId = raw?.transactionId ? String(raw.transactionId).trim() : undefined;
  const fieldUnit = String(raw?.fieldUnit || unitInfo?.name || "").trim();
  const normalUnit = String(raw?.normalUnit || raw?.unit || unitInfo?.groupName || "").trim();

  // Guaranteed unique recordKey even when the same personnelId appears in multiple assignments
  const recordKey = transactionId
    ? `tx-${transactionId}`
    : `p-${personnelId || "anon"}-${unitInfo?.id || "u"}-${index}`;

  const militaryId = raw?.militaryId ? String(raw.militaryId).trim() : undefined;
  const citizenId = raw?.citizenId || raw?.nationalId ? String(raw.citizenId || raw.nationalId).replace(/\D/g, "") : undefined;

  return {
    recordKey,
    personnelId,
    transactionId,
    militaryId,
    citizenId: citizenId || undefined,
    firstName: fn,
    lastName: ln,
    fullName,
    rank,
    rankAbbr: rank,
    slotType: raw?.slotType || undefined,
    slotTypeLabel: raw?.slotTypeLabel || undefined,
    fieldPosition: raw?.fieldPosition || raw?.position || undefined,
    fieldUnit,
    normalUnit: normalUnit || undefined,
    orderName: raw?.orderName || undefined,
    orderNo: raw?.orderNo || undefined,
    orderDate: normalizePfmDateToIso(raw?.orderDate),
    assignedAt: normalizePfmDateToIso(raw?.assignedAt),
    dateOfBirth: normalizePfmDateToIso(raw?.dateOfBirth || raw?.birthDate),
    age: typeof raw?.age === "number" ? raw.age : undefined,
    remarks: raw?.remarks || undefined,
    source: "pfm_live",
    _fn: fn.toLowerCase(),
    _ln: ln.toLowerCase(),
    _full: fullName.toLowerCase(),
    _mil: (militaryId || personnelId).toLowerCase(),
  };
}

/**
 * Normalizes PFM `/api/v1/external/personnel/national-id/{nationalId}` payload
 * handling both flat objects and nested `{ personnel, assignments / currentAssignment }` shapes.
 */
export function normalizePfmNationalIdResponse(
  rawData: any,
  cleanNationalId: string
): PfmNormalizedPersonnel {
  const person = rawData?.personnel || rawData || {};
  const assignments: any[] = Array.isArray(rawData?.assignments)
    ? rawData.assignments
    : Array.isArray(person?.assignments)
    ? person.assignments
    : [];
  const latestAssignment = rawData?.currentAssignment || assignments[0] || {};
  const unitObj = latestAssignment?.unit || rawData?.unit || {};

  const merged = {
    ...latestAssignment,
    ...person,
    citizenId: cleanNationalId,
    fieldUnit:
      person.fieldUnit ||
      latestAssignment.fieldUnit ||
      latestAssignment.unitName ||
      (typeof unitObj === "string" ? unitObj : unitObj?.name) ||
      "",
    normalUnit:
      person.normalUnit ||
      (typeof person.unit === "string" ? person.unit : person.unit?.name) ||
      unitObj?.groupName ||
      "",
    fieldPosition:
      person.fieldPosition ||
      latestAssignment.fieldPosition ||
      person.position ||
      latestAssignment.position ||
      "",
    orderName: person.orderName || latestAssignment.orderName,
    orderNo: person.orderNo || latestAssignment.orderNo,
    orderDate: person.orderDate || latestAssignment.orderDate,
    assignedAt: person.assignedAt || latestAssignment.assignedAt,
  };

  return normalizePfmUnitPersonnel(
    merged,
    {
      id: typeof unitObj === "object" ? unitObj?.id : "nat",
      name: merged.fieldUnit,
      groupName: merged.normalUnit,
    },
    0
  );
}

/**
 * Deduplicates personnel list while preserving unique recordKeys.
 * When `collapseByPersonnelId` is true, keeps the most recent assignment per personnelId.
 */
export function dedupePfmResults(
  items: PfmNormalizedPersonnel[],
  collapseByPersonnelId = true
): PfmNormalizedPersonnel[] {
  const seen = new Map<string, PfmNormalizedPersonnel>();

  for (const item of items) {
    const dedupeKey = collapseByPersonnelId && item.personnelId
      ? `pid:${item.personnelId}`
      : item.recordKey;

    const existing = seen.get(dedupeKey);
    if (!existing) {
      seen.set(dedupeKey, item);
      continue;
    }

    // Prefer the record with the newer assignedAt / orderDate or richer metadata
    const curDate = item.assignedAt || item.orderDate || "";
    const prevDate = existing.assignedAt || existing.orderDate || "";
    if (curDate > prevDate) {
      seen.set(dedupeKey, item);
    }
  }

  return Array.from(seen.values());
}

/**
 * Fast case-insensitive filter over pre-indexed PFM records.
 */
export function searchPfmIndex(
  index: PfmNormalizedPersonnel[],
  query: { firstName?: string; lastName?: string; militaryId?: string; limit?: number }
): { items: PfmNormalizedPersonnel[]; total: number } {
  const fnLower = (query.firstName || "").trim().toLowerCase();
  const lnLower = (query.lastName || "").trim().toLowerCase();
  const milLower = (query.militaryId || "").trim().toLowerCase();
  const limit = Math.min(100, Math.max(1, query.limit ?? 50));

  const matched: PfmNormalizedPersonnel[] = [];
  for (let i = 0; i < index.length; i++) {
    const p = index[i];
    const pFn = p._fn ?? p.firstName.toLowerCase();
    const pLn = p._ln ?? p.lastName.toLowerCase();
    const pFull = p._full ?? p.fullName.toLowerCase();
    const pMil = p._mil ?? (p.militaryId || p.personnelId || "").toLowerCase();

    if (fnLower && !pFn.includes(fnLower) && !pFull.includes(fnLower)) continue;
    if (lnLower && !pLn.includes(lnLower) && !pFull.includes(lnLower)) continue;
    if (milLower && !pMil.includes(milLower)) continue;

    matched.push(p);
  }

  const deduped = dedupePfmResults(matched, true);
  return {
    items: deduped.slice(0, limit).map(({ _fn, _ln, _full, _mil, ...publicFields }) => publicFields),
    total: deduped.length,
  };
}


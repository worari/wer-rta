export interface DashboardDateRange {
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  start: Date | null;
  end: Date | null;
  error?: string;
}

export interface RawPersonnelStatRow {
  id: string;
  normalUnit?: string | null;
  fieldUnit?: string | null;
  lossType?: string | null;
  missionType?: string | null;
  incidentDate?: Date | string | null;
  createdAt?: Date | string | null;
  salary?: number | null;
  promotedSalary?: number | null;
}

export interface RawLossReportStatRow {
  id: string;
  reportType?: string | null;
  incidentDate: Date | string;
  province?: string | null;
  district?: string | null;
  enemyAction?: string | null;
  eventSummary?: string | null;
  createdAt?: Date | string | null;
  casualties: Array<{
    lossType?: string | null;
    unit?: string | null;
    fieldUnit?: string | null;
    normalUnit?: string | null;
    rankAbbr?: string | null;
    fullName?: string | null;
  }>;
}

export interface RawEstimateStatRow {
  id: string;
  estimateNumber?: string | null;
  calculationDate?: Date | string | null;
  createdAt?: Date | string | null;
  lumpSumTotalEstimate?: number | null;
  grandTotalLumpSum?: number | null;
  insuranceTotalEstimate?: number | null;
  funeralAssistanceEstimate?: number | null;
  royalFuneralAidEstimate?: number | null;
  monthlyPensionEstimate?: number | null;
  childrenScholarshipTotal?: number | null;
  heirJobSuccessorEligible?: boolean | null;
  unit?: string | null;
}

export interface RawTrackingStatRow {
  id: string;
  trackingNumber: string;
  benefitName: string;
  citizenName?: string | null;
  province?: string | null;
  status: string;
  requestedAmount: number;
  approvedAmount?: number | null;
  disbursedAmount?: number | null;
  submissionDate: Date | string;
  disbursementDate?: Date | string | null;
  createdAt?: Date | string | null;
}

export interface RawDashboardInput {
  source: "database" | "fallback";
  personnel: RawPersonnelStatRow[];
  spouseCount: number;
  childCount: number;
  studyingChildCount: number;
  heirCount: number;
  lossReports: RawLossReportStatRow[];
  estimates: RawEstimateStatRow[];
  trackings: RawTrackingStatRow[];
  claimsCount: number;
  reportsIssuedCount: number;
  rulesActiveCount: number;
  rulesTotalCount: number;
  usersTotalCount: number;
  usersPendingCount: number;
  auditLogsCount: number;
}

export interface MonthlyBarPoint {
  monthKey: string;
  monthLabel: string;
  estimatedAmount: number;
  requestedAmount: number;
  disbursedAmount: number;
  lossReports: number;
  casualties: number;
  trackingCount: number;
}

export interface UnitBarPoint {
  name: string;
  personnelCount: number;
  lossCount: number;
  trackingCount: number;
  disbursedAmount: number;
}

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
  key?: string;
}

export interface MatrixHeatmapRow {
  rowLabel: string;
  cells: number[];
  total: number;
}

export interface ActivityHeatmapCell {
  date: string; // YYYY-MM-DD
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  breakdown: {
    lossReports: number;
    estimates: number;
    trackings: number;
    personnel: number;
  };
}

export interface DashboardStatsPayload {
  meta: {
    source: "database" | "fallback";
    startDate: string | null;
    endDate: string | null;
    generatedAt: string;
  };
  summary: {
    personnelTotal: number;
    personnelInRange: number;
    spouseCount: number;
    childCount: number;
    studyingChildCount: number;
    heirCount: number;
    lossReportsCount: number;
    casualtiesTotal: number;
    deceasedCount: number;
    disabledCount: number;
    injuredCount: number;
    estimatesCount: number;
    claimsCount: number;
    reportsIssuedCount: number;
    rulesActiveCount: number;
    rulesTotalCount: number;
    usersTotalCount: number;
    usersPendingCount: number;
    auditLogsCount: number;
    trackingTotal: number;
    trackingPending: number;
    trackingApproved: number;
    trackingDisbursed: number;
    trackingCompleted: number;
    trackingRejected: number;
    totalRequestedAmount: number;
    totalApprovedAmount: number;
    totalDisbursedAmount: number;
    category1LumpSum: number;
    category2Monthly: number;
    category3Annual: number;
    category4NonMonetaryCount: number;
  };
  monthlyBarData: MonthlyBarPoint[];
  unitBarData: UnitBarPoint[];
  categoryDonutData: DonutSlice[];
  lossTypeDonutData: DonutSlice[];
  trackingStatusDonutData: DonutSlice[];
  matrixHeatmap: {
    columns: string[];
    rows: MatrixHeatmapRow[];
    maxValue: number;
  };
  activityHeatmap: {
    cells: ActivityHeatmapCell[];
    maxCount: number;
    rangeStart: string;
    rangeEnd: string;
  };
  recentLossReports: Array<{
    id: string;
    reportType: string;
    incidentDate: string;
    province: string;
    eventSummary: string;
    casualtiesCount: number;
    deceasedCount: number;
    disabledCount: number;
    injuredCount: number;
  }>;
  recentTrackings: Array<{
    id: string;
    trackingNumber: string;
    benefitName: string;
    citizenName: string;
    status: string;
    requestedAmount: number;
    approvedAmount: number | null;
    submissionDate: string;
  }>;
}

const THAI_MONTH_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export function parseDateRange(
  startDate?: string | null,
  endDate?: string | null
): DashboardDateRange {
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  const cleanStart = startDate?.trim() || null;
  const cleanEnd = endDate?.trim() || null;

  let start: Date | null = null;
  let end: Date | null = null;

  if (cleanStart) {
    if (!isoPattern.test(cleanStart)) {
      return {
        startDate: null,
        endDate: null,
        start: null,
        end: null,
        error: "รูปแบบวันที่เริ่มต้นไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)",
      };
    }
    const [y, m, d] = cleanStart.split("-").map(Number);
    start = new Date(y, m - 1, d, 0, 0, 0, 0);
  }

  if (cleanEnd) {
    if (!isoPattern.test(cleanEnd)) {
      return {
        startDate: null,
        endDate: null,
        start: null,
        end: null,
        error: "รูปแบบวันที่สิ้นสุดไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)",
      };
    }
    const [y, m, d] = cleanEnd.split("-").map(Number);
    end = new Date(y, m - 1, d, 23, 59, 59, 999);
  }

  if (start && end && start.getTime() > end.getTime()) {
    return {
      startDate: cleanStart,
      endDate: cleanEnd,
      start,
      end,
      error: "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด",
    };
  }

  return {
    startDate: cleanStart,
    endDate: cleanEnd,
    start,
    end,
  };
}

export function toDateSafe(value?: Date | string | null): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isWithinDateRange(
  value: Date | string | null | undefined,
  range: DashboardDateRange
): boolean {
  if (!range.start && !range.end) return true;
  const d = toDateSafe(value);
  if (!d) return false;
  if (range.start && d.getTime() < range.start.getTime()) return false;
  if (range.end && d.getTime() > range.end.getTime()) return false;
  return true;
}

export function toISODateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatThaiMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return monthKey;
  }
  const beShort = String((y + 543) % 100).padStart(2, "0");
  return `${THAI_MONTH_SHORT[m - 1]} ${beShort}`;
}

function classifyLossCategory(
  lossType?: string | null
): "DECEASED" | "DISABLED" | "INJURED" {
  const norm = (lossType || "").toUpperCase();
  if (
    norm.includes("DECEASED") ||
    norm.includes("DEATH") ||
    norm.includes("KIA")
  ) {
    return "DECEASED";
  }
  if (norm.includes("DISAB")) {
    return "DISABLED";
  }
  return "INJURED";
}

const TRACKING_STATUS_META: Record<
  string,
  { label: string; color: string; bucket: "pending" | "approved" | "disbursed" | "completed" | "rejected" }
> = {
  PROPOSED: { label: "เสนอขอรับสิทธิ", color: "#0284c7", bucket: "pending" },
  PENDING: { label: "รอดำเนินการ", color: "#64748b", bucket: "pending" },
  UNDER_REVIEW: { label: "ตรวจสอบเอกสาร", color: "#d97706", bucket: "pending" },
  APPROVED: { label: "อนุมัติแล้ว", color: "#0d9488", bucket: "approved" },
  DISBURSED: { label: "โอนเงินแล้ว", color: "#2563eb", bucket: "disbursed" },
  RECEIVED: { label: "ปิดจบขั้นตอน", color: "#16a34a", bucket: "completed" },
  REJECTED: { label: "ไม่อนุมัติ", color: "#dc2626", bucket: "rejected" },
  CANCELLED: { label: "ยกเลิก", color: "#94a3b8", bucket: "rejected" },
};

export function buildDashboardAnalytics(
  raw: RawDashboardInput,
  range: DashboardDateRange
): DashboardStatsPayload {
  const hasDateFilter = Boolean(range.start || range.end);

  const filteredPersonnel = hasDateFilter
    ? raw.personnel.filter((p) =>
        isWithinDateRange(p.incidentDate || p.createdAt, range)
      )
    : raw.personnel;

  const filteredLossReports = raw.lossReports.filter((r) =>
    isWithinDateRange(r.incidentDate || r.createdAt, range)
  );

  const filteredEstimates = raw.estimates.filter((e) =>
    isWithinDateRange(e.calculationDate || e.createdAt, range)
  );

  const filteredTrackings = raw.trackings.filter((t) =>
    isWithinDateRange(t.submissionDate || t.createdAt, range)
  );

  // Casualty counts (prefer LossIncidentReport casualties; fallback to personnel lossType if no loss reports)
  let deceasedCount = 0;
  let disabledCount = 0;
  let injuredCount = 0;
  let casualtiesTotal = 0;

  if (filteredLossReports.length > 0) {
    for (const report of filteredLossReports) {
      for (const c of report.casualties) {
        casualtiesTotal++;
        const kind = classifyLossCategory(c.lossType);
        if (kind === "DECEASED") deceasedCount++;
        else if (kind === "DISABLED") disabledCount++;
        else injuredCount++;
      }
    }
  } else {
    for (const p of filteredPersonnel) {
      if (!p.lossType) continue;
      casualtiesTotal++;
      const kind = classifyLossCategory(p.lossType);
      if (kind === "DECEASED") deceasedCount++;
      else if (kind === "DISABLED") disabledCount++;
      else injuredCount++;
    }
  }

  // 4-Category Benefit Estimate Totals
  let category1LumpSum = 0;
  let category2Monthly = 0;
  let category3Annual = 0;
  let category4NonMonetaryCount = 0;

  for (const est of filteredEstimates) {
    const lumpSum =
      Number(est.grandTotalLumpSum || 0) > 0
        ? Number(est.grandTotalLumpSum || 0)
        : Number(est.lumpSumTotalEstimate || 0) +
          Number(est.insuranceTotalEstimate || 0) +
          Number(est.funeralAssistanceEstimate || 0) +
          Number(est.royalFuneralAidEstimate || 0);
    category1LumpSum += lumpSum;
    category2Monthly += Number(est.monthlyPensionEstimate || 0);
    category3Annual += Number(est.childrenScholarshipTotal || 0);
    if (est.heirJobSuccessorEligible !== false) {
      category4NonMonetaryCount += 1;
    }
  }

  // Tracking pipeline aggregation
  let trackingPending = 0;
  let trackingApproved = 0;
  let trackingDisbursed = 0;
  let trackingCompleted = 0;
  let trackingRejected = 0;
  let totalRequestedAmount = 0;
  let totalApprovedAmount = 0;
  let totalDisbursedAmount = 0;

  const statusCounts = new Map<string, number>();

  for (const t of filteredTrackings) {
    const status = (t.status || "PENDING").toUpperCase();
    statusCounts.set(status, (statusCounts.get(status) || 0) + 1);

    const meta = TRACKING_STATUS_META[status] || TRACKING_STATUS_META.PENDING;
    if (meta.bucket === "pending") trackingPending++;
    else if (meta.bucket === "approved") trackingApproved++;
    else if (meta.bucket === "disbursed") trackingDisbursed++;
    else if (meta.bucket === "completed") trackingCompleted++;
    else trackingRejected++;

    totalRequestedAmount += Number(t.requestedAmount || 0);
    if (t.approvedAmount != null) {
      totalApprovedAmount += Number(t.approvedAmount || 0);
    } else if (
      status === "APPROVED" ||
      status === "DISBURSED" ||
      status === "RECEIVED"
    ) {
      totalApprovedAmount += Number(t.requestedAmount || 0);
    }

    if (t.disbursedAmount != null) {
      totalDisbursedAmount += Number(t.disbursedAmount || 0);
    } else if (status === "DISBURSED" || status === "RECEIVED") {
      totalDisbursedAmount += Number(t.approvedAmount ?? t.requestedAmount ?? 0);
    }
  }

  // Monthly Bar Chart bucketing
  const monthlyMap = new Map<string, MonthlyBarPoint>();
  const ensureMonth = (d: Date | null): MonthlyBarPoint | null => {
    if (!d) return null;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let entry = monthlyMap.get(key);
    if (!entry) {
      entry = {
        monthKey: key,
        monthLabel: formatThaiMonthKey(key),
        estimatedAmount: 0,
        requestedAmount: 0,
        disbursedAmount: 0,
        lossReports: 0,
        casualties: 0,
        trackingCount: 0,
      };
      monthlyMap.set(key, entry);
    }
    return entry;
  };

  for (const est of filteredEstimates) {
    const m = ensureMonth(toDateSafe(est.calculationDate || est.createdAt));
    if (!m) continue;
    const lump =
      Number(est.grandTotalLumpSum || 0) > 0
        ? Number(est.grandTotalLumpSum || 0)
        : Number(est.lumpSumTotalEstimate || 0) + Number(est.insuranceTotalEstimate || 0);
    m.estimatedAmount += lump + Number(est.monthlyPensionEstimate || 0) * 12 + Number(est.childrenScholarshipTotal || 0);
  }

  for (const t of filteredTrackings) {
    const m = ensureMonth(toDateSafe(t.submissionDate || t.createdAt));
    if (!m) continue;
    m.trackingCount += 1;
    m.requestedAmount += Number(t.requestedAmount || 0);
    const status = (t.status || "").toUpperCase();
    if (t.disbursedAmount != null) {
      m.disbursedAmount += Number(t.disbursedAmount || 0);
    } else if (status === "DISBURSED" || status === "RECEIVED") {
      m.disbursedAmount += Number(t.approvedAmount ?? t.requestedAmount ?? 0);
    }
  }

  for (const r of filteredLossReports) {
    const m = ensureMonth(toDateSafe(r.incidentDate || r.createdAt));
    if (!m) continue;
    m.lossReports += 1;
    m.casualties += r.casualties.length;
  }

  const monthlyBarData = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  // Unit / Area Bar Chart & Matrix Heatmap
  const unitMap = new Map<string, UnitBarPoint>();
  const ensureUnit = (label?: string | null): UnitBarPoint => {
    const clean = (label || "ไม่ระบุหน่วย/พื้นที่").trim() || "ไม่ระบุหน่วย/พื้นที่";
    let entry = unitMap.get(clean);
    if (!entry) {
      entry = {
        name: clean,
        personnelCount: 0,
        lossCount: 0,
        trackingCount: 0,
        disbursedAmount: 0,
      };
      unitMap.set(clean, entry);
    }
    return entry;
  };

  for (const p of filteredPersonnel) {
    const u = ensureUnit(p.fieldUnit || p.normalUnit);
    u.personnelCount += 1;
  }

  for (const r of filteredLossReports) {
    if (r.casualties.length > 0) {
      for (const c of r.casualties) {
        const u = ensureUnit(c.fieldUnit || c.normalUnit || c.unit || r.province);
        u.lossCount += 1;
      }
    } else {
      const u = ensureUnit(r.province);
      u.lossCount += 1;
    }
  }

  for (const t of filteredTrackings) {
    const u = ensureUnit(t.province || "ส่วนกลาง กพ.ทบ.");
    u.trackingCount += 1;
    const status = (t.status || "").toUpperCase();
    if (t.disbursedAmount != null || status === "DISBURSED" || status === "RECEIVED") {
      u.disbursedAmount += Number(t.disbursedAmount ?? t.approvedAmount ?? t.requestedAmount ?? 0);
    }
  }

  const unitBarData = Array.from(unitMap.values())
    .sort((a, b) => b.personnelCount + b.lossCount + b.trackingCount - (a.personnelCount + a.lossCount + a.trackingCount))
    .slice(0, 8);

  // Matrix Heatmap: Area/Province/Unit x [เสียชีวิต, พิการ/ทุพพลภาพ, บาดเจ็บ, ประมาณการสิทธิ, ติดตามสิทธิ]
  const matrixColumns = [
    "เสียชีวิต",
    "พิการ/ทุพพลภาพ",
    "บาดเจ็บ",
    "ประมาณการสิทธิ",
    "ติดตามสิทธิ",
  ];
  const matrixRowMap = new Map<string, number[]>();
  const bumpMatrix = (rowName: string | null | undefined, colIdx: number) => {
    const clean = (rowName || "ไม่ระบุพื้นที่/หน่วย").trim() || "ไม่ระบุพื้นที่/หน่วย";
    const arr = matrixRowMap.get(clean) || [0, 0, 0, 0, 0];
    arr[colIdx] += 1;
    matrixRowMap.set(clean, arr);
  };

  if (filteredLossReports.length > 0) {
    for (const r of filteredLossReports) {
      const rowKey = r.province || r.casualties[0]?.fieldUnit || r.casualties[0]?.normalUnit || "พื้นที่ปฏิบัติการสนาม";
      for (const c of r.casualties) {
        const kind = classifyLossCategory(c.lossType);
        bumpMatrix(rowKey, kind === "DECEASED" ? 0 : kind === "DISABLED" ? 1 : 2);
      }
    }
  } else {
    for (const p of filteredPersonnel) {
      if (!p.lossType) continue;
      const kind = classifyLossCategory(p.lossType);
      bumpMatrix(p.fieldUnit || p.normalUnit, kind === "DECEASED" ? 0 : kind === "DISABLED" ? 1 : 2);
    }
  }

  for (const est of filteredEstimates) {
    bumpMatrix(est.unit || "กรมกำลังพลทหารบก", 3);
  }
  for (const t of filteredTrackings) {
    bumpMatrix(t.province || "ส่วนกลาง กพ.ทบ.", 4);
  }

  const matrixRows: MatrixHeatmapRow[] = Array.from(matrixRowMap.entries())
    .map(([rowLabel, cells]) => ({
      rowLabel,
      cells,
      total: cells.reduce((acc, v) => acc + v, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const matrixMax = matrixRows.reduce(
    (max, r) => Math.max(max, ...r.cells),
    0
  );

  // Daily Activity Calendar Heatmap (up to 84 days ending at range.end or latest date/today)
  const dayCounts = new Map<
    string,
    { lossReports: number; estimates: number; trackings: number; personnel: number }
  >();
  const bumpDay = (
    dateVal: Date | string | null | undefined,
    field: "lossReports" | "estimates" | "trackings" | "personnel"
  ) => {
    const d = toDateSafe(dateVal);
    if (!d) return;
    const key = toISODateKey(d);
    const cur = dayCounts.get(key) || {
      lossReports: 0,
      estimates: 0,
      trackings: 0,
      personnel: 0,
    };
    cur[field] += 1;
    dayCounts.set(key, cur);
  };

  for (const r of filteredLossReports) bumpDay(r.incidentDate || r.createdAt, "lossReports");
  for (const e of filteredEstimates) bumpDay(e.calculationDate || e.createdAt, "estimates");
  for (const t of filteredTrackings) bumpDay(t.submissionDate || t.createdAt, "trackings");
  for (const p of filteredPersonnel) bumpDay(p.incidentDate || p.createdAt, "personnel");

  // Determine window for calendar heatmap (max 84 days = 12 weeks so layout stays crisp)
  let calEnd: Date;
  if (range.end) {
    calEnd = new Date(range.end);
  } else {
    const allKeys = Array.from(dayCounts.keys()).sort();
    const latestKey = allKeys[allKeys.length - 1];
    calEnd = latestKey ? toDateSafe(latestKey) || new Date() : new Date();
  }
  calEnd.setHours(0, 0, 0, 0);

  let calStart: Date;
  if (range.start) {
    calStart = new Date(range.start);
    calStart.setHours(0, 0, 0, 0);
    const spanDays = Math.round((calEnd.getTime() - calStart.getTime()) / 86400000) + 1;
    if (spanDays > 84) {
      calStart = new Date(calEnd);
      calStart.setDate(calEnd.getDate() - 83);
    }
  } else {
    calStart = new Date(calEnd);
    calStart.setDate(calEnd.getDate() - 83);
  }

  const rawCells: Array<{
    date: string;
    label: string;
    count: number;
    breakdown: { lossReports: number; estimates: number; trackings: number; personnel: number };
  }> = [];

  const cursor = new Date(calStart);
  while (cursor.getTime() <= calEnd.getTime()) {
    const key = toISODateKey(cursor);
    const b = dayCounts.get(key) || {
      lossReports: 0,
      estimates: 0,
      trackings: 0,
      personnel: 0,
    };
    const total = b.lossReports + b.estimates + b.trackings + b.personnel;
    const beYear = cursor.getFullYear() + 543;
    rawCells.push({
      date: key,
      label: `${cursor.getDate()} ${THAI_MONTH_SHORT[cursor.getMonth()]} ${beYear}`,
      count: total,
      breakdown: b,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const maxDayCount = rawCells.reduce((m, c) => Math.max(m, c.count), 0);
  const activityCells: ActivityHeatmapCell[] = rawCells.map((c) => {
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (c.count > 0 && maxDayCount > 0) {
      const ratio = c.count / maxDayCount;
      if (ratio >= 0.75) level = 4;
      else if (ratio >= 0.5) level = 3;
      else if (ratio >= 0.25) level = 2;
      else level = 1;
    }
    return { ...c, level };
  });

  // Donut Datasets
  const categoryDonutData: DonutSlice[] = [
    { name: "หมวด 1: รับเงินครั้งเดียว", value: Math.round(category1LumpSum), color: "#d97706" },
    { name: "หมวด 2: รายเดือน (คำนวณ 12 เดือน)", value: Math.round(category2Monthly * 12), color: "#1e3a8a" },
    { name: "หมวด 3: ทุนการศึกษารายปี", value: Math.round(category3Annual), color: "#0f4c5c" },
    { name: "หมวด 4: สิทธิมิใช่ตัวเงิน (ประเมินมูลค่า)", value: category4NonMonetaryCount * 120000, color: "#6366f1" },
  ];

  const lossTypeDonutData: DonutSlice[] = [
    { name: "เสียชีวิต (KIA / ปฏิบัติหน้าที่)", value: deceasedCount, color: "#be123c" },
    { name: "พิการ / ทุพพลภาพ", value: disabledCount, color: "#d97706" },
    { name: "บาดเจ็บจากการปฏิบัติหน้าที่", value: injuredCount, color: "#0284c7" },
  ];

  const trackingStatusDonutData: DonutSlice[] = Object.entries(TRACKING_STATUS_META)
    .map(([key, meta]) => ({
      key,
      name: meta.label,
      value: statusCounts.get(key) || 0,
      color: meta.color,
    }))
    .filter((s) => s.value > 0);

  // Recent records for inspection
  const recentLossReports = [...filteredLossReports]
    .sort((a, b) => (toDateSafe(b.incidentDate)?.getTime() || 0) - (toDateSafe(a.incidentDate)?.getTime() || 0))
    .slice(0, 6)
    .map((r) => {
      let dCnt = 0;
      let disCnt = 0;
      let injCnt = 0;
      for (const c of r.casualties) {
        const k = classifyLossCategory(c.lossType);
        if (k === "DECEASED") dCnt++;
        else if (k === "DISABLED") disCnt++;
        else injCnt++;
      }
      const dt = toDateSafe(r.incidentDate);
      return {
        id: r.id,
        reportType: r.reportType || "KP4",
        incidentDate: dt ? toISODateKey(dt) : "",
        province: r.province || "ไม่ระบุจังหวัด",
        eventSummary: r.eventSummary || "-",
        casualtiesCount: r.casualties.length,
        deceasedCount: dCnt,
        disabledCount: disCnt,
        injuredCount: injCnt,
      };
    });

  const recentTrackings = [...filteredTrackings]
    .sort((a, b) => (toDateSafe(b.submissionDate)?.getTime() || 0) - (toDateSafe(a.submissionDate)?.getTime() || 0))
    .slice(0, 6)
    .map((t) => {
      const dt = toDateSafe(t.submissionDate);
      return {
        id: t.id,
        trackingNumber: t.trackingNumber,
        benefitName: t.benefitName,
        citizenName: t.citizenName || "-",
        status: t.status,
        requestedAmount: Number(t.requestedAmount || 0),
        approvedAmount: t.approvedAmount != null ? Number(t.approvedAmount) : null,
        submissionDate: dt ? toISODateKey(dt) : "",
      };
    });

  return {
    meta: {
      source: raw.source,
      startDate: range.startDate,
      endDate: range.endDate,
      generatedAt: new Date().toISOString(),
    },
    summary: {
      personnelTotal: raw.personnel.length,
      personnelInRange: filteredPersonnel.length,
      spouseCount: raw.spouseCount,
      childCount: raw.childCount,
      studyingChildCount: raw.studyingChildCount,
      heirCount: raw.heirCount,
      lossReportsCount: filteredLossReports.length,
      casualtiesTotal,
      deceasedCount,
      disabledCount,
      injuredCount,
      estimatesCount: filteredEstimates.length,
      claimsCount: raw.claimsCount,
      reportsIssuedCount: raw.reportsIssuedCount,
      rulesActiveCount: raw.rulesActiveCount,
      rulesTotalCount: raw.rulesTotalCount,
      usersTotalCount: raw.usersTotalCount,
      usersPendingCount: raw.usersPendingCount,
      auditLogsCount: raw.auditLogsCount,
      trackingTotal: filteredTrackings.length,
      trackingPending,
      trackingApproved,
      trackingDisbursed,
      trackingCompleted,
      trackingRejected,
      totalRequestedAmount,
      totalApprovedAmount,
      totalDisbursedAmount,
      category1LumpSum,
      category2Monthly,
      category3Annual,
      category4NonMonetaryCount,
    },
    monthlyBarData,
    unitBarData,
    categoryDonutData,
    lossTypeDonutData,
    trackingStatusDonutData,
    matrixHeatmap: {
      columns: matrixColumns,
      rows: matrixRows,
      maxValue: matrixMax,
    },
    activityHeatmap: {
      cells: activityCells,
      maxCount: maxDayCount,
      rangeStart: toISODateKey(calStart),
      rangeEnd: toISODateKey(calEnd),
    },
    recentLossReports,
    recentTrackings,
  };
}


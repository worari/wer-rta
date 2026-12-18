import { describe, it, expect } from "vitest";
import {
  parseDateRange,
  buildDashboardAnalytics,
  type RawDashboardInput,
} from "@/core/use-cases/analytics/dashboard-stats-helpers";

const sampleRawInput: RawDashboardInput = {
  source: "database",
  personnel: [
    {
      id: "p1",
      normalUnit: "ร.19 พัน.1",
      fieldUnit: "ฉก.นราธิวาส",
      lossType: "KIA_COMBAT_DEATH",
      incidentDate: "2026-01-15T08:00:00Z",
      createdAt: "2026-01-15T08:00:00Z",
      salary: 28000,
    },
    {
      id: "p2",
      normalUnit: "ร.15 พัน.2",
      fieldUnit: "ฉก.ปัตตานี",
      lossType: "SEVERE_WOUND_WIA",
      incidentDate: "2026-03-10T10:00:00Z",
      createdAt: "2026-03-10T10:00:00Z",
      salary: 22000,
    },
  ],
  spouseCount: 2,
  childCount: 3,
  studyingChildCount: 2,
  heirCount: 5,
  lossReports: [
    {
      id: "lr1",
      reportType: "KP4",
      incidentDate: "2026-01-15T08:00:00Z",
      province: "นราธิวาส",
      eventSummary: "เหตุปะทะพื้นที่ลาดตระเวน",
      casualties: [
        { lossType: "DECEASED", fieldUnit: "ฉก.นราธิวาส" },
        { lossType: "INJURED", fieldUnit: "ฉก.นราธิวาส" },
      ],
    },
    {
      id: "lr2",
      reportType: "KP3",
      incidentDate: "2026-03-10T10:00:00Z",
      province: "ปัตตานี",
      eventSummary: "เหตุลอบวางระเบิด",
      casualties: [{ lossType: "DISABLED", fieldUnit: "ฉก.ปัตตานี" }],
    },
  ],
  estimates: [
    {
      id: "e1",
      estimateNumber: "EST-001",
      calculationDate: "2026-01-18T00:00:00Z",
      grandTotalLumpSum: 3500000,
      monthlyPensionEstimate: 25000,
      childrenScholarshipTotal: 30000,
      heirJobSuccessorEligible: true,
      unit: "ฉก.นราธิวาส",
    },
    {
      id: "e2",
      estimateNumber: "EST-002",
      calculationDate: "2026-03-12T00:00:00Z",
      grandTotalLumpSum: 1200000,
      monthlyPensionEstimate: 15000,
      childrenScholarshipTotal: 15000,
      heirJobSuccessorEligible: true,
      unit: "ฉก.ปัตตานี",
    },
  ],
  trackings: [
    {
      id: "t1",
      trackingNumber: "TRK-2569-001",
      benefitName: "เงินสินไหมประกันภัยสงคราม",
      citizenName: "นางสมหญิง ใจดี",
      province: "นราธิวาส",
      status: "RECEIVED",
      requestedAmount: 2000000,
      approvedAmount: 2000000,
      disbursedAmount: 2000000,
      submissionDate: "2026-01-20T00:00:00Z",
    },
    {
      id: "t2",
      trackingNumber: "TRK-2569-002",
      benefitName: "เงินกองทุนสวัสดิการ ทบ.",
      citizenName: "นายสมชาย ใจดี",
      province: "ปัตตานี",
      status: "PENDING",
      requestedAmount: 500000,
      approvedAmount: null,
      disbursedAmount: null,
      submissionDate: "2026-03-15T00:00:00Z",
    },
  ],
  claimsCount: 2,
  reportsIssuedCount: 2,
  rulesActiveCount: 18,
  rulesTotalCount: 20,
  usersTotalCount: 6,
  usersPendingCount: 1,
  auditLogsCount: 42,
};

describe("Dashboard Analytics & Date Range Filtering", () => {
  it("validates date range parsing and rejects inverted ranges", () => {
    const valid = parseDateRange("2026-01-01", "2026-03-31");
    expect(valid.error).toBeUndefined();
    expect(valid.start).toBeInstanceOf(Date);
    expect(valid.end).toBeInstanceOf(Date);

    const inverted = parseDateRange("2026-04-01", "2026-03-01");
    expect(inverted.error).toBeTruthy();

    const invalidFormat = parseDateRange("01/01/2026", "2026-03-01");
    expect(invalidFormat.error).toBeTruthy();
  });

  it("aggregates full database metrics accurately without date filter", () => {
    const range = parseDateRange(null, null);
    const result = buildDashboardAnalytics(sampleRawInput, range);

    expect(result.meta.source).toBe("database");
    expect(result.summary.personnelTotal).toBe(2);
    expect(result.summary.lossReportsCount).toBe(2);
    expect(result.summary.casualtiesTotal).toBe(3);
    expect(result.summary.deceasedCount).toBe(1);
    expect(result.summary.disabledCount).toBe(1);
    expect(result.summary.injuredCount).toBe(1);
    expect(result.summary.category1LumpSum).toBe(4700000);
    expect(result.summary.category2Monthly).toBe(40000);
    expect(result.summary.category3Annual).toBe(45000);
    expect(result.summary.trackingTotal).toBe(2);
    expect(result.summary.trackingCompleted).toBe(1);
    expect(result.summary.trackingPending).toBe(1);
    expect(result.summary.totalDisbursedAmount).toBe(2000000);

    // Bar, Donut, and Heatmap outputs
    expect(result.monthlyBarData.length).toBe(2);
    expect(result.unitBarData.length).toBeGreaterThan(0);
    expect(result.categoryDonutData.length).toBe(4);
    expect(result.lossTypeDonutData.length).toBe(3);
    expect(result.trackingStatusDonutData.length).toBe(2);
    expect(result.matrixHeatmap.rows.length).toBeGreaterThan(0);
    expect(result.activityHeatmap.cells.length).toBe(84);
  });

  it("filters KPIs, charts, heatmaps, and recent tables strictly by startDate and endDate", () => {
    const janRange = parseDateRange("2026-01-01", "2026-01-31");
    const janResult = buildDashboardAnalytics(sampleRawInput, janRange);

    expect(janResult.summary.personnelInRange).toBe(1);
    expect(janResult.summary.personnelTotal).toBe(2);
    expect(janResult.summary.lossReportsCount).toBe(1);
    expect(janResult.summary.casualtiesTotal).toBe(2);
    expect(janResult.summary.deceasedCount).toBe(1);
    expect(janResult.summary.disabledCount).toBe(0);
    expect(janResult.summary.injuredCount).toBe(1);
    expect(janResult.summary.estimatesCount).toBe(1);
    expect(janResult.summary.category1LumpSum).toBe(3500000);
    expect(janResult.summary.trackingTotal).toBe(1);
    expect(janResult.summary.totalDisbursedAmount).toBe(2000000);
    expect(janResult.monthlyBarData).toHaveLength(1);
    expect(janResult.recentLossReports).toHaveLength(1);
    expect(janResult.recentTrackings).toHaveLength(1);
    expect(janResult.activityHeatmap.cells.length).toBe(31);
  });
});


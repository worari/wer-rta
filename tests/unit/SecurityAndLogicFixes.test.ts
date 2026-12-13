import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Mock next-auth before importing rbac-guard
const mockGetServerSession = vi.fn();
vi.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

// Mock AuditLogger so ApplicationService tests never hit Prisma/DB
vi.mock("@/infrastructure/logging/audit-logger", () => ({
  AuditLogger: {
    log: vi.fn().mockResolvedValue(undefined),
  },
}));

import { EnhancedBenefitCalculationEngine } from "@/core/use-cases/estimation/EnhancedBenefitCalculationEngine";
import { MilitaryRuleEngine } from "@/core/use-cases/estimation/MilitaryRuleEngine";
import { calculateTotalServiceTime } from "@/presentation/lib/military-date-utils";
import { getAuthenticatedUser, authorizeRoles } from "@/infrastructure/auth/rbac-guard";
import { withBasePath } from "@/presentation/lib/utils";
import { ApplicationService } from "@/core/use-cases/applications/ApplicationService";
import { PrismaApplicationRepository } from "@/infrastructure/database/repositories/PrismaApplicationRepository";
import { PrismaCitizenRepository } from "@/infrastructure/database/repositories/PrismaCitizenRepository";
import {
  ApplicationStatus,
  ApprovalDecision,
  PaymentFrequency,
  Role,
} from "@/core/domain/value-objects/enums";
import {
  BenefitCategoryCode,
  MilitaryPersonnelInput,
  RuleFormulaContext,
} from "@/core/domain/value-objects/military-types";
import { BenefitRuleDefinition } from "@/core/domain/entities/BenefitRule";
import { EstimateInput } from "@/core/domain/value-objects/types";

function makeRule(overrides: Partial<BenefitRuleDefinition> = {}): BenefitRuleDefinition {
  return {
    id: "rule-1",
    ruleCode: "RULE-TEST",
    ruleName: "Test Rule",
    category: BenefitCategoryCode.LUMP_SUM_PAYMENT,
    categoryName: "One-Time Lump Sum",
    categoryThaiName: "หมวด 1: รับเงินครั้งเดียว",
    description: "Test rule description",
    legalBasis: "ระเบียบ ทบ.",
    paymentType: "ONE_TIME_LUMP_SUM",
    formulaType: "FIXED_AMOUNT",
    formulaExpression: "{baseAmount}",
    multiplierFactor: 1,
    baseAmount: 10000,
    conditions: {
      allowedLossTypes: ["ALL"],
    },
    isActive: true,
    priorityOrder: 1,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function makePersonnel(overrides: Partial<MilitaryPersonnelInput> = {}): MilitaryPersonnelInput {
  return {
    militaryId: "MIL-9999",
    citizenId: "1100400289999",
    rank: "CAPTAIN",
    rankAbbr: "ร.อ.",
    firstName: "สมชาย",
    lastName: "ใจกล้า",
    militaryBranch: "ROYAL_THAI_ARMY",
    abbreviatedPosition: "ผบ.มว.",
    normalUnit: "ร.1 พัน.1",
    salary: 30000,
    salaryLevel: "น.1",
    salaryStep: 10,
    compensationAmount: 0,
    additionalPay: 0,
    appointmentDate: "2015-01-01",
    serviceYearsNormal: 10,
    serviceYearsMultiplier: 2,
    totalServiceYears: 12,
    missionType: "SOUTHERN_BORDER",
    benefitScope: "IN_ARMY",
    actionCause: "ENEMY_ACTION",
    actionType: "DIRECT_COMBAT",
    incidentType: "COMBAT_ENGAGEMENT",
    lossType: "KIA_COMBAT_DEATH",
    promotionSteps: 7,
    ...overrides,
  };
}

function makeFormulaContext(overrides: Partial<RuleFormulaContext> = {}): RuleFormulaContext {
  return {
    salary: 30000,
    promotedSalary: 45000,
    serviceYears: 10,
    serviceYearsMultiplier: 2,
    totalServiceYears: 12,
    compensationAmount: 0,
    additionalPay: 0,
    promotionSteps: 7,
    childrenCount: 0,
    studyingChildrenCount: 0,
    multiplierFactor: 1,
    baseAmount: 555,
    ...overrides,
  };
}

describe("1. EnhancedBenefitCalculationEngine fixes", () => {
  const civilianInput: EstimateInput = {
    age: 35, // Not eligible for elderly civilian allowance so numbers stay crisp
    monthlyIncome: 50000,
    hasStateWelfareCard: false,
  };

  const threeFrequencyRules: BenefitRuleDefinition[] = [
    makeRule({
      id: "r-lump",
      ruleCode: "RULE-TEST-LUMP",
      ruleName: "เงินก้อนครั้งเดียว",
      category: BenefitCategoryCode.LUMP_SUM_PAYMENT,
      paymentType: "ONE_TIME_LUMP_SUM",
      baseAmount: 500000,
      formulaExpression: "500000",
    }),
    makeRule({
      id: "r-monthly",
      ruleCode: "RULE-TEST-MONTHLY",
      ruleName: "บำนาญรายเดือน",
      category: BenefitCategoryCode.MONTHLY_PAYMENT,
      paymentType: "MONTHLY_PENSION",
      baseAmount: 15000,
      formulaExpression: "15000",
    }),
    makeRule({
      id: "r-annual",
      ruleCode: "RULE-TEST-ANNUAL",
      ruleName: "ทุนการศึกษารายปี",
      category: BenefitCategoryCode.ANNUAL_PAYMENT,
      paymentType: "ANNUAL_GRANT",
      baseAmount: 12000,
      formulaExpression: "12000",
    }),
  ];

  it("maps MONTHLY_PENSION, ONE_TIME_LUMP_SUM, and ANNUAL_GRANT to the right PaymentFrequency and equivalents", () => {
    const summary = EnhancedBenefitCalculationEngine.calculateComprehensive(
      civilianInput,
      makePersonnel(),
      threeFrequencyRules
    );

    const lump = summary.eligiblePrograms.find((p) => p.programId === "military-r-lump");
    const monthly = summary.eligiblePrograms.find((p) => p.programId === "military-r-monthly");
    const annual = summary.eligiblePrograms.find((p) => p.programId === "military-r-annual");

    expect(lump).toBeDefined();
    expect(lump?.frequency).toBe(PaymentFrequency.ONE_TIME);
    expect(lump?.estimatedAmount).toBe(500000);
    expect(lump?.monthlyAmountEquivalent).toBe(0);
    expect(lump?.annualAmountEquivalent).toBe(0);

    expect(monthly).toBeDefined();
    expect(monthly?.frequency).toBe(PaymentFrequency.MONTHLY);
    expect(monthly?.estimatedAmount).toBe(15000);
    expect(monthly?.monthlyAmountEquivalent).toBe(15000);
    expect(monthly?.annualAmountEquivalent).toBe(180000);

    expect(annual).toBeDefined();
    expect(annual?.frequency).toBe(PaymentFrequency.ANNUAL);
    expect(annual?.estimatedAmount).toBe(12000);
    expect(annual?.monthlyAmountEquivalent).toBe(1000);
    expect(annual?.annualAmountEquivalent).toBe(12000);
  });

  it("computes totalAnnualEstimate as MONTHLY * 12 + ANNUAL without 12x lump-sum inflation", () => {
    const summary = EnhancedBenefitCalculationEngine.calculateComprehensive(
      civilianInput,
      makePersonnel(),
      threeFrequencyRules
    );

    const expectedMonthly = summary.eligiblePrograms
      .filter((p) => p.frequency === PaymentFrequency.MONTHLY)
      .reduce((sum, p) => sum + p.estimatedAmount, 0);
    const expectedAnnualGrants = summary.eligiblePrograms
      .filter((p) => p.frequency === PaymentFrequency.ANNUAL)
      .reduce((sum, p) => sum + p.estimatedAmount, 0);
    const expectedOneTime = summary.eligiblePrograms
      .filter((p) => p.frequency === PaymentFrequency.ONE_TIME)
      .reduce((sum, p) => sum + p.estimatedAmount, 0);

    expect(summary.totalMonthlyEstimate).toBe(expectedMonthly);
    expect(summary.totalOneTimeEstimate).toBe(expectedOneTime);
    expect(summary.totalAnnualEstimate).toBe(expectedMonthly * 12 + expectedAnnualGrants);
    // Explicitly ensure lump sum (500,000) was not multiplied by 12 or added into totalAnnualEstimate
    expect(summary.totalAnnualEstimate).toBeLessThan(expectedOneTime);
  });

  it("getCalculationStats does not double-count merged military programs and never produces NaN", () => {
    const personnel = makePersonnel();
    const summary = EnhancedBenefitCalculationEngine.calculateComprehensive(
      civilianInput,
      personnel,
      threeFrequencyRules
    );
    const rawMilitary = MilitaryRuleEngine.calculate(personnel, threeFrequencyRules);

    // Passing both merged summary AND rawMilitary must deduplicate by military-<ruleId>
    const stats = EnhancedBenefitCalculationEngine.getCalculationStats(summary, rawMilitary);

    expect(stats.militaryPrograms).toBe(3);
    expect(stats.totalPrograms).toBe(stats.civilianPrograms + 3);
    expect(Number.isNaN(stats.totalAmount)).toBe(false);
    expect(Number.isNaN(stats.averageAmount)).toBe(false);
    expect(stats.totalAmount).toBeGreaterThanOrEqual(500000 + 15000 + 12000);

    // Also verify when an extra unmerged military item (with `amount` instead of `estimatedAmount`) is passed
    const extraMilitary = {
      categories: {
        LUMP_SUM_PAYMENT: {
          items: [
            { ruleId: "r-lump", isEligible: true, amount: 500000, category: "LUMP_SUM_PAYMENT" },
            { ruleId: "r-extra", isEligible: true, amount: 25000, category: "LUMP_SUM_PAYMENT" },
          ],
        },
      },
    };
    const statsWithExtra = EnhancedBenefitCalculationEngine.getCalculationStats(summary, extraMilitary);
    expect(statsWithExtra.militaryPrograms).toBe(4);
    expect(statsWithExtra.totalAmount).toBe(stats.totalAmount + 25000);
    expect(Number.isNaN(statsWithExtra.averageAmount)).toBe(false);
  });
});

describe("2. MilitaryRuleEngine fixes", () => {
  it("evaluates ternary comparison formulas (<=, >, etc.) properly", () => {
    const lowDays = MilitaryRuleEngine.evaluateFormula(
      "{hospitalStayDays} <= 10 ? 10000 : 20000",
      makeFormulaContext({ hospitalStayDays: 8 })
    );
    expect(lowDays).toBe(10000);

    const highDays = MilitaryRuleEngine.evaluateFormula(
      "{hospitalStayDays} <= 10 ? 10000 : 20000",
      makeFormulaContext({ hospitalStayDays: 15 })
    );
    expect(highDays).toBe(20000);

    const seniorBonus = MilitaryRuleEngine.evaluateFormula(
      "{serviceYears} > 20 ? {salary} * 2 : {salary}",
      makeFormulaContext({ serviceYears: 25, salary: 30000 })
    );
    expect(seniorBonus).toBe(60000);

    const juniorBonus = MilitaryRuleEngine.evaluateFormula(
      "{serviceYears} > 20 ? {salary} * 2 : {salary}",
      makeFormulaContext({ serviceYears: 10, salary: 30000 })
    );
    expect(juniorBonus).toBe(30000);
  });

  it("rejects ** exponentiation in both arithmetic and ternary formulas", () => {
    const ctx = makeFormulaContext({ baseAmount: 777, serviceYears: 10 });

    expect(MilitaryRuleEngine.evaluateFormula("2 ** 30", ctx)).toBe(777);
    expect(MilitaryRuleEngine.evaluateFormula("{serviceYears} > 5 ? 2 ** 30 : 100", ctx)).toBe(777);
    // Reject identifiers/quotes in ternary
    expect(MilitaryRuleEngine.evaluateFormula("1 < 2 ? process.exit(1) : 0", ctx)).toBe(777);
  });

  it("treats MINOR_INJURY as injury (not death) for insurance and hospital stay rules", () => {
    const insuranceRule = makeRule({
      ruleCode: "RULE-LUMP-INSURANCE",
      baseAmount: 2000000,
    });

    const minorEnemyInsurance = MilitaryRuleEngine.evaluateFormula(
      "{baseAmount}",
      makeFormulaContext({
        lossType: "MINOR_INJURY",
        actionCause: "ENEMY_ACTION",
        missionType: "SOUTHERN_BORDER",
        benefitScope: "IN_ARMY",
      }),
      insuranceRule
    );
    // Injury under enemy action (non-severe) = 250,000, NOT 2,000,000 death payout
    expect(minorEnemyInsurance).toBe(250000);

    const minorNonEnemyInsurance = MilitaryRuleEngine.evaluateFormula(
      "{baseAmount}",
      makeFormulaContext({
        lossType: "MINOR_INJURY",
        actionCause: "NON_ENEMY_ACTION",
        benefitScope: "IN_ARMY",
      }),
      insuranceRule
    );
    // Injury under non-enemy action = 150,000, NOT 1,000,000 death payout
    expect(minorNonEnemyInsurance).toBe(150000);

    const hospitalRule = makeRule({
      ruleCode: "RULE-LUMP-HOSPITAL-STAY",
      baseAmount: 10000,
      conditions: { allowedLossTypes: ["ALL"] },
    });
    const minorHospital = MilitaryRuleEngine.evaluateFormula(
      "",
      makeFormulaContext({ lossType: "MINOR_INJURY", hospitalStayDays: 5 }),
      hospitalRule
    );
    expect(minorHospital).toBe(10000);
  });

  it("does not match PARTIAL_DISABILITY against TOTAL_PERMANENT_DISABILITY-only rules", () => {
    const totalDisabilityOnlyRule = makeRule({
      ruleCode: "RULE-TPD-ONLY",
      conditions: {
        allowedLossTypes: ["TOTAL_PERMANENT_DISABILITY"],
      },
    });

    const partialCheck = MilitaryRuleEngine.checkEligibility(
      totalDisabilityOnlyRule,
      makePersonnel({ lossType: "PARTIAL_DISABILITY" })
    );
    expect(partialCheck.isEligible).toBe(false);

    const totalCheck = MilitaryRuleEngine.checkEligibility(
      totalDisabilityOnlyRule,
      makePersonnel({ lossType: "TOTAL_PERMANENT_DISABILITY" })
    );
    expect(totalCheck.isEligible).toBe(true);

    // Generic "DISABILITY" still matches both
    const genericDisabilityRule = makeRule({
      ruleCode: "RULE-DISABILITY-ALL",
      conditions: {
        allowedLossTypes: ["DISABILITY"],
      },
    });
    expect(
      MilitaryRuleEngine.checkEligibility(
        genericDisabilityRule,
        makePersonnel({ lossType: "PARTIAL_DISABILITY" })
      ).isEligible
    ).toBe(true);
  });

  it("guards invalid and reversed hospital dates so they never produce NaN", () => {
    const hospitalRule = makeRule({
      ruleCode: "RULE-LUMP-HOSPITAL-STAY",
      conditions: { allowedLossTypes: ["ALL"] },
    });

    const invalidDatesRes = MilitaryRuleEngine.checkEligibility(
      hospitalRule,
      makePersonnel({
        lossType: "MODERATE_INJURY",
        hospitalStayDays: 0,
        hospitalAdmissionDate: "invalid-date",
        hospitalDischargeDate: "also-invalid",
      })
    );
    expect(invalidDatesRes.isEligible).toBe(false);
    expect(invalidDatesRes.notes.join(" ")).not.toContain("NaN");

    const reversedDatesRes = MilitaryRuleEngine.checkEligibility(
      hospitalRule,
      makePersonnel({
        lossType: "MODERATE_INJURY",
        hospitalStayDays: 0,
        hospitalAdmissionDate: "2026-08-15",
        hospitalDischargeDate: "2026-08-05",
      })
    );
    expect(reversedDatesRes.isEligible).toBe(false);
    expect(reversedDatesRes.notes.join(" ")).not.toContain("NaN");

    const validDatesRes = MilitaryRuleEngine.checkEligibility(
      hospitalRule,
      makePersonnel({
        lossType: "MODERATE_INJURY",
        hospitalStayDays: 0,
        hospitalAdmissionDate: "2026-08-01",
        hospitalDischargeDate: "2026-08-06",
      })
    );
    expect(validDatesRes.isEligible).toBe(true);
    expect(validDatesRes.notes.join(" ")).toContain("5 วัน");
  });
});

describe("3. military-date-utils calculateTotalServiceTime fix", () => {
  it("adds 1x multiplier credit on top of normal service time by default (2x total, not 3x)", () => {
    // 10 years normal (which already includes 3 years field service) + 3 years extra credit = 13 years total
    const total = calculateTotalServiceTime(
      { years: 10, months: 0, days: 0 },
      { years: 3, months: 0, days: 0 }
    );
    expect(total).toEqual({ years: 13, months: 0, days: 0 });

    // 4 years all in field: 4 normal + 4 extra = 8 years (2x total, NOT 12 years / 3x)
    const allField = calculateTotalServiceTime(
      { years: 4, months: 0, days: 0 },
      { years: 4, months: 0, days: 0 }
    );
    expect(allField).toEqual({ years: 8, months: 0, days: 0 });
  });
});

describe("4. rbac-guard fail-closed production security", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalBypass = process.env.ALLOW_DEV_AUTH_BYPASS;

  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockGetServerSession.mockResolvedValue(null);
  });

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
    if (originalBypass === undefined) {
      delete process.env.ALLOW_DEV_AUTH_BYPASS;
    } else {
      process.env.ALLOW_DEV_AUTH_BYPASS = originalBypass;
    }
  });

  it("fails closed (null / 401) in NODE_ENV=production even with x-user-role: SUPERADMIN and ALLOW_DEV_AUTH_BYPASS=true", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.ALLOW_DEV_AUTH_BYPASS = "true";

    const req = new NextRequest("http://localhost/wer-rta/api/users", {
      headers: { "x-user-role": Role.SUPERADMIN },
    });

    const user = await getAuthenticatedUser(req);
    expect(user).toBeNull();

    const auth = await authorizeRoles([Role.SUPERADMIN, Role.ADMIN], req);
    expect(auth.authorized).toBe(false);
    expect(auth.response?.status).toBe(401);
  });

  it("allows x-user-role header in NODE_ENV=test and enforces role checks", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";

    const staffReq = new NextRequest("http://localhost/wer-rta/api/users", {
      headers: { "x-user-role": Role.STAFF },
    });

    const denied = await authorizeRoles([Role.ADMIN], staffReq);
    expect(denied.authorized).toBe(false);
    expect(denied.response?.status).toBe(403);

    const allowed = await authorizeRoles([Role.STAFF, Role.ADMIN], staffReq);
    expect(allowed.authorized).toBe(true);
    expect(allowed.user?.role).toBe(Role.STAFF);
  });
});

describe("5. withBasePath helper", () => {
  const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

  afterEach(() => {
    if (originalBasePath === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
    } else {
      process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
    }
  });

  it("prefixes /wer-rta to relative paths without double-prefixing", () => {
    delete process.env.NEXT_PUBLIC_BASE_PATH;

    expect(withBasePath("/api/documents/export")).toBe("/wer-rta/api/documents/export");
    expect(withBasePath("verify")).toBe("/wer-rta/verify");
    expect(withBasePath("/wer-rta/api/documents/export")).toBe("/wer-rta/api/documents/export");
    expect(withBasePath("/wer-rta")).toBe("/wer-rta");
    expect(withBasePath("")).toBe("/wer-rta");
    expect(withBasePath("https://example.com/verify")).toBe("https://example.com/verify");
  });
});

describe("6. ApplicationService fixes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("transitions ApprovalDecision.REQUEST_DOCUMENTS to ApplicationStatus.UNDER_REVIEW", async () => {
    const mockCurrent = {
      id: "app-1",
      applicationNumber: "APP-2569-001",
      citizenId: "cit-999",
      programId: "prog-1",
      requestedAmount: 50000,
      approvedAmount: null,
      status: ApplicationStatus.SUBMITTED,
      submissionDate: new Date(),
      documentsJson: null,
      applicantRemarks: null,
      createdByUserId: "usr-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const findByIdSpy = vi
      .spyOn(PrismaApplicationRepository.prototype, "findById")
      .mockResolvedValue(mockCurrent as any);
    const updateStatusSpy = vi
      .spyOn(PrismaApplicationRepository.prototype, "updateStatus")
      .mockResolvedValue({ ...mockCurrent, status: ApplicationStatus.UNDER_REVIEW } as any);
    const addApprovalSpy = vi
      .spyOn(PrismaApplicationRepository.prototype, "addApprovalRecord")
      .mockResolvedValue({} as any);

    const service = new ApplicationService();
    const updated = await service.reviewClaim({
      applicationId: "app-1",
      decision: ApprovalDecision.REQUEST_DOCUMENTS,
      notes: "กรุณาแนบสำเนาใบรับรองแพทย์เพิ่มเติม",
      reviewerId: "rev-1",
      reviewerName: "พ.ท. ตรวจสอบ",
      reviewerRole: Role.STAFF,
    });

    expect(findByIdSpy).toHaveBeenCalledWith("app-1");
    expect(updateStatusSpy).toHaveBeenCalledWith(
      "app-1",
      ApplicationStatus.UNDER_REVIEW,
      "กรุณาแนบสำเนาใบรับรองแพทย์เพิ่มเติม",
      undefined
    );
    expect(addApprovalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        applicationId: "app-1",
        previousStatus: ApplicationStatus.SUBMITTED,
        newStatus: ApplicationStatus.UNDER_REVIEW,
        decision: ApprovalDecision.REQUEST_DOCUMENTS,
      })
    );
    expect(updated.status).toBe(ApplicationStatus.UNDER_REVIEW);
  });

  it("throws an error when citizenId is missing instead of falling back to 'cit-001'", async () => {
    const createSpy = vi
      .spyOn(PrismaApplicationRepository.prototype, "create")
      .mockResolvedValue({} as any);
    vi.spyOn(PrismaCitizenRepository.prototype, "findByNationalId").mockResolvedValue(null);

    const service = new ApplicationService();

    await expect(
      service.submitClaim({
        programId: "prog-1",
        requestedAmount: 10000,
      })
    ).rejects.toThrow("ไม่สามารถระบุข้อมูลผู้ยื่นคำขอได้");

    expect(createSpy).not.toHaveBeenCalled();
  });
});

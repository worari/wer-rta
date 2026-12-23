import { describe, it, expect } from "vitest";
import { calculateRtaMissionBenefits } from "@/core/use-cases/estimation/RtaMissionBenefitMatrix";

describe("RtaMissionBenefitMatrix (PDF ตารางสรุปสิทธิ กำลังพล จชต.)", () => {
  it("calculates จชต. OFFICER DEATH accurately", () => {
    const res = calculateRtaMissionBenefits({
      missionType: "SOUTHERN_BORDER",
      personnelGroup: "OFFICER",
      lossCase: "DEATH",
      salary: 43500,
      normalYears: 16,
      multiplierYears: 8,
      childrenCount: 2,
      scholarshipTier: "SECONDARY",
    });

    // 40,000 + 50,000 + 210,000 + 800,000 + 43,500 (ชทค.) + 500,000 (ทท.) = 1,643,500
    expect(res.totalLumpSum).toBe(1643500);
    // ทบ. 9,000*2 = 18,000 + ทท. 18,500*2 = 37,000 = 55,000
    expect(res.totalAnnual).toBe(55000);
    expect(res.nonMonetaryItems.some((i) => i.id === "nm-heir-succession")).toBe(true);
  });

  it("excludes ชทค. for พลทหาร (ENLISTED) in จชต.", () => {
    const res = calculateRtaMissionBenefits({
      missionType: "SOUTHERN_BORDER",
      personnelGroup: "ENLISTED",
      lossCase: "DEATH",
      salary: 10000,
      normalYears: 1,
      multiplierYears: 1,
      childrenCount: 0,
    });
    expect(res.lumpSumItems.find((i) => i.id === "chotok-aid")).toBeUndefined();
    // 40,000 + 50,000 + 210,000 + 800,000 + 500,000 = 1,600,000
    expect(res.totalLumpSum).toBe(1600000);
  });

  it("includes อส.ทพ. ทบ. (20,000) and กห. (salary * totalYears) in แผนป้องกันประเทศ without ทท.", () => {
    const res = calculateRtaMissionBenefits({
      missionType: "BORDER_DEFENSE",
      personnelGroup: "RANGER",
      lossCase: "DEATH",
      salary: 15000,
      normalYears: 5,
      multiplierYears: 3,
      childrenCount: 4, // capped at 3
      scholarshipTier: "PRIMARY",
    });

    expect(res.lumpSumItems.find((i) => i.id === "insurance-rtarf")).toBeUndefined();
    expect(res.lumpSumItems.find((i) => i.id === "ranger-welfare-rta")?.amount).toBe(20000);
    expect(res.lumpSumItems.find((i) => i.id === "ranger-mod-aid")?.amount).toBe(15000 * 8);
    // 3 children max * 6,000 = 18,000 (no ทท. scholarship)
    expect(res.totalAnnual).toBe(18000);
  });

  it("handles routine mission training/risk vs normal death", () => {
    const normal = calculateRtaMissionBenefits({
      missionType: "ROUTINE_SERVICE",
      personnelGroup: "NCO",
      lossCase: "DEATH",
      salary: 25000,
      normalYears: 10,
      multiplierYears: 0,
      childrenCount: 2,
      isTrainingOrRisk: false,
    });
    // 210,000 + 60,000 = 270,000
    expect(normal.totalLumpSum).toBe(270000);
    expect(normal.totalMonthly).toBe(0);
    expect(normal.totalAnnual).toBe(0);

    const risk = calculateRtaMissionBenefits({
      missionType: "ROUTINE_SERVICE",
      personnelGroup: "NCO",
      lossCase: "DEATH",
      salary: 25000,
      normalYears: 10,
      multiplierYears: 0,
      childrenCount: 2,
      isTrainingOrRisk: true,
    });
    // 210,000 + 300,000 = 510,000
    expect(risk.totalLumpSum).toBe(510000);
  });

  it("adds hospital >20 days bonus for บาดเจ็บ อส.ทพ.", () => {
    const res = calculateRtaMissionBenefits({
      missionType: "SOUTHERN_BORDER",
      personnelGroup: "RANGER",
      lossCase: "INJURY",
      salary: 14000,
      normalYears: 2,
      multiplierYears: 1,
      childrenCount: 0,
      hospitalOver20Days: true,
    });
    // 20,000 (บำรุงขวัญ) + 30,000 (พระราชทาน) + 500 (ชทค.) + 2,000 (อส.ทพ. >20 วัน) = 52,500
    expect(res.totalLumpSum).toBe(52500);
    // 1,000 + 3,600 (120*30) + 4,000 = 8,600
    expect(res.totalMonthly).toBe(8600);
  });
});

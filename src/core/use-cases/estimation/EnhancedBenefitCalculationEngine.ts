import {
    BenefitCategory,
    PaymentFrequency,
    VulnerabilityLevel,
} from "../../domain/value-objects/enums";
import {
    EstimateInput,
    BenefitEligibilityResult,
    BenefitCalculationSummary,
} from "../../domain/value-objects/types";
import { BenefitEstimationEngine } from "./BenefitEstimationEngine";
import { MilitaryRuleEngine } from "./MilitaryRuleEngine";
import { BenefitRuleDefinition } from "../../domain/entities/BenefitRule";
import { MilitaryPersonnelInput } from "../../domain/value-objects/military-types";
import { defaultMilitaryRules } from "@/infrastructure/database/repositories/PrismaMilitaryRuleRepository";

export class EnhancedBenefitCalculationEngine {
    /**
     * Unified calculation engine that handles both civilian and military benefits
     * Integrates existing BenefitEstimationEngine and MilitaryRuleEngine with enhanced features
     */
    public static calculateComprehensive(
        input: EstimateInput,
        militaryData?: MilitaryPersonnelInput | Partial<MilitaryPersonnelInput> | null,
        benefitRules?: BenefitRuleDefinition[]
    ): BenefitCalculationSummary {
        const civilianSummary = this.calculateCivilianBenefits(input);

        let militarySummary = null;
        if (militaryData) {
            militarySummary = this.calculateMilitaryBenefits(militaryData as MilitaryPersonnelInput, benefitRules || []);
        }

        // Merge results
        return this.mergeResults(civilianSummary, militarySummary, input);
    }

    /**
     * Enhanced civilian benefit calculation with improved logic
     */
    private static calculateCivilianBenefits(input: EstimateInput): BenefitCalculationSummary {
        return BenefitEstimationEngine.calculate(input);
    }

    /**
     * Enhanced military benefit calculation with improved rule evaluation
     */
    private static calculateMilitaryBenefits(
        personnel: MilitaryPersonnelInput,
        rules: BenefitRuleDefinition[]
    ): any {
        const activeRules = rules && rules.length > 0 ? rules : defaultMilitaryRules;
        return MilitaryRuleEngine.calculate(personnel, activeRules);
    }

    /**
     * Merge civilian and military calculation results
     */
    private static mergeResults(
        civilian: BenefitCalculationSummary,
        military: any,
        input: EstimateInput
    ): BenefitCalculationSummary {
        // Create unified summary with both civilian and military benefits
        const mergedEligiblePrograms = [...civilian.eligiblePrograms];

        if (military?.categories) {
            // Convert military benefits to civilian format for unified view
            Object.values(military.categories).forEach((category: any) => {
                category.items.forEach((item: any) => {
                    if (item.isEligible) {
                        const freq = this.mapPaymentFrequency(item.paymentType);
                        const amount = Number(item.amount) || 0;
                        const monthlyAmountEquivalent =
                            freq === PaymentFrequency.MONTHLY
                                ? amount
                                : freq === PaymentFrequency.ANNUAL
                                ? Math.round(amount / 12)
                                : 0;
                        const annualAmountEquivalent =
                            freq === PaymentFrequency.MONTHLY
                                ? amount * 12
                                : freq === PaymentFrequency.ANNUAL
                                ? amount
                                : 0;

                        mergedEligiblePrograms.push({
                            programId: `military-${item.ruleId}`,
                            programCode: item.ruleCode,
                            programName: item.ruleName,
                            category: this.mapMilitaryCategory(item.category),
                            isEligible: true,
                            estimatedAmount: amount,
                            frequency: freq,
                            monthlyAmountEquivalent,
                            annualAmountEquivalent,
                            eligibilityReasons: item.eligibilityNotes || ["มีสิทธิได้รับตามกฎเกณฑ์ทหาร"],
                            ineligibilityReasons: item.isEligible ? [] : ["ไม่ผ่านเกณฑ์การประเมิน"],
                            legalBasis: item.legalBasis || "กฎเกณฑ์ทหารบก",
                            requiredDocuments: this.getMilitaryRequiredDocuments(item.ruleCode),
                            priorityLevel: "HIGH",
                        });
                    }
                });
            });
        }

        const totalMonthlyEstimate = mergedEligiblePrograms
            .filter(p => p.frequency === PaymentFrequency.MONTHLY)
            .reduce((sum, p) => sum + (p.estimatedAmount || 0), 0);

        const totalAnnualEstimate = mergedEligiblePrograms.reduce((sum, p) => {
            if (p.frequency === PaymentFrequency.MONTHLY) return sum + (p.estimatedAmount || 0) * 12;
            if (p.frequency === PaymentFrequency.ANNUAL) return sum + (p.estimatedAmount || 0);
            return sum;
        }, 0);

        const totalOneTimeEstimate = mergedEligiblePrograms
            .filter(p => p.frequency === PaymentFrequency.ONE_TIME)
            .reduce((sum, p) => sum + (p.estimatedAmount || 0), 0);

        return {
            input,
            calculatedAt: new Date().toISOString(),
            totalMonthlyEstimate,
            totalAnnualEstimate,
            totalOneTimeEstimate,
            vulnerabilityScore: civilian.vulnerabilityScore,
            vulnerabilityLevel: civilian.vulnerabilityLevel,
            eligibleProgramsCount: mergedEligiblePrograms.length,
            eligiblePrograms: mergedEligiblePrograms,
            ineligiblePrograms: civilian.ineligiblePrograms,
            summaryRecommendations: [
                ...civilian.summaryRecommendations,
                ...this.generateMilitaryRecommendations(military),
            ],
        };
    }

    /**
     * Map military benefit categories to civilian categories
     */
    private static mapMilitaryCategory(militaryCategory: string): BenefitCategory {
        const mapping: Record<string, BenefitCategory> = {
            'LUMP_SUM_PAYMENT': BenefitCategory.EMERGENCY_GRANT,
            'MONTHLY_PAYMENT': BenefitCategory.LIVING_ALLOWANCE,
            'ANNUAL_PAYMENT': BenefitCategory.STATE_WELFARE_TOPUP,
            'NON_MONETARY_BENEFIT': BenefitCategory.DISABILITY_BENEFIT,
        };
        return mapping[militaryCategory] || BenefitCategory.LIVING_ALLOWANCE;
    }

    /**
     * Map payment types to frequency
     */
    private static mapPaymentFrequency(paymentType: string): PaymentFrequency {
        const mapping: Record<string, PaymentFrequency> = {
            'LUMP_SUM': PaymentFrequency.ONE_TIME,
            'ONE_TIME_LUMP_SUM': PaymentFrequency.ONE_TIME,
            'MONTHLY': PaymentFrequency.MONTHLY,
            'MONTHLY_PENSION': PaymentFrequency.MONTHLY,
            'ANNUAL': PaymentFrequency.ANNUAL,
            'ANNUAL_GRANT': PaymentFrequency.ANNUAL,
            'ONE_TIME': PaymentFrequency.ONE_TIME,
        };
        return mapping[paymentType] || PaymentFrequency.ONE_TIME;
    }

    /**
     * Get required documents for military benefits
     */
    private static getMilitaryRequiredDocuments(ruleCode: string): string[] {
        const documents: Record<string, string[]> = {
            'RULE-LUMP-INSURANCE': [
                "ใบรายงานทางการแพทย์",
                "ใบรับรองแพทย์จากโรงพยาบาลสนาม",
                "หนังสือรับรองจากผู้บังคับบัญชา",
                "สำเนาบัตรประจำตัวประชาชน",
            ],
            'RULE-LUMP-HOSPITAL-STAY': [
                "ใบรายงานการรักษาตัวในโรงพยาบาล",
                "ใบรับรองแพทย์",
                "สำเนาบัตรประจำตัวประชาชน",
                "สำเนาทะเบียนบ้าน",
            ],
        };
        return documents[ruleCode] || ["สำเนาบัตรประจำตัวประชาชน", "สำเนาทะเบียนบ้าน"];
    }

    /**
     * Generate military-specific recommendations
     */
    private static generateMilitaryRecommendations(military: any): string[] {
        const recommendations: string[] = [];

        if (military?.personnelSummary) {
            if (military.personnelSummary.lossTypeDescription?.includes('DEATH') ||
                military.personnelSummary.lossTypeDescription?.includes('DISABILITY')) {
                recommendations.push("มีสิทธิได้รับสิทธิประโยชน์ทหารบก - ติดต่อหน่วยต้นสังกัดเพื่อดำเนินการ");
            }

            if (military.personnelSummary.totalServiceYears >= 20) {
                recommendations.push("มีสิทธิ์ได้รับบำนาญพิเศษ - ติดต่อฝ่ายบำเหน็จบำนาญเพื่อยื่นคำขอ");
            }
        }

        return recommendations;
    }

    /**
     * Validate input data for comprehensive calculation
     */
    public static validateInput(
        input: EstimateInput,
        militaryData?: MilitaryPersonnelInput | Partial<MilitaryPersonnelInput> | null | any
    ): { isValid: boolean; errors: string[] } {
        const errors: string[] = [];

        // Validate civilian input
        if (!input.age || input.age < 0 || input.age > 120) {
            errors.push("อายุต้องอยู่ระหว่าง 0-120 ปี");
        }

        if (input.monthlyIncome !== undefined && input.monthlyIncome < 0) {
            errors.push("รายได้ต้องไม่ติดลบ");
        }

        // Validate military input if provided
        if (militaryData) {
            if (!militaryData.militaryId) {
                errors.push("ต้องระบุ ID ทหาร");
            }
            if (!militaryData.lossType) {
                errors.push("ต้องระบุ types ความสูญเสีย");
            }
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Get calculation statistics for monitoring
     */
    public static getCalculationStats(
        summary: BenefitCalculationSummary,
        military?: any
    ): {
        totalPrograms: number;
        civilianPrograms: number;
        militaryPrograms: number;
        totalAmount: number;
        averageAmount: number;
        categories: Record<string, number>;
    } {
        const existingMilitaryIds = new Set(
            summary.eligiblePrograms
                .filter((p) => p.programId?.startsWith("military-"))
                .map((p) => p.programId)
        );
        const civilianCount = summary.eligiblePrograms.length - existingMilitaryIds.size;

        const allPrograms: Array<BenefitEligibilityResult | any> = [...summary.eligiblePrograms];
        let extraMilitaryCount = 0;
        if (military?.categories) {
            Object.values(military.categories).forEach((cat: any) => {
                (cat.items || [])
                    .filter((item: any) => item.isEligible)
                    .forEach((item: any) => {
                        const milId = `military-${item.ruleId}`;
                        if (!existingMilitaryIds.has(milId)) {
                            allPrograms.push(item);
                            extraMilitaryCount += 1;
                        }
                    });
            });
        }

        const militaryCount = existingMilitaryIds.size + extraMilitaryCount;
        const totalAmount = allPrograms.reduce(
            (sum, program) => sum + Number(program.estimatedAmount ?? program.amount ?? 0),
            0
        );
        const averageAmount = allPrograms.length > 0 ? totalAmount / allPrograms.length : 0;

        const categories = allPrograms.reduce((acc, program) => {
            const catKey = String(program.category || "UNKNOWN");
            acc[catKey] = (acc[catKey] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        return {
            totalPrograms: allPrograms.length,
            civilianPrograms: civilianCount,
            militaryPrograms: militaryCount,
            totalAmount,
            averageAmount,
            categories,
        };
    }
}
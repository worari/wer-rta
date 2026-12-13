import { NextRequest, NextResponse } from "next/server";
import { Prisma, BenefitRule as PrismaBenefitRule } from "@prisma/client";
import { EnhancedBenefitCalculationEngine } from "@/core/use-cases/estimation/EnhancedBenefitCalculationEngine";
import { PrismaEstimateRepository } from "@/infrastructure/database/repositories/PrismaEstimateRepository";
import { PrismaBenefitRuleRepository } from "@/infrastructure/database/repositories/PrismaBenefitRuleRepository";
import { AuditLogger } from "@/infrastructure/logging/audit-logger";
import { EstimateInput } from "@/core/domain/value-objects/types";
import { MilitaryPersonnelInput } from "@/core/domain/value-objects/military-types";
import { BenefitRuleDefinition } from "@/core/domain/entities/BenefitRule";

const estimateRepo = new PrismaEstimateRepository();

function toStringArray(value: Prisma.JsonValue | undefined | null): string[] {
    if (Array.isArray(value)) {
        return value.filter((v): v is string => typeof v === "string");
    }
    return [];
}

function toDomainRule(rule: PrismaBenefitRule): BenefitRuleDefinition {
    return {
        id: rule.id,
        ruleCode: rule.ruleCode,
        ruleName: rule.ruleName,
        category: rule.category as BenefitRuleDefinition["category"],
        categoryName: rule.categoryName || "",
        categoryThaiName: rule.categoryThaiName || "",
        description: rule.description || "",
        legalBasis: rule.legalBasis || "",
        paymentType: rule.paymentType as BenefitRuleDefinition["paymentType"],
        benefitScope: rule.benefitScope ? (rule.benefitScope as BenefitRuleDefinition["benefitScope"]) : undefined,
        causeType: rule.causeType ? (rule.causeType as BenefitRuleDefinition["causeType"]) : undefined,
        formulaType: rule.formulaType as BenefitRuleDefinition["formulaType"],
        formulaExpression: rule.formulaExpression,
        multiplierFactor: rule.multiplierFactor,
        baseAmount: rule.baseAmount,
        minAmount: rule.minAmount ?? undefined,
        maxAmount: rule.maxAmount ?? undefined,
        conditions: {
            allowedMissions: toStringArray(rule.allowedMissions),
            allowedPersonnelCategories: toStringArray(rule.allowedPersonnelCategories),
            allowedLossTypes: toStringArray(rule.allowedLossTypes),
            allowedRanks: toStringArray(rule.allowedRanks),
            minServiceYears: rule.minServiceYears ?? undefined,
            requiresSpouse: rule.requiresSpouse ?? undefined,
            requiresChildren: rule.requiresChildren ?? undefined,
        },
        insuranceMatrix:
            rule.insuranceMatrix && typeof rule.insuranceMatrix === "object"
                ? (rule.insuranceMatrix as unknown as BenefitRuleDefinition["insuranceMatrix"])
                : undefined,
        formulaTiers:
            rule.formulaTiers && typeof rule.formulaTiers === "object"
                ? (rule.formulaTiers as unknown as BenefitRuleDefinition["formulaTiers"])
                : undefined,
        isActive: rule.isActive,
        priorityOrder: rule.priorityOrder,
        createdAt: rule.createdAt,
        updatedAt: rule.updatedAt,
    };
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        // Validate input
        const validation = EnhancedBenefitCalculationEngine.validateInput(
            body as EstimateInput,
            body.militaryData as MilitaryPersonnelInput
        );

        if (!validation.isValid) {
            return NextResponse.json(
                { success: false, error: "Invalid input", details: validation.errors },
                { status: 400 }
            );
        }

        // Get military rules if military data is provided
        let militaryRules: BenefitRuleDefinition[] = [];
        if (body.militaryData) {
            try {
                const ruleRepo = new PrismaBenefitRuleRepository();
                const dbRules = await ruleRepo.findAll({ isActive: true });
                militaryRules = dbRules.map(toDomainRule);
            } catch (error) {
                // If rules repository doesn't exist, continue without military rules
                console.warn("Could not load military rules:", error);
            }
        }

        // Calculate comprehensive benefits
        const result = EnhancedBenefitCalculationEngine.calculateComprehensive(
            body as EstimateInput,
            body.militaryData as MilitaryPersonnelInput,
            militaryRules
        );

        // Save calculation history
        try {
            await estimateRepo.create(result);
        } catch {
            // non-blocking
        }

        // Get calculation statistics for monitoring
        const stats = EnhancedBenefitCalculationEngine.getCalculationStats(
            result,
            body.militaryData ? result : null
        );

        // Audit log
        await AuditLogger.log({
            action: "CALCULATE_COMPREHENSIVE_ESTIMATE",
            resource: "BenefitEstimate",
            details: {
                age: body.age,
                monthlyIncome: body.monthlyIncome,
                hasMilitaryData: !!body.militaryData,
                eligibleCount: result.eligibleProgramsCount,
                totalMonthly: result.totalMonthlyEstimate,
                totalAnnual: result.totalAnnualEstimate,
                totalOneTime: result.totalOneTimeEstimate,
                calculationStats: stats,
            },
        });

        return NextResponse.json({
            success: true,
            data: result,
            stats,
        });
    } catch (error: any) {
        return NextResponse.json(
            { success: false, error: error.message || "Failed to calculate comprehensive estimate" },
            { status: 400 }
        );
    }
}
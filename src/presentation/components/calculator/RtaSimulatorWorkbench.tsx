"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { formatCurrency } from "@/presentation/lib/utils";
import {
  calculateRtaMissionBenefits,
  MISSION_META,
  RTA_SCHOLARSHIP_RATES,
  type RtaMissionType,
} from "@/core/use-cases/estimation/RtaMissionBenefitMatrix";
import {
  BenefitEstimatePrintModal,
  PROMOTION_RULE_OPTIONS,
  PROMOTED_RANK_OPTIONS,
  type SpecialPromotionData,
} from "@/presentation/components/calculator/BenefitEstimatePrintModal";
import {
  SALARY_LEVEL_OPTIONS,
  getAvailableSalarySteps,
  getAvailableCompensationSteps,
  getSalaryAmount,
  getCompensationAmount,
  formatSalaryStep,
} from "@/presentation/lib/salary-scale";
import {
  Award,
  ArrowRight,
  Calculator,
  Coins,
  Calendar,
  Gift,
  FileText,
  Flame,
  HeartHandshake,
  FileCheck,
} from "lucide-react";

export interface RtaSimulatorWorkbenchProps {
  /** แสดงลิงก์ไปยังหน้า /calculator (ใช้บนหน้าแรก Landing Page) */
  showAdvancedLink?: boolean;
  /** ชื่อหัวข้อ (ปรับให้เข้ากับแต่ละหน้าได้) */
  title?: string;
  /** คำอธิบายย่อย */
  subtitle?: string;
  /** ปรับใช้แบบมีกรอบ Card หรือฝังเต็มพื้นที่ */
  embedded?: boolean;
}

export function RtaSimulatorWorkbench({
  showAdvancedLink = false,
  title = "แบบฟอร์มจำลองการคำนวณสิทธิกำลังพล กองทัพบก (เบื้องต้น)",
  subtitle = "ปรับเปลี่ยนชั้นยศ เงินเดือน เวลาราชการทวีคูณ และสถานภาพ เพื่อดูยอดเงินสงเคราะห์ 4 หมวดของ ทบ. ทันที",
  embedded = false,
}: RtaSimulatorWorkbenchProps) {
  const [rankCategory, setRankCategory] = useState<"OFFICER" | "NCO" | "ENLISTED" | "RANGER">("OFFICER");
  const [missionType, setMissionType] = useState<RtaMissionType>("SOUTHERN_BORDER");
  const [hospitalOver20Days, setHospitalOver20Days] = useState<boolean>(false);
  const [isTrainingOrRisk, setIsTrainingOrRisk] = useState<boolean>(true);
  const [scholarshipTier, setScholarshipTier] = useState<"PRIMARY" | "SECONDARY" | "UNIVERSITY">("SECONDARY");
  const [showEstimatePrintModal, setShowEstimatePrintModal] = useState<boolean>(false);
  const [selectedRank, setSelectedRank] = useState("พ.อ. (พันเอก)");
  const [salaryLevel, setSalaryLevel] = useState<string>("น.3");
  const [salaryStep, setSalaryStep] = useState<number>(26);
  const [compensationStep, setCompensationStep] = useState<number>(0);
  const [salary, setSalary] = useState<number>(() => getSalaryAmount("น.3", 26));
  const [additionalPay, setAdditionalPay] = useState<number>(0);
  const compensationAmount = getCompensationAmount(salaryLevel, compensationStep);
  const baseEffectiveSalary = compensationAmount > 0 ? compensationAmount : salary;
  const effectiveSalary = baseEffectiveSalary + Math.max(0, Number(additionalPay) || 0);

  // Special Promotion & พ.ส.ร. state (ข้อบังคับ กห. พ.ศ. 2528)
  const [promoRuleCode, setPromoRuleCode] = useState<string>("5.2");
  const [promoSteps, setPromoSteps] = useState<number>(7);
  const [promotedRank, setPromotedRank] = useState<string>("ส.อ.");
  const [promoSalaryLevel, setPromoSalaryLevel] = useState<string>("ป.1");
  const [promoSalaryStep, setPromoSalaryStep] = useState<number>(7);
  const [promoCompStep, setPromoCompStep] = useState<number>(0);
  const [promoRuleNote, setPromoRuleNote] = useState<string>(PROMOTION_RULE_OPTIONS[2].note);
  const [psrNote, setPsrNote] = useState<string>("");

  const promoSalarySteps = getAvailableSalarySteps(promoSalaryLevel);
  const promoCompSteps = getAvailableCompensationSteps(promoSalaryLevel);
  const promoCompAmount = getCompensationAmount(promoSalaryLevel, promoCompStep);
  const promoSalaryAmount = promoCompAmount > 0 ? promoCompAmount : getSalaryAmount(promoSalaryLevel, promoSalaryStep);

  const handlePromoRuleChange = (code: string) => {
    setPromoRuleCode(code);
    const found = PROMOTION_RULE_OPTIONS.find((r) => r.code === code);
    if (!found) return;
    setPromoSteps(found.defaultSteps);
    setPromoRuleNote(found.note);
    if (code === "NONE") {
      setPromotedRank("ไม่เลื่อน");
    } else if (code === "5.1") {
      setPromotedRank("ร.ต.");
      setPromoSalaryLevel("น.1");
      setPromoSalaryStep(1);
      setPromoCompStep(0);
    } else if (code === "5.2") {
      setPromotedRank("ส.อ.");
      setPromoSalaryLevel("ป.1");
      setPromoSalaryStep(7);
      setPromoCompStep(0);
    } else if (code === "5.3") {
      setPromotedRank("ส.อ.");
      setPromoSalaryLevel("ป.1");
      setPromoSalaryStep(5);
      setPromoCompStep(0);
    } else if (code === "5.5") {
      setPromotedRank("ส.ท.");
      setPromoSalaryLevel("ป.1");
      setPromoSalaryStep(3);
      setPromoCompStep(0);
    }
  };

  const specialPromotionPayload: SpecialPromotionData = {
    enabled: promoSteps > 0 || promoRuleCode !== "NONE",
    steps: promoSteps,
    ruleCode: promoRuleCode,
    ruleNote: promoRuleNote,
    promotedRank,
    promotedSalaryLevel: promoSalaryLevel,
    promotedSalaryStep: promoSalaryStep,
    promotedCompStep: promoCompStep,
    promotedSalaryAmount: promoSalaryAmount,
    psrNote,
  };

  const availableSalarySteps = getAvailableSalarySteps(salaryLevel);
  const availableCompSteps = getAvailableCompensationSteps(salaryLevel);

  const handleSalaryLevelChange = (level: string) => {
    setSalaryLevel(level);
    const steps = getAvailableSalarySteps(level);
    const nextStep = steps.includes(salaryStep) ? salaryStep : steps[Math.floor(steps.length / 2)] ?? steps[0] ?? 1;
    setSalaryStep(nextStep);
    setCompensationStep(0);
    setSalary(getSalaryAmount(level, nextStep));
  };

  const handleSalaryStepChange = (step: number) => {
    setSalaryStep(step);
    setSalary(getSalaryAmount(salaryLevel, step));
  };

  const [normalYears, setNormalYears] = useState<number>(16);
  const [normalMonths, setNormalMonths] = useState<number>(0);
  const [normalDays, setNormalDays] = useState<number>(0);
  const [multiplierYears, setMultiplierYears] = useState<number>(8);
  const [multiplierMonths, setMultiplierMonths] = useState<number>(0);
  const [multiplierDays, setMultiplierDays] = useState<number>(0);

  const [rankOptions, setRankOptions] = useState<{ value: string; label: string }[]>([]);
  const [unitOptions, setUnitOptions] = useState<string[]>([]);
  const [appointmentDate, setAppointmentDate] = useState<string>("");

  const [lossType, setLossType] = useState<"KIA_COMBAT" | "DUTY_DEATH" | "DISABILITY" | "INJURY">("KIA_COMBAT");
  const [childrenCount, setChildrenCount] = useState<number>(2);
  const [selectedUnit, setSelectedUnit] = useState("ร.19 พัน.1 / ฉก.นราธิวาส (พล.ร.9)");

  useEffect(() => {
    (async () => {
      try {
        const [rankRes, unitRes] = await Promise.all([
          fetch("/api/military/ranks"),
          fetch("/api/military/units"),
        ]);
        if (rankRes.ok) {
          const data = await rankRes.json();
          if (data.success && Array.isArray(data.data)) {
            setRankOptions(data.data);
          }
        }
        if (unitRes.ok) {
          const data = await unitRes.json();
          if (data.success && Array.isArray(data.data)) {
            setUnitOptions(data.data);
          }
        }
      } catch {
        // fallback gracefully to free-text input
      }
    })();
  }, []);

  useEffect(() => {
    if (!appointmentDate) return;
    const start = new Date(appointmentDate);
    if (Number.isNaN(start.getTime())) return;
    const today = new Date();
    if (today < start) return;

    let y = today.getFullYear() - start.getFullYear();
    let m = today.getMonth() - start.getMonth();
    let d = today.getDate() - start.getDate();

    if (d < 0) {
      m -= 1;
      const prevMonthDays = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
      d += prevMonthDays;
    }
    if (m < 0) {
      y -= 1;
      m += 12;
    }

    setNormalYears(Math.max(0, y));
    setNormalMonths(Math.max(0, m));
    setNormalDays(Math.max(0, d));
  }, [appointmentDate]);

  // Exact combined service duration (30 days = 1 month, 12 months = 1 year)
  const rawTotalDays = (normalDays || 0) + (multiplierDays || 0);
  const carryMonthsFromDays = Math.floor(rawTotalDays / 30);
  const totalServiceDays = rawTotalDays % 30;
  const rawTotalMonths = (normalMonths || 0) + (multiplierMonths || 0) + carryMonthsFromDays;
  const carryYearsFromMonths = Math.floor(rawTotalMonths / 12);
  const totalServiceMonths = rawTotalMonths % 12;
  const totalServiceYears = (normalYears || 0) + (multiplierYears || 0) + carryYearsFromMonths;

  const normalYearsFloat = (normalYears || 0) + (normalMonths || 0) / 12 + (normalDays || 0) / 365;
  const multiplierYearsFloat = (multiplierYears || 0) + (multiplierMonths || 0) / 12 + (multiplierDays || 0) / 365;

  const pdfLossCase =
    lossType === "KIA_COMBAT" || lossType === "DUTY_DEATH"
      ? "DEATH"
      : lossType === "DISABILITY"
      ? "DISABILITY"
      : "INJURY";

  const benefitCalc = calculateRtaMissionBenefits({
    missionType,
    personnelGroup: rankCategory,
    lossCase: pdfLossCase,
    salary: effectiveSalary,
    normalYears: normalYearsFloat,
    multiplierYears: multiplierYearsFloat,
    childrenCount,
    hospitalOver20Days,
    isTrainingOrRisk,
    scholarshipTier,
  });

  const totalLumpSum = benefitCalc.totalLumpSum;
  const totalMonthly = benefitCalc.totalMonthly;
  const totalAnnualScholarship = benefitCalc.totalAnnual;

  const datalistId = embedded ? "rta-unit-autocomplete-embedded" : "rta-unit-autocomplete-list";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-7 shadow-md relative">
      {/* Header Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] text-white shadow-xs">
              <Calculator className="h-5 w-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">{title}</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>

        <Badge variant="army" className="text-xs font-medium px-2.5 py-1 self-start sm:self-center">
          เกณฑ์สิทธิกำลังพล ทบ. พ.ศ. 2569
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 lg:items-start">
        {/* Input Controls (Left Column — balanced 6/6 on desktop, full width on mobile) */}
        <div className="lg:col-span-6 space-y-3.5">
          {/* Mission Type Selector (3 Types from PDF) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              ประเภทภารกิจ (ตามตารางสิทธิ กห./ทบ./ทท.)
            </Label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
              {(["ROUTINE_SERVICE", "BORDER_DEFENSE", "SOUTHERN_BORDER"] as RtaMissionType[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMissionType(m)}
                  className={`text-[11px] font-semibold py-1.5 px-1 rounded transition-colors leading-tight ${
                    missionType === m
                      ? "bg-[#0f4c5c] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {MISSION_META[m].label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500">{MISSION_META[missionType].description}</p>
          </div>

          {/* Loss Type Selector Tabs */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              กรณีความสูญเสียจากการปฏิบัติหน้าที่
            </Label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
              {[
                { id: "KIA_COMBAT", label: "เสียชีวิต" },
                { id: "DISABILITY", label: "พิการทุพพลภาพ" },
                { id: "INJURY", label: "บาดเจ็บ" },
              ].map((lt) => (
                <button
                  key={lt.id}
                  type="button"
                  onClick={() => setLossType(lt.id as "KIA_COMBAT" | "DUTY_DEATH" | "DISABILITY" | "INJURY")}
                  className={`text-[11px] font-semibold py-1.5 px-1 rounded transition-colors leading-tight ${
                    (lt.id === "KIA_COMBAT" ? lossType === "KIA_COMBAT" || lossType === "DUTY_DEATH" : lossType === lt.id)
                      ? "bg-[#1e3a8a] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Rank Tabs */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">กลุ่มชั้นยศกำลังพล กองทัพบก</Label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
              {[
                { id: "OFFICER", label: "สัญญาบัตร" },
                { id: "NCO", label: "ประทวน" },
                { id: "ENLISTED", label: "พลทหาร" },
                { id: "RANGER", label: "อส.ทพ." },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRankCategory(t.id as "OFFICER" | "NCO" | "ENLISTED" | "RANGER");
                    if (t.id === "OFFICER") {
                      setSelectedRank("ร.ต. (ร้อยตรี)");
                      setSalaryLevel("น.1");
                      setSalaryStep(26);
                      setCompensationStep(0);
                      setSalary(getSalaryAmount("น.1", 26));
                    } else if (t.id === "NCO") {
                      setSelectedRank("จ.ส.อ. (จ่าสิบเอก)");
                      setSalaryLevel("ป.2");
                      setSalaryStep(30);
                      setCompensationStep(0);
                      setSalary(getSalaryAmount("ป.2", 30));
                    } else if (t.id === "ENLISTED") {
                      setSelectedRank("พลฯ (พลทหาร)");
                      setSalaryLevel("พ.1");
                      setSalaryStep(8.5);
                      setCompensationStep(0);
                      setSalary(10000);
                    } else {
                      setSelectedRank("อส.ทพ. (อาสาสมัครทหารพราน)");
                      setSalaryLevel("พ.2");
                      setSalaryStep(28);
                      setCompensationStep(0);
                      setSalary(getSalaryAmount("พ.2", 28));
                    }
                  }}
                  className={`text-xs font-medium py-1.5 rounded transition-colors ${
                    rankCategory === t.id
                      ? "bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Rank & Salary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">ชั้นยศที่ครองตำแหน่ง</Label>
              {rankOptions.length > 0 ? (
                <select
                  value={selectedRank}
                  onChange={(e) => setSelectedRank(e.target.value)}
                  aria-label="ชั้นยศที่ครองตำแหน่ง"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {rankOptions.map((r) => (
                    <option key={r.value} value={r.label}>
                      {r.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  value={selectedRank}
                  onChange={(e) => setSelectedRank(e.target.value)}
                  className="text-xs h-9 font-medium"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">เงินเดือนพื้นฐาน (บาท)</Label>
              <Input
                type="number"
                value={salary}
                onChange={(e) => setSalary(Number(e.target.value))}
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          {/* Official Military Salary Table (คำสั่ง กห. ที่ 160/2560 มีผล 1 มี.ค.60) */}
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="space-y-1">
              <Label className="text-[10px] font-bold text-[#0f4c5c]">ระดับเงินเดือน</Label>
              <select
                value={salaryLevel}
                onChange={(e) => handleSalaryLevelChange(e.target.value)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold"
              >
                {SALARY_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-bold text-[#0f4c5c]">ขั้นเงินเดือน</Label>
              <select
                value={salaryStep}
                onChange={(e) => handleSalaryStepChange(Number(e.target.value))}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono"
              >
                {availableSalarySteps.map((st) => (
                  <option key={st} value={st}>
                    ขั้น {formatSalaryStep(st)} ({getSalaryAmount(salaryLevel, st).toLocaleString("th-TH")})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-bold text-slate-600">ขั้นเยียวยา (ถ้ามี)</Label>
              <select
                value={compensationStep}
                onChange={(e) => setCompensationStep(Number(e.target.value))}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono"
              >
                {availableCompSteps.map((st) => (
                  <option key={st} value={st}>
                    {st === 0
                      ? "ไม่มี"
                      : `ขั้น ${formatSalaryStep(st)} (${getCompensationAmount(salaryLevel, st).toLocaleString("th-TH")})`}
                  </option>
                ))}
              </select>
            </div>
            <p className="col-span-3 text-[10px] text-slate-500">
              อ้างอิงบัญชีตารางเงินเดือนและเงินเยียวยา คำสั่ง กห. ที่ 160/2560 (มีผล 1 มี.ค. 60)
              {compensationAmount > 0 && (
                <span className="ml-1 font-semibold text-[#0f4c5c]">
                  • ใช้ยอดเยียวยา {formatCurrency(compensationAmount)} บาทในการคำนวณ
                </span>
              )}
            </p>

            {/* พ.ส.ร. / เงินเพิ่ม & ยอดรวมเงินเดือน */}
            <div className="col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 mt-1 border-t border-slate-200">
              <div className="space-y-0.5">
                <Label className="text-[10px] font-bold text-[#0f4c5c]">พ.ส.ร. หรือ เงินเพิ่ม (บาท/เดือน)</Label>
                <Input
                  type="number"
                  min={0}
                  value={additionalPay}
                  onChange={(e) => setAdditionalPay(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className="h-8 text-xs font-mono bg-white"
                />
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px] font-bold text-emerald-800">รวมเงินเดือน + พ.ส.ร./เงินเพิ่ม</Label>
                <div className="h-8 px-2.5 rounded-md border border-emerald-300 bg-emerald-50 flex items-center justify-between text-xs font-bold text-emerald-900 font-mono">
                  <span>รวม</span>
                  <span>{formatCurrency(effectiveSalary)} บาท</span>
                </div>
              </div>
            </div>
          </div>

          {/* การปูนบำเหน็จพิเศษ และ พ.ส.ร. (ข้อบังคับ กห. พ.ศ. 2528) */}
          <div className="space-y-2 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/80">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-bold text-[#0f4c5c] flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-amber-600" />
                การปูนบำเหน็จพิเศษ และ พ.ส.ร. (ข้อบังคับ กห. พ.ศ. 2528)
              </Label>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-semibold text-slate-600">หลักเกณฑ์ข้อบังคับ กห.</Label>
              <select
                value={promoRuleCode}
                onChange={(e) => handlePromoRuleChange(e.target.value)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-[11px]"
              >
                {PROMOTION_RULE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <Label className="text-[10px] font-semibold text-slate-600">ปูนบำเหน็จพิเศษ (กี่ชั้น)</Label>
                <select
                  value={promoSteps}
                  onChange={(e) => setPromoSteps(Number(e.target.value))}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
                >
                  <option value={0}>(ไม่ปูน) 0 ชั้น</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
                    <option key={s} value={s}>
                      {s} ชั้น
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px] font-semibold text-slate-600">แต่งตั้ง/เลื่อนชั้นยศ เป็น</Label>
                <select
                  value={promotedRank}
                  onChange={(e) => setPromotedRank(e.target.value)}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
                >
                  {PROMOTED_RANK_OPTIONS.map((rk) => (
                    <option key={rk} value={rk}>
                      {rk}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-0.5">
                <Label className="text-[10px] font-semibold text-slate-600">ระดับใหม่</Label>
                <select
                  value={promoSalaryLevel}
                  onChange={(e) => {
                    const lv = e.target.value;
                    setPromoSalaryLevel(lv);
                    const st = getAvailableSalarySteps(lv);
                    setPromoSalaryStep(st[0] ?? 1);
                    setPromoCompStep(0);
                  }}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-semibold"
                >
                  {SALARY_LEVEL_OPTIONS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px] font-semibold text-slate-600">ขั้นเงินเดือน</Label>
                <select
                  value={promoSalaryStep}
                  onChange={(e) => setPromoSalaryStep(Number(e.target.value))}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-mono"
                >
                  {promoSalarySteps.map((st) => (
                    <option key={st} value={st}>
                      ขั้น {formatSalaryStep(st)} ({getSalaryAmount(promoSalaryLevel, st).toLocaleString("th-TH")})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px] font-semibold text-slate-600">เยียวยา</Label>
                <select
                  value={promoCompStep}
                  onChange={(e) => setPromoCompStep(Number(e.target.value))}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-mono"
                >
                  {promoCompSteps.map((st) => (
                    <option key={st} value={st}>
                      {st === 0 ? "0 (ไม่มี)" : `ขั้น ${formatSalaryStep(st)} (${getCompensationAmount(promoSalaryLevel, st).toLocaleString("th-TH")})`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1.5 rounded border border-amber-200">
              <span className="text-slate-600 font-medium">จำนวนเงินหลังปูนบำเหน็จ:</span>
              <span className="font-mono font-bold text-[#0f4c5c]">
                {specialPromotionPayload.enabled ? `${formatCurrency(promoSalaryAmount)} บาท` : "-"}
              </span>
            </div>
            <Input
              value={psrNote}
              onChange={(e) => setPsrNote(e.target.value)}
              placeholder="หมายเหตุ พ.ส.ร. / อื่นๆ เช่น (ไม่อยู่ในห้วงการเป็นพลอาสาพิเศษ...)"
              className="h-7 text-[11px] bg-white"
            />
          </div>

          {/* Service Time */}
          <div className="space-y-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="space-y-1">
              <Label className="text-xs font-bold">วันบรรจุ (วันที่เข้ารับราชการ)</Label>
              <Input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="text-xs h-8 bg-white"
              />
              <p className="text-[10px] text-muted-foreground">
                คำนวณเวลาราชการปกติ (ปี / เดือน / วัน) อัตโนมัติจากวันบรรจุถึงวันนี้
              </p>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-slate-700">เวลาราชการปกติ (ปี / เดือน / วัน)</Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">ปี</span>
                  <Input
                    type="number"
                    min={0}
                    value={normalYears}
                    onChange={(e) => setNormalYears(Math.max(0, Number(e.target.value) || 0))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">เดือน</span>
                  <Input
                    type="number"
                    min={0}
                    max={11}
                    value={normalMonths}
                    onChange={(e) => setNormalMonths(Math.max(0, Math.min(11, Number(e.target.value) || 0)))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">วัน</span>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    value={normalDays}
                    onChange={(e) => setNormalDays(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                <Flame className="h-3 w-3 text-amber-500" />
                เวลาราชการทวีคูณ (ปี / เดือน / วัน)
              </Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">ปี</span>
                  <Input
                    type="number"
                    min={0}
                    value={multiplierYears}
                    onChange={(e) => setMultiplierYears(Math.max(0, Number(e.target.value) || 0))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">เดือน</span>
                  <Input
                    type="number"
                    min={0}
                    max={11}
                    value={multiplierMonths}
                    onChange={(e) => setMultiplierMonths(Math.max(0, Math.min(11, Number(e.target.value) || 0)))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">วัน</span>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    value={multiplierDays}
                    onChange={(e) => setMultiplierDays(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                    className="text-xs h-8 font-mono text-center bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-teal-50 border border-teal-200 text-xs">
              <span className="font-bold text-[#0f4c5c]">รวมเวลาราชการทั้งหมด:</span>
              <span className="font-mono font-bold text-[#0f4c5c]">
                {totalServiceYears} ปี {totalServiceMonths} เดือน {totalServiceDays} วัน
              </span>
            </div>
          </div>

          {/* Unit Autocomplete + Children Count */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8 space-y-1.5">
              <Label className="text-xs font-bold block truncate" title="หน่วยสังกัดกองทัพบก (พิมพ์ค้นหา/กรอกเองได้)">
                หน่วยสังกัดกองทัพบก
              </Label>
              <Input
                list={datalistId}
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                placeholder="พิมพ์ชื่อหน่วย เช่น ร.19 พัน.1..."
                aria-label="หน่วยสังกัดกองทัพบก"
                className="text-xs h-9 bg-white"
              />
              <datalist id={datalistId}>
                {unitOptions.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-4 space-y-1.5">
              <Label className="text-xs font-bold block truncate" title="จำนวนบุตรกำลังพล (สูงสุด 3 ราย)">
                จำนวนบุตร (คน)
              </Label>
              <Input
                type="number"
                min={0}
                max={10}
                value={childrenCount}
                onChange={(e) => setChildrenCount(Number(e.target.value))}
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          {/* Conditional Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">ระดับทุนการศึกษา (ประมาณการ/คน)</Label>
              <select
                value={scholarshipTier}
                onChange={(e) => setScholarshipTier(e.target.value as "PRIMARY" | "SECONDARY" | "UNIVERSITY")}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-[11px]"
              >
                <option value="PRIMARY">{RTA_SCHOLARSHIP_RATES.PRIMARY.label}</option>
                <option value="SECONDARY">{RTA_SCHOLARSHIP_RATES.SECONDARY.label}</option>
                <option value="UNIVERSITY">{RTA_SCHOLARSHIP_RATES.UNIVERSITY.label}</option>
              </select>
            </div>
            <div className="flex flex-col justify-end gap-1.5 pb-0.5">
              {pdfLossCase !== "DEATH" && missionType !== "ROUTINE_SERVICE" && (
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hospitalOver20Days}
                    onChange={(e) => setHospitalOver20Days(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  พักรักษาตัวเกิน 20 วัน (+10,000 บ.)
                </label>
              )}
              {missionType === "ROUTINE_SERVICE" && pdfLossCase !== "INJURY" && (
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTrainingOrRisk}
                    onChange={(e) => setIsTrainingOrRisk(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  กรณีฝึก / เสี่ยงภัย (300,000 บ.)
                </label>
              )}
              {missionType === "ROUTINE_SERVICE" && pdfLossCase === "INJURY" && rankCategory === "RANGER" && (
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hospitalOver20Days}
                    onChange={(e) => setHospitalOver20Days(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  รักษาตัวเกิน 20 วัน (อส.ทพ. +2,000)
                </label>
              )}
            </div>
          </div>

          {showAdvancedLink && (
            <div className="pt-2">
              <Link href="/calculator">
                <Button className="w-full bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white text-xs font-semibold gap-2 rounded-md shadow-sm border-0">
                  <Calculator className="h-4 w-4 text-amber-300" />
                  เปิดระบบคำนวณสิทธิแบบเต็มรูปแบบ (Advanced Calculator)
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Real-time 4-Category Results Breakdown (Right Column — sticky on desktop) */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md border border-slate-200 bg-white p-4 space-y-1 shadow-xs border-l-4 border-l-amber-600">
              <div className="flex items-center gap-1.5 text-amber-800 text-xs font-semibold">
                <Coins className="h-4 w-4 text-amber-700" />
                <span>1. รับเงินครั้งเดียว</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
                {formatCurrency(totalLumpSum)}
              </p>
              <p className="text-[11px] text-slate-500">
                {benefitCalc.lumpSumItems.length} รายการ (ทบ.{missionType === "SOUTHERN_BORDER" ? " / ทท." : ""}
                {rankCategory === "RANGER" ? " / กห." : ""})
              </p>
            </div>

            <div className="rounded-md border border-slate-200 bg-white p-4 space-y-1 shadow-xs border-l-4 border-l-blue-700">
              <div className="flex items-center gap-1.5 text-blue-800 text-xs font-semibold">
                <Calendar className="h-4 w-4 text-blue-700" />
                <span>2. รับเงินรายเดือน</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
                {formatCurrency(totalMonthly)}
              </p>
              <p className="text-[11px] text-slate-500">
                {benefitCalc.monthlyItems.length > 0
                  ? `${benefitCalc.monthlyItems.length} รายการ (ปลดพิการ / ดูแล ณ รพ.รร.6)`
                  : "ไม่มีรายการรายเดือนในกรณีนี้"}
              </p>
            </div>

            <div className="rounded-md border border-slate-200 bg-white p-4 space-y-1 shadow-xs border-l-4 border-l-[#1b4332]">
              <div className="flex items-center gap-1.5 text-[#1b4332] text-xs font-semibold">
                <GraduationCapIcon />
                <span>3. รับเงินรายปี</span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
                {formatCurrency(totalAnnualScholarship)}
              </p>
              <p className="text-[11px] text-slate-500">
                {benefitCalc.annualItems.length > 0
                  ? `ทุน ทบ.${missionType === "SOUTHERN_BORDER" ? " + ทท. จชต." : ""} (${Math.min(3, Math.max(0, childrenCount))} ราย)`
                  : "ไม่มีทุนการศึกษาในกรณีนี้"}
              </p>
            </div>
          </div>

          {/* Itemized Breakdown */}
          <div className="rounded-md border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
              <span className="text-xs font-bold text-[#0f4c5c] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                รายละเอียดรายการสิทธิ ({MISSION_META[missionType].label})
              </span>
              <span className="text-[10px] text-slate-500">
                อ้างอิง: ตารางสรุปสิทธิ กำลังพล (จชต. / แผนป้องกันประเทศ / ปกติ)
              </span>
            </div>
            <div className="max-h-64 lg:max-h-[380px] overflow-y-auto divide-y divide-slate-100 text-[11px]">
              {[...benefitCalc.lumpSumItems, ...benefitCalc.monthlyItems, ...benefitCalc.annualItems].length === 0 ? (
                <p className="py-3 text-center text-slate-500">ไม่มีรายการสิทธิที่เป็นตัวเงินสำหรับเงื่อนไขที่เลือก</p>
              ) : (
                [...benefitCalc.lumpSumItems, ...benefitCalc.monthlyItems, ...benefitCalc.annualItems].map((item) => (
                  <div key={item.id} className="py-1.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-block px-1.5 py-0 rounded text-[9px] font-bold ${
                            item.agency === "ทท."
                              ? "bg-amber-100 text-amber-800"
                              : item.agency === "กห."
                              ? "bg-indigo-100 text-indigo-800"
                              : "bg-teal-100 text-[#0f4c5c]"
                          }`}
                        >
                          {item.agency}
                        </span>
                        <span className="font-semibold text-slate-800">{item.name}</span>
                        {item.category === "MONTHLY" && (
                          <span className="text-[9px] text-blue-700 font-medium">/เดือน</span>
                        )}
                        {item.category === "ANNUAL" && (
                          <span className="text-[9px] text-emerald-700 font-medium">/ปี</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">{item.note}</p>
                    </div>
                    <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Category 4 Non-Monetary Special Rights */}
          <div className="rounded-md border border-slate-200 bg-white p-4 space-y-2 shadow-xs border-l-4 border-l-indigo-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-800 font-semibold text-xs">
                <Gift className="h-4 w-4 text-indigo-700" />
                <span>4. สิทธิประโยชน์มิใช่ตัวเงินและสิทธิด้านอื่นๆ (Non-Monetary Rights)</span>
              </div>
              <Badge variant="outline" className="text-[10px]">
                {benefitCalc.nonMonetaryItems.length} รายการ
              </Badge>
            </div>

            {benefitCalc.nonMonetaryItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                ไม่มีสิทธิประโยชน์มิใช่ตัวเงินตามตารางสิทธิสำหรับภารกิจ{MISSION_META[missionType].shortLabel}ในกรณีนี้
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {benefitCalc.nonMonetaryItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-md border border-slate-200"
                  >
                    <HeartHandshake className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500">{item.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Print Certificate Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-teal-50/70 border border-teal-200/80 text-xs">
            <div className="flex items-center gap-2 text-slate-800 font-medium">
              <FileCheck className="h-4 w-4 text-[#0f4c5c] shrink-0" />
              <span>พรีวิวและพิมพ์ใบประมาณการสิทธิ (A4) ตามแบบ ทบ.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowEstimatePrintModal(true)}
                className="text-xs h-8 gap-1.5 bg-[#0f4c5c] hover:bg-[#0b3946] text-white font-semibold"
              >
                <FileText className="h-3.5 w-3.5" />
                พรีวิว & พิมพ์ใบประมาณการ (A4)
              </Button>
              <Link href="/documents" className="shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8 gap-1.5 border-[#0f4c5c]/30 bg-white text-[#0f4c5c] hover:bg-teal-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  พิมพ์หนังสือรับรอง
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Official A4 Benefit Estimate Preview & Print Modal (portaled to body) */}
      <BenefitEstimatePrintModal
        open={showEstimatePrintModal}
        onClose={() => setShowEstimatePrintModal(false)}
        missionType={missionType}
        personnelGroup={rankCategory}
        lossCase={pdfLossCase}
        rankLabel={selectedRank}
        unitLabel={selectedUnit}
        salary={baseEffectiveSalary}
        additionalPay={additionalPay}
        salaryLevel={salaryLevel}
        salaryStep={salaryStep}
        compensationStep={compensationStep}
        compensationAmount={compensationAmount}
        normalYears={normalYears}
        normalMonths={normalMonths}
        normalDays={normalDays}
        multiplierYears={multiplierYears}
        multiplierMonths={multiplierMonths}
        multiplierDays={multiplierDays}
        totalYears={totalServiceYears}
        totalMonths={totalServiceMonths}
        totalDays={totalServiceDays}
        appointmentDate={appointmentDate}
        childrenCount={childrenCount}
        result={benefitCalc}
        initialPromotion={specialPromotionPayload}
      />
    </div>
  );
}

function GraduationCapIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-[#1b4332]"
    >
      <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
      <path d="M22 10v6" />
      <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
    </svg>
  );
}

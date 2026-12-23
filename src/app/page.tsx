"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { PublicBenefitTrackingWidget } from "../presentation/components/tracking/PublicBenefitTrackingWidget";
import { Button } from "../presentation/components/ui/button";
import { Badge } from "../presentation/components/ui/badge";
import { Input } from "../presentation/components/ui/input";
import { Label } from "../presentation/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../presentation/components/ui/card";
import { formatCurrency } from "../presentation/lib/utils";
import {
  calculateRtaMissionBenefits,
  MISSION_META,
  RTA_SCHOLARSHIP_RATES,
  type RtaMissionType,
} from "../core/use-cases/estimation/RtaMissionBenefitMatrix";
import {
  BenefitEstimatePrintModal,
  PROMOTION_RULE_OPTIONS,
  PROMOTED_RANK_OPTIONS,
  type SpecialPromotionData,
} from "../presentation/components/calculator/BenefitEstimatePrintModal";
import {
  SALARY_LEVEL_OPTIONS,
  getAvailableSalarySteps,
  getAvailableCompensationSteps,
  getSalaryAmount,
  getCompensationAmount,
  formatSalaryStep,
} from "../presentation/lib/salary-scale";
import {
  Search,
  Shield,
  Award,
  Users,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Calculator,
  Lock,
  LogIn,
  LayoutDashboard,
  Coins,
  Calendar,
  Gift,
  FileText,
  PhoneCall,
  Flame,
  Crosshair,
  Building,
  HeartHandshake,
  Landmark,
  FileCheck,
  Pen,
  Trash2,
} from "lucide-react";

export default function LandingPage() {
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated" && Boolean(session?.user);

  // Fast Interactive Estimator State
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

  // Category data state (session only)
  type Category = {
    code: string;
    title: string;
    rate: string;
    items: string[];
    color: string;
    badge: string;
  };

  const initialCategories: Category[] = [
    {
      code: "หมวดที่ 1",
      title: "รับเงินครั้งเดียว (Lump Sum)",
      rate: "1,500,000 - 8,000,000+ บาท",
      items: [
        "เงินบำรุงขวัญ ทบ.",
        "เงินพระราชทาน",
        "เงินเยียวยา (สำนักนายก)",
        "เงินสินไหมทดแทนประกันชีวิต (พิทักษ์พล กห.หรือ ภัยสงคราม)",
        "เงินสินไหมทดแทนประกันชีวิต ",
      ],
      color: "border-amber-500/40 bg-amber-500/5",
      badge: "เงินก้อนช่วยเหลือ",
    },
    {
      code: "หมวดที่ 2",
      title: "รับเงินรายเดือน (Recurring)",
      rate: "15,000 - 55,000+ บาท/เดือน",
      items: [
        "บำนาญพิเศษทายาทตามอัตราปูนบำเหน็จ",
        "เงินเพิ่มพิเศษสำหรับการสู้รบ (พ.ส.ร.)",
        "เงินบำนาญกำลังพลทุพพลภาพ ทบ.",
        "เงินช่วยเหลือรายเดือน (มูลนิธิสายใจไทย)",
      ],
      color: "border-blue-500/40 bg-blue-500/5",
      badge: "บำนาญตลอดชีพ",
    },
    {
      code: "หมวดที่ 3",
      title: "รับเงินรายปี (Annual Grants)",
      rate: "12,000 - 30,000 บาท/คน/ปี",
      items: [
        "ทุนการศึกษาบุตรกำลังพล ทบ. (ไม่เกิน 3 คน)",
        "ทุนการศึกษาบุตร สปน.",
        "ทุนมูลนิธิสายใจไทยในพระบรมราชูปถัมภ์",
        "เงินสนับสนุนอุปกรณ์การศึกษารายปี",
      ],
      color: "border-emerald-500/40 bg-emerald-500/5",
      badge: "ทุนการศึกษา",
    },
    {
      code: "หมวดที่ 4",
      title: "สิทธิประโยชน์มิใช่ตัวเงิน",
      rate: "สิทธิเกียรติยศและสวัสดิการ",
      items: [
        "สิทธิบรรจุทายาททดแทนเข้ารับราชการ ทบ. 1 อัตรา",
        "สิทธิรักษาพยาบาล รพ.ค่าย / รพ.พระมงกุฎเกล้า",
        "สิทธิขอพระราชทานเหรียญพิทักษ์เสรีชน",
        "สิทธิสินเชื่อเคหะ ทบ. อัตราดอกเบี้ยพิเศษ",
      ],
      color: "border-purple-500/40 bg-purple-500/5",
      badge: "สิทธิเกียรติศ",
    },
  ];

  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<Category>>({});

  const beginCategoryEdit = (category?: Category, index?: number) => {
    const nextData = category
      ? {
          ...category,
          items: [...category.items],
        }
      : {
          code: "หมวดใหม่",
          title: "ชื่อหมวดสิทธิประโยชน์",
          rate: "0 - 0 บาท",
          items: ["รายการสิทธิประโยชน์ 1"],
          color: "border-slate-500/40 bg-slate-500/5",
          badge: "สิทธิประโยชน์",
        };

    setEditIndex(index ?? null);
    setEditData(nextData);
  };

  const saveCategory = () => {
    const normalized = {
      code: editData.code?.trim() || "หมวดใหม่",
      title: editData.title?.trim() || "ชื่อหมวดสิทธิประโยชน์",
      rate: editData.rate?.trim() || "0 - 0 บาท",
      items: Array.isArray(editData.items)
        ? editData.items.map((item) => item.trim()).filter(Boolean)
        : [],
      color: editData.color || "border-slate-500/40 bg-slate-500/5",
      badge: editData.badge?.trim() || "สิทธิประโยชน์",
    };

    if (editIndex === null) {
      setCategories((prev) => [...prev, normalized]);
    } else {
      setCategories((prev) => prev.map((category, index) => (index === editIndex ? { ...category, ...normalized } : category)));
    }

    setEditIndex(null);
    setEditData({});
  };

  const deleteCategory = (index: number) => {
    setCategories((prev) => prev.filter((_, currentIndex) => currentIndex !== index));
    if (editIndex === index) {
      setEditIndex(null);
      setEditData({});
    }
  };

  const [lossType, setLossType] = useState<"KIA_COMBAT" | "DUTY_DEATH" | "DISABILITY" | "INJURY">("KIA_COMBAT");
  const [promotionSteps, setPromotionSteps] = useState<number>(7);
  const [childrenCount, setChildrenCount] = useState<number>(2);
  const [selectedUnit, setSelectedUnit] = useState("ร.19 พัน.1 / ฉก.นราธิวาส (พล.ร.9)");

  // Fetch rank & unit options from the database-backed endpoints on mount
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
        // keep empty; UI falls back to free text input
      }
    })();
  }, []);

  // When appointment date changes, compute normal service time (ปี/เดือน/วัน) from commission date to today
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

  // Calculations driven directly by official PDF matrix (ตารางสรุปสิทธิ กำลังพล จชต.)
  const totalYears = totalServiceYears;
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

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      {/* Official RTA Military Header (Teal-Indigo Government Theme) */}
      <header className="sticky top-0 z-50 w-full border-b bg-gradient-to-r from-[#0f4c5c] via-[#154c79] to-[#1e3a8a] border-teal-900/30 shadow-md">
        {/* Official Government Indigo & Gold Top Bar Stripe */}
        <div className="h-1 w-full bg-blue-400/40 flex">
          <div className="h-full w-28 bg-amber-400" />
        </div>
        <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 rounded-full overflow-hidden border-2 border-white/70 bg-white shrink-0 shadow-sm">
              <Image
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`}
                alt="ตรากรมกำลังพลทหารบก"
                fill
                sizes="44px"
                className="object-contain p-0.5"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base tracking-tight text-white">
                  WeR-RTA
                </span>
                <span className="text-xs font-semibold text-blue-100 hidden xl:inline">
                  Welfare and Rights Royal Thai Army
                </span>
                <Badge variant="army" className="text-[10px] font-semibold py-0 px-1.5 bg-white/15 border-white/30 text-blue-100">
                  ฝกพ.ศปก.ทบ. • กสพ.สปบ.กพ.ทบ.
                </Badge>
              </div>
              <p className="text-[11px] text-blue-100/90 hidden sm:block leading-tight">
                ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button size="sm" className="bg-white hover:bg-blue-50 text-[#0f4c5c] text-xs sm:text-sm font-semibold gap-1.5 shadow-sm border-0">
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#1e3a8a]" />
                  <span className="hidden sm:inline">ศูนย์บริหารจัดการสิทธิและสวัสดิการ</span>
                  <span className="sm:hidden">ระบบงาน</span>
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/register">
                  <Button variant="outline" size="sm" className="text-xs sm:text-sm gap-1.5 border-white/35 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                    <LogIn className="h-3.5 w-3.5 text-amber-300" />
                    <span className="hidden sm:inline">ลงทะเบียนรออนุมัติ</span>
                    <span className="sm:hidden">ลงทะเบียน</span>
                  </Button>
                </Link>
                <Link href="/login?callbackUrl=/dashboard">
                  <Button size="sm" className="bg-white hover:bg-blue-50 text-[#0f4c5c] text-xs sm:text-sm font-semibold gap-1.5 shadow-sm border-0">
                    <Lock className="h-3.5 w-3.5 text-[#1e3a8a]" />
                    <span className="hidden sm:inline">เข้าสู่ระบบกำลังพล (WeR-RTA)</span>
                    <span className="sm:hidden">เข้าสู่ระบบ</span>
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="py-12 sm:py-14 px-4 sm:px-6 max-w-5xl mx-auto text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#0f4c5c]/20 text-[#0f4c5c] text-xs font-semibold shadow-xs">
            <Award className="h-4 w-4 text-amber-500" />
            WeR-RTA : Welfare and Rights Royal Thai Army
          </div>

          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-snug">
            ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] bg-clip-text text-transparent">
              และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-3xl mx-auto leading-relaxed">
            ระบบบูรณาการบันทึกกำลังพลปฏิบัติหน้าที่ราชการสายสนาม จชต. กองกำลังป้องกันชายแดน และพื้นที่เสี่ยงภัย ตามคำสั่งรับรอง ศปก.ทบ.
            รายงานการสูญเสียด่วน (กพ.๔) และรายงานละเอียด (กพ.๓) ประมาณการสิทธิและสวัสดิการ ๔ หมวด และติดตามสิทธิสวัสดิการจนปิดจบขั้นตอน
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a href="#tracking-section">
              <Button size="lg" className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white font-semibold text-sm sm:text-base gap-2 shadow-md px-6 border-0">
                <Search className="h-5 w-5 text-amber-300" />
                ติดตามสถานะสิทธิกำลังพล & ทายาท
              </Button>
            </a>
            <a href="#fast-calculator">
              <Button size="lg" variant="outline" className="font-medium text-sm sm:text-base gap-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-[#0f4c5c]/40 hover:text-[#0f4c5c] shadow-xs">
                <Calculator className="h-5 w-5 text-[#0f4c5c]" />
                ทดลองประมาณการสิทธิ 4 หมวดของ ทบ.
              </Button>
            </a>
            <Link href="/documents">
              <Button size="lg" variant="outline" className="font-medium text-sm sm:text-base gap-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-[#0f4c5c]/40 hover:text-[#0f4c5c] shadow-xs">
                <FileText className="h-5 w-5 text-[#1e3a8a]" />
                ตัวอย่างหนังสือรับรองสิทธิ (กพ.ทบ.)
              </Button>
            </Link>
          </div>

          {/* Military Trust & Regulation Badges */}
          <div className="pt-3 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-[#0f4c5c]" />
              พ.ร.บ. สงเคราะห์ผู้ประสบภัย พ.ศ. 2543
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Landmark className="h-4 w-4 text-[#1e3a8a]" />
              ระเบียบกระทรวงกลาโหม & กองทัพบก
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Lock className="h-4 w-4 text-[#0f4c5c]" />
              ชั้นความลับราชการและการคุ้มครองข้อมูลทายาท
            </span>
          </div>
        </section>

        {/* ช่องติดตามสถานะสิทธิและสวัสดิการกำลังพล (WeR-RTA Tracking Timeline) */}
        <section id="tracking-section" className="py-6 px-4 sm:px-6 max-w-6xl mx-auto">
          <PublicBenefitTrackingWidget />
        </section>

        {/* Real-time Interactive Fast Benefit Estimator for Royal Thai Army */}
        <section id="fast-calculator" className="py-6 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-7 shadow-md relative">
            {/* Header Badge */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-md bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] text-white shadow-xs">
                    <Calculator className="h-5 w-5" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    แบบฟอร์มจำลองการคำนวณสิทธิกำลังพล กองทัพบก (เบื้องต้น)
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  ปรับเปลี่ยนชั้นยศ เงินเดือน เวลาราชการทวีคูณ และสถานภาพ เพื่อดูยอดเงินสงเคราะห์ 4 หมวดของ ทบ. ทันที
                </p>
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
                  <p className="text-[10px] text-slate-500">
                    {MISSION_META[missionType].description}
                  </p>
                </div>

                {/* Loss Type Selector Tabs (same style as Mission Type, placed right after it) */}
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
                        onClick={() => setLossType(lt.id as any)}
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
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    กลุ่มชั้นยศกำลังพล กองทัพบก
                  </Label>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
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
                          setRankCategory(t.id as any);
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
                        className={`text-xs font-medium py-1.5 rounded transition-colors ${rankCategory === t.id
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
                      <Label className="text-[10px] font-bold text-[#0f4c5c]">
                        พ.ส.ร. หรือ เงินเพิ่ม (บาท/เดือน)
                      </Label>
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
                      <Label className="text-[10px] font-bold text-emerald-800">
                        รวมเงินเดือน + พ.ส.ร./เงินเพิ่ม
                      </Label>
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

                {/* Service Time (วันบรรจุ + ปกติ ปี/เดือน/วัน + ทวีคูณ ปี/เดือน/วัน + รวม) */}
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

                  {/* เวลาราชการปกติ (ปี / เดือน / วัน) */}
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

                  {/* เวลาราชการทวีคูณ (ปี / เดือน / วัน) */}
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

                  {/* รวมเวลาราชการทั้งหมด */}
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
                      list="rta-unit-autocomplete-list"
                      value={selectedUnit}
                      onChange={(e) => setSelectedUnit(e.target.value)}
                      placeholder="พิมพ์ชื่อหน่วย เช่น ร.19 พัน.1..."
                      aria-label="หน่วยสังกัดกองทัพบก"
                      className="text-xs h-9 bg-white"
                    />
                    <datalist id="rta-unit-autocomplete-list">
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

                {/* Conditional Options per PDF */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-slate-700">ระดับทุนการศึกษา (ประมาณการ/คน)</Label>
                    <select
                      value={scholarshipTier}
                      onChange={(e) => setScholarshipTier(e.target.value as any)}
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

                <div className="pt-2">
                  <Link href="/calculator">
                    <Button className="w-full bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white text-xs font-semibold gap-2 rounded-md shadow-sm border-0">
                      <Calculator className="h-4 w-4 text-amber-300" />
                      เปิดระบบคำนวณสิทธิแบบเต็มรูปแบบ (Advanced Calculator)
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Real-time 4-Category Results Breakdown (Right Column — sticky on desktop so zero empty gap!) */}
              <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Category 1 Card */}
                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1 shadow-xs border-l-4 border-l-amber-600">
                    <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-400 text-xs font-semibold">
                      <Coins className="h-4 w-4 text-amber-700" />
                      <span>1. รับเงินครั้งเดียว</span>
                    </div>
                    <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {formatCurrency(totalLumpSum)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {benefitCalc.lumpSumItems.length} รายการ (ทบ.{missionType === "SOUTHERN_BORDER" ? " / ทท." : ""}{rankCategory === "RANGER" ? " / กห." : ""})
                    </p>
                  </div>

                  {/* Category 2 Card */}
                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1 shadow-xs border-l-4 border-l-blue-700">
                    <div className="flex items-center gap-1.5 text-blue-800 dark:text-blue-400 text-xs font-semibold">
                      <Calendar className="h-4 w-4 text-blue-700" />
                      <span>2. รับเงินรายเดือน</span>
                    </div>
                    <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {formatCurrency(totalMonthly)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {benefitCalc.monthlyItems.length > 0 ? `${benefitCalc.monthlyItems.length} รายการ (ปลดพิการ / ดูแล ณ รพ.รร.6)` : "ไม่มีรายการรายเดือนในกรณีนี้"}
                    </p>
                  </div>

                  {/* Category 3 Card */}
                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1 shadow-xs border-l-4 border-l-[#1b4332]">
                    <div className="flex items-center gap-1.5 text-[#1b4332] dark:text-emerald-400 text-xs font-semibold">
                      <GraduationCap className="h-4 w-4 text-[#1b4332]" />
                      <span>3. รับเงินรายปี</span>
                    </div>
                    <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {formatCurrency(totalAnnualScholarship)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {benefitCalc.annualItems.length > 0
                        ? `ทุน ทบ.${missionType === "SOUTHERN_BORDER" ? " + ทท. จชต." : ""} (${Math.min(3, Math.max(0, childrenCount))} ราย)`
                        : "ไม่มีทุนการศึกษาในกรณีนี้"}
                    </p>
                  </div>
                </div>

                {/* Itemized Breakdown from Official PDF Table */}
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

                {/* Category 4 Non-Monetary Special Rights Banner */}
                <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 shadow-xs border-l-4 border-l-indigo-700">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-400 font-semibold text-xs">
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
                      <Button size="sm" variant="outline" className="text-xs h-8 gap-1.5 border-[#0f4c5c]/30 bg-white text-[#0f4c5c] hover:bg-teal-50">
                        <FileText className="h-3.5 w-3.5" />
                        พิมพ์หนังสือรับรอง
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Official A4 Benefit Estimate Preview & Print Modal */}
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
            </div>
          </div>
        </section>

        {/* 4 Benefit Categories In-depth Showcase */}
        <section className="py-16 px-4 sm:px-6 max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="text-center sm:text-left space-y-2">
              <Badge variant="outline" className="text-xs border-[#0f4c5c]/30 bg-white/80 text-[#0f4c5c]">
                โครงสร้างสิทธิประโยชน์กำลังพล ทบ.
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                4 หมวดหมู่สิทธิประโยชน์และเงินสงเคราะห์ที่ครอบคลุม
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
                อิงตามระเบียบกระทรวงกลาโหม กองทัพบก และ พ.ร.บ. สงเคราะห์ผู้ประสบภัยจากการปฏิบัติหน้าที่ราชการสนาม
              </p>
            </div>

            <Button
              type="button"
              onClick={() => beginCategoryEdit()}
              className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white font-semibold border-0 shadow-sm"
            >
              เพิ่มหมวดข้อมูล
            </Button>
          </div>

          {editData && Object.keys(editData).length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-card p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {editIndex === null ? "เพิ่มหมวดสิทธิประโยชน์" : "แก้ไขหมวดสิทธิประโยชน์"}
                </h3>
                <Button type="button" variant="outline" onClick={() => { setEditIndex(null); setEditData({}); }}>
                  ยกเลิก
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">รหัสหมวด</Label>
                  <Input
                    value={editData.code ?? ""}
                    onChange={(e) => setEditData((prev) => ({ ...prev, code: e.target.value }))}
                    className="text-xs h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">ชื่อหมวด</Label>
                  <Input
                    value={editData.title ?? ""}
                    onChange={(e) => setEditData((prev) => ({ ...prev, title: e.target.value }))}
                    className="text-xs h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">อัตรา / ช่วงค่า</Label>
                  <Input
                    value={editData.rate ?? ""}
                    onChange={(e) => setEditData((prev) => ({ ...prev, rate: e.target.value }))}
                    className="text-xs h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">ป้ายชื่อหมวด</Label>
                  <Input
                    value={editData.badge ?? ""}
                    onChange={(e) => setEditData((prev) => ({ ...prev, badge: e.target.value }))}
                    className="text-xs h-9"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-bold">รายการสิทธิประโยชน์ (หนึ่งบรรทัดต่อรายการ)</Label>
                  <textarea
                    value={(editData.items ?? []).join("\n")}
                    onChange={(e) =>
                      setEditData((prev) => ({
                        ...prev,
                        items: e.target.value.split("\n").map((item) => item.trim()).filter(Boolean),
                      }))
                    }
                    className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-bold">คลาสสีแสดงผล</Label>
                  <select
                    value={editData.color ?? "border-slate-500/40 bg-slate-500/5"}
                    onChange={(e) => setEditData((prev) => ({ ...prev, color: e.target.value }))}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="border-amber-500/40 bg-amber-500/5">ทอง</option>
                    <option value="border-blue-500/40 bg-blue-500/5">น้ำเงิน</option>
                    <option value="border-emerald-500/40 bg-emerald-500/5">เขียว</option>
                    <option value="border-purple-500/40 bg-purple-500/5">ม่วง</option>
                    <option value="border-slate-500/40 bg-slate-500/5">เทา</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setEditIndex(null); setEditData({}); }}>
                  ยกเลิก
                </Button>
                <Button type="button" onClick={saveCategory} className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white border-0">
                  {editIndex === null ? "บันทึกเพิ่มหมวด" : "บันทึกการแก้ไข"}
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat, idx) => (
              <div
                key={`${cat.code}-${idx}`}
                className="rounded-md border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="army" className="text-[10px] font-semibold px-2 py-0.5">
                    {cat.code}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`แก้ไข ${cat.title}`}
                      onClick={() => beginCategoryEdit(cat, idx)}
                      className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Pen className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบ ${cat.title}`}
                      onClick={() => deleteCategory(idx)}
                      className="rounded border border-slate-200 p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{cat.title}</h3>
                  <p className="text-[#0f4c5c] font-bold text-xs mt-0.5">{cat.rate}</p>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-600">
                  {cat.items.map((item, itemIdx) => (
                    <li key={`${cat.code}-${itemIdx}`} className="flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0f4c5c] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-1">
                  <Badge variant="secondary" className="text-[9px]">
                    {cat.badge}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Official Royal Thai Army Footer */}
      <footer className="border-t border-teal-900/20 bg-gradient-to-r from-[#0f4c5c] via-[#154c79] to-[#1e3a8a] text-blue-100 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-xs">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-white p-1 flex items-center justify-center border border-white/30 shrink-0 shadow-xs">
              <Shield className="h-6 w-6 text-[#0f4c5c]" />
            </div>
            <div>
              <p className="font-bold text-white text-sm">WeR-RTA : Welfare and Rights Royal Thai Army</p>
              <p className="text-blue-100/90 text-xs">
                ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)
              </p>
            </div>
          </div>

          <div className="text-center sm:text-right text-blue-100/85 text-xs space-y-1">
            <p className="flex items-center justify-center sm:justify-end gap-1.5 text-amber-300 font-medium">
              <PhoneCall className="h-3.5 w-3.5" />
              สายด่วนสิทธิและสวัสดิการกำลังพล กองทัพบก โทร.ทบ. 97106 หรือ 02-297-7106
            </p>
            <p>© 2569 กองทัพบก (Royal Thai Army). สงวนลิขสิทธิ์ตามระเบียบทางราชการ.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

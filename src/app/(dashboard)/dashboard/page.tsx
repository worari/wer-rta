"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Card,
  CardTitle,
  CardDescription,
} from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { DashboardSkeleton } from "@/presentation/components/ui/skeleton";
import { PullToRefresh } from "@/presentation/components/ui/pull-to-refresh";
import { CopyButton } from "@/presentation/components/ui/copy-button";
import {
  MonthlyComparisonBarChart,
  UnitComparisonBarChart,
  DonutBreakdownCard,
} from "@/presentation/components/dashboard/DashboardCharts";
import {
  AreaIncidentMatrixHeatmap,
  ActivityCalendarHeatmap,
} from "@/presentation/components/dashboard/DashboardHeatmap";
import type { DashboardStatsPayload } from "@/core/use-cases/analytics/dashboard-stats-helpers";
import { formatCurrency } from "@/presentation/lib/utils";
import { toast } from "sonner";
import {
  Shield,
  Users,
  Calculator,
  FileText,
  HeartHandshake,
  ArrowUpRight,
  Coins,
  Calendar,
  CalendarDays,
  Gift,
  ClipboardList,
  AlertTriangle,
  Database,
  Filter,
  RotateCcw,
  Sliders,
  MapPinned,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  UserCheck,
} from "lucide-react";

const THAI_MONTHS = [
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

function formatThaiDateShort(iso?: string | null): string {
  if (!iso) return "";
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return iso;
  const [y, m, d] = parts;
  return `${d} ${THAI_MONTHS[m - 1] || ""} ${y + 543}`;
}

function toLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const TRACKING_STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info" }
> = {
  PROPOSED: { label: "เสนอขอรับสิทธิ", variant: "info" },
  PENDING: { label: "รอดำเนินการ", variant: "secondary" },
  UNDER_REVIEW: { label: "ตรวจสอบเอกสาร", variant: "warning" },
  APPROVED: { label: "อนุมัติแล้ว", variant: "success" },
  DISBURSED: { label: "โอนเงินแล้ว", variant: "info" },
  RECEIVED: { label: "ปิดจบขั้นตอน", variant: "success" },
  REJECTED: { label: "ไม่อนุมัติ", variant: "destructive" },
  CANCELLED: { label: "ยกเลิก", variant: "outline" },
};

type PresetKey = "ALL" | "TODAY" | "7D" | "30D" | "QUARTER" | "FY2569" | "THIS_YEAR";

export default function DashboardPage() {
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string }>({
    start: "",
    end: "",
  });
  const [activePreset, setActivePreset] = useState<PresetKey>("ALL");
  const [dateError, setDateError] = useState<string | null>(null);

  const [stats, setStats] = useState<DashboardStatsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filtering, setFiltering] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchDashboardStats = useCallback(
    async (start: string, end: string, isInitial = false) => {
      if (isInitial) setLoading(true);
      else setFiltering(true);
      setLoadError(null);

      try {
        const params = new URLSearchParams();
        if (start) params.set("startDate", start);
        if (end) params.set("endDate", end);
        const query = params.toString();
        const res = await fetch(`/api/dashboard/stats${query ? `?${query}` : ""}`);
        const json = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.error || "ไม่สามารถโหลดข้อมูลภาพรวมได้");
        }
        setStats(json.data as DashboardStatsPayload);
        setAppliedRange({ start, end });
      } catch (err: any) {
        const msg = err?.message || "เกิดข้อผิดพลาดในการโหลดข้อมูลสถิติ";
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
        setFiltering(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchDashboardStats("", "", true);
  }, [fetchDashboardStats]);

  const applyFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (startDate && endDate && startDate > endDate) {
      setDateError("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด");
      toast.error("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด");
      return;
    }
    setDateError(null);
    setActivePreset(!startDate && !endDate ? "ALL" : activePreset);
    fetchDashboardStats(startDate, endDate, false);
  };

  const applyPreset = (preset: PresetKey) => {
    const today = new Date();
    const todayISO = toLocalISODate(today);
    let nextStart = "";
    let nextEnd = "";

    if (preset === "TODAY") {
      nextStart = todayISO;
      nextEnd = todayISO;
    } else if (preset === "7D") {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      nextStart = toLocalISODate(d);
      nextEnd = todayISO;
    } else if (preset === "30D") {
      const d = new Date(today);
      d.setDate(d.getDate() - 29);
      nextStart = toLocalISODate(d);
      nextEnd = todayISO;
    } else if (preset === "QUARTER") {
      const qMonth = Math.floor(today.getMonth() / 3) * 3;
      nextStart = toLocalISODate(new Date(today.getFullYear(), qMonth, 1));
      nextEnd = todayISO;
    } else if (preset === "FY2569") {
      // Thai Fiscal Year 2569: 1 Oct 2025 – 30 Sep 2026
      nextStart = "2025-10-01";
      nextEnd = "2026-09-30";
    } else if (preset === "THIS_YEAR") {
      nextStart = `${today.getFullYear()}-01-01`;
      nextEnd = `${today.getFullYear()}-12-31`;
    }

    setStartDate(nextStart);
    setEndDate(nextEnd);
    setDateError(null);
    setActivePreset(preset);
    fetchDashboardStats(nextStart, nextEnd, false);
  };

  const handleResetFilter = () => {
    applyPreset("ALL");
    toast.info("แสดงข้อมูลสถิติทั้งหมดในฐานข้อมูลแล้ว", { duration: 2000 });
  };

  const periodDisplayText = useMemo(() => {
    if (!appliedRange.start && !appliedRange.end) {
      return "ข้อมูลสะสมทั้งหมดในระบบ";
    }
    if (appliedRange.start && appliedRange.end) {
      return `${formatThaiDateShort(appliedRange.start)} – ${formatThaiDateShort(appliedRange.end)}`;
    }
    if (appliedRange.start) {
      return `ตั้งแต่ ${formatThaiDateShort(appliedRange.start)} เป็นต้นไป`;
    }
    return `ถึงวันที่ ${formatThaiDateShort(appliedRange.end)}`;
  }, [appliedRange]);

  const executiveCopyText = useMemo(() => {
    if (!stats) return "";
    const s = stats.summary;
    return [
      `สรุปรายงานสถิติระบบ WeR-RTA (${periodDisplayText})`,
      `- กำลังพลในระบบ: ${s.personnelTotal} นาย (ในห้วงเวลา: ${s.personnelInRange} นาย)`,
      `- รายงานการสูญเสีย กพ.3/กพ.4: ${s.lossReportsCount} เหตุการณ์ (สูญเสียรวม ${s.casualtiesTotal} นาย: เสียชีวิต ${s.deceasedCount}, พิการ ${s.disabledCount}, บาดเจ็บ ${s.injuredCount})`,
      `- ประมาณการสิทธิ: ${s.estimatesCount} รายการ | หมวด 1 เงินครั้งเดียว ${formatCurrency(s.category1LumpSum)} | หมวด 2 รายเดือน ${formatCurrency(s.category2Monthly)} | หมวด 3 รายปี ${formatCurrency(s.category3Annual)}`,
      `- ติดตามสิทธิสวัสดิการ: ${s.trackingTotal} รายการ (ปิดจบ ${s.trackingCompleted} / โอนแล้ว ${s.trackingDisbursed} / อนุมัติ ${s.trackingApproved} / รอดำเนินการ ${s.trackingPending}) ยอดเบิกจ่ายจริง ${formatCurrency(s.totalDisbursedAmount)}`,
    ].join("\n");
  }, [stats, periodDisplayText]);

  const summary = stats?.summary;
  const totalBudgetAllCategories = useMemo(() => {
    if (!stats) return 0;
    return stats.categoryDonutData.reduce((acc, item) => acc + item.value, 0);
  }, [stats]);

  const disbursementRate = useMemo(() => {
    if (!summary || summary.totalRequestedAmount <= 0) return 0;
    return Math.min(
      100,
      Math.round((summary.totalDisbursedAmount / summary.totalRequestedAmount) * 100)
    );
  }, [summary]);

  return (
    <PullToRefresh
      onRefresh={() => fetchDashboardStats(appliedRange.start, appliedRange.end, false)}
      showDesktopButton
    >
      <div className="space-y-6">
        {/* 1. Header Banner */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200/90 pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Shield className="h-6 w-6 text-[#0f4c5c] shrink-0" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                ภาพรวมสถิติระบบ WeR-RTA (Welfare and Rights Royal Thai Army)
              </h1>
              <Badge variant="army" className="text-[11px] font-semibold">
                ฝกพ.ศปก.ทบ. • กสพ.สปบ.กพ.ทบ.
              </Badge>
              {stats && (
                <Badge
                  variant={stats.meta.source === "database" ? "success" : "warning"}
                  bumpKey={`${stats.meta.source}-${stats.meta.generatedAt}`}
                  className="text-[10px] gap-1"
                >
                  <Database className="h-3 w-3" />
                  {stats.meta.source === "database"
                    ? "ข้อมูลจริงจากฐานข้อมูล"
                    : "โหมดข้อมูลสำรอง (Offline)"}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1">
              รายงานยอดสรุปกำลังพล รายงานการสูญเสีย กพ.3/กพ.4 ประมาณการสิทธิ 4 หมวด และสถานะการเบิกจ่ายสวัสดิการ •{" "}
              <strong className="text-[#0f4c5c]">{periodDisplayText}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stats && (
              <CopyButton
                value={executiveCopyText}
                label="คัดลอกสรุปสถิติ"
                toastMessage="คัดลอกข้อความสรุปสถิติสำหรับรายงาน ผบช. แล้ว"
                showText
                size="sm"
                variant="outline"
              />
            )}
            <Link href="/calculator">
              <Button
                size="sm"
                className="bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0c3d4a] hover:to-[#172e6e] text-white text-xs font-semibold gap-1.5 shadow-sm border-0"
              >
                <Calculator className="h-4 w-4 text-amber-300" />
                คำนวณสิทธิ 4 หมวด
              </Button>
            </Link>
            <Link href="/documents">
              <Button size="sm" variant="outline" className="text-xs gap-1.5">
                <FileText className="h-4 w-4 text-[#0f4c5c]" />
                พิมพ์หนังสือรับรอง
              </Button>
            </Link>
          </div>
        </div>

        {/* 2. Date Range Filter Bar (ตั้งแต่ - ถึงวันสิ้นสุด) */}
        <Card className="border border-slate-200 bg-white/95 p-4 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Filter className="h-4 w-4 text-[#0f4c5c]" />
              <span>ตัวกรองห้วงระยะเวลาการรายงาน (Date Range Filter)</span>
              <Badge variant="outline" bumpKey={periodDisplayText} className="text-[11px] font-medium text-[#0f4c5c] border-teal-200 bg-teal-50/70">
                {periodDisplayText}
              </Badge>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "ALL", label: "ทั้งหมด" },
                  { key: "TODAY", label: "วันนี้" },
                  { key: "7D", label: "7 วัน" },
                  { key: "30D", label: "30 วัน" },
                  { key: "QUARTER", label: "ไตรมาสนี้" },
                  { key: "FY2569", label: "ปีงบฯ 2569" },
                  { key: "THIS_YEAR", label: "ปีนี้" },
                ] as const
              ).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyPreset(p.key)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all press-feedback ${
                    activePreset === p.key
                      ? "bg-[#0f4c5c] text-white border-[#0f4c5c] shadow-2xs"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={applyFilter}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end pt-1"
          >
            <div className="lg:col-span-4 space-y-1">
              <Label htmlFor="dash-start-date" className="text-xs font-semibold text-slate-700">
                ตั้งแต่วันที่ (Start Date)
              </Label>
              <Input
                id="dash-start-date"
                type="date"
                value={startDate}
                validationState={dateError ? "error" : startDate ? "valid" : "idle"}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDateError(null);
                  setActivePreset("ALL");
                }}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="lg:col-span-4 space-y-1">
              <Label htmlFor="dash-end-date" className="text-xs font-semibold text-slate-700">
                ถึงวันที่สิ้นสุด (End Date)
              </Label>
              <Input
                id="dash-end-date"
                type="date"
                value={endDate}
                validationState={dateError ? "error" : endDate ? "valid" : "idle"}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDateError(null);
                  setActivePreset("ALL");
                }}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2">
              <Button
                type="submit"
                size="sm"
                loading={filtering}
                loadingText="กำลังกรองข้อมูล..."
                className="flex-1 h-9 text-xs font-semibold gap-1.5"
              >
                <Filter className="h-3.5 w-3.5" />
                แสดงรายงานตามช่วงวันที่
              </Button>
              {(startDate || endDate || appliedRange.start || appliedRange.end) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResetFilter}
                  className="h-9 text-xs gap-1"
                  title="ล้างตัวกรองวันที่"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  ล้าง
                </Button>
              )}
            </div>
          </form>

          {dateError && (
            <p className="text-xs text-rose-600 font-medium flex items-center gap-1.5 animate-shake">
              <AlertCircle className="h-3.5 w-3.5" />
              {dateError}
            </p>
          )}
        </Card>

        {loadError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loadError}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fetchDashboardStats(appliedRange.start, appliedRange.end, false)}
              className="h-7 text-xs"
            >
              ลองใหม่
            </Button>
          </div>
        )}

        {loading || !stats || !summary ? (
          <DashboardSkeleton />
        ) : (
          <div className={`space-y-6 transition-opacity duration-200 ${filtering ? "opacity-60" : "opacity-100"}`}>
            {/* 3. Row 1: 4-Category Benefit Estimate KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border border-slate-200 bg-white p-4 space-y-2 shadow-xs border-l-4 border-l-amber-600 interactive-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    หมวดที่ ๑ : รับเงินครั้งเดียว
                  </span>
                  <div className="h-7 w-7 rounded bg-amber-50 flex items-center justify-center text-amber-700 border border-amber-200">
                    <Coins className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 font-mono">
                  {formatCurrency(summary.category1LumpSum)}
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>บำเหน็จตกทอด / ชดเชย / ประกันภัย</span>
                  <Badge variant="gold" bumpKey={summary.estimatesCount} className="text-[10px]">
                    {summary.estimatesCount} รายการ
                  </Badge>
                </div>
              </Card>

              <Card className="border border-slate-200 bg-white p-4 space-y-2 shadow-xs border-l-4 border-l-blue-700 interactive-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    หมวดที่ ๒ : รับเงินรายเดือน
                  </span>
                  <div className="h-7 w-7 rounded bg-blue-50 flex items-center justify-center text-blue-700 border border-blue-200">
                    <Calendar className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 font-mono">
                  {formatCurrency(summary.category2Monthly)}
                </p>
                <p className="text-[11px] text-slate-500">
                  บำนาญพิเศษรายเดือน ({formatCurrency(summary.category2Monthly * 12)}/ปี)
                </p>
              </Card>

              <Card className="border border-slate-200 bg-white p-4 space-y-2 shadow-xs border-l-4 border-l-[#0f4c5c] interactive-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    หมวดที่ ๓ : รับเงินรายปี
                  </span>
                  <div className="h-7 w-7 rounded bg-teal-50 flex items-center justify-center text-[#0f4c5c] border border-teal-200">
                    <CalendarDays className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 font-mono">
                  {formatCurrency(summary.category3Annual)}
                </p>
                <p className="text-[11px] text-slate-500">
                  ทุนการศึกษาบุตรกำลังพล ({summary.studyingChildCount} คนกำลังศึกษา)
                </p>
              </Card>

              <Card className="border border-slate-200 bg-white p-4 space-y-2 shadow-xs border-l-4 border-l-indigo-700 interactive-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    หมวดที่ ๔ : สิทธิมิใช่ตัวเงิน
                  </span>
                  <div className="h-7 w-7 rounded bg-indigo-50 flex items-center justify-center text-indigo-700 border border-indigo-200">
                    <Gift className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 font-mono">
                  {summary.category4NonMonetaryCount.toLocaleString("th-TH")} ราย
                </p>
                <p className="text-[11px] text-slate-500">
                  สิทธิบรรจุทายาททดแทน / รักษาพยาบาลตลอดชีพ
                </p>
              </Card>
            </div>

            {/* 4. Row 2: Comprehensive System Inspection Numbers (6 Cards) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Personnel */}
              <Link href="/personnel">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Shield className="h-4 w-4 text-[#0f4c5c]" />
                      ทะเบียนประวัติกำลังพล
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.personnelInRange.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">
                      นาย (สะสมทั้งหมด {summary.personnelTotal.toLocaleString("th-TH")} นาย)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <Badge variant="secondary">คู่สมรส {summary.spouseCount}</Badge>
                    <Badge variant="secondary">บุตร {summary.childCount}</Badge>
                    <Badge variant="info">ทายาท {summary.heirCount}</Badge>
                  </div>
                </Card>
              </Link>

              {/* Loss Reports */}
              <Link href="/loss-reports">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MapPinned className="h-4 w-4 text-rose-600" />
                      รายงานการสูญเสีย (กพ.3 / กพ.4)
                    </span>
                    <Badge variant="destructive" bumpKey={summary.casualtiesTotal} className="text-[10px]">
                      สูญเสีย {summary.casualtiesTotal} นาย
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.lossReportsCount.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">เหตุการณ์ในช่วงเวลา</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <Badge variant="destructive">เสียชีวิต {summary.deceasedCount}</Badge>
                    <Badge variant="warning">พิการ {summary.disabledCount}</Badge>
                    <Badge variant="info">บาดเจ็บ {summary.injuredCount}</Badge>
                  </div>
                </Card>
              </Link>

              {/* Benefit Tracking & Disbursement */}
              <Link href="/benefit-tracking">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4 text-blue-700" />
                      ติดตามสิทธิและการเบิกจ่าย
                    </span>
                    <Badge variant="success" bumpKey={disbursementRate} className="text-[10px]">
                      เบิกจ่าย {disbursementRate}%
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.trackingTotal.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">
                      รายการ • โอน/ปิดจบ {formatCurrency(summary.totalDisbursedAmount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <Badge variant="warning">รอดำเนินการ {summary.trackingPending}</Badge>
                    <Badge variant="info">อนุมัติ {summary.trackingApproved}</Badge>
                    <Badge variant="success">โอน/ปิดจบ {summary.trackingDisbursed + summary.trackingCompleted}</Badge>
                  </div>
                </Card>
              </Link>

              {/* Estimates & Claims */}
              <Link href="/claims">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-amber-600" />
                      ประมาณการสิทธิ & คำขอรับสินไหม
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.estimatesCount.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">
                      ประมาณการ • คำขอ {summary.claimsCount} • หนังสือรับรอง {summary.reportsIssuedCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ยอดเสนอขอรับสิทธิรวม: <strong className="font-mono text-slate-800">{formatCurrency(summary.totalRequestedAmount)}</strong>
                  </p>
                </Card>
              </Link>

              {/* Rules Engine */}
              <Link href="/rules">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Sliders className="h-4 w-4 text-emerald-700" />
                      กฎเกณฑ์และสูตรคำนวณสิทธิ
                    </span>
                    <Badge variant="success" className="text-[10px]">
                      เปิดใช้ {summary.rulesActiveCount}/{summary.rulesTotalCount}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.rulesActiveCount.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">กฎเกณฑ์ที่ใช้งานอยู่</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ครอบคลุมสูตรคำนวณ 4 หมวด • 5 มิติการตรวจสอบสิทธิ กห./ทบ.
                  </p>
                </Card>
              </Link>

              {/* Users & Audit Logs */}
              <Link href="/users">
                <Card className="border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs interactive-card h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-indigo-700" />
                      ผู้ใช้งานระบบ & บันทึกตรวจสอบ (Audit)
                    </span>
                    {summary.usersPendingCount > 0 && (
                      <Badge variant="warning" bumpKey={summary.usersPendingCount} className="text-[10px]">
                        รออนุมัติ {summary.usersPendingCount}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {summary.usersTotalCount.toLocaleString("th-TH")}
                    </span>
                    <span className="text-xs text-slate-500">
                      บัญชีผู้ใช้ • Audit Logs {summary.auditLogsCount.toLocaleString("th-TH")} รายการ
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ยอดอนุมัติสิทธิรวม: <strong className="font-mono text-emerald-700">{formatCurrency(summary.totalApprovedAmount)}</strong>
                  </p>
                </Card>
              </Link>
            </div>

            {/* 5. Bar Charts Row (2 Bar Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <MonthlyComparisonBarChart data={stats.monthlyBarData} />
              <UnitComparisonBarChart data={stats.unitBarData} />
            </div>

            {/* 6. Donut Charts Row (3 Donut Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <DonutBreakdownCard
                title="โดนัทงบประมาณสิทธิ 4 หมวด"
                description="สัดส่วนยอดประมาณการเงินสงเคราะห์และสิทธิประโยชน์"
                data={stats.categoryDonutData}
                centerLabel="รวม 4 หมวด"
                centerValue={formatCurrency(totalBudgetAllCategories)}
                formatAsCurrency
                badgeText="งบประมาณ"
              />

              <DonutBreakdownCard
                title="โดนัทจำแนกประเภทความสูญเสีย"
                description="สัดส่วนกำลังพลเสียชีวิต พิการทุพพลภาพ และบาดเจ็บ"
                data={stats.lossTypeDonutData}
                centerLabel="ผู้สูญเสียรวม"
                centerValue={`${summary.casualtiesTotal.toLocaleString("th-TH")} นาย`}
                badgeText="กพ.3 / กพ.4"
              />

              <DonutBreakdownCard
                title="โดนัทสถานะการติดตามสิทธิ"
                description="ความคืบหน้าการพิจารณาอนุมัติและเบิกจ่ายสวัสดิการ"
                data={stats.trackingStatusDonutData}
                centerLabel="รายการทั้งหมด"
                centerValue={`${summary.trackingTotal.toLocaleString("th-TH")} รายการ`}
                badgeText="Pipeline"
              />
            </div>

            {/* 7. Heatmaps Row (Area Matrix Heatmap + Daily Activity Calendar Heatmap) */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <AreaIncidentMatrixHeatmap
                columns={stats.matrixHeatmap.columns}
                rows={stats.matrixHeatmap.rows}
                maxValue={stats.matrixHeatmap.maxValue}
              />

              <ActivityCalendarHeatmap
                cells={stats.activityHeatmap.cells}
                maxCount={stats.activityHeatmap.maxCount}
                rangeStart={stats.activityHeatmap.rangeStart}
                rangeEnd={stats.activityHeatmap.rangeEnd}
              />
            </div>

            {/* 8. Executive Inspection Tables (Recent Loss Reports & Recent Benefit Trackings) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Loss Reports */}
              <Card className="border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                      รายงานการสูญเสียล่าสุดในห้วงเวลา
                    </CardTitle>
                    <CardDescription className="text-xs">
                      แสดง {stats.recentLossReports.length} รายการล่าสุดจากฐานข้อมูล
                    </CardDescription>
                  </div>
                  <Link href="/loss-reports">
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                      ดูทั้งหมด
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>

                {stats.recentLossReports.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    ไม่พบรายงานการสูญเสียในช่วงวันที่ที่เลือก
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {stats.recentLossReports.map((r) => (
                      <div key={r.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className="text-[10px] font-mono">
                              {r.reportType}
                            </Badge>
                            <span className="font-bold text-slate-900">{r.province}</span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              • {formatThaiDateShort(r.incidentDate)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-1">{r.eventSummary}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {r.deceasedCount > 0 && (
                            <Badge variant="destructive" className="text-[10px]">
                              เสียชีวิต {r.deceasedCount}
                            </Badge>
                          )}
                          {r.disabledCount > 0 && (
                            <Badge variant="warning" className="text-[10px]">
                              พิการ {r.disabledCount}
                            </Badge>
                          )}
                          {r.injuredCount > 0 && (
                            <Badge variant="info" className="text-[10px]">
                              บาดเจ็บ {r.injuredCount}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Recent Benefit Trackings */}
              <Card className="border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#0f4c5c]" />
                      รายการติดตามสิทธิล่าสุดในห้วงเวลา
                    </CardTitle>
                    <CardDescription className="text-xs">
                      แสดง {stats.recentTrackings.length} รายการล่าสุดพร้อมยอดเงินและสถานะ
                    </CardDescription>
                  </div>
                  <Link href="/benefit-tracking">
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                      ดูทั้งหมด
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>

                {stats.recentTrackings.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    ไม่พบรายการติดตามสิทธิในช่วงวันที่ที่เลือก
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {stats.recentTrackings.map((t) => {
                      const st = TRACKING_STATUS_BADGE[t.status] || {
                        label: t.status,
                        variant: "secondary" as const,
                      };
                      return (
                        <div key={t.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-[#0f4c5c]">
                                {t.trackingNumber}
                              </span>
                              <CopyButton value={t.trackingNumber} label="เลขติดตาม" size="xs" />
                              <span className="text-[11px] text-slate-500">
                                {formatThaiDateShort(t.submissionDate)}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-800 truncate">
                              {t.benefitName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              ผู้รับสิทธิ: {t.citizenName}
                            </p>
                          </div>
                          <div className="text-right shrink-0 space-y-1">
                            <p className="font-mono font-bold text-emerald-700">
                              {formatCurrency(t.approvedAmount ?? t.requestedAmount)}
                            </p>
                            <Badge variant={st.variant} className="text-[10px]">
                              {st.label}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* 9. Quick Access Navigation */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  title: "ทะเบียนกำลังพล",
                  desc: `${summary.personnelTotal.toLocaleString("th-TH")} นายในระบบ`,
                  href: "/personnel",
                  icon: Shield,
                },
                {
                  title: "ข้อมูลครอบครัว",
                  desc: `คู่สมรส ${summary.spouseCount} • บุตร ${summary.childCount}`,
                  href: "/family",
                  icon: Users,
                },
                {
                  title: "ข้อมูลทายาท",
                  desc: `ทายาทบันทึกไว้ ${summary.heirCount} ราย`,
                  href: "/heirs",
                  icon: HeartHandshake,
                },
                {
                  title: "หนังสือรับรองสิทธิ",
                  desc: `${summary.reportsIssuedCount} ฉบับออกทางการ`,
                  href: "/documents",
                  icon: FileText,
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Link key={idx} href={item.href}>
                    <Card className="border border-slate-200 bg-white p-3 hover:border-[#0f4c5c]/50 group shadow-xs interactive-card">
                      <div className="flex items-center justify-between">
                        <div className="h-8 w-8 rounded bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center text-slate-700 group-hover:text-[#0f4c5c] transition-colors">
                          <Icon className="h-4 w-4" />
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#0f4c5c] transition-colors" />
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 mt-2">
                        {item.title}
                      </h4>
                      <p className="text-[10px] text-slate-500">{item.desc}</p>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PullToRefresh>
  );
}

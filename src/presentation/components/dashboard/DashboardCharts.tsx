"use client";

import * as React from "react";
import { Card, CardTitle, CardDescription } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import { formatCurrency } from "@/presentation/lib/utils";
import type {
  DonutSlice,
  MonthlyBarPoint,
  UnitBarPoint,
} from "@/core/use-cases/analytics/dashboard-stats-helpers";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { BarChart3, Building2, PieChart as PieChartIcon } from "lucide-react";

export function MonthlyComparisonBarChart({
  data,
}: {
  data: MonthlyBarPoint[];
}) {
  const [mode, setMode] = React.useState<"budget" | "volume">("budget");

  return (
    <Card className="border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0f4c5c] shrink-0">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-bold text-slate-900">
              กราฟแท่งสถิติรายเดือน (Monthly Bar Analytics)
            </CardTitle>
            <CardDescription className="text-xs">
              {mode === "budget"
                ? "เปรียบเทียบยอดประมาณการสิทธิ ยอดเสนอขอรับสิทธิ และยอดเบิกจ่ายจริงรายเดือน (บาท)"
                : "เปรียบเทียบจำนวนรายงานการสูญเสีย ผู้สูญเสีย และรายการติดตามสิทธิรายเดือน (รายการ/นาย)"}
            </CardDescription>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs shrink-0 self-start">
          <button
            type="button"
            onClick={() => setMode("budget")}
            className={`px-2.5 py-1 rounded-md font-semibold transition-all press-feedback ${
              mode === "budget"
                ? "bg-white text-[#0f4c5c] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            งบประมาณ (บาท)
          </button>
          <button
            type="button"
            onClick={() => setMode("volume")}
            className={`px-2.5 py-1 rounded-md font-semibold transition-all press-feedback ${
              mode === "volume"
                ? "bg-white text-[#0f4c5c] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            จำนวนรายการ
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          ไม่มีข้อมูลรายเดือนในช่วงวันที่ที่เลือก
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {mode === "budget" ? (
              <BarChart data={data} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                <XAxis dataKey="monthLabel" fontSize={11} tickLine={false} />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) =>
                    val >= 1000000
                      ? `${(val / 1000000).toFixed(1)}M`
                      : val >= 1000
                      ? `${Math.round(val / 1000)}K`
                      : String(val)
                  }
                />
                <Tooltip
                  formatter={(value: any) => formatCurrency(Number(value))}
                  contentStyle={{ borderRadius: 10, fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="estimatedAmount" name="ยอดประมาณการสิทธิ" fill="#0f4c5c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="requestedAmount" name="ยอดเสนอขอรับสิทธิ" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="disbursedAmount" name="ยอดเบิกจ่ายจริง" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart data={data} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                <XAxis dataKey="monthLabel" fontSize={11} tickLine={false} />
                <YAxis fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="lossReports" name="รายงาน กพ.3/กพ.4" fill="#be123c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="casualties" name="กำลังพลสูญเสีย (นาย)" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="trackingCount" name="รายการติดตามสิทธิ" fill="#0f4c5c" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function UnitComparisonBarChart({ data }: { data: UnitBarPoint[] }) {
  return (
    <Card className="border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
      <div className="flex items-start gap-2.5">
        <div className="h-8 w-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
          <Building2 className="h-4 w-4" />
        </div>
        <div>
          <CardTitle className="text-sm font-bold text-slate-900">
            กราฟแท่งเปรียบเทียบข้อมูลแยกตามหน่วย / พื้นที่ (Top Units & Areas)
          </CardTitle>
          <CardDescription className="text-xs">
            สรุปจำนวนกำลังพล ยอดการสูญเสีย และรายการติดตามสิทธิในแต่ละหน่วยหรือจังหวัด
          </CardDescription>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          ไม่มีข้อมูลหน่วย/พื้นที่ในช่วงวันที่ที่เลือก
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ left: 10, right: 16, top: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} horizontal={false} />
              <XAxis type="number" fontSize={11} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={125}
                fontSize={10}
                tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
              />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="personnelCount" name="กำลังพล (นาย)" fill="#0f4c5c" radius={[0, 4, 4, 0]} />
              <Bar dataKey="lossCount" name="สูญเสีย (นาย)" fill="#be123c" radius={[0, 4, 4, 0]} />
              <Bar dataKey="trackingCount" name="ติดตามสิทธิ (รายการ)" fill="#2563eb" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function DonutBreakdownCard({
  title,
  description,
  data,
  centerLabel,
  centerValue,
  formatAsCurrency = false,
  badgeText,
}: {
  title: string;
  description: string;
  data: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  formatAsCurrency?: boolean;
  badgeText?: string;
}) {
  const nonZeroData = data.filter((d) => d.value > 0);
  const total = nonZeroData.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card className="border border-slate-200 bg-white p-5 space-y-3 shadow-xs flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <PieChartIcon className="h-4 w-4 text-[#0f4c5c] mt-0.5 shrink-0" />
          <div>
            <CardTitle className="text-sm font-bold text-slate-900">{title}</CardTitle>
            <CardDescription className="text-[11px]">{description}</CardDescription>
          </div>
        </div>
        {badgeText && (
          <Badge variant="outline" className="text-[10px] shrink-0">
            {badgeText}
          </Badge>
        )}
      </div>

      {nonZeroData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          ยังไม่มีข้อมูลในช่วงเวลาที่เลือก
        </div>
      ) : (
        <div className="relative h-48 w-full flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZeroData}
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={76}
                paddingAngle={3}
                dataKey="value"
              >
                {nonZeroData.map((entry, idx) => (
                  <Cell key={`slice-${idx}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val: any) =>
                  formatAsCurrency
                    ? formatCurrency(Number(val))
                    : `${Number(val).toLocaleString("th-TH")} รายการ`
                }
                contentStyle={{ borderRadius: 10, fontSize: 12 }}
              />
            </PieChart>
          </ResponsiveContainer>
          {/* Center Summary Label */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
            <span className="text-[10px] font-medium text-slate-500">{centerLabel}</span>
            <span className="text-sm font-extrabold text-slate-900 font-mono leading-tight mt-0.5">
              {centerValue}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-1.5 text-[11px] pt-1 border-t border-slate-100">
        {data.map((item, idx) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={idx} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-slate-600 truncate">{item.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 font-mono">
                <span className="font-semibold text-slate-900">
                  {formatAsCurrency
                    ? formatCurrency(item.value)
                    : item.value.toLocaleString("th-TH")}
                </span>
                <span className="text-[10px] text-slate-400 w-8 text-right">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}


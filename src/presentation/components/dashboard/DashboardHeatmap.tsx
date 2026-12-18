"use client";

import * as React from "react";
import { Card, CardTitle, CardDescription } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import { cn } from "@/presentation/lib/utils";
import type {
  ActivityHeatmapCell,
  MatrixHeatmapRow,
} from "@/core/use-cases/analytics/dashboard-stats-helpers";
import { Flame, CalendarDays } from "lucide-react";

function getMatrixCellStyle(value: number, maxValue: number, colIndex: number): string {
  if (value <= 0 || maxValue <= 0) {
    return "bg-slate-50 text-slate-400 border-slate-100";
  }
  const ratio = value / maxValue;
  // Red/Amber warm intensity for casualty columns (0..2), Teal/Navy intensity for benefit columns (3..4)
  if (colIndex <= 2) {
    if (ratio >= 0.75) return "bg-rose-600 text-white border-rose-700 font-bold shadow-2xs";
    if (ratio >= 0.5) return "bg-rose-400 text-white border-rose-500 font-semibold";
    if (ratio >= 0.25) return "bg-amber-200 text-amber-950 border-amber-300 font-semibold";
    return "bg-amber-50 text-amber-900 border-amber-200 font-medium";
  }
  if (ratio >= 0.75) return "bg-[#0f4c5c] text-white border-[#0c3d4a] font-bold shadow-2xs";
  if (ratio >= 0.5) return "bg-teal-600 text-white border-teal-700 font-semibold";
  if (ratio >= 0.25) return "bg-teal-200 text-teal-950 border-teal-300 font-semibold";
  return "bg-teal-50 text-teal-900 border-teal-200 font-medium";
}

export function AreaIncidentMatrixHeatmap({
  columns,
  rows,
  maxValue,
}: {
  columns: string[];
  rows: MatrixHeatmapRow[];
  maxValue: number;
}) {
  return (
    <Card className="border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-bold text-slate-900">
              ฮีทแมพความหนาแน่นเหตุการณ์และสิทธิแยกตามพื้นที่ / หน่วย (Area Matrix Heatmap)
            </CardTitle>
            <CardDescription className="text-xs">
              เทียบระดับความหนาแน่นระหว่างประเภทความสูญเสีย (สีอุ่น) และงานประมาณการ/ติดตามสิทธิ (สีฟ้าคราม)
            </CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 shrink-0">
          <span>น้อย</span>
          <span className="h-3 w-3 rounded-xs bg-slate-100 border border-slate-200" />
          <span className="h-3 w-3 rounded-xs bg-amber-100 border border-amber-300" />
          <span className="h-3 w-3 rounded-xs bg-rose-400" />
          <span className="h-3 w-3 rounded-xs bg-rose-600" />
          <span>มาก</span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          ไม่มีข้อมูลพื้นที่/หน่วยในช่วงวันที่ที่เลือก
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1.5 text-xs">
            <thead>
              <tr>
                <th className="text-left font-bold text-slate-700 px-2 py-1.5 min-w-[150px]">
                  พื้นที่ / หน่วยปฏิบัติการ
                </th>
                {columns.map((col, idx) => (
                  <th
                    key={col}
                    className={cn(
                      "text-center font-semibold px-2 py-1.5 whitespace-nowrap rounded-md text-[11px]",
                      idx <= 2
                        ? "bg-rose-50/70 text-rose-900"
                        : "bg-teal-50/70 text-[#0f4c5c]"
                    )}
                  >
                    {col}
                  </th>
                ))}
                <th className="text-center font-bold text-slate-800 px-2 py-1.5 bg-slate-100 rounded-md text-[11px]">
                  รวม
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.rowLabel} className="group">
                  <td className="px-2 py-1.5 font-semibold text-slate-800 bg-slate-50/70 rounded-md border border-slate-100 truncate max-w-[200px]" title={row.rowLabel}>
                    {row.rowLabel}
                  </td>
                  {row.cells.map((val, colIdx) => (
                    <td
                      key={`${row.rowLabel}-${colIdx}`}
                      title={`${row.rowLabel} • ${columns[colIdx]}: ${val} รายการ`}
                      className={cn(
                        "text-center font-mono py-2 px-2 rounded-md border transition-transform duration-150 hover:scale-[1.06] cursor-default",
                        getMatrixCellStyle(val, maxValue, colIdx)
                      )}
                    >
                      {val}
                    </td>
                  ))}
                  <td className="text-center font-mono font-bold py-2 px-2 rounded-md bg-slate-100 text-slate-900 border border-slate-200">
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

const LEVEL_COLOR_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-slate-100 border-slate-200/80 hover:border-slate-400",
  1: "bg-teal-100 border-teal-200 hover:border-teal-500",
  2: "bg-teal-300 border-teal-400 hover:border-teal-600",
  3: "bg-[#0f4c5c]/80 border-[#0f4c5c] hover:border-slate-900",
  4: "bg-[#1e3a8a] border-[#172e6e] hover:border-slate-900",
};

export function ActivityCalendarHeatmap({
  cells,
  maxCount,
  rangeStart,
  rangeEnd,
}: {
  cells: ActivityHeatmapCell[];
  maxCount: number;
  rangeStart: string;
  rangeEnd: string;
}) {
  const [hovered, setHovered] = React.useState<ActivityHeatmapCell | null>(null);

  // Organize into columns of 7 days (weeks)
  const weeks = React.useMemo(() => {
    const result: ActivityHeatmapCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      result.push(cells.slice(i, i + 7));
    }
    return result;
  }, [cells]);

  const totalEvents = React.useMemo(
    () => cells.reduce((sum, c) => sum + c.count, 0),
    [cells]
  );

  return (
    <Card className="border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0f4c5c] shrink-0">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <span>ฮีทแมพปฏิทินความถี่การบันทึกข้อมูลรายวัน (Daily Activity Heatmap)</span>
              <Badge variant="army" bumpKey={totalEvents} className="text-[10px]">
                {totalEvents} รายการในช่วงแสดงผล
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              แสดงความหนาแน่นรายวันของรายงานการสูญเสีย ประมาณการสิทธิ ติดตามสิทธิ และกำลังพล ({rangeStart} ถึง {rangeEnd})
            </CardDescription>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 shrink-0">
          <span>0</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={cn("h-3.5 w-3.5 rounded-xs border", LEVEL_COLOR_CLASS[lvl])}
            />
          ))}
          <span>สูงสุด ({maxCount})</span>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5 min-w-full justify-between sm:justify-start">
          {weeks.map((week, wIdx) => (
            <div key={`wk-${wIdx}`} className="flex flex-col gap-1.5">
              {week.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHovered(cell)}
                  onFocus={() => setHovered(cell)}
                  onClick={() => setHovered(cell)}
                  aria-label={`${cell.label}: ${cell.count} รายการ`}
                  className={cn(
                    "h-5 w-5 sm:h-6 sm:w-6 rounded-[4px] border transition-all duration-150 hover:scale-125 focus-visible:scale-125",
                    LEVEL_COLOR_CLASS[cell.level],
                    hovered?.date === cell.date && "ring-2 ring-amber-500 ring-offset-1"
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Inspector Strip */}
      <div className="rounded-lg border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
        {hovered ? (
          <>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900">{hovered.label}</span>
              <Badge variant={hovered.count > 0 ? "army" : "secondary"} className="text-[10px]">
                รวม {hovered.count} รายการ
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span>กพ.3/กพ.4: <strong className="text-rose-700 font-mono">{hovered.breakdown.lossReports}</strong></span>
              <span>ประมาณการ: <strong className="text-[#0f4c5c] font-mono">{hovered.breakdown.estimates}</strong></span>
              <span>ติดตามสิทธิ: <strong className="text-blue-700 font-mono">{hovered.breakdown.trackings}</strong></span>
              <span>กำลังพล: <strong className="text-slate-900 font-mono">{hovered.breakdown.personnel}</strong></span>
            </div>
          </>
        ) : (
          <span className="text-slate-500 text-[11px]">
            ชี้หรือคลิกที่ช่องวันในฮีทแมพเพื่อดูรายละเอียดรายการที่บันทึกในวันนั้น
          </span>
        )}
      </div>
    </Card>
  );
}


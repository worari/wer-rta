"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Award,
  Calculator,
  Edit2,
  History,
  Info,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Badge } from "@/presentation/components/ui/badge";
import { ThaiBuddhistDatePicker } from "@/presentation/components/calculator/ThaiBuddhistDatePicker";
import {
  calculateDoubleServiceDuration,
  formatThaiDateShort,
  subtractOneDayIso,
} from "@/presentation/lib/double-service-docx-export";
import type {
  FieldDutyHistoryRecord,
  FieldDutyStatus,
} from "@/infrastructure/database/repositories/FieldDutyHistoryRepository";

interface PersonnelRef {
  id: string;
  fieldPosition?: string | null;
  fieldUnit?: string | null;
  fieldDutyOrderNo?: string | null;
  fieldDutyOrderDate?: string | Date | null;
  missionCategory?: string | null;
}

interface FieldDutyHistorySectionProps {
  personnel: PersonnelRef;
  mode?: "view" | "edit";
}

interface DraftForm {
  recordId: string | null;
  fieldPosition: string;
  fieldUnit: string;
  missionCategory: string;
  dutyOrderNo: string;
  dutyOrderDate: string;
  startDate: string;
  releaseOrderNo: string;
  releaseOrderDate: string;
  releaseDate: string;
  countedEndDate: string;
  totalYears: number;
  totalMonths: number;
  totalDays: number;
  status: FieldDutyStatus;
  remarks: string;
}

const EMPTY_DRAFT: DraftForm = {
  recordId: null,
  fieldPosition: "",
  fieldUnit: "",
  missionCategory: "COUNTER_INSURGENCY",
  dutyOrderNo: "",
  dutyOrderDate: "",
  startDate: "",
  releaseOrderNo: "",
  releaseOrderDate: "",
  releaseDate: "",
  countedEndDate: "",
  totalYears: 0,
  totalMonths: 0,
  totalDays: 0,
  status: "ACTIVE",
  remarks: "",
};

const MISSION_LABELS: Record<string, string> = {
  COUNTER_INSURGENCY: "จชต.",
  BORDER_DEFENSE: "กกล.ป้องกันชายแดน",
  HIGH_RISK_AREA: "พื้นที่เสี่ยงภัย",
  INTERNAL_SECURITY: "ความมั่นคงภายใน",
  ROUTINE_SERVICE: "ปกติ (ในที่ตั้ง)",
};

export function FieldDutyHistorySection({
  personnel,
  mode = "view",
}: FieldDutyHistorySectionProps) {
  const [items, setItems] = useState<FieldDutyHistoryRecord[]>([]);
  const [summary, setSummary] = useState({ years: 0, months: 0, days: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<DraftForm>(EMPTY_DRAFT);

  const loadHistory = useCallback(async () => {
    if (!personnel?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/personnel/${personnel.id}/field-duty`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setItems(json.data);
        setSummary(json.summary || { years: 0, months: 0, days: 0 });
      }
    } catch {
      // non-blocking
    } finally {
      setLoading(false);
    }
  }, [personnel?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const recalcDuration = (startIso: string, countedEndIso: string) => {
    const dur = calculateDoubleServiceDuration(startIso, countedEndIso);
    setDraft((prev) => ({
      ...prev,
      startDate: startIso,
      countedEndDate: countedEndIso,
      totalYears: dur.years,
      totalMonths: dur.months,
      totalDays: dur.days,
    }));
  };

  // When releaseDate changes, automatically subtract 1 day for countedEndDate ("ลดลงมา 1 วัน ตามคำสั่งพ้นหน้าที่")
  const handleReleaseDateChange = (iso?: string) => {
    const rel = iso || "";
    const countedEnd = rel ? subtractOneDayIso(rel) : "";
    const dur = calculateDoubleServiceDuration(draft.startDate, countedEnd);
    setDraft((prev) => ({
      ...prev,
      releaseDate: rel,
      countedEndDate: countedEnd,
      status: rel ? "COMPLETED" : "ACTIVE",
      totalYears: dur.years,
      totalMonths: dur.months,
      totalDays: dur.days,
    }));
  };

  const handleCopyFromCurrent = () => {
    const orderDate = personnel.fieldDutyOrderDate
      ? String(personnel.fieldDutyOrderDate).slice(0, 10)
      : "";
    setDraft((prev) => ({
      ...prev,
      fieldPosition: personnel.fieldPosition || prev.fieldPosition,
      fieldUnit: personnel.fieldUnit || prev.fieldUnit,
      dutyOrderNo: personnel.fieldDutyOrderNo || prev.dutyOrderNo,
      dutyOrderDate: orderDate || prev.dutyOrderDate,
      missionCategory: personnel.missionCategory || prev.missionCategory,
    }));
    toast.info("ดึงข้อมูลคำสั่ง/หน่วยสายสนามปัจจุบันมาเติมแล้ว");
  };

  const openAddForm = () => {
    const orderDate = personnel.fieldDutyOrderDate
      ? String(personnel.fieldDutyOrderDate).slice(0, 10)
      : "";
    setDraft({
      ...EMPTY_DRAFT,
      fieldPosition: personnel.fieldPosition || "",
      fieldUnit: personnel.fieldUnit || "",
      dutyOrderNo: personnel.fieldDutyOrderNo || "",
      dutyOrderDate: orderDate,
      missionCategory: personnel.missionCategory || "COUNTER_INSURGENCY",
    });
    setShowForm(true);
  };

  const openEditForm = (item: FieldDutyHistoryRecord) => {
    setDraft({
      recordId: item.id,
      fieldPosition: item.fieldPosition || "",
      fieldUnit: item.fieldUnit || "",
      missionCategory: item.missionCategory || "COUNTER_INSURGENCY",
      dutyOrderNo: item.dutyOrderNo || "",
      dutyOrderDate: item.dutyOrderDate || "",
      startDate: item.startDate || "",
      releaseOrderNo: item.releaseOrderNo || "",
      releaseOrderDate: item.releaseOrderDate || "",
      releaseDate: item.releaseDate || "",
      countedEndDate: item.countedEndDate || "",
      totalYears: item.totalYears || 0,
      totalMonths: item.totalMonths || 0,
      totalDays: item.totalDays || 0,
      status: item.status || (item.releaseDate ? "COMPLETED" : "ACTIVE"),
      remarks: item.remarks || "",
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!draft.startDate && !draft.dutyOrderNo.trim()) {
      toast.error("กรุณาระบุเลขที่คำสั่งปฏิบัติหน้าที่ หรือวันที่เริ่มปฏิบัติหน้าที่");
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(draft.recordId);
      const res = await fetch(`/api/personnel/${personnel.id}/field-duty`, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "ไม่สามารถบันทึกประวัติการช่วยราชการสนามได้");
        return;
      }
      toast.success(isEdit ? "แก้ไขประวัติการช่วยราชการสนามเรียบร้อยแล้ว" : "เพิ่มประวัติการช่วยราชการสนามเรียบร้อยแล้ว");
      setShowForm(false);
      setDraft(EMPTY_DRAFT);
      await loadHistory();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: FieldDutyHistoryRecord) => {
    if (!confirm(`ยืนยันการลบประวัติคำสั่ง "${item.dutyOrderNo || "-"}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(
        `/api/personnel/${personnel.id}/field-duty?recordId=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "ไม่สามารถลบรายการได้");
        return;
      }
      toast.success("ลบรายการเรียบร้อยแล้ว");
      await loadHistory();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการลบรายการ");
    }
  };

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 ${
        mode === "edit"
          ? "border-teal-200 bg-teal-50/40"
          : "border-teal-200/80 bg-teal-50/30"
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#0f4c5c] flex items-center gap-1.5 text-xs">
            <History className="h-4 w-4 text-[#0f4c5c]" />
            ประวัติการช่วยราชการ / ปฏิบัติหน้าที่ราชการสนาม ({items.length} ครั้ง)
          </span>
          {(summary.years > 0 || summary.months > 0 || summary.days > 0) && (
            <Badge className="bg-[#0f4c5c] text-white hover:bg-[#0f4c5c] text-[10px] font-semibold">
              รวมสะสม: {summary.years} ปี {summary.months} เดือน {summary.days} วัน
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Link href="/double-service">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px] bg-white border-blue-200 text-blue-800 hover:bg-blue-50"
              title="ไปหน้าออกหนังสือรับรองวันทวีคูณ"
            >
              <Award className="h-3 w-3 mr-1" />
              ออกหนังสือทวีคูณ
            </Button>
          </Link>
          <Button
            type="button"
            size="sm"
            onClick={openAddForm}
            className="h-7 px-2.5 text-[11px] bg-[#0f4c5c] hover:bg-[#0b3946] text-white"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            เพิ่มประวัติราชการสนาม
          </Button>
        </div>
      </div>

      {/* Inline Add / Edit Form */}
      {showForm && (
        <div className="rounded-lg border border-teal-300 bg-white p-3 space-y-3 shadow-sm text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-bold text-[#0f4c5c]">
              {draft.recordId ? "แก้ไขประวัติการช่วยราชการสนาม" : "เพิ่มประวัติการช่วยราชการสนามใหม่"}
            </span>
            <div className="flex items-center gap-1.5">
              {!draft.recordId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyFromCurrent}
                  className="h-6 px-2 text-[10px] border-teal-200 text-[#0f4c5c]"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  ดึงจากข้อมูลสายสนามด้านบน
                </Button>
              )}
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">หน่วยสนาม / ฉก.</label>
              <Input
                value={draft.fieldUnit}
                onChange={(e) => setDraft((p) => ({ ...p, fieldUnit: e.target.value }))}
                placeholder="เช่น ฝกพ.ศปก.ทบ. / ฉก.นราธิวาส"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">ตำแหน่งในสนาม</label>
              <Input
                value={draft.fieldPosition}
                onChange={(e) => setDraft((p) => ({ ...p, fieldPosition: e.target.value }))}
                placeholder="ตำแหน่งในสนาม"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">ประเภทพื้นที่</label>
              <select
                value={draft.missionCategory}
                onChange={(e) => setDraft((p) => ({ ...p, missionCategory: e.target.value }))}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="COUNTER_INSURGENCY">จชต. (จังหวัดชายแดนภาคใต้)</option>
                <option value="BORDER_DEFENSE">กองกำลังป้องกันชายแดน (กกล.ทบ.)</option>
                <option value="HIGH_RISK_AREA">พื้นที่เสี่ยงภัย / ปฏิบัติการพิเศษ</option>
                <option value="INTERNAL_SECURITY">แผนเผชิญเหตุ / ความมั่นคงภายใน</option>
                <option value="ROUTINE_SERVICE">การปฏิบัติราชการปกติ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">เลขที่คำสั่งปฏิบัติหน้าที่</label>
              <Input
                value={draft.dutyOrderNo}
                onChange={(e) => setDraft((p) => ({ ...p, dutyOrderNo: e.target.value }))}
                placeholder="เช่น คำสั่ง ศปก.ทบ. ที่ 34/69"
                className="h-8 text-xs"
              />
            </div>
            <ThaiBuddhistDatePicker
              label="วันที่เริ่มปฏิบัติหน้าที่ตามคำสั่ง *"
              value={draft.startDate}
              onChange={(iso) => recalcDuration(iso || "", draft.countedEndDate)}
            />
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">เลขที่คำสั่งพ้นหน้าที่ (ถ้าพ้นแล้ว)</label>
              <Input
                value={draft.releaseOrderNo}
                onChange={(e) => setDraft((p) => ({ ...p, releaseOrderNo: e.target.value }))}
                placeholder="เช่น คำสั่ง ศปก.ทบ. ที่ 210/69"
                className="h-8 text-xs"
              />
            </div>
            <ThaiBuddhistDatePicker
              label="วันที่พ้นตามคำสั่งพ้นหน้าที่"
              value={draft.releaseDate}
              onChange={handleReleaseDateChange}
            />
          </div>

          {/* Auto Minus-1-Day & Duration Box */}
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-start gap-1.5 text-[11px] text-blue-900">
              <Info className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>
                เมื่อระบุ <strong>วันที่พ้นตามคำสั่งพ้นหน้าที่</strong> ระบบจะคำนวณวันสิ้นสุดการนับวันทวีคูณ
                (<strong>ลดลงมา 1 วัน</strong>) และรวม <strong>ปี / เดือน / วัน</strong> ให้อัตโนมัติ
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-5">
                <ThaiBuddhistDatePicker
                  label="นับถึง (ลดลงมา 1 วัน ตามคำสั่งพ้น)"
                  value={draft.countedEndDate}
                  onChange={(iso) => recalcDuration(draft.startDate, iso || "")}
                />
              </div>
              <div className="sm:col-span-2 space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
                  <Calculator className="h-3 w-3 text-[#0f4c5c]" /> ปี
                </label>
                <Input
                  type="number"
                  min={0}
                  value={draft.totalYears}
                  onChange={(e) => setDraft((p) => ({ ...p, totalYears: Math.max(0, Number(e.target.value) || 0) }))}
                  className="h-8 text-xs font-bold text-center bg-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-600">เดือน</label>
                <Input
                  type="number"
                  min={0}
                  max={11}
                  value={draft.totalMonths}
                  onChange={(e) => setDraft((p) => ({ ...p, totalMonths: Math.max(0, Number(e.target.value) || 0) }))}
                  className="h-8 text-xs font-bold text-center bg-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-600">วัน</label>
                <Input
                  type="number"
                  min={0}
                  max={31}
                  value={draft.totalDays}
                  onChange={(e) => setDraft((p) => ({ ...p, totalDays: Math.max(0, Number(e.target.value) || 0) }))}
                  className="h-8 text-xs font-bold text-center bg-white"
                />
              </div>
              <div className="sm:col-span-1 text-right">
                <Badge
                  className={
                    draft.status === "COMPLETED"
                      ? "bg-emerald-100 text-emerald-800 text-[10px]"
                      : "bg-amber-100 text-amber-800 text-[10px]"
                  }
                >
                  {draft.status === "COMPLETED" ? "พ้นแล้ว" : "ปฏิบัติ"}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowForm(false)} className="h-8 text-xs">
              ยกเลิก
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSave}
              className="h-8 text-xs bg-[#0f4c5c] hover:bg-[#0b3946] text-white font-semibold"
            >
              <Save className="h-3.5 w-3.5 mr-1" />
              {saving ? "กำลังบันทึก..." : "บันทึกประวัติ"}
            </Button>
          </div>
        </div>
      )}

      {/* History List Table */}
      {loading ? (
        <div className="text-center py-4 text-xs text-slate-500">กำลังโหลดประวัติการช่วยราชการสนาม...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-4 text-xs text-slate-500 bg-white/70 rounded-lg border border-dashed border-slate-300">
          ยังไม่มีรายการประวัติการช่วยราชการสนาม (กดปุ่ม &ldquo;เพิ่มประวัติราชการสนาม&rdquo; เพื่อบันทึก)
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
              <tr>
                <th className="py-2 px-2.5 font-bold">หน่วยสนาม / ตำแหน่ง</th>
                <th className="py-2 px-2.5 font-bold">คำสั่งปฏิบัติหน้าที่ / เริ่ม</th>
                <th className="py-2 px-2.5 font-bold">คำสั่งพ้นหน้าที่ / พ้น</th>
                <th className="py-2 px-2.5 font-bold">นับถึง (ลด 1 วัน)</th>
                <th className="py-2 px-2.5 font-bold text-center">รวม (ปี-เดือน-วัน)</th>
                <th className="py-2 px-2.5 font-bold text-center">สถานะ</th>
                <th className="py-2 px-2.5 font-bold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-teal-50/30">
                  <td className="py-2 px-2.5">
                    <div className="font-bold text-slate-900">{item.fieldUnit || "-"}</div>
                    <div className="text-[10px] text-slate-500">{item.fieldPosition || "-"}</div>
                    {item.missionCategory && (
                      <span className="inline-block mt-0.5 text-[9px] px-1.5 py-0 rounded bg-slate-100 text-slate-600">
                        {MISSION_LABELS[item.missionCategory] || item.missionCategory}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 whitespace-nowrap">
                    <div className="font-mono text-[10px] text-slate-700">{item.dutyOrderNo || "-"}</div>
                    <div className="font-semibold text-[#0f4c5c]">
                      {item.startDate ? formatThaiDateShort(item.startDate, false) : "-"}
                    </div>
                  </td>
                  <td className="py-2 px-2.5 whitespace-nowrap">
                    <div className="font-mono text-[10px] text-slate-700">{item.releaseOrderNo || "-"}</div>
                    <div>{item.releaseDate ? formatThaiDateShort(item.releaseDate, false) : "-"}</div>
                  </td>
                  <td className="py-2 px-2.5 whitespace-nowrap font-semibold text-blue-800">
                    {item.countedEndDate ? formatThaiDateShort(item.countedEndDate, false) : "-"}
                  </td>
                  <td className="py-2 px-2.5 whitespace-nowrap text-center font-bold text-[#0f4c5c]">
                    {item.totalYears} ปี {item.totalMonths} ด. {item.totalDays} ว.
                  </td>
                  <td className="py-2 px-2.5 text-center">
                    <Badge
                      className={
                        item.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[9px]"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-100 text-[9px]"
                      }
                    >
                      {item.status === "COMPLETED" ? "พ้นหน้าที่แล้ว" : "กำลังปฏิบัติ"}
                    </Badge>
                  </td>
                  <td className="py-2 px-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="p-1 rounded text-amber-700 hover:bg-amber-50"
                        title="แก้ไข"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1 rounded text-red-600 hover:bg-red-50"
                        title="ลบ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            {items.length > 0 && (
              <tfoot className="bg-teal-50/70 border-t border-teal-200 font-bold text-[#0f4c5c]">
                <tr>
                  <td colSpan={4} className="py-2 px-2.5 text-right text-[11px]">
                    รวมระยะเวลาปฏิบัติราชการสนามสะสมทั้งหมด:
                  </td>
                  <td className="py-2 px-2.5 text-center whitespace-nowrap">
                    {summary.years} ปี {summary.months} เดือน {summary.days} วัน
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}

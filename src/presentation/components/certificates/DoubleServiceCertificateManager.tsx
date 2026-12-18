"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Award,
  CheckCircle2,
  Edit2,
  Eye,
  FileDown,
  FileText,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserCheck,
  CalendarDays,
  Calculator,
  PenTool,
  Info,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Badge } from "@/presentation/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/presentation/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/presentation/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/presentation/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/presentation/components/ui/select";
import { PersonnelSearchAutocomplete } from "@/presentation/components/ui/PersonnelSearchAutocomplete";
import { ThaiBuddhistDatePicker } from "@/presentation/components/calculator/ThaiBuddhistDatePicker";
import { DoubleServiceCertificatePreview } from "@/presentation/components/certificates/DoubleServiceCertificatePreview";
import {
  calculateDoubleServiceDuration,
  exportDoubleServiceToDocx,
  formatThaiDateShort,
  subtractOneDayIso,
  toThaiDigits,
  type DoubleServiceFormValues,
} from "@/presentation/lib/double-service-docx-export";
import type {
  DoubleServiceCaseType,
  DoubleServiceCertificateRecord,
} from "@/infrastructure/database/repositories/DoubleServiceCertificateRepository";

interface PersonnelOption {
  id: string;
  militaryId?: string;
  citizenId?: string;
  rankAbbr?: string;
  rank?: string;
  firstName?: string;
  lastName?: string;
  position?: string;
  abbreviatedPosition?: string;
  normalUnit?: string;
  fieldUnit?: string;
  dutyOrderNumber?: string;
  dutyOrderDate?: string;
  deploymentDate?: string;
  profilePhotoUrl?: string;
}

const CURRENT_BE_YEAR = String(new Date().getFullYear() + 543);
const TODAY_ISO = new Date().toISOString().slice(0, 10);

const RANK_FULL_SUGGESTIONS = [
  "พลเอก", "พลโท", "พลตรี",
  "พันเอก (พิเศษ)", "พันเอก", "พันโท", "พันตรี",
  "ร้อยเอก", "ร้อยโท", "ร้อยตรี",
  "จ่าสิบเอก (พิเศษ)", "จ่าสิบเอก", "จ่าสิบโท", "จ่าสิบตรี",
  "สิบเอก", "สิบโท", "สิบตรี",
  "พลทหาร", "อาสาสมัครทหารพราน",
];

function createDefaultForm(): DoubleServiceFormValues {
  return {
    personnelId: null,
    certNumber: "",
    certYearBE: CURRENT_BE_YEAR,
    issuingOffice: "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก",
    issueDate: TODAY_ISO,
    militaryId: "",
    citizenId: "",
    rank: "",
    firstName: "",
    lastName: "",
    position: "",
    unit: "",
    dutyOrderNo: "",
    dutyOrderDate: "",
    dutyStartDate: "",
    caseType: "COMPLETED",
    eventDate: "",
    periodStartDate: "",
    periodEndDate: "",
    totalYears: 0,
    totalMonths: 0,
    totalDays: 0,
    signerRank: "พันเอก",
    signerName: "ธราทร ชาญแก่นจันทร์",
    signerPosition1: "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน",
    signerPosition2: "เจ้ากรมกำลังพลทหารบก",
    status: "DRAFT",
    remarks: "",
  };
}

function recordToForm(r: DoubleServiceCertificateRecord): DoubleServiceFormValues {
  return {
    id: r.id,
    personnelId: r.personnelId,
    certNumber: r.certNumber || "",
    certYearBE: r.certYearBE || CURRENT_BE_YEAR,
    issuingOffice: r.issuingOffice || "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก",
    issueDate: r.issueDate || "",
    militaryId: r.militaryId || "",
    citizenId: r.citizenId || "",
    rank: r.rank || "",
    firstName: r.firstName || "",
    lastName: r.lastName || "",
    position: r.position || "",
    unit: r.unit || "",
    dutyOrderNo: r.dutyOrderNo || "",
    dutyOrderDate: r.dutyOrderDate || "",
    dutyStartDate: r.dutyStartDate || "",
    caseType: r.caseType || "COMPLETED",
    eventDate: r.eventDate || "",
    periodStartDate: r.periodStartDate || "",
    periodEndDate: r.periodEndDate || "",
    totalYears: r.totalYears || 0,
    totalMonths: r.totalMonths || 0,
    totalDays: r.totalDays || 0,
    signerRank: r.signerRank || "พันเอก",
    signerName: r.signerName || "ธราทร ชาญแก่นจันทร์",
    signerPosition1:
      r.signerPosition1 || "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน",
    signerPosition2: r.signerPosition2 || "เจ้ากรมกำลังพลทหารบก",
    status: r.status || "DRAFT",
    remarks: r.remarks || "",
  };
}

const CASE_LABEL: Record<DoubleServiceCaseType, string> = {
  COMPLETED: "จบภารกิจ",
  DECEASED: "เสียชีวิต",
  DISABLED: "ทุพพลภาพ",
};

const CASE_BADGE: Record<DoubleServiceCaseType, string> = {
  COMPLETED: "bg-teal-50 text-[#0f4c5c] border-teal-200",
  DECEASED: "bg-slate-100 text-slate-800 border-slate-300",
  DISABLED: "bg-rose-50 text-rose-700 border-rose-200",
};

export function DoubleServiceCertificateManager() {
  const [form, setForm] = useState<DoubleServiceFormValues>(createDefaultForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [records, setRecords] = useState<DoubleServiceCertificateRecord[]>([]);
  const [personnelList, setPersonnelList] = useState<PersonnelOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [caseFilter, setCaseFilter] = useState("ALL");
  const [previewRecord, setPreviewRecord] = useState<DoubleServiceCertificateRecord | null>(null);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/double-service-certificates");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRecords(json.data);
      }
    } catch {
      toast.error("ไม่สามารถโหลดรายการหนังสือรับรองวันทวีคูณได้");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPersonnel = useCallback(async () => {
    try {
      const res = await fetch("/api/personnel");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setPersonnelList(json.data);
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    fetchRecords();
    fetchPersonnel();
  }, [fetchRecords, fetchPersonnel]);

  // Auto-compute duration whenever periodStartDate or periodEndDate changes
  const updatePeriodAndDuration = (startIso: string, endIso: string) => {
    const dur = calculateDoubleServiceDuration(startIso, endIso);
    setForm((prev) => ({
      ...prev,
      periodStartDate: startIso,
      periodEndDate: endIso,
      totalYears: dur.years,
      totalMonths: dur.months,
      totalDays: dur.days,
    }));
  };

  // Auto-fill periodStartDate when dutyStartDate changes
  const handleDutyStartChange = (iso?: string) => {
    const val = iso || "";
    setForm((prev) => {
      const nextPeriodStart = val || prev.periodStartDate;
      const dur = calculateDoubleServiceDuration(nextPeriodStart, prev.periodEndDate);
      return {
        ...prev,
        dutyStartDate: val,
        periodStartDate: nextPeriodStart,
        totalYears: dur.years,
        totalMonths: dur.months,
        totalDays: dur.days,
      };
    });
  };

  // Auto-fill periodEndDate when eventDate changes:
  // Per RTA PDF rule: COMPLETED => eventDate - 1 day ("ลดลงมา 1 วัน ตามคำสั่งพ้นหน้าที่")
  // DECEASED / DISABLED => eventDate
  const handleEventDateChange = (iso?: string) => {
    const val = iso || "";
    setForm((prev) => {
      const nextEnd =
        val && prev.caseType === "COMPLETED" ? subtractOneDayIso(val) : val;
      const dur = calculateDoubleServiceDuration(prev.periodStartDate, nextEnd);
      return {
        ...prev,
        eventDate: val,
        periodEndDate: nextEnd,
        totalYears: dur.years,
        totalMonths: dur.months,
        totalDays: dur.days,
      };
    });
  };

  const handleCaseTypeChange = (nextCase: DoubleServiceCaseType) => {
    setForm((prev) => {
      const nextEnd =
        prev.eventDate && nextCase === "COMPLETED"
          ? subtractOneDayIso(prev.eventDate)
          : prev.eventDate || prev.periodEndDate;
      const dur = calculateDoubleServiceDuration(prev.periodStartDate, nextEnd);
      return {
        ...prev,
        caseType: nextCase,
        periodEndDate: nextEnd,
        totalYears: dur.years,
        totalMonths: dur.months,
        totalDays: dur.days,
      };
    });
  };

  const handleSelectPersonnel = (p: PersonnelOption) => {
    const posText = [p.position || p.abbreviatedPosition, p.normalUnit]
      .filter(Boolean)
      .join(" ");
    const orderDate = p.dutyOrderDate ? String(p.dutyOrderDate).slice(0, 10) : "";
    const startDate = p.deploymentDate ? String(p.deploymentDate).slice(0, 10) : "";

    setForm((prev) => {
      const nextStart = startDate || prev.dutyStartDate;
      const nextPeriodStart = startDate || prev.periodStartDate;
      const dur = calculateDoubleServiceDuration(nextPeriodStart, prev.periodEndDate);
      return {
        ...prev,
        personnelId: p.id,
        militaryId: p.militaryId || "",
        citizenId: p.citizenId || "",
        rank: p.rankAbbr || prev.rank,
        firstName: p.firstName || "",
        lastName: p.lastName || "",
        position: posText || prev.position,
        unit: p.normalUnit || p.fieldUnit || prev.unit,
        dutyOrderNo: p.dutyOrderNumber || prev.dutyOrderNo,
        dutyOrderDate: orderDate || prev.dutyOrderDate,
        dutyStartDate: nextStart,
        periodStartDate: nextPeriodStart,
        totalYears: dur.years,
        totalMonths: dur.months,
        totalDays: dur.days,
      };
    });
    toast.success(`ดึงข้อมูล ${p.rankAbbr || ""} ${p.firstName || ""} ${p.lastName || ""} เรียบร้อยแล้ว`);
  };

  const handleReset = () => {
    setForm(createDefaultForm());
    setEditingId(null);
  };

  const handleSave = async (targetStatus: "DRAFT" | "ISSUED") => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error("กรุณากรอกชื่อและนามสกุลกำลังพล");
      return;
    }
    if (targetStatus === "ISSUED" && (!form.rank.trim() || !form.dutyOrderNo.trim())) {
      toast.error("กรุณากรอกยศ และเลขที่คำสั่งปฏิบัติหน้าที่ให้ครบก่อนออกหนังสือรับรอง");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, status: targetStatus };
      const url = editingId
        ? `/api/double-service-certificates/${editingId}`
        : "/api/double-service-certificates";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        toast.error(json.error || "ไม่สามารถบันทึกข้อมูลได้");
        return;
      }

      toast.success(
        targetStatus === "ISSUED"
          ? "บันทึกและออกหนังสือรับรองวันทวีคูณเรียบร้อยแล้ว"
          : "บันทึกร่างหนังสือรับรองวันทวีคูณเรียบร้อยแล้ว"
      );

      if (json.data?.id) {
        setEditingId(json.data.id);
        setForm(recordToForm(json.data));
      }
      await fetchRecords();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (r: DoubleServiceCertificateRecord) => {
    setEditingId(r.id);
    setForm(recordToForm(r));
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.info(`กำลังแก้ไขหนังสือรับรอง: ${r.rank} ${r.firstName} ${r.lastName}`);
  };

  const handleDelete = async (r: DoubleServiceCertificateRecord) => {
    if (!confirm(`ยืนยันการลบหนังสือรับรองของ ${r.rank} ${r.firstName} ${r.lastName} ใช่หรือไม่?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/double-service-certificates/${r.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "ไม่สามารถลบรายการได้");
        return;
      }
      toast.success("ลบรายการเรียบร้อยแล้ว");
      if (editingId === r.id) handleReset();
      await fetchRecords();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการลบรายการ");
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (caseFilter !== "ALL" && r.caseType !== caseFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          r.certNumber,
          `${r.certNumber || ""}/${r.certYearBE}`,
          r.rank,
          r.firstName,
          r.lastName,
          r.militaryId,
          r.unit,
          r.dutyOrderNo,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, search, statusFilter, caseFilter]);

  const stats = useMemo(
    () => ({
      total: records.length,
      issued: records.filter((r) => r.status === "ISSUED").length,
      draft: records.filter((r) => r.status === "DRAFT").length,
      completed: records.filter((r) => r.caseType === "COMPLETED").length,
    }),
    [records]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f4c5c] to-[#1e3a8a] text-white shadow-sm">
              <Award className="h-5 w-5" />
            </span>
            หนังสือรับรองเวลาราชการเป็นทวีคูณ
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            ตามหนังสือสำนักเลขาธิการคณะรัฐมนตรี ที่ สร.๐๒๐๓/๑๒๔๕๐ ลงวันที่ ๒๓ กรกฎาคม ๒๕๑๙ • บันทึกข้อมูล พรีวิว A4 พิมพ์ และส่งออก Word (.docx)
          </p>
        </div>
        {editingId && (
          <Button type="button" variant="outline" onClick={handleReset} className="text-xs h-9 bg-white">
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            สร้างฉบับใหม่
          </Button>
        )}
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "หนังสือรับรองทั้งหมด", value: stats.total, color: "text-[#0f4c5c]", bg: "bg-white border-teal-200" },
          { label: "ออกหนังสือแล้ว", value: stats.issued, color: "text-emerald-700", bg: "bg-white border-emerald-200" },
          { label: "ฉบับร่าง (รอตรวจสอบ)", value: stats.draft, color: "text-amber-700", bg: "bg-white border-amber-200" },
          { label: "กรณีจบภารกิจ", value: stats.completed, color: "text-[#1e3a8a]", bg: "bg-white border-blue-200" },
        ].map((kpi) => (
          <Card key={kpi.label} className={`${kpi.bg} shadow-sm`}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-600">{kpi.label}</p>
              <p className={`text-2xl font-extrabold mt-1 ${kpi.color}`}>{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Form + Live A4 Preview Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Data Entry Form */}
        <Card className="xl:col-span-5 bg-white border-slate-200 shadow-md overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f4c5c] via-[#1e3a8a] to-amber-500" />
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base font-bold text-[#0f4c5c] flex items-center gap-2">
                <FileText className="h-4 w-4" />
                {editingId ? "แก้ไขหนังสือรับรองวันทวีคูณ" : "กรอกข้อมูลหนังสือรับรองวันทวีคูณ"}
              </CardTitle>
              {editingId && (
                <Badge className={form.status === "ISSUED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                  {form.status === "ISSUED" ? "ออกแล้ว" : "ฉบับร่าง"}
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              ค้นหาและดึงข้อมูลจากทะเบียนกำลังพล หรือกรอกแก้ไขโดยตรง พรีวิว A4 จะอัปเดตทันที
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 text-xs">
            {/* Search Personnel Autocomplete */}
            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-1.5">
              <label className="font-bold text-[#0f4c5c] flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5" />
                ดึงข้อมูลจากฐานข้อมูลกำลังพล (ค้นหาอัตโนมัติ)
              </label>
              <PersonnelSearchAutocomplete
                personnelList={personnelList}
                selectedId={form.personnelId || undefined}
                onSelect={handleSelectPersonnel}
                onClear={() => setForm((p) => ({ ...p, personnelId: null }))}
              />
            </div>

            {/* Section A: เลขที่หนังสือ & วันที่ออก */}
            <div className="space-y-2.5">
              <p className="font-bold text-slate-800 border-b pb-1 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#0f4c5c]" />
                1. เลขที่หนังสือและส่วนราชการ
              </p>
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-7 space-y-1">
                  <label className="font-semibold text-slate-700">เลขที่หนังสือ (หน้าทับ)</label>
                  <Input
                    placeholder="เช่น 001 หรือ 125"
                    value={form.certNumber}
                    onChange={(e) => setForm((p) => ({ ...p, certNumber: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-5 space-y-1">
                  <label className="font-semibold text-slate-700">ปี พ.ศ.</label>
                  <Input
                    placeholder="2569"
                    value={form.certYearBE}
                    onChange={(e) => setForm((p) => ({ ...p, certYearBE: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">ส่วนราชการผู้ออกหนังสือ</label>
                  <Input
                    value={form.issuingOffice}
                    onChange={(e) => setForm((p) => ({ ...p, issuingOffice: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12">
                  <ThaiBuddhistDatePicker
                    label="วันที่ออกหนังสือ (พ.ศ.)"
                    value={form.issueDate}
                    onChange={(iso) => setForm((p) => ({ ...p, issueDate: iso || "" }))}
                  />
                </div>
              </div>
            </div>

            {/* Section B: ข้อมูลกำลังพล & คำสั่งปฏิบัติหน้าที่ */}
            <div className="space-y-2.5">
              <p className="font-bold text-slate-800 border-b pb-1 flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-[#0f4c5c]" />
                2. ข้อมูลกำลังพลและคำสั่งปฏิบัติหน้าที่
              </p>
              <datalist id="dsc-ranks-list">
                {RANK_FULL_SUGGESTIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-4 space-y-1">
                  <label className="font-semibold text-slate-700">ยศ (ตามคำสั่ง) *</label>
                  <Input
                    list="dsc-ranks-list"
                    placeholder="เช่น พ.ท. / ส.อ."
                    value={form.rank}
                    onChange={(e) => setForm((p) => ({ ...p, rank: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <label className="font-semibold text-slate-700">ชื่อ *</label>
                  <Input
                    placeholder="ชื่อ"
                    value={form.firstName}
                    onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <label className="font-semibold text-slate-700">สกุล *</label>
                  <Input
                    placeholder="นามสกุล"
                    value={form.lastName}
                    onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">ตำแหน่ง (ตำแหน่งปกติ และหน่วยต้นสังกัดปกติ ตามคำสั่ง)</label>
                  <Input
                    placeholder="เช่น ผบ.มว.ปล. ร้อย.อวบ. ร.6 พัน.2"
                    value={form.position}
                    onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">สังกัด (หน่วยต้นสังกัดปกติ ตามคำสั่ง)</label>
                  <Input
                    placeholder="เช่น ร.6 พัน.2 (พล.ร.6)"
                    value={form.unit}
                    onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">ได้ไปปฏิบัติราชการ ตามคำสั่ง *</label>
                  <Input
                    placeholder="เช่น คำสั่ง ศปก.ทบ. ที่ 101/2568"
                    value={form.dutyOrderNo}
                    onChange={(e) => setForm((p) => ({ ...p, dutyOrderNo: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <ThaiBuddhistDatePicker
                    label="ลงวันที่ (คำสั่ง)"
                    value={form.dutyOrderDate}
                    onChange={(iso) => setForm((p) => ({ ...p, dutyOrderDate: iso || "" }))}
                  />
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <ThaiBuddhistDatePicker
                    label="ตั้งแต่ (เริ่มปฏิบัติหน้าที่)"
                    value={form.dutyStartDate}
                    onChange={handleDutyStartChange}
                  />
                </div>
              </div>
            </div>

            {/* Section C: กรณีที่รับรอง & คำนวณวันทวีคูณ */}
            <div className="space-y-2.5">
              <p className="font-bold text-slate-800 border-b pb-1 flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[#0f4c5c]" />
                3. กรณีที่รับรองและระยะเวลาราชการเป็นทวีคูณ
              </p>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "COMPLETED", label: "จบภารกิจ", desc: "ลดปลายทาง 1 วัน" },
                    { id: "DECEASED", label: "เสียชีวิต", desc: "ปฏิบัติหน้าที่จริง" },
                    { id: "DISABLED", label: "ทุพพลภาพ", desc: "ปฏิบัติหน้าที่จริง" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleCaseTypeChange(opt.id)}
                    className={`p-2 rounded-lg border text-left transition-all ${
                      form.caseType === opt.id
                        ? "border-[#0f4c5c] bg-teal-50 ring-1 ring-[#0f4c5c]"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-xs text-slate-900 flex items-center justify-between">
                      <span>{opt.label}</span>
                      <span className="font-mono text-[11px] text-[#0f4c5c]">
                        {form.caseType === opt.id ? "[ / ]" : "[  ]"}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>

              {form.caseType === "COMPLETED" && (
                <div className="flex items-start gap-1.5 p-2 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
                  <Info className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    กรณี<strong>จบภารกิจ</strong> เมื่อเลือกวันที่ตามคำสั่งพ้นหน้าที่ ระบบจะคำนวณช่อง <strong>“ถึง”</strong> ลดลงมา <strong>1 วัน</strong> อัตโนมัติตามแบบฟอร์ม ทบ.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-12">
                  <ThaiBuddhistDatePicker
                    label={
                      form.caseType === "COMPLETED"
                        ? "จบภารกิจเมื่อ (ตามคำสั่งพ้นหน้าที่)"
                        : form.caseType === "DECEASED"
                        ? "เสียชีวิตเมื่อ"
                        : "ทุพพลภาพเมื่อ"
                    }
                    value={form.eventDate}
                    onChange={handleEventDateChange}
                  />
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <ThaiBuddhistDatePicker
                    label="นับทวีคูณ ตั้งแต่"
                    value={form.periodStartDate}
                    onChange={(iso) => updatePeriodAndDuration(iso || "", form.periodEndDate)}
                  />
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <ThaiBuddhistDatePicker
                    label={form.caseType === "COMPLETED" ? "ถึง (ลด 1 วันอัตโนมัติ)" : "ถึง"}
                    value={form.periodEndDate}
                    onChange={(iso) => updatePeriodAndDuration(form.periodStartDate, iso || "")}
                  />
                </div>

                {/* Calculated Total Duration */}
                <div className="col-span-12 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700 flex items-center gap-1 text-[11px]">
                      <Calculator className="h-3.5 w-3.5 text-[#0f4c5c]" />
                      รวมเวลาราชการเป็นทวีคูณ (คำนวณอัตโนมัติ / แก้ไขได้)
                    </span>
                    <button
                      type="button"
                      onClick={() => updatePeriodAndDuration(form.periodStartDate, form.periodEndDate)}
                      className="text-[10px] text-[#0f4c5c] underline font-semibold"
                    >
                      คำนวณใหม่
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-0.5">
                      <label className="text-[10px] text-slate-500">ปี</label>
                      <Input
                        type="number"
                        min={0}
                        value={form.totalYears}
                        onChange={(e) => setForm((p) => ({ ...p, totalYears: Math.max(0, Number(e.target.value) || 0) }))}
                        className="h-8 text-xs font-bold text-center bg-white"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[10px] text-slate-500">เดือน</label>
                      <Input
                        type="number"
                        min={0}
                        max={11}
                        value={form.totalMonths}
                        onChange={(e) => setForm((p) => ({ ...p, totalMonths: Math.max(0, Number(e.target.value) || 0) }))}
                        className="h-8 text-xs font-bold text-center bg-white"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[10px] text-slate-500">วัน</label>
                      <Input
                        type="number"
                        min={0}
                        max={31}
                        value={form.totalDays}
                        onChange={(e) => setForm((p) => ({ ...p, totalDays: Math.max(0, Number(e.target.value) || 0) }))}
                        className="h-8 text-xs font-bold text-center bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section D: ผู้ลงนามรับรอง */}
            <div className="space-y-2.5">
              <p className="font-bold text-slate-800 border-b pb-1 flex items-center gap-1.5">
                <PenTool className="h-3.5 w-3.5 text-[#0f4c5c]" />
                4. ผู้ลงนามรับรอง
              </p>
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-4 space-y-1">
                  <label className="font-semibold text-slate-700">ยศผู้ลงนาม</label>
                  <Input
                    value={form.signerRank}
                    onChange={(e) => setForm((p) => ({ ...p, signerRank: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-8 space-y-1">
                  <label className="font-semibold text-slate-700">ชื่อ-สกุลผู้ลงนาม (ไม่ต้องใส่วงเล็บ)</label>
                  <Input
                    value={form.signerName}
                    onChange={(e) => setForm((p) => ({ ...p, signerName: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">ตำแหน่งบรรทัดที่ 1</label>
                  <Input
                    value={form.signerPosition1}
                    onChange={(e) => setForm((p) => ({ ...p, signerPosition1: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-12 space-y-1">
                  <label className="font-semibold text-slate-700">ตำแหน่งบรรทัดที่ 2</label>
                  <Input
                    value={form.signerPosition2}
                    onChange={(e) => setForm((p) => ({ ...p, signerPosition2: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={handleReset} disabled={saving} className="h-9 text-xs">
                ล้างฟอร์ม
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={async () => {
                  try {
                    await exportDoubleServiceToDocx(form);
                    toast.success("ส่งออกไฟล์ Word (.docx) เรียบร้อยแล้ว");
                  } catch {
                    toast.error("ไม่สามารถส่งออกไฟล์ Word (.docx) ได้");
                  }
                }}
                className="h-9 text-xs border-blue-600 text-blue-800 bg-blue-50 hover:bg-blue-100 font-semibold"
              >
                <FileDown className="h-3.5 w-3.5 mr-1.5" />
                ส่งออก Word (.docx)
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleSave("DRAFT")}
                className="h-9 text-xs border-amber-500 text-amber-800 bg-amber-50 hover:bg-amber-100 font-semibold"
              >
                <Save className="h-3.5 w-3.5 mr-1.5" />
                บันทึกร่าง
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => handleSave("ISSUED")}
                className="h-9 text-xs bg-gradient-to-r from-[#0f4c5c] to-[#1e3a8a] hover:from-[#0b3946] hover:to-[#172e6e] text-white font-semibold"
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                {saving ? "กำลังบันทึก..." : editingId ? "บันทึกและออกหนังสือ" : "บันทึกออกหนังสือรับรอง"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right: Real-time A4 Preview */}
        <div className="xl:col-span-7 xl:sticky xl:top-4">
          <DoubleServiceCertificatePreview data={form} compactToolbar />
        </div>
      </div>

      {/* Saved Certificates Table */}
      <Card className="bg-white border-slate-200 shadow-md">
        <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-[#0f4c5c]">
                ทะเบียนหนังสือรับรองวันทวีคูณที่บันทึกไว้ ({filteredRecords.length} รายการ)
              </CardTitle>
              <CardDescription className="text-xs">
                ค้นหา ดูพรีวิว แก้ไข พิมพ์ซ้ำ หรือส่งออกเป็นไฟล์ Word (.docx)
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <Input
                  placeholder="ค้นหาชื่อ, เลขที่, หน่วย, คำสั่ง..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Select value={caseFilter} onValueChange={setCaseFilter}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">ทุกกรณี</SelectItem>
                  <SelectItem value="COMPLETED">จบภารกิจ</SelectItem>
                  <SelectItem value="DECEASED">เสียชีวิต</SelectItem>
                  <SelectItem value="DISABLED">ทุพพลภาพ</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">ทุกสถานะ</SelectItem>
                  <SelectItem value="ISSUED">ออกแล้ว</SelectItem>
                  <SelectItem value="DRAFT">ฉบับร่าง</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-slate-200 overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-bold">เลขที่หนังสือ</TableHead>
                  <TableHead className="text-xs font-bold">ยศ ชื่อ-สกุล / สังกัด</TableHead>
                  <TableHead className="text-xs font-bold">คำสั่งปฏิบัติหน้าที่</TableHead>
                  <TableHead className="text-xs font-bold">กรณี</TableHead>
                  <TableHead className="text-xs font-bold">ระยะเวลารวม</TableHead>
                  <TableHead className="text-xs font-bold">สถานะ</TableHead>
                  <TableHead className="text-xs font-bold text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-500">
                      กำลังโหลดข้อมูล...
                    </TableCell>
                  </TableRow>
                ) : filteredRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-500">
                      ยังไม่มีรายการหนังสือรับรองวันทวีคูณ
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRecords.map((r) => (
                    <TableRow key={r.id} className="hover:bg-teal-50/30 text-xs">
                      <TableCell className="font-mono font-semibold whitespace-nowrap">
                        {r.certNumber ? `${toThaiDigits(r.certNumber)}/${toThaiDigits(r.certYearBE)}` : `รอออกเลข/${toThaiDigits(r.certYearBE)}`}
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-slate-900">
                          {r.rank} {r.firstName} {r.lastName}
                        </div>
                        <div className="text-[11px] text-slate-500">{r.unit || "-"}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{r.dutyOrderNo || "-"}</div>
                        {r.dutyStartDate && (
                          <div className="text-[11px] text-slate-500">
                            ตั้งแต่ {formatThaiDateShort(r.dutyStartDate)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-[10px] ${CASE_BADGE[r.caseType]}`}>
                          {CASE_LABEL[r.caseType]}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-semibold text-[#0f4c5c]">
                        {toThaiDigits(r.totalYears)} ปี {toThaiDigits(r.totalMonths)} เดือน {toThaiDigits(r.totalDays)} วัน
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            r.status === "ISSUED"
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]"
                              : "bg-amber-100 text-amber-800 hover:bg-amber-100 text-[10px]"
                          }
                        >
                          {r.status === "ISSUED" ? "ออกแล้ว" : "ฉบับร่าง"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-[#0f4c5c]"
                            title="พรีวิว / พิมพ์ A4"
                            onClick={() => setPreviewRecord(r)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px] border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100"
                            title="ส่งออก Word (.docx)"
                            onClick={async () => {
                              try {
                                await exportDoubleServiceToDocx(recordToForm(r));
                                toast.success("ส่งออกไฟล์ Word (.docx) เรียบร้อยแล้ว");
                              } catch {
                                toast.error("ไม่สามารถส่งออกไฟล์ Word (.docx) ได้");
                              }
                            }}
                          >
                            <FileDown className="h-3 w-3 mr-1" />
                            .docx
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-amber-700"
                            title="แก้ไข"
                            onClick={() => handleEdit(r)}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-red-600"
                            title="ลบ"
                            onClick={() => handleDelete(r)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Full Preview Modal */}
      <Dialog open={Boolean(previewRecord)} onOpenChange={(o) => !o && setPreviewRecord(null)}>
        <DialogContent className="max-w-5xl bg-slate-100 p-4 max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-[#0f4c5c]">
              พรีวิวหนังสือรับรองวันทวีคูณ — {previewRecord?.rank} {previewRecord?.firstName} {previewRecord?.lastName}
            </DialogTitle>
          </DialogHeader>
          {previewRecord && <DoubleServiceCertificatePreview data={recordToForm(previewRecord)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

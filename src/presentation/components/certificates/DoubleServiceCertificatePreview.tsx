"use client";

import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Printer, FileDown, Type, Check, Award, ImagePlus, RotateCcw } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { withBasePath } from "@/presentation/lib/utils";
import {
  exportDoubleServiceToDocx,
  formatThaiDateParts,
  formatThaiDateShort,
  getSavedCustomGaruda,
  saveCustomGaruda,
  toThaiDigits,
  type DoubleServiceFormValues,
} from "@/presentation/lib/double-service-docx-export";

interface DoubleServiceCertificatePreviewProps {
  data: DoubleServiceFormValues;
  compactToolbar?: boolean;
}

function DottedFill({
  value,
  minWidth = "80px",
  flexGrow,
  align = "center",
}: {
  value?: string;
  minWidth?: string;
  flexGrow?: number;
  align?: "left" | "center";
}) {
  return (
    <span
      style={{
        display: "inline-block",
        minWidth,
        flex: flexGrow ? `${flexGrow} 1 auto` : undefined,
        borderBottom: "1px dotted #000000",
        textAlign: align,
        padding: "0 4px",
        lineHeight: 1.25,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        verticalAlign: "baseline",
      }}
    >
      {value && value.trim() ? value : "\u00A0"}
    </span>
  );
}

export function DoubleServiceCertificatePreview({
  data,
  compactToolbar = false,
}: DoubleServiceCertificatePreviewProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const garudaInputRef = useRef<HTMLInputElement>(null);
  const [fontSizePt, setFontSizePt] = useState<12 | 14 | 16>(14);
  const [useThaiNum, setUseThaiNum] = useState(true);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [customGaruda, setCustomGaruda] = useState<string | null>(null);

  useEffect(() => {
    setCustomGaruda(getSavedCustomGaruda());
  }, []);

  const n = (v: string | number | null | undefined) => toThaiDigits(v, useThaiNum);
  const defaultGarudaSrc = withBasePath("/images/garuda.png");
  const activeGarudaSrc = customGaruda || defaultGarudaSrc;

  const handleGarudaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, WebP, SVG)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("ขนาดไฟล์ภาพครุฑต้องไม่เกิน 5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setCustomGaruda(dataUrl);
      saveCustomGaruda(dataUrl);
      toast.success("เปลี่ยนภาพครุฑเรียบร้อยแล้ว (บันทึกไว้ใช้งานอัตโนมัติ)");
    };
    reader.onerror = () => toast.error("ไม่สามารถอ่านไฟล์ภาพได้");
    reader.readAsDataURL(file);
  };

  const handleResetGaruda = () => {
    setCustomGaruda(null);
    saveCustomGaruda(null);
    toast.info("คืนค่าภาพครุฑมาตรฐานเดิมแล้ว");
  };

  const issue = formatThaiDateParts(data.issueDate, useThaiNum);
  const orderDateStr = formatThaiDateShort(data.dutyOrderDate, useThaiNum);
  const dutyStartStr = formatThaiDateShort(data.dutyStartDate, useThaiNum);
  const eventDateStr = formatThaiDateShort(data.eventDate, useThaiNum);
  const periodStartStr = formatThaiDateShort(data.periodStartDate, useThaiNum);
  const periodEndStr = formatThaiDateShort(data.periodEndDate, useThaiNum);

  const isDeceased = data.caseType === "DECEASED";
  const isDisabled = data.caseType === "DISABLED";
  const isCompleted = data.caseType === "COMPLETED";

  const handlePrint = () => {
    const html = printRef.current?.innerHTML;
    if (!html) return;

    const absDefaultGaruda = `${window.location.origin}${defaultGarudaSrc}`;
    const resolvedHtml = html.replaceAll(`src="${defaultGarudaSrc}"`, `src="${absDefaultGaruda}"`);

    const win = window.open("", "_blank", "width=920,height=1150");
    if (!win) {
      window.print();
      return;
    }

    win.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>หนังสือรับรองเวลาราชการเป็นทวีคูณ</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,600;0,700;1,400&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 1.5cm 2cm 1.5cm 3cm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #ffffff;
      color: #000000;
      font-family: "TH Sarabun New", "TH SarabunPSK", "Sarabun", sans-serif;
    }
    .dsc-a4-sheet {
      width: 100% !important;
      height: 260mm !important;
      min-height: 260mm !important;
      max-height: 260mm !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      overflow: hidden !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
  </style>
</head>
<body>
  ${resolvedHtml}
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.focus();
        window.print();
      }, 450);
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  const handleExportDocx = async () => {
    setExportingDocx(true);
    try {
      await exportDoubleServiceToDocx(data, {
        fontSizePt,
        useThaiNum,
        customGarudaDataUrl: customGaruda,
      });
      toast.success("ส่งออกไฟล์ Word (.docx) เรียบร้อยแล้ว");
    } catch (err) {
      console.error("Failed to export DOCX:", err);
      toast.error("ไม่สามารถส่งออกไฟล์ Word (.docx) ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExportingDocx(false);
    }
  };

  const renderCaseRow = (
    active: boolean,
    label: string,
    line1End: string,
    line2Text: string,
    inlineStart?: boolean
  ) => {
    const ev = active ? eventDateStr : "-";
    const ps = active ? periodStartStr : "-";
    const pe = active ? periodEndStr : "-";
    const yr = active ? n(data.totalYears) : "-";
    const mo = active ? n(data.totalMonths) : "-";
    const dy = active ? n(data.totalDays) : "-";

    if (inlineStart) {
      // จบภารกิจ layout (matches PDF line wrapping)
      return (
        <div style={{ marginTop: "6px", lineHeight: 1.38 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "4px", paddingLeft: "18mm" }}>
            <span style={{ whiteSpace: "nowrap" }}>[{active ? " / " : "\u00A0\u00A0\u00A0"}]</span>
            <span style={{ whiteSpace: "nowrap", marginLeft: "4px" }}>{label} เมื่อ</span>
            <DottedFill value={ev} minWidth="120px" flexGrow={1} />
            <span style={{ whiteSpace: "nowrap" }}>{line1End}</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
            <span style={{ whiteSpace: "nowrap" }}>{line2Text} ตั้งแต่</span>
            <DottedFill value={ps} minWidth="140px" flexGrow={1} />
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
            <span style={{ whiteSpace: "nowrap" }}>ถึง</span>
            <DottedFill value={pe} minWidth="140px" flexGrow={1.6} />
            <span style={{ whiteSpace: "nowrap" }}>รวม</span>
            <DottedFill value={yr} minWidth="48px" flexGrow={0.6} />
            <span style={{ whiteSpace: "nowrap" }}>ปี</span>
            <DottedFill value={mo} minWidth="48px" flexGrow={0.6} />
            <span style={{ whiteSpace: "nowrap" }}>เดือน</span>
            <DottedFill value={dy} minWidth="48px" flexGrow={0.6} />
            <span style={{ whiteSpace: "nowrap" }}>วัน</span>
          </div>
        </div>
      );
    }

    return (
      <div style={{ marginTop: "6px", lineHeight: 1.38 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "4px", paddingLeft: "18mm" }}>
          <span style={{ whiteSpace: "nowrap" }}>[{active ? " / " : "\u00A0\u00A0\u00A0"}]</span>
          <span style={{ whiteSpace: "nowrap", marginLeft: "4px" }}>{label} เมื่อ</span>
          <DottedFill value={ev} minWidth="130px" flexGrow={1} />
          <span style={{ whiteSpace: "nowrap" }}>{line1End}</span>
        </div>
        <div style={{ textAlign: "justify" }}>{line2Text}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
          <span style={{ whiteSpace: "nowrap" }}>ตั้งแต่</span>
          <DottedFill value={ps} minWidth="88px" flexGrow={1.1} />
          <span style={{ whiteSpace: "nowrap" }}>ถึง</span>
          <DottedFill value={pe} minWidth="88px" flexGrow={1.1} />
          <span style={{ whiteSpace: "nowrap" }}>รวม</span>
          <DottedFill value={yr} minWidth="44px" flexGrow={0.5} />
          <span style={{ whiteSpace: "nowrap" }}>ปี</span>
          <DottedFill value={mo} minWidth="44px" flexGrow={0.5} />
          <span style={{ whiteSpace: "nowrap" }}>เดือน</span>
          <DottedFill value={dy} minWidth="44px" flexGrow={0.5} />
          <span style={{ whiteSpace: "nowrap" }}>วัน</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 shadow-sm ${
          compactToolbar ? "text-xs" : "text-sm"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#0f4c5c] flex items-center gap-1.5 text-xs">
            <Award className="h-4 w-4 text-[#0f4c5c]" />
            พรีวิวหนังสือรับรองวันทวีคูณ (A4)
          </span>

          {/* Font size selector */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200">
            <Type className="h-3.5 w-3.5 text-slate-500 ml-1" />
            {([12, 14, 16] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setFontSizePt(pt)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  fontSizePt === pt
                    ? "bg-[#0f4c5c] text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                {pt}pt
              </button>
            ))}
          </div>

          {/* Thai digits toggle */}
          <button
            type="button"
            onClick={() => setUseThaiNum((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
              useThaiNum
                ? "bg-teal-50 border-teal-300 text-[#0f4c5c]"
                : "bg-white border-slate-300 text-slate-600"
            }`}
          >
            {useThaiNum && <Check className="h-3 w-3" />}
            เลขไทย (๑๒๓)
          </button>

          {/* Custom Garuda Emblem Upload */}
          <input
            ref={garudaInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleGarudaUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => garudaInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition-colors"
            title="อัปโหลดภาพตราครุฑเอง (PNG, JPG, WebP, SVG)"
          >
            <ImagePlus className="h-3 w-3 text-[#0f4c5c]" />
            เปลี่ยนครุฑ
          </button>
          {customGaruda && (
            <button
              type="button"
              onClick={handleResetGaruda}
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-semibold transition-colors"
              title="คืนค่าภาพครุฑมาตรฐาน"
            >
              <RotateCcw className="h-3 w-3" />
              ครุฑเดิม
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingDocx}
            onClick={handleExportDocx}
            className="h-8 text-xs border-blue-600 text-blue-800 bg-blue-50 hover:bg-blue-100 font-semibold shadow-sm"
          >
            <FileDown className="h-3.5 w-3.5 mr-1.5" />
            {exportingDocx ? "กำลังสร้างไฟล์ Word..." : "ส่งออก Word (.docx)"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handlePrint}
            className="h-8 text-xs bg-[#0f4c5c] hover:bg-[#0b3946] text-white font-semibold shadow-sm"
          >
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            พิมพ์ A4
          </Button>
        </div>
      </div>

      {/* A4 Live Paper Viewport */}
      <div className="rounded-xl border border-slate-300 bg-slate-200/80 p-3 sm:p-5 overflow-x-auto max-h-[82vh] overflow-y-auto">
        <div ref={printRef} className="flex justify-center">
          <div
            className="dsc-a4-sheet bg-white text-black shadow-xl border border-slate-300"
            style={{
              width: "210mm",
              height: "297mm",
              padding: "15mm 20mm 15mm 30mm", // บน 1.5 ซม. ขวา 2 ซม. ล่าง 1.5 ซม. ซ้าย 3 ซม.
              fontFamily: '"TH Sarabun New", "TH SarabunPSK", "Sarabun", sans-serif',
              fontSize: `${fontSizePt}pt`,
              lineHeight: 1.38,
              color: "#000000",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
            }}
          >
            <div>
              {/* 1. Garuda Emblem (~2.8cm) + Cert Number on Right */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto 1fr",
                  alignItems: "end",
                  marginBottom: "6px",
                }}
              >
                <div />
                <div style={{ textAlign: "center" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeGarudaSrc}
                    alt="ตราครุฑ"
                    style={{
                      height: "28mm",
                      width: "auto",
                      objectFit: "contain",
                      display: "block",
                      margin: "0 auto",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "flex-end",
                    gap: "2px",
                    paddingBottom: "2px",
                  }}
                >
                  <span>เลขที่</span>
                  <DottedFill value={n(data.certNumber)} minWidth="68px" />
                  <span>/{n(data.certYearBE || "2569")}</span>
                </div>
              </div>

              {/* 2. Official Heading */}
              <div style={{ textAlign: "center", marginTop: "6px", marginBottom: "10px", lineHeight: 1.35 }}>
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 0.5}pt` }}>
                  หนังสือรับรองการปฏิบัติราชการและรับรองเวลาราชการเป็นทวีคูณ
                </div>
                <div>ตามหนังสือสำนักเลขาธิการคณะรัฐมนตรี ที่ สร.๐๒๐๓/๑๒๔๕๐</div>
                <div>ลงวันที่ ๒๓ กรกฎาคม ๒๕๑๙</div>
              </div>

              {/* 3. Issuing Office & Issue Date */}
              <div style={{ textAlign: "right", marginBottom: "6px", paddingRight: "4mm" }}>
                {data.issuingOffice || "ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก"}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  alignItems: "baseline",
                  gap: "4px",
                  marginBottom: "10px",
                }}
              >
                <span>วันที่</span>
                <DottedFill value={issue.day} minWidth="44px" />
                <span>เดือน</span>
                <DottedFill value={issue.monthFull} minWidth="72px" />
                <span>พ.ศ.</span>
                <DottedFill value={issue.yearBE || n(data.certYearBE || "2569")} minWidth="44px" />
              </div>

              {/* 4. Personnel Details & Duty Order */}
              <div style={{ lineHeight: 1.38 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "4px",
                    paddingLeft: "18mm",
                  }}
                >
                  <span style={{ whiteSpace: "nowrap" }}>ข้าพเจ้าขอรับรองว่า ยศ</span>
                  <DottedFill value={n(data.rank)} minWidth="82px" flexGrow={0.9} />
                  <span style={{ whiteSpace: "nowrap" }}>ชื่อ</span>
                  <DottedFill value={n(data.firstName)} minWidth="86px" flexGrow={1} />
                  <span style={{ whiteSpace: "nowrap" }}>สกุล</span>
                  <DottedFill value={n(data.lastName)} minWidth="86px" flexGrow={1} />
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span style={{ whiteSpace: "nowrap" }}>ตำแหน่ง</span>
                  <DottedFill value={n(data.position)} minWidth="180px" flexGrow={1} />
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span style={{ whiteSpace: "nowrap" }}>สังกัด</span>
                  <DottedFill value={n(data.unit)} minWidth="180px" flexGrow={1} />
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span style={{ whiteSpace: "nowrap" }}>ได้ไปปฏิบัติราชการ ตามคำสั่ง</span>
                  <DottedFill value={n(data.dutyOrderNo)} minWidth="180px" flexGrow={1} />
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span style={{ whiteSpace: "nowrap" }}>ลง</span>
                  <DottedFill value={orderDateStr} minWidth="120px" flexGrow={1} />
                  <span style={{ whiteSpace: "nowrap" }}>ตั้งแต่</span>
                  <DottedFill value={dutyStartStr} minWidth="120px" flexGrow={1} />
                  <span style={{ whiteSpace: "nowrap" }}>และบุคคลผู้นี้ได้</span>
                </div>
              </div>

              {/* 5. Three Case Checkboxes */}
              <div style={{ marginTop: "6px" }}>
                {renderCaseRow(
                  isDeceased,
                  "เสียชีวิต",
                  "เนื่องจากปฏิบัติหน้าที่จริง",
                  "และมีสิทธิได้นับเวลาราชการเป็นทวีคูณ ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔"
                )}
                {renderCaseRow(
                  isDisabled,
                  "ทุพพลภาพ",
                  "เนื่องจากปฏิบัติหน้าที่จริงและ",
                  "มีสิทธิได้นับเวลาราชการเป็นทวีคูณ ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔"
                )}
                {renderCaseRow(
                  isCompleted,
                  "จบภารกิจ",
                  "มีสิทธิได้นับเวลาราชการเป็นทวีคูณ",
                  "ตามพระราชบัญญัติบำเหน็จบำนาญข้าราชการ พ.ศ. ๒๔๙๔",
                  true
                )}
              </div>

              {/* 6. Signer Block (tightened to fit cleanly on 1 A4 page) */}
              <div style={{ marginTop: "14mm", paddingLeft: "36mm" }}>
                <div style={{ paddingLeft: "28mm", marginBottom: "6px" }}>
                  {data.signerRank || "พันเอก"}
                </div>
                <div style={{ textAlign: "center", lineHeight: 1.35 }}>
                  <div>({data.signerName || "ธราทร ชาญแก่นจันทร์"})</div>
                  <div>
                    {data.signerPosition1 ||
                      "รองผู้อำนวยการสำนักปกครองและบริการกำลังพล กรมกำลังพลทหารบก ทำการแทน"}
                  </div>
                  <div>{data.signerPosition2 || "เจ้ากรมกำลังพลทหารบก"}</div>
                </div>
              </div>
            </div>

            {/* 7. Footnote (หมายเหตุ — stays on Page 1 inside A4) */}
            <div style={{ marginTop: "6mm", paddingBottom: "2mm", lineHeight: 1.35 }}>
              <div style={{ display: "flex", gap: "12px" }}>
                <span style={{ fontWeight: 700, textDecoration: "underline", whiteSpace: "nowrap" }}>
                  หมายเหตุ
                </span>
                <div>
                  <div>เขียนเครื่องหมาย &nbsp;/&nbsp; ใน &nbsp;[ &nbsp; ]&nbsp; ที่ใช้</div>
                  <div>หนังสือฉบับนี้เป็นเอกสารสิทธิกำลังพลต้องแนบอยู่กับสมุดประวัติ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

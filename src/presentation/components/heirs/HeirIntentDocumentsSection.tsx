"use client";

import React, { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Input } from "@/presentation/components/ui/input";
import {
  FileText,
  Upload,
  CheckCircle2,
  Eye,
  Download,
  Trash2,
  X,
  FileCheck2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  HEIR_INTENT_DOC_DEFINITIONS,
  HeirIntentAttachment,
  HeirIntentDocType,
} from "@/core/domain/entities/HeirIntentDocument";

interface HeirIntentDocumentsSectionProps {
  documents: HeirIntentAttachment[];
  onChange: (next: HeirIntentAttachment[]) => void;
}

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์เอกสารได้"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function compressImageFile(file: File): Promise<{ dataUrl: string; size: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("ไฟล์รูปภาพไม่ถูกต้อง"));
      img.onload = () => {
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const fallback = String(reader.result);
          resolve({ dataUrl: fallback, size: file.size });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);
        const approxBytes = Math.round((compressed.length * 3) / 4);
        resolve({ dataUrl: compressed, size: approxBytes });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function HeirIntentDocumentsSection({
  documents,
  onChange,
}: HeirIntentDocumentsSectionProps) {
  const [uploadingType, setUploadingType] = useState<HeirIntentDocType | null>(null);
  const [uploadError, setUploadError] = useState<string>("");
  const [previewDoc, setPreviewDoc] = useState<HeirIntentAttachment | null>(null);

  const docsByType = new Map<HeirIntentDocType, HeirIntentAttachment>();
  for (const doc of documents) {
    docsByType.set(doc.intentDocType, doc);
  }

  const attachedCount = HEIR_INTENT_DOC_DEFINITIONS.filter((def) => docsByType.has(def.type)).length;

  const handleUpload = async (docType: HeirIntentDocType, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError("");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/");

    if (!isPdf && !isImage) {
      setUploadError("รองรับเฉพาะไฟล์ PDF หรือรูปภาพ (.jpg, .png, .webp) เท่านั้น");
      return;
    }

    if (isPdf && file.size > MAX_PDF_BYTES) {
      setUploadError("ไฟล์ PDF ต้องมีขนาดไม่เกิน 5 MB");
      return;
    }

    try {
      setUploadingType(docType);
      let dataUrl = "";
      let fileSize = file.size;
      let mimeType = file.type || (isPdf ? "application/pdf" : "image/jpeg");

      if (isImage) {
        const result = await compressImageFile(file);
        dataUrl = result.dataUrl;
        fileSize = result.size;
        mimeType = "image/jpeg";
      } else {
        dataUrl = await readFileAsDataUrl(file);
      }

      const existing = docsByType.get(docType);
      const nextAttachment: HeirIntentAttachment = {
        intentDocType: docType,
        fileName: file.name,
        mimeType,
        fileSize,
        dataUrl,
        documentNo: existing?.documentNo || "",
        note: existing?.note || "",
        uploadedAt: new Date().toISOString(),
      };

      const filtered = documents.filter((d) => d.intentDocType !== docType);
      onChange([...filtered, nextAttachment]);
    } catch (err: any) {
      setUploadError(err?.message || "อัปโหลดเอกสารไม่สำเร็จ");
    } finally {
      setUploadingType(null);
    }
  };

  const handleUpdateMeta = (docType: HeirIntentDocType, field: "documentNo" | "note", value: string) => {
    const next = documents.map((d) =>
      d.intentDocType === docType ? { ...d, [field]: value } : d
    );
    onChange(next);
  };

  const handleRemove = (docType: HeirIntentDocType) => {
    onChange(documents.filter((d) => d.intentDocType !== docType));
  };

  const handleDownload = (doc: HeirIntentAttachment) => {
    const a = document.createElement("a");
    a.href = doc.dataUrl;
    a.download = doc.fileName || `${doc.intentDocType}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="p-4 rounded-xl border border-indigo-200/90 dark:border-indigo-900/70 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 dark:border-indigo-900/60 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <FileCheck2 className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-indigo-950 dark:text-indigo-200">
              แนบเอกสารหนังสือแสดงเจตนา (7 รายการตามระเบียบ ทบ. / กห.)
            </h4>
            <p className="text-[10px] text-muted-foreground">
              รองรับไฟล์ PDF (ไม่เกิน 5 MB) หรือภาพถ่ายเอกสาร (.JPG, .PNG, .WEBP) เพื่อเก็บเป็นหลักฐานประกอบการจ่ายสิทธิทายาท
            </p>
          </div>
        </div>
        <Badge
          className={`text-[11px] font-bold px-2.5 py-0.5 ${
            attachedCount === HEIR_INTENT_DOC_DEFINITIONS.length
              ? "bg-emerald-600 text-white"
              : attachedCount > 0
              ? "bg-indigo-600 text-white"
              : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          แนบแล้ว {attachedCount} / {HEIR_INTENT_DOC_DEFINITIONS.length} รายการ
        </Badge>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* 7 Intent Documents List */}
      <div className="space-y-2">
        {HEIR_INTENT_DOC_DEFINITIONS.map((def) => {
          const attached = docsByType.get(def.type);
          const isUploading = uploadingType === def.type;

          return (
            <div
              key={def.type}
              className={`rounded-lg border p-3 transition-colors ${
                attached
                  ? "border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900/80"
                  : "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      attached
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {def.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                        {def.title}
                      </p>
                      {def.formCode && (
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1.5 py-0 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
                        >
                          {def.formCode}
                        </Badge>
                      )}
                    </div>

                    {attached ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-emerald-700 dark:text-emerald-400">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="h-3 w-3" />
                          แนบแล้ว:
                        </span>
                        <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[220px]">
                          {attached.fileName}
                        </span>
                        <span className="text-muted-foreground">({formatFileSize(attached.fileSize)})</span>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        ยังไม่ได้แนบเอกสาร
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {attached && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewDoc(attached)}
                        className="h-7 px-2 text-[10px] gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300"
                        title="ดูตัวอย่างเอกสาร"
                      >
                        <Eye className="h-3 w-3" />
                        ดูเอกสาร
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(attached)}
                        className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300"
                        title="ดาวน์โหลดไฟล์"
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemove(def.type)}
                        className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="ลบไฟล์แนบ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}

                  <label
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                      isUploading
                        ? "bg-slate-200 text-slate-500 cursor-wait dark:bg-slate-800"
                        : attached
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                    }`}
                  >
                    {isUploading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Upload className="h-3 w-3" />
                    )}
                    <span>{isUploading ? "กำลังโหลด..." : attached ? "เปลี่ยนไฟล์" : "แนบเอกสาร"}</span>
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      disabled={isUploading}
                      onChange={(e) => handleUpload(def.type, e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Optional Document No / Note when attached */}
              {attached && (
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={attached.documentNo || ""}
                    onChange={(e) => handleUpdateMeta(def.type, "documentNo", e.target.value)}
                    placeholder="เลขที่หนังสือ / ลงวันที่ (ถ้ามี)"
                    className="h-7 text-[11px]"
                  />
                  <Input
                    value={attached.note || ""}
                    onChange={(e) => handleUpdateMeta(def.type, "note", e.target.value)}
                    placeholder="หมายเหตุเพิ่มเติม (เช่น ผู้รับสิทธิหลัก / เก็บฉบับจริงที่หน่วย)"
                    className="h-7 text-[11px]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Preview Modal (Image or PDF) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-slate-900 rounded-xl overflow-hidden border border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-indigo-400 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  {HEIR_INTENT_DOC_DEFINITIONS.find((d) => d.type === previewDoc.intentDocType)?.title} — {previewDoc.fileName}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownload(previewDoc)}
                  className="h-7 text-[11px] gap-1 border-slate-600 text-slate-200 hover:bg-slate-800"
                >
                  <Download className="h-3 w-3" />
                  ดาวน์โหลด
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[78vh] overflow-auto">
              {previewDoc.mimeType === "application/pdf" || previewDoc.dataUrl.startsWith("data:application/pdf") ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.fileName}
                  className="w-full h-[75vh] bg-white"
                />
              ) : (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.fileName}
                  className="max-w-full max-h-[75vh] object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

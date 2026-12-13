"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import {
  FileText,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileSignature,
} from "lucide-react";
import {
  HEIR_INTENT_DOC_DEFINITIONS,
  HeirIntentDocType,
} from "@/core/domain/entities/HeirIntentDocument";
import { MoraleFundIntentForm } from "./forms/MoraleFundIntentForm";
import { WarRiskInsuranceIntentForm } from "./forms/WarRiskInsuranceIntentForm";
import { AnnexKhorSuccessionForm } from "./forms/AnnexKhorSuccessionForm";
import { Btc4CompensationForm } from "./forms/Btc4CompensationForm";
import { Sjr2PensionTransferForm } from "./forms/Sjr2PensionTransferForm";
import { PitakpholInsuranceForm } from "./forms/PitakpholInsuranceForm";

const READY_FORM_TYPES = new Set<HeirIntentDocType>([
  "MORALE_FUND",
  "ROYAL_GRANT",
  "WAR_RISK_INSURANCE",
  "ANNEX_KHOR_SUCCESSION",
  "BTC_4_COMPENSATION",
  "SJR_2_PENSION_TRANSFER",
  "PITAKPHOL_MOD_INSURANCE",
]);

export function HeirIntentDocumentForm() {
  const [selectedFormType, setSelectedFormType] = useState<HeirIntentDocType>("MORALE_FUND");
  const [dbPersonnelList, setDbPersonnelList] = useState<any[]>([]);

  useEffect(() => {
    async function loadPersonnel() {
      try {
        const res = await fetch("/api/personnel");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setDbPersonnelList(json.data);
        }
      } catch (err) {
        console.error("Failed to load personnel:", err);
      }
    }
    loadPersonnel();
  }, []);

  const currentDef =
    HEIR_INTENT_DOC_DEFINITIONS.find((d) => d.type === selectedFormType) ||
    HEIR_INTENT_DOC_DEFINITIONS[0];

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#1877F2] to-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
            <FileSignature className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              แบบฟอร์มหนังสือแสดงเจตนา (A4 • TH Sarabun New)
            </h1>
            <p className="text-xs text-muted-foreground">
              เลือกประเภทหนังสือแสดงเจตนา กรอกข้อมูลพร้อมดูพรีวิวเอกสาร A4 แบบเรียลไทม์ และสั่งพิมพ์เพื่อลงลายมือชื่อ
            </p>
          </div>
        </div>
        <Link href="/heirs">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับไปหน้าข้อมูลทายาทและสัดส่วน
          </Button>
        </Link>
      </div>

      {/* 7 Intent Form Type Selector Grid */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {HEIR_INTENT_DOC_DEFINITIONS.map((def) => {
          const isSelected = selectedFormType === def.type;
          const isReady = READY_FORM_TYPES.has(def.type);

          return (
            <button
              key={def.type}
              type="button"
              onClick={() => setSelectedFormType(def.type)}
              className={`text-left rounded-xl border p-3 transition-all ${
                isSelected
                  ? "border-[#1877F2] bg-blue-50/80 dark:bg-blue-950/40 ring-2 ring-[#1877F2]/30 shadow-sm"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-blue-300 dark:hover:border-blue-800"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    isSelected
                      ? "bg-[#1877F2] text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {def.order}
                </span>
                {isReady ? (
                  <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0 gap-0.5">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    พร้อมใช้งาน
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[9px] px-1.5 py-0 border-amber-400/70 text-amber-600 dark:text-amber-400 gap-0.5"
                  >
                    <Clock className="h-2.5 w-2.5" />
                    รอแนบแบบฟอร์ม
                  </Badge>
                )}
              </div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                {def.title}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Form Body */}
      {selectedFormType === "MORALE_FUND" || selectedFormType === "ROYAL_GRANT" ? (
        <MoraleFundIntentForm
          key={selectedFormType}
          variant={selectedFormType}
          dbPersonnelList={dbPersonnelList}
        />
      ) : selectedFormType === "WAR_RISK_INSURANCE" ? (
        <WarRiskInsuranceIntentForm dbPersonnelList={dbPersonnelList} />
      ) : selectedFormType === "ANNEX_KHOR_SUCCESSION" ? (
        <AnnexKhorSuccessionForm dbPersonnelList={dbPersonnelList} />
      ) : selectedFormType === "BTC_4_COMPENSATION" ? (
        <Btc4CompensationForm dbPersonnelList={dbPersonnelList} />
      ) : selectedFormType === "SJR_2_PENSION_TRANSFER" ? (
        <Sjr2PensionTransferForm dbPersonnelList={dbPersonnelList} />
      ) : selectedFormType === "PITAKPHOL_MOD_INSURANCE" ? (
        <PitakpholInsuranceForm dbPersonnelList={dbPersonnelList} />
      ) : (
        <Card className="no-print border-dashed border-2 border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40">
          <CardContent className="py-12 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileText className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-lg mx-auto">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {currentDef.order}. {currentDef.title}
              </h3>
              <p className="text-xs text-muted-foreground">
                แบบฟอร์มรายการนี้อยู่ระหว่างรอไฟล์ต้นฉบับเพื่อจัดวางตำแหน่งช่องกรอกข้อมูล A4 (TH Sarabun New) ให้ตรงตามแบบของทางราชการ
                เมื่อแนบไฟล์แบบฟอร์มเพิ่มเติมแล้วสามารถเปิดใช้งานพรีวิวเรียลไทม์และสั่งพิมพ์ได้ทันที
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setSelectedFormType("MORALE_FUND")}
              className="bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs"
            >
              กลับไปใช้งานแบบฟอร์มที่ 1 (หนังสือแสดงเจตนาระบุผู้รับเงินบำรุงขวัญ)
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

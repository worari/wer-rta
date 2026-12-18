import * as XLSX from "xlsx";
import { MilitaryPersonnelRecord } from "@/infrastructure/database/repositories/MilitaryStoreManager";
import {
  HOUSING_STATUS_LABELS,
  RELATION_LABELS,
} from "@/core/domain/entities/ExtendedFamily";
import { HEIR_INTENT_DOC_DEFINITIONS } from "@/core/domain/entities/HeirIntentDocument";

function safeCell(val: unknown): string | number {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const s = String(val);
  // Prevent Excel formula injection
  if (/^[=+\-@]/.test(s)) return `'${s}`;
  return s;
}

const HEIR_REL_THAI: Record<string, string> = {
  SPOUSE_LEGAL: "คู่สมรสชอบด้วยกฎหมาย",
  SPOUSE_DE_FACTO: "คู่สมรสพฤตินัย",
  CHILD_LEGITIMATE: "บุตรโดยชอบด้วยกฎหมาย",
  CHILD_ADOPTED: "บุตรบุญธรรม",
  FATHER: "บิดา",
  MOTHER: "มารดา",
  OTHER_HEIR: "ทายาทอื่น",
};

function calcHouseholdIncome(p: MilitaryPersonnelRecord): number {
  const ext = p.extendedFamily;
  if (!ext) return 0;
  let total = 0;
  if (p.spouse && (p.spouse as any).isAlive !== false) {
    total += Number(ext.spouseExtra?.monthlyIncome || 0);
  }
  if (Array.isArray(ext.childrenExtra)) {
    for (const ce of ext.childrenExtra) {
      total += Number(ce?.monthlyIncome || 0);
    }
  }
  if (ext.father?.isAlive) total += Number(ext.father.monthlyIncome || 0);
  if (ext.mother?.isAlive) total += Number(ext.mother.monthlyIncome || 0);
  if (Array.isArray(ext.siblings)) {
    for (const s of ext.siblings) {
      if (s.isAlive) total += Number(s.monthlyIncome || 0);
    }
  }
  return total;
}

export function exportCommanderSummaryExcel(
  records: MilitaryPersonnelRecord[],
  filePrefix = "WeR-RTA_สรุปข้อมูลกำลังพล_นำเสนอผบช"
) {
  const wb = XLSX.utils.book_new();

  // ── Sheet 1: สรุปข้อมูลกำลังพล ──
  const personnelRows = records.map((p, idx) => {
    const ext = p.extendedFamily;
    const attachedCount = HEIR_INTENT_DOC_DEFINITIONS.filter((def) =>
      p.intentDocuments?.some((d) => d.intentDocType === def.type)
    ).length;
    const missingCount = HEIR_INTENT_DOC_DEFINITIONS.length - attachedCount;

    return {
      "ลำดับ": idx + 1,
      "เลขประจำตัวทหาร": safeCell(p.militaryId),
      "เลขบัตรประชาชน": safeCell(p.citizenId || "-"),
      "ยศ": safeCell(p.rankAbbr),
      "ชื่อ-นามสกุล": safeCell(`${p.firstName} ${p.lastName}`),
      "อายุ (ปี)": p.age || 0,
      "เบอร์โทรศัพท์": safeCell(p.phone || "-"),
      "ตำแหน่งปกติ": safeCell(p.abbreviatedPosition || "-"),
      "หน่วยปกติ": safeCell(p.normalUnit || "-"),
      "หน่วยสนาม (ศปก.ทบ.)": safeCell(p.fieldUnit || "-"),
      "ตำแหน่งสนาม": safeCell(p.fieldPosition || "-"),
      "คำสั่งปฏิบัติราชการสนาม": safeCell(p.fieldDutyOrderNo || "-"),
      "เงินเดือน (บาท)": Number(p.salary || 0),
      "ค่าตอบแทน/เงินเพิ่ม (บาท)": Number(p.compensationAmount || 0) + Number(p.additionalPay || 0),
      "คู่สมรส": safeCell(
        p.spouse
          ? [
              p.spouse.fullName,
              ...(ext?.additionalSpouses || []).map((s) => `${s.title || ""}${s.firstName} ${s.lastName}`.trim()),
            ].join(", ")
          : "ไม่มี"
      ),
      "จำนวนบุตร (คน)": p.children?.length || 0,
      "บิดา": safeCell(
        ext?.father
          ? `${ext.father.title}${ext.father.firstName} ${ext.father.lastName} (${ext.father.isAlive ? "มีชีวิต" : "เสียชีวิต"})`
          : "-"
      ),
      "มารดา": safeCell(
        ext?.mother
          ? `${ext.mother.title}${ext.mother.firstName} ${ext.mother.lastName} (${ext.mother.isAlive ? "มีชีวิต" : "เสียชีวิต"})`
          : "-"
      ),
      "จำนวนพี่น้อง (คน)": ext?.siblings?.length || 0,
      "รายได้รวมครัวเรือน (บาท/เดือน)": calcHouseholdIncome(p),
      "สถานภาพบ้านพัก": safeCell(
        ext?.housingStatus ? HOUSING_STATUS_LABELS[ext.housingStatus] : "-"
      ),
      "หมายเหตุสภาพบ้านพัก": safeCell(ext?.housingConditionNote || "-"),
      "ภาพถ่ายสภาพบ้านพัก (รูป)": ext?.housePhotos?.length || 0,
      "จำนวนทายาท (คน)": p.heirs?.length || 0,
      "หนังสือแสดงเจตนาแนบแล้ว": attachedCount,
      "หนังสือแสดงเจตนายังไม่แนบ": missingCount,
    };
  });

  const wsPersonnel = XLSX.utils.json_to_sheet(personnelRows);
  wsPersonnel["!cols"] = [
    { wch: 7 }, { wch: 15 }, { wch: 16 }, { wch: 10 }, { wch: 24 },
    { wch: 9 }, { wch: 14 }, { wch: 20 }, { wch: 22 }, { wch: 24 },
    { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 22 },
    { wch: 12 }, { wch: 28 }, { wch: 28 }, { wch: 12 }, { wch: 18 },
    { wch: 24 }, { wch: 28 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPersonnel, "สรุปข้อมูลกำลังพล");

  // ── Sheet 2: สาแหรกครอบครัว ──
  const familyRows: Record<string, string | number>[] = [];
  records.forEach((p) => {
    const pName = `${p.rankAbbr} ${p.firstName} ${p.lastName}`;
    const ext = p.extendedFamily;

    if (p.spouse) {
      const spAny = p.spouse as any;
      const extraSpouses = ext?.additionalSpouses || [];
      familyRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ความสัมพันธ์": extraSpouses.length > 0 ? "คู่สมรสคนที่ 1 (หลัก)" : "คู่สมรส",
        "ลำดับทายาท": "ทายาทพิเศษ",
        "ชื่อ-นามสกุล": safeCell(p.spouse.fullName),
        "สถานะ": spAny.isAlive === false ? "เสียชีวิต" : "มีชีวิต",
        "อายุ (ปี)": Number(spAny.age || 0) || "-",
        "การศึกษา": safeCell(ext?.spouseExtra?.educationLevel || spAny.educationLevel || "-"),
        "อาชีพ": safeCell(ext?.spouseExtra?.occupation || "-"),
        "รายได้/เดือน (บาท)": Number(ext?.spouseExtra?.monthlyIncome || 0),
        "เบอร์โทรศัพท์": safeCell(spAny.phone || "-"),
        "ที่อยู่": safeCell(spAny.address || "-"),
      });
      extraSpouses.forEach((sp, sIdx) => {
        familyRows.push({
          "เลขประจำตัวทหาร": safeCell(p.militaryId),
          "กำลังพล": safeCell(pName),
          "ความสัมพันธ์": `คู่สมรสคนที่ ${sIdx + 2} (ศาสนาอิสลาม)`,
          "ลำดับทายาท": "ทายาทพิเศษ",
          "ชื่อ-นามสกุล": safeCell(`${sp.title || ""}${sp.firstName} ${sp.lastName}`.trim()),
          "สถานะ": sp.isAlive === false ? "เสียชีวิต" : "มีชีวิต",
          "อายุ (ปี)": Number(sp.age || 0) || "-",
          "การศึกษา": safeCell(sp.educationLevel || "-"),
          "อาชีพ": safeCell(sp.occupation || "-"),
          "รายได้/เดือน (บาท)": Number(sp.monthlyIncome || 0),
          "เบอร์โทรศัพท์": safeCell(sp.phone || "-"),
          "ที่อยู่": safeCell(sp.address || "-"),
        });
      });
    }

    (p.children || []).forEach((c, cIdx) => {
      const cAny = c as any;
      const cExtra = ext?.childrenExtra?.[cIdx];
      familyRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ความสัมพันธ์": `บุตรคนที่ ${cIdx + 1}`,
        "ลำดับทายาท": "ลำดับที่ 1 (ผู้สืบสันดาน)",
        "ชื่อ-นามสกุล": safeCell(c.fullName),
        "สถานะ": cAny.isAlive === false ? "เสียชีวิต" : "มีชีวิต",
        "อายุ (ปี)": Number(c.age || 0) || "-",
        "การศึกษา": safeCell(c.educationLevel || "-"),
        "อาชีพ": safeCell(cExtra?.occupation || (c.isStudying ? "กำลังศึกษา" : "-")),
        "รายได้/เดือน (บาท)": Number(cExtra?.monthlyIncome || 0),
        "เบอร์โทรศัพท์": safeCell(cAny.phone || "-"),
        "ที่อยู่": safeCell(cExtra?.address || cAny.address || "-"),
      });
    });

    if (ext?.father) {
      const f = ext.father;
      familyRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ความสัมพันธ์": "บิดา",
        "ลำดับทายาท": "ลำดับที่ 2 (บิดามารดา)",
        "ชื่อ-นามสกุล": safeCell(`${f.title}${f.firstName} ${f.lastName}`.trim()),
        "สถานะ": f.isAlive ? "มีชีวิต" : "เสียชีวิต",
        "อายุ (ปี)": f.age ?? "-",
        "การศึกษา": safeCell(f.educationLevel || "-"),
        "อาชีพ": safeCell(f.occupation || "-"),
        "รายได้/เดือน (บาท)": Number(f.monthlyIncome || 0),
        "เบอร์โทรศัพท์": safeCell(f.phone || "-"),
        "ที่อยู่": safeCell(f.address || "-"),
      });
    }

    if (ext?.mother) {
      const m = ext.mother;
      familyRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ความสัมพันธ์": "มารดา",
        "ลำดับทายาท": "ลำดับที่ 2 (บิดามารดา)",
        "ชื่อ-นามสกุล": safeCell(`${m.title}${m.firstName} ${m.lastName}`.trim()),
        "สถานะ": m.isAlive ? "มีชีวิต" : "เสียชีวิต",
        "อายุ (ปี)": m.age ?? "-",
        "การศึกษา": safeCell(m.educationLevel || "-"),
        "อาชีพ": safeCell(m.occupation || "-"),
        "รายได้/เดือน (บาท)": Number(m.monthlyIncome || 0),
        "เบอร์โทรศัพท์": safeCell(m.phone || "-"),
        "ที่อยู่": safeCell(m.address || "-"),
      });
    }

    (ext?.siblings || []).forEach((s) => {
      familyRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ความสัมพันธ์": safeCell(RELATION_LABELS[s.relation]?.label || "พี่น้อง"),
        "ลำดับทายาท": "ลำดับที่ 3 (พี่น้อง)",
        "ชื่อ-นามสกุล": safeCell(`${s.title}${s.firstName} ${s.lastName}`.trim()),
        "สถานะ": s.isAlive ? "มีชีวิต" : "เสียชีวิต",
        "อายุ (ปี)": s.age ?? "-",
        "การศึกษา": safeCell(s.educationLevel || "-"),
        "อาชีพ": safeCell(s.occupation || "-"),
        "รายได้/เดือน (บาท)": Number(s.monthlyIncome || 0),
        "เบอร์โทรศัพท์": safeCell(s.phone || "-"),
        "ที่อยู่": safeCell(s.address || "-"),
      });
    });
  });

  const wsFamily = XLSX.utils.json_to_sheet(
    familyRows.length > 0
      ? familyRows
      : [{ "หมายเหตุ": "ยังไม่มีข้อมูลสมาชิกครอบครัว" }]
  );
  wsFamily["!cols"] = [
    { wch: 15 }, { wch: 24 }, { wch: 14 }, { wch: 22 }, { wch: 24 },
    { wch: 10 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 14 }, { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsFamily, "สาแหรกครอบครัว");

  // ── Sheet 3: ทายาทและสัดส่วน ──
  const heirRows: Record<string, string | number>[] = [];
  records.forEach((p) => {
    const pName = `${p.rankAbbr} ${p.firstName} ${p.lastName}`;
    (p.heirs || []).forEach((h, hIdx) => {
      heirRows.push({
        "เลขประจำตัวทหาร": safeCell(p.militaryId),
        "กำลังพล": safeCell(pName),
        "ลำดับทายาท": hIdx + 1,
        "ชื่อ-นามสกุล ทายาท": safeCell(h.fullName),
        "ความสัมพันธ์": safeCell(HEIR_REL_THAI[h.relationship] || h.relationship),
        "เลขบัตรประชาชน": safeCell(h.nationalId || "-"),
        "สัดส่วนรับเงิน (%)": Number(h.allocationPercentage || 0),
      });
    });
  });

  const wsHeirs = XLSX.utils.json_to_sheet(
    heirRows.length > 0 ? heirRows : [{ "หมายเหตุ": "ยังไม่มีข้อมูลทายาท" }]
  );
  wsHeirs["!cols"] = [
    { wch: 15 }, { wch: 24 }, { wch: 12 }, { wch: 26 }, { wch: 22 }, { wch: 16 }, { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsHeirs, "ทายาทและสัดส่วน");

  // ── Sheet 4: สถานะหนังสือแสดงเจตนา 7 ฉบับ ──
  const docRows = records.map((p, idx) => {
    const row: Record<string, string | number> = {
      "ลำดับ": idx + 1,
      "เลขประจำตัวทหาร": safeCell(p.militaryId),
      "กำลังพล": safeCell(`${p.rankAbbr} ${p.firstName} ${p.lastName}`),
      "สังกัด": safeCell(p.fieldUnit || p.normalUnit || "-"),
    };
    let attached = 0;
    for (const def of HEIR_INTENT_DOC_DEFINITIONS) {
      const hasDoc = p.intentDocuments?.some((d) => d.intentDocType === def.type);
      if (hasDoc) attached++;
      row[`${def.order}. ${def.shortTitle}`] = hasDoc ? "แนบแล้ว" : "ยังไม่แนบ";
    }
    row["แนบแล้ว (ฉบับ)"] = attached;
    row["ยังไม่แนบ (ฉบับ)"] = HEIR_INTENT_DOC_DEFINITIONS.length - attached;
    return row;
  });

  const wsDocs = XLSX.utils.json_to_sheet(docRows);
  wsDocs["!cols"] = [
    { wch: 7 }, { wch: 15 }, { wch: 24 }, { wch: 22 },
    { wch: 16 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 18 },
    { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDocs, "หนังสือแสดงเจตนา");

  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  XLSX.writeFile(wb, `${filePrefix}_${dateTag}.xlsx`);
}

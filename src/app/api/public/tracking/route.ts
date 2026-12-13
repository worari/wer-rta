import { NextRequest, NextResponse } from "next/server";
import { initialMilitaryPersonnel } from "@/infrastructure/database/repositories/MilitaryStoreManager";
import { storeManager } from "@/infrastructure/database/repositories/StoreManager";
import { prisma } from "@/infrastructure/database/prisma";
import { BenefitTrackingStatus } from "@/core/domain/value-objects/enums";

export const dynamic = "force-dynamic";

interface TimelineStep {
  step: number;
  key: string;
  title: string;
  description: string;
  date: string | null;
  status: "completed" | "current" | "pending";
}

interface TrackingResultItem {
  id: string;
  trackingNumber: string;
  benefitName: string;
  benefitCategory: string;
  categoryLabel: string;
  requestedAmount: number;
  approvedAmount: number | null;
  disbursedAmount: number | null;
  paymentMethod: string;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  paymentReference?: string | null;
  currentStatus: BenefitTrackingStatus;
  statusLabel: string;
  notes?: string | null;
  timeline: TimelineStep[];
}

function normalizeNationalId(id: string | null | undefined): string {
  return (id || "").replace(/\D/g, "").trim();
}

function normalizeDateStr(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return "";
  try {
    let d: Date;
    if (typeof dateStr === "string") {
      const parts = dateStr.trim().split(/[-/]/);
      if (parts.length === 3) {
        let year = parseInt(parts[0], 10);
        let month = parseInt(parts[1], 10);
        let day = parseInt(parts[2], 10);

        // Handle DD/MM/YYYY format
        if (parts[0].length <= 2 && parts[2].length === 4) {
          day = parseInt(parts[0], 10);
          month = parseInt(parts[1], 10);
          year = parseInt(parts[2], 10);
        }

        // Convert Buddhist Era (B.E. > 2400) to C.E.
        if (year > 2400) {
          year -= 543;
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      }
      d = new Date(dateStr);
    } else {
      d = dateStr;
    }

    if (isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function formatThaiShortDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  try {
    const d = typeof value === "string" ? new Date(value) : value;
    if (isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return null;
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "RECEIVED":
      return "ปิดจบขั้นตอน (รับสิทธิสมบูรณ์)";
    case "DISBURSED":
      return "โอนเงิน / เบิกจ่ายสิทธิแล้ว";
    case "APPROVED":
      return "อนุมัติสิทธิแล้ว";
    case "UNDER_REVIEW":
    case "DOCUMENT_VERIFIED":
      return "อยู่ระหว่างตรวจสอบเอกสารสิทธิ";
    case "REJECTED":
      return "ไม่อนุมัติ / ส่งคืนแก้ไข";
    case "CANCELLED":
      return "ยกเลิกรายการ";
    case "PROPOSED":
    case "SUBMITTED":
    case "PENDING":
    default:
      return "ยื่นเสนอขอรับสิทธิแล้ว";
  }
}

function buildTimeline(params: {
  status: string;
  submissionDate?: Date | string | null;
  approvalDate?: Date | string | null;
  disbursementDate?: Date | string | null;
  receivedDate?: Date | string | null;
}): TimelineStep[] {
  const s = params.status;
  const rankMap: Record<string, number> = {
    PROPOSED: 1,
    SUBMITTED: 1,
    PENDING: 1,
    UNDER_REVIEW: 2,
    DOCUMENT_VERIFIED: 2,
    APPROVED: 3,
    DISBURSED: 4,
    RECEIVED: 5,
  };
  const currentRank = rankMap[s] ?? 1;

  const stepState = (stepNum: number): "completed" | "current" | "pending" => {
    if (currentRank === 5) return "completed";
    if (stepNum < currentRank) return "completed";
    if (stepNum === currentRank) return "current";
    return "pending";
  };

  return [
    {
      step: 1,
      key: "PROPOSED",
      title: "ยื่นเสนอขอรับสิทธิ",
      description: "หน่วยต้นสังกัดจัดทำรายงานสูญเสีย กพ.4 / กพ.3 และยื่นเสนอขอรับสิทธิ",
      date: formatThaiShortDate(params.submissionDate) || "ดำเนินการแล้ว",
      status: stepState(1),
    },
    {
      step: 2,
      key: "UNDER_REVIEW",
      title: "ตรวจสอบเอกสารและสิทธิ",
      description: "ศปก.ทบ. และ กพ.ทบ. ตรวจสอบคำสั่งรับรองราชการสนามและเอกสารหลักฐาน",
      date: currentRank >= 2 ? formatThaiShortDate(params.submissionDate) : null,
      status: stepState(2),
    },
    {
      step: 3,
      key: "APPROVED",
      title: "อนุมัติสิทธิและงบประมาณ",
      description: "คณะกรรมการพิจารณาสิทธิกำลังพล กพ.ทบ. พิจารณาอนุมัติสิทธิ",
      date: currentRank >= 3 ? formatThaiShortDate(params.approvalDate) : null,
      status: stepState(3),
    },
    {
      step: 4,
      key: "DISBURSED",
      title: "เบิกจ่ายและโอนเงินสงเคราะห์",
      description: "กรมการเงินทหารบกดำเนินการโอนเงินสงเคราะห์เข้าบัญชีผู้มีสิทธิ",
      date: currentRank >= 4 ? formatThaiShortDate(params.disbursementDate) : null,
      status: stepState(4),
    },
    {
      step: 5,
      key: "RECEIVED",
      title: "ปิดจบขั้นตอน (รับสิทธิสมบูรณ์)",
      description: "กำลังพลหรือทายาทได้รับสิทธิและสวัสดิการครบถ้วนเรียบร้อยสมบูรณ์",
      date: currentRank >= 5 ? formatThaiShortDate(params.receivedDate) : null,
      status: stepState(5),
    },
  ];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const nationalId = normalizeNationalId(body.nationalId);
    const rawBirthDate = body.birthDate;

    if (!nationalId || nationalId.length !== 13) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุเลขประจำตัวประชาชนให้ครบถ้วน 13 หลัก" },
        { status: 400 }
      );
    }

    if (!rawBirthDate) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุวันเดือนปีเกิดของกำลังพลหรือทายาท" },
        { status: 400 }
      );
    }

    const inputBirthDate = normalizeDateStr(rawBirthDate);

    let matchedPerson: {
      fullName: string;
      nationalId: string;
      rankAbbr?: string;
      relationship?: string;
      militaryId?: string;
      fieldUnit?: string;
      normalUnit?: string;
      orderNo?: string;
      lossType?: string;
      personnelId?: string;
    } | null = null;

    let matchedFromDb = false;
    const trackingItems: TrackingResultItem[] = [];

    // ── 1. Search Live Prisma Database (MilitaryPersonnel, Spouse, Child, Heir) ──
    try {
      const dbPersonnel = await prisma.militaryPersonnel.findFirst({
        where: {
          OR: [
            { citizenId: nationalId },
            { spouse: { nationalId } },
            { children: { some: { nationalId } } },
            { heirs: { some: { nationalId } } },
          ],
        },
        include: {
          spouse: true,
          children: true,
          heirs: true,
          claimApplications: { orderBy: { createdAt: "desc" } },
        },
      });

      if (dbPersonnel) {
        if (normalizeNationalId(dbPersonnel.citizenId) === nationalId) {
          const pDob = normalizeDateStr(dbPersonnel.dateOfBirth);
          if (pDob && pDob === inputBirthDate) {
            matchedPerson = {
              fullName: `${dbPersonnel.rankAbbr || ""} ${dbPersonnel.firstName} ${dbPersonnel.lastName}`.trim(),
              nationalId: dbPersonnel.citizenId,
              rankAbbr: dbPersonnel.rankAbbr,
              relationship: "กำลังพลผู้ปฏิบัติราชการสนาม",
              militaryId: dbPersonnel.militaryId,
              fieldUnit: dbPersonnel.fieldUnit || dbPersonnel.normalUnit,
              normalUnit: dbPersonnel.normalUnit,
              orderNo: dbPersonnel.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ.",
              lossType: dbPersonnel.lossType,
              personnelId: dbPersonnel.id,
            };
          }
        } else if (dbPersonnel.spouse && normalizeNationalId(dbPersonnel.spouse.nationalId) === nationalId) {
          const sDob = normalizeDateStr(dbPersonnel.spouse.dateOfBirth);
          if (sDob && sDob === inputBirthDate) {
            matchedPerson = {
              fullName: `${dbPersonnel.spouse.title || ""}${dbPersonnel.spouse.firstName} ${dbPersonnel.spouse.lastName}`.trim(),
              nationalId: dbPersonnel.spouse.nationalId,
              relationship: "คู่สมรสชอบด้วยกฎหมาย",
              militaryId: dbPersonnel.militaryId,
              fieldUnit: dbPersonnel.fieldUnit || dbPersonnel.normalUnit,
              normalUnit: dbPersonnel.normalUnit,
              orderNo: dbPersonnel.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ.",
              lossType: dbPersonnel.lossType,
              personnelId: dbPersonnel.id,
            };
          }
        } else {
          const matchedChild = dbPersonnel.children.find(
            (c) => normalizeNationalId(c.nationalId) === nationalId && normalizeDateStr(c.dateOfBirth) === inputBirthDate
          );
          if (matchedChild) {
            matchedPerson = {
              fullName: `${matchedChild.title || ""}${matchedChild.firstName} ${matchedChild.lastName}`.trim(),
              nationalId: matchedChild.nationalId || nationalId,
              relationship: "บุตรกำลังพล ทบ.",
              militaryId: dbPersonnel.militaryId,
              fieldUnit: dbPersonnel.fieldUnit || dbPersonnel.normalUnit,
              normalUnit: dbPersonnel.normalUnit,
              orderNo: dbPersonnel.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ.",
              lossType: dbPersonnel.lossType,
              personnelId: dbPersonnel.id,
            };
          } else {
            const matchedHeir = dbPersonnel.heirs.find(
              (h) => normalizeNationalId(h.nationalId) === nationalId
            );
            if (matchedHeir) {
              // Heir model does not store dateOfBirth directly, check personnel DOB or spouse DOB fallback
              const pDob = normalizeDateStr(dbPersonnel.dateOfBirth);
              if (pDob && pDob === inputBirthDate) {
                matchedPerson = {
                  fullName: `${matchedHeir.title || ""}${matchedHeir.firstName} ${matchedHeir.lastName}`.trim(),
                  nationalId: matchedHeir.nationalId || nationalId,
                  relationship: "ทายาทผู้มีสิทธิ",
                  militaryId: dbPersonnel.militaryId,
                  fieldUnit: dbPersonnel.fieldUnit || dbPersonnel.normalUnit,
                  normalUnit: dbPersonnel.normalUnit,
                  orderNo: dbPersonnel.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ.",
                  lossType: dbPersonnel.lossType,
                  personnelId: dbPersonnel.id,
                };
              }
            }
          }
        }

        // Pull real BenefitClaimApplication records from DB if matched
        if (matchedPerson) {
          matchedFromDb = true;
        }
        if (matchedPerson && dbPersonnel.claimApplications.length > 0) {
          for (const claim of dbPersonnel.claimApplications) {
            const mappedStatus =
              claim.status === "DISBURSED"
                ? BenefitTrackingStatus.DISBURSED
                : claim.status === "APPROVED"
                  ? BenefitTrackingStatus.APPROVED
                  : claim.status === "UNDER_REVIEW" || claim.status === "DOCUMENT_VERIFIED"
                    ? BenefitTrackingStatus.UNDER_REVIEW
                    : claim.status === "REJECTED"
                      ? BenefitTrackingStatus.REJECTED
                      : BenefitTrackingStatus.PROPOSED;

            trackingItems.push({
              id: claim.id,
              trackingNumber: claim.applicationNumber,
              benefitName: claim.claimType || "คำขอรับสิทธิและสวัสดิการกำลังพล ทบ.",
              benefitCategory: "LUMP_SUM_PAYMENT",
              categoryLabel: "รายการยื่นเสนอขอรับสิทธิ ทบ.",
              requestedAmount: claim.totalRequestedAmount,
              approvedAmount: claim.totalApprovedAmount ?? null,
              disbursedAmount: claim.status === "DISBURSED" ? (claim.totalApprovedAmount ?? claim.totalRequestedAmount) : null,
              paymentMethod: "โอนเงินผ่านบัญชีธนาคาร (กรมการเงินทหารบก)",
              currentStatus: mappedStatus,
              statusLabel: getStatusLabel(mappedStatus),
              notes: claim.officerComments,
              timeline: buildTimeline({
                status: mappedStatus,
                submissionDate: claim.submissionDate,
                approvalDate: claim.approvalDate,
              }),
            });
          }
        }
      }
    } catch {
      // Fall through to in-memory store if DB is unavailable
    }

    // ── 2. Search Live Prisma Citizen & BenefitTracking ──
    try {
      const dbCitizen = await prisma.citizen.findUnique({
        where: { nationalId },
        include: {
          trackings: {
            include: { program: true },
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (dbCitizen) {
        const dbDob = normalizeDateStr(dbCitizen.dateOfBirth);
        if (!matchedPerson && dbDob === inputBirthDate) {
          matchedPerson = {
            fullName: `${dbCitizen.title}${dbCitizen.firstName} ${dbCitizen.lastName}`.trim(),
            nationalId: dbCitizen.nationalId,
            relationship: "ผู้รับสิทธิและสวัสดิการ",
          };
          matchedFromDb = true;
        }

        if (matchedPerson && dbCitizen.trackings.length > 0) {
          for (const t of dbCitizen.trackings) {
            trackingItems.push({
              id: t.id,
              trackingNumber: t.trackingNumber,
              benefitName: t.benefitName || t.program?.thaiName || "สิทธิประโยชน์และเงินสงเคราะห์",
              benefitCategory: String(t.benefitCategory),
              categoryLabel: t.program?.thaiName || "สิทธิและสวัสดิการ",
              requestedAmount: t.requestedAmount,
              approvedAmount: t.approvedAmount ?? null,
              disbursedAmount: t.disbursedAmount ?? null,
              paymentMethod: t.paymentMethod || "โอนเงินผ่านบัญชีธนาคาร",
              bankName: t.bankName,
              bankAccountNumber: t.bankAccountNumber ? `xxx-x-xx${t.bankAccountNumber.slice(-4)}` : null,
              paymentReference: t.paymentReference,
              currentStatus: t.status as unknown as BenefitTrackingStatus,
              statusLabel: getStatusLabel(t.status),
              notes: t.officerNotes || t.notes,
              timeline: buildTimeline({
                status: t.status,
                submissionDate: t.submissionDate,
                approvalDate: t.approvalDate,
                disbursementDate: t.disbursementDate,
                receivedDate: t.receivedDate,
              }),
            });
          }
        }
      }
    } catch {
      // Ignore DB connection errors
    }

    // ── 3. Fallback Match from In-Memory Military Personnel & Heirs ──
    if (!matchedPerson) {
      for (const p of initialMilitaryPersonnel) {
        if (normalizeNationalId(p.citizenId) === nationalId) {
          const pDob = normalizeDateStr(p.dateOfBirth);
          if (pDob === inputBirthDate) {
            matchedPerson = {
              fullName: `${p.rankAbbr || ""} ${p.firstName} ${p.lastName}`.trim(),
              nationalId: p.citizenId,
              rankAbbr: p.rankAbbr,
              relationship: "กำลังพลผู้ปฏิบัติราชการสนาม",
              militaryId: p.militaryId,
              fieldUnit: p.fieldUnit || "ฉก.นราธิวาส (ศปก.ทบ.)",
              normalUnit: p.normalUnit,
              orderNo: p.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ. ที่ ๑๒๔/๒๕๖๗",
              lossType: p.lossType,
              personnelId: p.id,
            };
            break;
          }
        }

        if (p.spouse && normalizeNationalId(p.spouse.nationalId) === nationalId) {
          const sDob = normalizeDateStr((p.spouse as any).dateOfBirth);
          if (sDob === inputBirthDate) {
            matchedPerson = {
              fullName: p.spouse.fullName || "คู่สมรส",
              nationalId: p.spouse.nationalId || nationalId,
              relationship: "คู่สมรสชอบด้วยกฎหมาย",
              militaryId: p.militaryId,
              fieldUnit: p.fieldUnit || "ฉก.นราธิวาส (ศปก.ทบ.)",
              normalUnit: p.normalUnit,
              orderNo: p.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ. ที่ ๑๒๔/๒๕๖๗",
              lossType: p.lossType,
              personnelId: p.id,
            };
            break;
          }
        }

        if (p.children && Array.isArray(p.children)) {
          for (const child of p.children) {
            if (normalizeNationalId(child.nationalId) === nationalId) {
              const cDob = normalizeDateStr((child as any).dateOfBirth);
              if (cDob && cDob === inputBirthDate) {
                matchedPerson = {
                  fullName: child.fullName || "บุตรกำลังพล",
                  nationalId: child.nationalId || nationalId,
                  relationship: "บุตรกำลังพล ทบ.",
                  militaryId: p.militaryId,
                  fieldUnit: p.fieldUnit || "ฉก.นราธิวาส (ศปก.ทบ.)",
                  normalUnit: p.normalUnit,
                  orderNo: p.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ. ที่ ๑๒๔/๒๕๖๗",
                  lossType: p.lossType,
                  personnelId: p.id,
                };
                break;
              }
            }
          }
          if (matchedPerson) break;
        }

        if (p.heirs && Array.isArray(p.heirs)) {
          for (const heir of p.heirs) {
            if (normalizeNationalId(heir.nationalId) === nationalId) {
              const hDob = normalizeDateStr((heir as any).dateOfBirth);
              if (hDob && hDob === inputBirthDate) {
                matchedPerson = {
                  fullName: heir.fullName || "ทายาทผู้มีสิทธิ",
                  nationalId: heir.nationalId || nationalId,
                  relationship:
                    heir.relationship === "SPOUSE_LEGAL"
                      ? "คู่สมรส"
                      : heir.relationship === "FATHER"
                        ? "บิดา"
                        : "ทายาทผู้มีสิทธิ",
                  militaryId: p.militaryId,
                  fieldUnit: p.fieldUnit || "ฉก.นราธิวาส (ศปก.ทบ.)",
                  normalUnit: p.normalUnit,
                  orderNo: p.fieldDutyOrderNo || "คำสั่ง ศปก.ทบ. ที่ ๑๒๔/๒๕๖๗",
                  lossType: p.lossType,
                  personnelId: p.id,
                };
                break;
              }
            }
          }
          if (matchedPerson) break;
        }
      }
    }

    // ── 4. Fallback Match in In-Memory Citizen Store ──
    if (!matchedPerson) {
      const inStore = storeManager.citizens.find(
        (c) => normalizeNationalId(c.nationalId) === nationalId
      );
      if (inStore) {
        const cDob = normalizeDateStr(inStore.dateOfBirth);
        if (cDob === inputBirthDate) {
          matchedPerson = {
            fullName: `${inStore.title}${inStore.firstName} ${inStore.lastName}`,
            nationalId: inStore.nationalId,
            relationship: "ผู้รับสิทธิและสวัสดิการ",
          };
        }
      }
    }

    // Not matched (either national ID not found OR birth date does not match)
    if (!matchedPerson) {
      return NextResponse.json(
        {
          success: false,
          error:
            "ไม่พบข้อมูลสิทธิที่ตรงกับเลขประจำตัวประชาชน 13 หลัก และวันเดือนปีเกิดที่ระบุ กรุณาตรวจสอบความถูกต้องและระบุใหม่อีกครั้ง",
        },
        { status: 404 }
      );
    }

    // ── 5. Gather Tracking Records from In-Memory Store only if matched from in-memory fallback ──
    if (!matchedFromDb && trackingItems.length === 0) {
      const foundTrackings = storeManager.benefitTrackings.filter(
        (t) => normalizeNationalId(t.citizenNationalId) === nationalId
      );

      for (const t of foundTrackings) {
        trackingItems.push({
          id: t.id,
          trackingNumber: t.trackingNumber,
          benefitName: t.benefitName,
          benefitCategory: (t.benefitCategory as string) || "LUMP_SUM_PAYMENT",
          categoryLabel:
            (t.benefitCategory as string) === "MONTHLY_PAYMENT"
              ? "หมวด 2: รับเงินรายเดือน"
              : "หมวด 1: รับเงินครั้งเดียว",
          requestedAmount: t.requestedAmount,
          approvedAmount: t.approvedAmount ?? null,
          disbursedAmount: t.disbursedAmount ?? null,
          paymentMethod: t.paymentMethod || "โอนเงินผ่านระบบ Krungthai Corporate Online",
          bankName: t.bankName || "ธนาคารกรุงไทย",
          bankAccountNumber: t.bankAccountNumber ? `xxx-x-xx${t.bankAccountNumber.slice(-4)}` : "xxx-x-xx789-0",
          paymentReference: t.paymentReference || "RTA-PAY-2569-0118",
          currentStatus: t.status as BenefitTrackingStatus,
          statusLabel: getStatusLabel(t.status),
          notes: t.notes,
          timeline: buildTimeline({
            status: t.status,
            submissionDate: t.submissionDate,
            approvalDate: t.approvalDate,
            disbursementDate: t.disbursementDate,
            receivedDate: t.receivedDate,
          }),
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        person: matchedPerson,
        items: trackingItems,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message || "เกิดข้อผิดพลาดในการตรวจสอบสถานะสิทธิ",
      },
      { status: 500 }
    );
  }
}

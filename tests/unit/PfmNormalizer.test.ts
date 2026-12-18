import { describe, it, expect } from "vitest";
import {
  normalizePfmDateToIso,
  normalizePfmUnitPersonnel,
  normalizePfmNationalIdResponse,
  dedupePfmResults,
  searchPfmIndex,
} from "@/core/use-cases/pfm/pfm-normalizer";

describe("PFM API Normalizer, Deduplication & Fast Search", () => {
  it("normalizes CE, BE, ISO timestamp, and DD/MM/YYYY dates to YYYY-MM-DD", () => {
    expect(normalizePfmDateToIso("2026-10-01")).toBe("2026-10-01");
    expect(normalizePfmDateToIso("2026-10-01T00:00:00.000Z")).toBe("2026-10-01");
    expect(normalizePfmDateToIso("2569-10-01")).toBe("2026-10-01");
    expect(normalizePfmDateToIso("01/10/2569")).toBe("2026-10-01");
    expect(normalizePfmDateToIso("")).toBeUndefined();
  });

  it("generates unique recordKey even when personnelId duplicates across transactions", () => {
    const a = normalizePfmUnitPersonnel(
      {
        transactionId: "tx-1",
        personnelId: "9b99edef-0a8c-49c6-b8b7-4cc11f90798c",
        firstName: "อิสรภาพ",
        lastName: "แตงอยู่",
        rank: "จ.ส.อ.",
        fieldPosition: "เสมียนกระสุน",
        assignedAt: "2026-09-01",
      },
      { id: "u1", name: "3 บก.พัน.ป.", groupName: "สยส." },
      0
    );

    const b = normalizePfmUnitPersonnel(
      {
        transactionId: "tx-2",
        personnelId: "9b99edef-0a8c-49c6-b8b7-4cc11f90798c",
        firstName: "อิสรภาพ",
        lastName: "แตงอยู่",
        rank: "จ.ส.อ.",
        fieldPosition: "นายสิบติดต่อ",
        assignedAt: "2026-10-01",
      },
      { id: "u2", name: "27 ชุด ผตน.", groupName: "สยส." },
      1
    );

    expect(a.recordKey).not.toBe(b.recordKey);
    expect(a.recordKey).toBe("tx-tx-1");
    expect(b.recordKey).toBe("tx-tx-2");

    // Collapsing by personnelId picks the newest assignment and eliminates React duplicate keys
    const deduped = dedupePfmResults([a, b], true);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].fieldPosition).toBe("นายสิบติดต่อ");
    expect(deduped[0].recordKey).toBe("tx-tx-2");
  });

  it("searches indexed PFM records quickly and returns deduplicated public items", () => {
    const records = [
      normalizePfmUnitPersonnel(
        {
          transactionId: "tx-10",
          personnelId: "pid-1",
          fullName: "ประกาศิต ทุมมา",
          rank: "ส.อ.",
          fieldPosition: "พลวิทยุ",
          assignedAt: "2026-08-01",
        },
        { id: "u1", name: "หน่วย ก", groupName: "กกล.สุรนารี" },
        0
      ),
      normalizePfmUnitPersonnel(
        {
          transactionId: "tx-11",
          personnelId: "pid-1",
          fullName: "ประกาศิต ทุมมา",
          rank: "ส.อ.",
          fieldPosition: "พลวิทยุโทรศัพท์",
          assignedAt: "2026-10-01",
        },
        { id: "u2", name: "หน่วย ข", groupName: "กกล.สุรนารี" },
        1
      ),
      normalizePfmUnitPersonnel(
        {
          transactionId: "tx-12",
          personnelId: "pid-2",
          fullName: "สมชาย ใจดี",
          rank: "ร.อ.",
          fieldPosition: "ผบ.ร้อย",
          assignedAt: "2026-10-01",
        },
        { id: "u2", name: "หน่วย ข", groupName: "กกล.สุรนารี" },
        2
      ),
    ];

    const res = searchPfmIndex(records, { firstName: "ประกาศิต" });
    expect(res.total).toBe(1);
    expect(res.items[0].fieldPosition).toBe("พลวิทยุโทรศัพท์");
    expect((res.items[0] as any)._fn).toBeUndefined();
  });

  it("normalizes nested national-id responses cleanly", () => {
    const normalized = normalizePfmNationalIdResponse(
      {
        personnel: {
          personnelId: "pid-99",
          firstName: "สมศักดิ์",
          lastName: "รักชาติ",
          rank: "พ.ต.",
          dateOfBirth: "1985-05-12T00:00:00.000Z",
        },
        assignments: [
          {
            transactionId: "tx-99",
            fieldPosition: "ผบ.ร้อย.ร.",
            orderName: "คำสั่ง ศปก.ทบ.",
            orderNo: "12/2569",
            orderDate: "2569-10-01",
            unit: { id: "u9", name: "ฉก.นราธิวาส", groupName: "พล.ร.15" },
          },
        ],
      },
      "1100100123456"
    );

    expect(normalized.citizenId).toBe("1100100123456");
    expect(normalized.firstName).toBe("สมศักดิ์");
    expect(normalized.fieldUnit).toBe("ฉก.นราธิวาส");
    expect(normalized.normalUnit).toBe("พล.ร.15");
    expect(normalized.orderDate).toBe("2026-10-01");
    expect(normalized.dateOfBirth).toBe("1985-05-12");
    expect(normalized.recordKey).toBe("tx-tx-99");
  });
});


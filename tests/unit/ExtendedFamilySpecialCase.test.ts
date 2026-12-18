import { describe, it, expect } from "vitest";
import {
  MAX_HOUSE_PHOTOS,
  MAX_ISLAMIC_SPOUSES,
  distributeSpouseAllocations,
  parseExtendedFamilyJson,
} from "@/core/domain/entities/ExtendedFamily";

describe("ExtendedFamily Special Cases (Islamic Multi-Spouse & 4 House Photos)", () => {
  it("supports up to 4 house photos when parsing familyRecordsJson", () => {
    expect(MAX_HOUSE_PHOTOS).toBe(4);
    const json = JSON.stringify({
      housingStatus: "OWNED",
      housePhotos: [
        { id: "p1", url: "data:image/jpeg;base64,a", caption: "1", uploadedAt: "2026-01-01" },
        { id: "p2", url: "data:image/jpeg;base64,b", caption: "2", uploadedAt: "2026-01-01" },
        { id: "p3", url: "data:image/jpeg;base64,c", caption: "3", uploadedAt: "2026-01-01" },
        { id: "p4", url: "data:image/jpeg;base64,d", caption: "4", uploadedAt: "2026-01-01" },
        { id: "p5", url: "data:image/jpeg;base64,e", caption: "5", uploadedAt: "2026-01-01" },
      ],
    });

    const parsed = parseExtendedFamilyJson(json);
    expect(parsed.housePhotos).toHaveLength(4);
    expect(parsed.housePhotos.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("parses Islamic multi-spouse records and caps additional spouses at MAX_ISLAMIC_SPOUSES - 1", () => {
    expect(MAX_ISLAMIC_SPOUSES).toBe(4);
    const json = JSON.stringify({
      isIslamicPolygamyCase: true,
      additionalSpouses: [
        { id: "s2", spouseOrder: 2, title: "นาง", firstName: "อาอีชะห์", lastName: "มะแซ", nationalId: "", isAlive: true, isLegallyMarried: true, allocationPercentage: 16.67 },
        { id: "s3", spouseOrder: 3, title: "นาง", firstName: "ฟาติมะห์", lastName: "มะแซ", nationalId: "", isAlive: true, isLegallyMarried: true, allocationPercentage: 16.66 },
        { id: "s4", spouseOrder: 4, title: "นาง", firstName: "ซัยนับ", lastName: "มะแซ", nationalId: "", isAlive: true, isLegallyMarried: true, allocationPercentage: 0 },
        { id: "s5", spouseOrder: 5, title: "นาง", firstName: "เกินจำนวน", lastName: "ทดสอบ", nationalId: "", isAlive: true, isLegallyMarried: true, allocationPercentage: 0 },
      ],
    });

    const parsed = parseExtendedFamilyJson(json);
    expect(parsed.isIslamicPolygamyCase).toBe(true);
    expect(parsed.additionalSpouses).toHaveLength(3);
    expect(parsed.additionalSpouses?.[0].firstName).toBe("อาอีชะห์");
  });

  it("distributes 50% spouse allocation cleanly across 1 to 4 spouses summing to exactly 50.00%", () => {
    expect(distributeSpouseAllocations(1)).toEqual([50]);
    expect(distributeSpouseAllocations(2)).toEqual([25, 25]);
    expect(distributeSpouseAllocations(3)).toEqual([16.67, 16.67, 16.66]);
    expect(distributeSpouseAllocations(4)).toEqual([12.5, 12.5, 12.5, 12.5]);

    for (const count of [1, 2, 3, 4]) {
      const shares = distributeSpouseAllocations(count, 50);
      const sum = Number(shares.reduce((a, b) => a + b, 0).toFixed(2));
      expect(sum).toBe(50);
    }
  });
});


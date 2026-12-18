/**
 * API Route: /api/pfm-search
 *
 * High-speed Server Proxy for PFM API (https://pfm.rta.mi.th)
 * - Uses PFM_API_KEY & PFM_BASE_URL from environment
 * - Persistent globalThis cache (survives dev HMR reloads)
 * - Sliding-window concurrency worker pool (45 concurrent workers)
 * - Automatic non-blocking background index warm-up on `mode=units`
 * - Deduplicates repeated personnelId entries & attaches guaranteed unique `recordKey`
 * - Supports 3 official PFM External API endpoints:
 *   1. GET /api/v1/external/units?limit=1000
 *   2. GET /api/v1/external/units/{id}
 *   3. GET /api/v1/external/personnel/national-id/{nationalId}
 */

import { NextRequest, NextResponse } from "next/server";
import https from "https";
import { getAuthenticatedUser } from "@/infrastructure/auth/rbac-guard";
import {
  dedupePfmResults,
  normalizePfmNationalIdResponse,
  normalizePfmUnitPersonnel,
  searchPfmIndex,
  type PfmNormalizedPersonnel,
} from "@/core/use-cases/pfm/pfm-normalizer";

export const dynamic = "force-dynamic";

const UNIT_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const MAX_UNIT_DETAILS_CACHE = 800;
const CACHE_TTL_UNITS_MS = 15 * 60 * 1000; // 15 minutes
const CACHE_TTL_UNIT_MS = 20 * 60 * 1000; // 20 minutes
const GLOBAL_INDEX_TTL_MS = 30 * 60 * 1000; // 30 minutes
const INDEX_WORKER_CONCURRENCY = 45;

function getPfmBaseUrl(): string {
  return (process.env.PFM_BASE_URL ?? "https://pfm.rta.mi.th").trim().replace(/\/$/, "");
}

function getPfmApiKey(): string | null {
  const key = process.env.PFM_API_KEY?.trim();
  return key ? key : null;
}

// ── Persistent Global Cache (survives Next.js dev HMR reloads) ───────────────
interface PfmGlobalCacheState {
  cachedUnits: { timestamp: number; data: any[] } | null;
  unitDetailsCache: Map<string, { timestamp: number; data: any }>;
  personnelIndex: PfmNormalizedPersonnel[];
  indexTimestamp: number;
  indexReady: boolean;
  indexedUnits: number;
  totalUnitsToIndex: number;
  loadingPromise: Promise<PfmNormalizedPersonnel[]> | null;
  keepAliveAgent: https.Agent;
}

const globalForPfm = globalThis as unknown as {
  __werRtaPfmCache?: PfmGlobalCacheState;
};

function getCache(): PfmGlobalCacheState {
  if (!globalForPfm.__werRtaPfmCache) {
    globalForPfm.__werRtaPfmCache = {
      cachedUnits: null,
      unitDetailsCache: new Map(),
      personnelIndex: [],
      indexTimestamp: 0,
      indexReady: false,
      indexedUnits: 0,
      totalUnitsToIndex: 0,
      loadingPromise: null,
      keepAliveAgent: new https.Agent({
        keepAlive: true,
        maxSockets: 64,
        keepAliveMsecs: 15000,
      }),
    };
  }
  return globalForPfm.__werRtaPfmCache;
}

function setUnitDetailsCache(unitId: string, data: any, now: number) {
  const cache = getCache().unitDetailsCache;
  if (!cache.has(unitId) && cache.size >= MAX_UNIT_DETAILS_CACHE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(unitId, { timestamp: now, data });
}

/**
 * Robust fetch helper to connect to PFM API
 * 1. Standard HTTPS fetch to PFM_BASE_URL (https://pfm.rta.mi.th)
 * 2. Fallback to direct RTA gateway IP (103.146.204.39) with TLS SNI
 */
async function fetchFromPfm(endpointPath: string, timeoutMs = 7000): Promise<any> {
  const apiKey = getPfmApiKey();
  if (!apiKey) {
    throw new Error("PFM_API_KEY is not configured");
  }

  const baseUrl = getPfmBaseUrl();
  const pfmHeaders = {
    "x-api-key": apiKey,
    Accept: "application/json",
    "User-Agent": "wer-rta-benefit-system/2.0",
  };

  try {
    const res = await fetch(`${baseUrl}${endpointPath}`, {
      headers: pfmHeaders,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      return await res.json();
    }

    if (res.status === 404) {
      return { success: false, notFound: true, status: 404 };
    }

    const errJson = await res.json().catch(() => ({}));
    return {
      success: false,
      error: errJson.error?.message || `PFM API status ${res.status}`,
      status: res.status,
    };
  } catch (err: any) {
    console.warn(
      `[pfm-search] Standard fetch failed (${err?.message}), attempting direct gateway...`
    );
  }

  // Fallback attempt: direct gateway IP with keep-alive agent + TLS SNI
  const agent = getCache().keepAliveAgent;
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "103.146.204.39",
        port: 443,
        path: endpointPath,
        method: "GET",
        agent,
        headers: {
          Host: "pfm.rta.mi.th",
          "x-api-key": apiKey,
          Accept: "application/json",
          "User-Agent": "wer-rta-benefit-system/2.0",
        },
        rejectUnauthorized: false,
        servername: "pfm.rta.mi.th",
        timeout: timeoutMs + 2000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            if (res.statusCode === 404) {
              resolve({ success: false, notFound: true, status: 404 });
              return;
            }
            resolve(JSON.parse(data));
          } catch {
            reject(new Error("Invalid JSON from PFM API"));
          }
        });
      }
    );

    req.on("error", (e) => reject(e));
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("PFM API request timeout"));
    });
    req.end();
  });
}

async function fetchUnitsList(): Promise<{ items: any[]; cached: boolean }> {
  const cache = getCache();
  const now = Date.now();
  if (cache.cachedUnits && now - cache.cachedUnits.timestamp < CACHE_TTL_UNITS_MS) {
    return { items: cache.cachedUnits.data, cached: true };
  }

  const json = await fetchFromPfm("/api/v1/external/units?limit=1000", 8000);
  if (!json?.success) {
    throw new Error(json?.error || "ไม่สามารถดึงรายชื่อหน่วยจาก PFM API ได้");
  }

  const items: any[] = json.data?.items ?? [];
  cache.cachedUnits = { timestamp: now, data: items };
  return { items, cached: false };
}

/**
 * Starts or returns the background global PFM personnel index build.
 * Uses a sliding-window worker pool so slow units never stall faster requests.
 */
function ensurePfmGlobalIndexBuild(): Promise<PfmNormalizedPersonnel[]> {
  const cache = getCache();
  const now = Date.now();

  if (
    cache.indexReady &&
    cache.personnelIndex.length > 0 &&
    now - cache.indexTimestamp < GLOBAL_INDEX_TTL_MS
  ) {
    return Promise.resolve(cache.personnelIndex);
  }

  if (cache.loadingPromise) {
    return cache.loadingPromise;
  }

  cache.loadingPromise = (async () => {
    try {
      const { items: allUnits } = await fetchUnitsList();
      const activeUnits = allUnits
        .filter((u: any) => (u.personnelCount || 0) > 0)
        // Prioritize larger units first so progressive searches hit most personnel quickly
        .sort((a: any, b: any) => (b.personnelCount || 0) - (a.personnelCount || 0));

      cache.totalUnitsToIndex = activeUnits.length;
      cache.indexedUnits = 0;

      const builtList: PfmNormalizedPersonnel[] = [];
      // If we didn't have a ready index yet, expose live progressive array
      if (!cache.indexReady) {
        cache.personnelIndex = builtList;
      }

      let cursor = 0;

      const runWorker = async () => {
        while (cursor < activeUnits.length) {
          const u = activeUnits[cursor++];
          try {
            const existing = cache.unitDetailsCache.get(u.id);
            let unitData =
              existing && Date.now() - existing.timestamp < CACHE_TTL_UNIT_MS
                ? existing.data
                : null;

            if (!unitData) {
              const uJson = await fetchFromPfm(`/api/v1/external/units/${u.id}`, 6500);
              if (uJson?.success && uJson.data) {
                unitData = uJson.data;
                setUnitDetailsCache(u.id, unitData, Date.now());
              }
            }

            if (unitData) {
              const pList: any[] = unitData.personnel ?? [];
              const unitMeta = {
                id: u.id,
                name: unitData.unit?.name || u.name,
                groupName: unitData.unit?.groupName || u.groupName,
              };
              for (let idx = 0; idx < pList.length; idx++) {
                builtList.push(normalizePfmUnitPersonnel(pList[idx], unitMeta, idx));
              }
            }
          } catch {
            // Skip single failing unit so the entire index still completes rapidly
          } finally {
            cache.indexedUnits += 1;
          }
        }
      };

      const workerCount = Math.min(INDEX_WORKER_CONCURRENCY, Math.max(1, activeUnits.length));
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

      cache.personnelIndex = builtList;
      cache.indexTimestamp = Date.now();
      cache.indexReady = true;
      return builtList;
    } catch (err: any) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[pfm-search] Background index failed:", err?.message || err);
      }
      return cache.personnelIndex;
    } finally {
      cache.loadingPromise = null;
    }
  })();

  return cache.loadingPromise;
}

export async function GET(req: NextRequest) {
  const startedAt = Date.now();

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      {
        success: false,
        error: "Unauthorized: กรุณาเข้าสู่ระบบก่อนค้นหาข้อมูลกำลังพล PFM",
        code: "AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }

  if (!getPfmApiKey()) {
    return NextResponse.json(
      { success: false, error: "PFM API service is not configured (missing PFM_API_KEY)" },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") ?? "";
  const unitId = (searchParams.get("unitId") ?? "").trim();
  const nationalId = (searchParams.get("nationalId") ?? searchParams.get("citizenId") ?? "")
    .trim()
    .replace(/\D/g, "");
  const firstName = (searchParams.get("firstName") ?? "").trim();
  const lastName = (searchParams.get("lastName") ?? "").trim();
  const militaryId = (searchParams.get("militaryId") ?? "").trim();
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? "50")));

  // ── Mode 0: Index status / manual pre-warm trigger ───────────────────────
  if (mode === "status" || mode === "warm") {
    const cache = getCache();
    if (mode === "warm" && !cache.indexReady) {
      void ensurePfmGlobalIndexBuild();
    }
    return NextResponse.json({
      success: true,
      indexing: {
        ready: cache.indexReady,
        indexedUnits: cache.indexedUnits,
        totalUnits: cache.totalUnitsToIndex,
        totalIndexed: cache.personnelIndex.length,
      },
      latencyMs: Date.now() - startedAt,
    });
  }

  // ── Mode 1: ดึงรายชื่อหน่วยทั้งหมด (Units list) + Pre-warm index เบื้องหลัง ─
  if (mode === "units") {
    try {
      const { items, cached } = await fetchUnitsList();
      // Kick off non-blocking background warm-up so name searches are instant!
      void ensurePfmGlobalIndexBuild();

      const cache = getCache();
      return NextResponse.json({
        success: true,
        data: items,
        cached,
        live: true,
        indexing: {
          ready: cache.indexReady,
          indexedUnits: cache.indexedUnits,
          totalUnits: cache.totalUnitsToIndex,
          totalIndexed: cache.personnelIndex.length,
        },
        latencyMs: Date.now() - startedAt,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err.message || "ไม่สามารถเชื่อมต่อ PFM API Units ได้" },
        { status: 502 }
      );
    }
  }

  // ── Mode 2: ค้นหาด้วยเลขประจำตัวประชาชน (National ID 13 หลัก) ────────────
  if (mode === "national-id" || (nationalId.length === 13 && !firstName && !lastName && !unitId)) {
    if (nationalId.length !== 13) {
      return NextResponse.json(
        { success: false, error: "เลขประจำตัวประชาชนต้องเป็นตัวเลข 13 หลัก" },
        { status: 400 }
      );
    }

    try {
      const json = await fetchFromPfm(`/api/v1/external/personnel/national-id/${nationalId}`);

      if (json?.notFound || json?.status === 404) {
        return NextResponse.json(
          {
            success: false,
            notFound: true,
            error: "ไม่พบข้อมูลกำลังพลที่มีเลขบัตรประชาชนนี้ในระบบ PFM",
            latencyMs: Date.now() - startedAt,
          },
          { status: 404 }
        );
      }

      if (!json?.success) {
        return NextResponse.json(
          { success: false, error: json?.error || "PFM API error" },
          { status: json?.status || 502 }
        );
      }

      const normalized = normalizePfmNationalIdResponse(json.data, nationalId);
      const { _fn, _ln, _full, _mil, ...publicItem } = normalized;

      return NextResponse.json({
        success: true,
        data: publicItem,
        raw: json.data,
        live: true,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err.message || "ไม่สามารถเชื่อมต่อ PFM API ได้" },
        { status: 502 }
      );
    }
  }

  // ── Mode 3: ดึงรายละเอียดหน่วย + กำลังพลในหน่วย (Unit Personnel) ───────────
  if (unitId) {
    if (!UNIT_ID_PATTERN.test(unitId)) {
      return NextResponse.json(
        { success: false, error: "รหัสหน่วย (unitId) ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    try {
      const cache = getCache();
      let unitData: any = null;
      let fromCache = false;
      const now = Date.now();
      const cached = cache.unitDetailsCache.get(unitId);

      if (cached && now - cached.timestamp < CACHE_TTL_UNIT_MS) {
        unitData = cached.data;
        fromCache = true;
      } else {
        const json = await fetchFromPfm(`/api/v1/external/units/${unitId}`);
        if (!json?.success) {
          return NextResponse.json(
            { success: false, error: json?.error || "ไม่พบข้อมูลหน่วย" },
            { status: json?.status || 502 }
          );
        }
        unitData = json.data;
        setUnitDetailsCache(unitId, unitData, now);
      }

      const unitInfo = unitData.unit ?? {};
      const rawPersonnel: any[] = unitData.personnel ?? [];
      let normalized = rawPersonnel.map((p, idx) =>
        normalizePfmUnitPersonnel(p, { id: unitId, name: unitInfo.name, groupName: unitInfo.groupName }, idx)
      );

      // Deduplicate within unit while preserving distinct transactions
      normalized = dedupePfmResults(normalized, false);

      if (firstName || lastName) {
        const fnLower = firstName.toLowerCase();
        const lnLower = lastName.toLowerCase();
        normalized = normalized.filter((p) => {
          const matchFn = !fnLower || p._fn!.includes(fnLower) || p._full!.includes(fnLower);
          const matchLn = !lnLower || p._ln!.includes(lnLower) || p._full!.includes(lnLower);
          return matchFn && matchLn;
        });
      }

      const publicItems = normalized.map(({ _fn, _ln, _full, _mil, ...rest }) => rest);

      return NextResponse.json({
        success: true,
        data: {
          unit: unitInfo,
          slotSummary: unitData.slotSummary,
          items: publicItems,
          total: publicItems.length,
        },
        cached: fromCache,
        live: true,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err.message || "ไม่สามารถเชื่อมต่อ PFM Unit API ได้" },
        { status: 502 }
      );
    }
  }

  // ── Mode 4: ค้นหาด้วย ชื่อ / นามสกุล จากระบบ PFM จริงทั่วทั้งกองทัพ ─────────
  if (firstName || lastName || militaryId) {
    try {
      const cache = getCache();
      const buildPromise = ensurePfmGlobalIndexBuild();

      // If index isn't ready yet, wait up to 4.5s for full completion, otherwise return progressive matches immediately!
      if (!cache.indexReady) {
        await Promise.race([
          buildPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 4500)),
        ]);
      } else {
        await buildPromise;
      }

      const { items, total } = searchPfmIndex(cache.personnelIndex, {
        firstName,
        lastName,
        militaryId,
        limit,
      });

      const warning = !cache.indexReady
        ? `กำลังดึงดัชนีกำลังพล PFM เพิ่มเติมเบื้องหลัง (${cache.indexedUnits}/${cache.totalUnitsToIndex} หน่วย • ${cache.personnelIndex.length.toLocaleString("th-TH")} นาย) — กดค้นหาอีกครั้งในอีกสักครู่เพื่อผลครบ 100%`
        : undefined;

      return NextResponse.json({
        success: true,
        data: {
          items,
          total,
        },
        live: true,
        warning,
        totalIndexed: cache.personnelIndex.length,
        indexing: {
          ready: cache.indexReady,
          indexedUnits: cache.indexedUnits,
          totalUnits: cache.totalUnitsToIndex,
          totalIndexed: cache.personnelIndex.length,
        },
        latencyMs: Date.now() - startedAt,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err.message || "เกิดข้อผิดพลาดในการค้นหากำลังพล PFM" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: "กรุณาระบุเลขบัตรประชาชน, เลือกหน่วย, หรือกรอกชื่อ-นามสกุลเพื่อค้นหา" },
    { status: 400 }
  );
}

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
import http from "http";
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
const PREFERRED_ROUTE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const INDEX_WORKER_CONCURRENCY = Math.min(
  50,
  Math.max(1, Number(process.env.PFM_CONCURRENCY || "15") || 15)
);

function getPfmBaseUrl(): string {
  return (process.env.PFM_BASE_URL ?? "https://pfm.rta.mi.th").trim().replace(/\/$/, "");
}

function getPfmFallbackUrl(): string | null {
  const raw = process.env.PFM_FALLBACK_URL?.trim();
  return raw ? raw.replace(/\/$/, "") : null;
}

function getPfmApiKey(): string | null {
  const key = process.env.PFM_API_KEY?.trim();
  return key ? key : null;
}

interface PfmRouteTarget {
  key: string;
  label: string;
  protocol: "http:" | "https:";
  hostname: string;
  port: number;
  hostHeader: string;
  servername?: string;
}

function buildCandidateRoutes(): PfmRouteTarget[] {
  const routes: PfmRouteTarget[] = [];
  const seen = new Set<string>();

  const add = (r: PfmRouteTarget) => {
    if (seen.has(r.key)) return;
    seen.add(r.key);
    routes.push(r);
  };

  // 1. Configured PFM_BASE_URL (e.g. https://pfm.rta.mi.th or http://10.200.2.179)
  let primaryHost = "pfm.rta.mi.th";
  try {
    const u = new URL(getPfmBaseUrl());
    primaryHost = u.hostname;
    const isHttps = u.protocol === "https:";
    const port = u.port ? Number(u.port) : isHttps ? 443 : 80;
    add({
      key: `${u.protocol}//${u.hostname}:${port}`,
      label: `PFM_BASE_URL (${u.protocol}//${u.hostname}:${port})`,
      protocol: isHttps ? "https:" : "http:",
      hostname: u.hostname,
      port,
      hostHeader: u.host,
      servername: isHttps && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) ? u.hostname : undefined,
    });
  } catch {
    // ignore malformed PFM_BASE_URL and rely on fallbacks
  }

  // 2. Optional explicit PFM_FALLBACK_URL (e.g. http://10.200.2.179 or http://10.200.2.179:3000)
  const fallbackRaw = getPfmFallbackUrl();
  if (fallbackRaw) {
    try {
      const u = new URL(fallbackRaw);
      const isHttps = u.protocol === "https:";
      const port = u.port ? Number(u.port) : isHttps ? 443 : 80;
      add({
        key: `${u.protocol}//${u.hostname}:${port}`,
        label: `PFM_FALLBACK_URL (${u.protocol}//${u.hostname}:${port})`,
        protocol: isHttps ? "https:" : "http:",
        hostname: u.hostname,
        port,
        hostHeader: u.host,
        servername: isHttps && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) ? u.hostname : undefined,
      });
    } catch {
      // ignore
    }
  }

  // 3. Direct RTA public gateway IP with TLS SNI (bypasses broken internal split-DNS e.g. 10.200.2.179:443)
  add({
    key: "https://103.146.204.39:443",
    label: "Direct Gateway HTTPS (103.146.204.39:443)",
    protocol: "https:",
    hostname: "103.146.204.39",
    port: 443,
    hostHeader: "pfm.rta.mi.th",
    servername: "pfm.rta.mi.th",
  });

  // 4. Plain HTTP fallback on primary hostname (in case internal server exposes port 80 without TLS)
  add({
    key: `http://${primaryHost}:80`,
    label: `HTTP Fallback (${primaryHost}:80)`,
    protocol: "http:",
    hostname: primaryHost,
    port: 80,
    hostHeader: primaryHost,
  });

  return routes;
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
  lastError: string | null;
  lastErrorAt: number;
  preferredRouteKey: string | null;
  preferredRouteAt: number;
  httpsAgent: https.Agent;
  httpAgent: http.Agent;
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
      lastError: null,
      lastErrorAt: 0,
      preferredRouteKey: null,
      preferredRouteAt: 0,
      httpsAgent: new https.Agent({
        keepAlive: true,
        maxSockets: 32,
        keepAliveMsecs: 15000,
      }),
      httpAgent: new http.Agent({
        keepAlive: true,
        maxSockets: 32,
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

function requestPfmRoute(
  route: PfmRouteTarget,
  endpointPath: string,
  apiKey: string,
  timeoutMs: number
): Promise<{ status: number; body: any }> {
  const cache = getCache();
  const isHttps = route.protocol === "https:";
  const mod = isHttps ? https : http;

  return new Promise((resolve, reject) => {
    const req = mod.request(
      {
        hostname: route.hostname,
        port: route.port,
        path: endpointPath,
        method: "GET",
        agent: isHttps ? cache.httpsAgent : cache.httpAgent,
        headers: {
          Host: route.hostHeader,
          "x-api-key": apiKey,
          Accept: "application/json",
          "User-Agent": "wer-rta-benefit-system/2.1",
        },
        ...(isHttps
          ? {
              rejectUnauthorized: false,
              servername: route.servername,
            }
          : {}),
        timeout: timeoutMs,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          if (status === 404) {
            resolve({ status: 404, body: { success: false, notFound: true, status: 404 } });
            return;
          }
          try {
            const parsed = JSON.parse(data);
            resolve({ status, body: parsed });
          } catch {
            // Non-JSON response (e.g. HTML 502/403 from proxy or redirect page)
            reject(
              new Error(
                `HTTP ${status} non-JSON response (${data.slice(0, 80).replace(/\s+/g, " ")})`
              )
            );
          }
        });
      }
    );

    req.on("error", (e: any) => reject(e));
    req.on("timeout", () => {
      req.destroy();
      reject(new Error(`Timeout after ${timeoutMs}ms`));
    });
    req.end();
  });
}

/**
 * Robust fetch helper to connect to PFM API across both internet and internal RTA networks.
 * Tries candidate routes in order, remembers the working route (sticky for 15 min) so
 * subsequent requests across 680+ units skip dead/unreachable routes with zero wasted timeout.
 */
async function fetchFromPfm(endpointPath: string, timeoutMs = 5500): Promise<any> {
  const apiKey = getPfmApiKey();
  if (!apiKey) {
    throw new Error("PFM_API_KEY is not configured");
  }

  const cache = getCache();
  const candidates = buildCandidateRoutes();
  const now = Date.now();

  // Promote the last working route to index 0
  if (cache.preferredRouteKey && now - cache.preferredRouteAt < PREFERRED_ROUTE_TTL_MS) {
    const idx = candidates.findIndex((r) => r.key === cache.preferredRouteKey);
    if (idx > 0) {
      const [pref] = candidates.splice(idx, 1);
      candidates.unshift(pref);
    }
  }

  const errors: string[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const route = candidates[i];
    // Use tighter timeout when probing non-preferred routes so fallback triggers quickly
    const attemptTimeout = i === 0 && cache.preferredRouteKey === route.key ? timeoutMs : Math.min(timeoutMs, 3500);
    try {
      const { status, body } = await requestPfmRoute(route, endpointPath, apiKey, attemptTimeout);

      // Auth errors mean the route is reachable but the API key is invalid — don't retry other routes
      if (status === 401 || status === 403) {
        return {
          success: false,
          error: body?.error?.message || `PFM API ปฏิเสธการยืนยันตัวตน (HTTP ${status}) — กรุณาตรวจสอบ PFM_API_KEY`,
          status,
        };
      }

      if (status === 404) {
        cache.preferredRouteKey = route.key;
        cache.preferredRouteAt = Date.now();
        return body;
      }

      if (status >= 200 && status < 300) {
        cache.preferredRouteKey = route.key;
        cache.preferredRouteAt = Date.now();
        return body;
      }

      errors.push(`${route.key}: HTTP ${status} ${body?.error?.message || ""}`.trim());
    } catch (err: any) {
      const code = err?.code ? `${err.code} ` : "";
      errors.push(`${route.key}: ${code}${err?.message || err}`.trim());
      if (cache.preferredRouteKey === route.key) {
        cache.preferredRouteKey = null;
      }
    }
  }

  const summary = errors.join(" | ");
  console.error(`[pfm-search] All PFM routes failed for ${endpointPath}: ${summary}`);
  throw new Error(`ไม่สามารถเชื่อมต่อ PFM API ได้ (${summary})`);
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
      cache.lastError = null;
      return builtList;
    } catch (err: any) {
      const msg = err?.message || String(err);
      cache.lastError = msg;
      cache.lastErrorAt = Date.now();
      console.error("[pfm-search] Background index failed:", msg);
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

  // ── Mode -1: Connectivity Diagnostics (no secrets exposed) ───────────────
  if (mode === "diagnose") {
    const apiKey = getPfmApiKey()!;
    const candidates = buildCandidateRoutes();
    const results = await Promise.all(
      candidates.map(async (route) => {
        const t0 = Date.now();
        try {
          const { status, body } = await requestPfmRoute(
            route,
            "/api/v1/external/units?limit=1",
            apiKey,
            4000
          );
          return {
            route: route.label,
            key: route.key,
            ok: status >= 200 && status < 300 && Boolean(body?.success),
            status,
            latencyMs: Date.now() - t0,
            error: body?.error?.message || (status >= 400 ? `HTTP ${status}` : null),
          };
        } catch (err: any) {
          return {
            route: route.label,
            key: route.key,
            ok: false,
            status: 0,
            latencyMs: Date.now() - t0,
            error: `${err?.code ? `${err.code}: ` : ""}${err?.message || err}`,
          };
        }
      })
    );
    const cache = getCache();
    return NextResponse.json({
      success: results.some((r) => r.ok),
      preferredRoute: cache.preferredRouteKey,
      lastError: cache.lastError,
      env: {
        hasApiKey: Boolean(apiKey),
        pfmBaseUrl: getPfmBaseUrl(),
        pfmFallbackUrl: getPfmFallbackUrl(),
        concurrency: INDEX_WORKER_CONCURRENCY,
      },
      results,
      latencyMs: Date.now() - startedAt,
    });
  }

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
      cache.lastError = null;
      const buildPromise = ensurePfmGlobalIndexBuild();

      // Wait up to 8s so route fallback + initial large units can complete before responding
      if (!cache.indexReady) {
        await Promise.race([
          buildPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 8000)),
        ]);
      } else {
        await buildPromise;
      }

      // If the index build completely failed with 0 records, surface the real error instead of "0/0 กำลังดึงดัชนี"
      if (!cache.indexReady && !cache.loadingPromise && cache.personnelIndex.length === 0 && cache.lastError) {
        return NextResponse.json(
          {
            success: false,
            error: cache.lastError,
            code: "PFM_UNREACHABLE",
            latencyMs: Date.now() - startedAt,
          },
          { status: 502 }
        );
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

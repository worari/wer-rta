"use client";

import * as React from "react";
import { ArrowDown, Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";

export interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  threshold?: number;
  disabled?: boolean;
  showDesktopButton?: boolean;
  refreshLabel?: string;
  className?: string;
}

export function PullToRefresh({
  onRefresh,
  children,
  threshold = 64,
  disabled = false,
  showDesktopButton = false,
  refreshLabel = "ดึงลงเพื่อรีเฟรชข้อมูล",
  className,
}: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const [justRefreshed, setJustRefreshed] = React.useState(false);

  const startYRef = React.useRef<number | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const triggerRefresh = React.useCallback(async () => {
    if (refreshing || disabled) return;
    setRefreshing(true);
    setPullDistance(threshold * 0.72);
    try {
      await onRefresh();
      setJustRefreshed(true);
      toast.success("อัปเดตข้อมูลล่าสุดเรียบร้อยแล้ว", { duration: 2000 });
      window.setTimeout(() => setJustRefreshed(false), 1200);
    } catch {
      toast.error("ไม่สามารถรีเฟรชข้อมูลได้");
    } finally {
      setRefreshing(false);
      setPullDistance(0);
    }
  }, [refreshing, disabled, onRefresh, threshold]);

  const isAtTop = () => {
    if (typeof window !== "undefined" && window.scrollY > 4) return false;
    const el = containerRef.current;
    if (el && el.scrollTop > 4) return false;
    // Also check nearest scrollable ancestor (like <main className="overflow-y-auto">)
    let parent = el?.parentElement;
    while (parent) {
      if (parent.scrollTop > 4) return false;
      parent = parent.parentElement;
    }
    return true;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || refreshing || !isAtTop()) return;
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null || refreshing || disabled) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0 && isAtTop()) {
      // Smooth rubber-band damping
      const damped = Math.min(threshold * 1.45, delta * 0.48);
      setPullDistance(damped);
    } else if (delta < 0) {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (startYRef.current === null) return;
    startYRef.current = null;
    if (pullDistance >= threshold) {
      triggerRefresh();
    } else {
      setPullDistance(0);
    }
  };

  const readyToRelease = pullDistance >= threshold;
  const indicatorVisible = pullDistance > 6 || refreshing || justRefreshed;

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={cn("relative", className)}
    >
      {/* Pull-to-refresh animated top banner */}
      <div
        aria-live="polite"
        className={cn(
          "overflow-hidden flex items-center justify-center transition-all duration-200 ease-out",
          indicatorVisible ? "opacity-100" : "opacity-0"
        )}
        style={{
          height: refreshing
            ? 44
            : justRefreshed
            ? 36
            : Math.min(56, pullDistance),
        }}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1 text-xs font-medium text-slate-700 shadow-xs">
          {refreshing ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 text-[#0f4c5c] animate-spin" />
              <span>กำลังรีเฟรชข้อมูล...</span>
            </>
          ) : justRefreshed ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 animate-pop-in" />
              <span className="text-emerald-700">อัปเดตข้อมูลล่าสุดแล้ว</span>
            </>
          ) : (
            <>
              <ArrowDown
                className={cn(
                  "h-3.5 w-3.5 text-[#0f4c5c] transition-transform duration-200",
                  readyToRelease && "rotate-180"
                )}
              />
              <span>{readyToRelease ? "ปล่อยเพื่อรีเฟรช" : refreshLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* Optional compact refresh trigger for desktop mouse users */}
      {showDesktopButton && (
        <div className="flex justify-end mb-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={triggerRefresh}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 hover:bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:text-[#0f4c5c] shadow-2xs transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw
              className={cn("h-3 w-3", refreshing && "animate-spin text-[#0f4c5c]")}
            />
            <span>{refreshing ? "กำลังอัปเดต..." : "รีเฟรชข้อมูล (หรือดึงหน้าจอลง)"}</span>
          </button>
        </div>
      )}

      {children}
    </div>
  );
}


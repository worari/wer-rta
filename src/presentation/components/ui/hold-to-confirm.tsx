"use client";

import * as React from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";

export interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  holdDurationMs?: number;
  children?: React.ReactNode;
  holdingLabel?: string;
  confirmedLabel?: string;
  variant?: "destructive" | "warning" | "outline-destructive";
  size?: "xs" | "sm" | "default";
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  title?: string;
  showEarlyReleaseHint?: boolean;
}

export function HoldToConfirmButton({
  onConfirm,
  holdDurationMs = 1100,
  children = "กดค้างเพื่อลบ",
  holdingLabel = "กดค้างไว้...",
  confirmedLabel = "ยืนยันแล้ว",
  variant = "destructive",
  size = "sm",
  disabled = false,
  loading = false,
  className,
  title = "กดค้างเพื่อยืนยันการดำเนินการ",
  showEarlyReleaseHint = true,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [confirmed, setConfirmed] = React.useState(false);

  const rafRef = React.useRef<number | null>(null);
  const startTimeRef = React.useRef<number | null>(null);
  const firedRef = React.useRef<boolean>(false);

  const clearAnimation = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
  }, []);

  React.useEffect(() => clearAnimation, [clearAnimation]);

  const finishConfirm = React.useCallback(async () => {
    clearAnimation();
    firedRef.current = true;
    setHolding(false);
    setProgress(100);
    setConfirmed(true);
    try {
      await onConfirm();
    } finally {
      window.setTimeout(() => {
        setConfirmed(false);
        setProgress(0);
        firedRef.current = false;
      }, 650);
    }
  }, [clearAnimation, onConfirm]);

  const startHold = (e: React.PointerEvent | React.KeyboardEvent) => {
    if (disabled || loading || confirmed) return;
    if ("button" in e && e.button !== 0) return;
    e.stopPropagation();

    firedRef.current = false;
    setHolding(true);
    startTimeRef.current = performance.now();

    const step = (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, (elapsed / holdDurationMs) * 100);
      setProgress(pct);

      if (pct >= 100) {
        finishConfirm();
      } else {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const cancelHold = (notify = false) => {
    if (!holding || firedRef.current) return;
    const elapsedPct = progress;
    clearAnimation();
    setHolding(false);
    setProgress(0);
    if (notify && showEarlyReleaseHint && elapsedPct > 8 && elapsedPct < 100) {
      toast.info("กดค้างไว้จนแถบเต็มเพื่อยืนยัน", { duration: 1800 });
    }
  };

  const variantClasses =
    variant === "warning"
      ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
      : variant === "outline-destructive"
      ? "border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
      : "border-rose-600 bg-rose-600 text-white hover:bg-rose-700";

  const fillClasses =
    variant === "warning"
      ? "bg-amber-400/45"
      : variant === "outline-destructive"
      ? "bg-rose-500/25"
      : "bg-rose-900/45";

  const sizeClasses =
    size === "xs"
      ? "h-7 px-2 text-[11px] gap-1"
      : size === "sm"
      ? "h-8 px-3 text-xs gap-1.5"
      : "h-9 px-4 text-sm gap-2";

  return (
    <button
      type="button"
      title={title}
      disabled={disabled || loading}
      onPointerDown={startHold}
      onPointerUp={() => cancelHold(true)}
      onPointerLeave={() => cancelHold(false)}
      onPointerCancel={() => cancelHold(false)}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold(e);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold(true);
        }
      }}
      className={cn(
        "relative overflow-hidden inline-flex items-center justify-center rounded-md border font-medium transition-all duration-150 select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none",
        variantClasses,
        sizeClasses,
        holding && "scale-[0.97] ring-2 ring-rose-400/50",
        confirmed && "bg-emerald-600 border-emerald-600 text-white",
        className
      )}
    >
      {/* Progress fill layer */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 transition-none",
          fillClasses
        )}
        style={{ width: `${progress}%` }}
      />

      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>กำลังดำเนินการ...</span>
          </>
        ) : confirmed ? (
          <>
            <Check className="h-3.5 w-3.5 animate-pop-in" />
            <span>{confirmedLabel}</span>
          </>
        ) : holding ? (
          <span>{holdingLabel}</span>
        ) : (
          children
        )}
      </span>
    </button>
  );
}


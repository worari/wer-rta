"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "../../lib/utils";
import { clampStepperValue } from "../../lib/ux-helpers";

export { clampStepperValue };

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  label?: string;
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
  id?: string;
  "aria-label"?: string;
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  label,
  disabled = false,
  size = "default",
  className,
  id,
  "aria-label": ariaLabel,
}: QuantityStepperProps) {
  const [bumping, setBumping] = React.useState(false);
  const holdTimeoutRef = React.useRef<number | null>(null);
  const holdIntervalRef = React.useRef<number | null>(null);
  const latestValueRef = React.useRef<number>(value);

  React.useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const stopHold = React.useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  React.useEffect(() => stopHold, [stopHold]);

  const triggerBump = React.useCallback(() => {
    setBumping(true);
    window.setTimeout(() => setBumping(false), 260);
  }, []);

  const applyDelta = React.useCallback(
    (delta: number) => {
      const next = clampStepperValue(latestValueRef.current + delta, min, max, step);
      if (next !== latestValueRef.current) {
        latestValueRef.current = next;
        onChange(next);
        triggerBump();
      }
    },
    [min, max, step, onChange, triggerBump]
  );

  const startHold = (delta: number) => {
    if (disabled) return;
    applyDelta(delta);
    stopHold();
    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        applyDelta(delta);
      }, 95);
    }, 360);
  };

  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  const isSmall = size === "sm";

  return (
    <div className={cn("inline-flex flex-col gap-1", className)}>
      {label && (
        <span className="text-xs font-semibold text-slate-700">{label}</span>
      )}
      <div
        className={cn(
          "inline-flex items-center rounded-lg border border-slate-300 bg-white shadow-2xs transition-all focus-within:border-[#0f4c5c] focus-within:ring-[3px] focus-within:ring-[#0f4c5c]/20",
          disabled && "opacity-55 pointer-events-none bg-slate-50",
          isSmall ? "h-8" : "h-10"
        )}
      >
        <button
          type="button"
          aria-label={`ลด${ariaLabel || label || "จำนวน"}`}
          disabled={!canDecrement}
          onPointerDown={() => startHold(-step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              applyDelta(-step);
            }
          }}
          className={cn(
            "inline-flex items-center justify-center text-slate-600 hover:text-[#0f4c5c] hover:bg-slate-100 active:scale-90 transition-all rounded-l-lg disabled:opacity-35 disabled:hover:bg-transparent disabled:active:scale-100 select-none",
            isSmall ? "w-8 h-full" : "w-9 h-full"
          )}
        >
          <Minus className={isSmall ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>

        <div className="flex items-center justify-center border-x border-slate-200 px-1.5 min-w-[3.75rem] h-full">
          <input
            id={id}
            type="number"
            aria-label={ariaLabel || label || "จำนวน"}
            value={Number.isFinite(value) ? value : min}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (e.target.value === "") {
                onChange(min);
                return;
              }
              if (Number.isFinite(parsed)) {
                onChange(clampStepperValue(parsed, min, max, step));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                applyDelta(step);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                applyDelta(-step);
              }
            }}
            className={cn(
              "w-12 bg-transparent text-center font-mono font-semibold text-slate-900 focus:outline-none focus:ring-0 focus-visible:shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
              isSmall ? "text-xs" : "text-sm",
              bumping && "animate-badge-bump text-[#0f4c5c]"
            )}
          />
          {unit && (
            <span className="text-[11px] font-medium text-slate-500 pr-1 select-none whitespace-nowrap">
              {unit}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={`เพิ่ม${ariaLabel || label || "จำนวน"}`}
          disabled={!canIncrement}
          onPointerDown={() => startHold(step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              applyDelta(step);
            }
          }}
          className={cn(
            "inline-flex items-center justify-center text-slate-600 hover:text-[#0f4c5c] hover:bg-slate-100 active:scale-90 transition-all rounded-r-lg disabled:opacity-35 disabled:hover:bg-transparent disabled:active:scale-100 select-none",
            isSmall ? "w-8 h-full" : "w-9 h-full"
          )}
        >
          <Plus className={isSmall ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      </div>
    </div>
  );
}

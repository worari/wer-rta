"use client";

import * as React from "react";
import { Check, Circle } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  evaluatePasswordStrength,
  type PasswordCriterion,
  type PasswordStrengthResult,
} from "../../lib/ux-helpers";

export {
  evaluatePasswordStrength,
  type PasswordCriterion,
  type PasswordStrengthResult,
};

export interface PasswordStrengthMeterProps {
  password: string;
  showChecklist?: boolean;
  compact?: boolean;
  className?: string;
}

export function PasswordStrengthMeter({
  password,
  showChecklist = true,
  compact = false,
  className,
}: PasswordStrengthMeterProps) {
  const result = React.useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  if (!password) return null;

  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border border-slate-200/90 bg-slate-50/75 p-2.5 transition-all",
        className
      )}
      aria-live="polite"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600 font-medium">ความปลอดภัยรหัสผ่าน</span>
        <span className={cn("font-semibold", result.textColorClass)}>
          {result.label} ({result.score}%)
        </span>
      </div>

      {/* 4-segment animated progress bar */}
      <div className="grid grid-cols-4 gap-1.5" role="progressbar" aria-valuenow={result.score} aria-valuemin={0} aria-valuemax={100}>
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className="h-1.5 rounded-full bg-slate-200 overflow-hidden"
          >
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300 ease-out",
                result.level >= segment ? result.colorClass : "bg-transparent",
                result.level >= segment ? "w-full" : "w-0"
              )}
            />
          </div>
        ))}
      </div>

      {showChecklist && (
        <ul
          className={cn(
            "grid gap-1 pt-0.5",
            compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"
          )}
        >
          {result.criteria.map((item) => (
            <li
              key={item.id}
              className={cn(
                "flex items-center gap-1.5 text-[11px] transition-colors duration-200",
                item.met ? "text-emerald-700 font-medium" : "text-slate-500"
              )}
            >
              {item.met ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 animate-pop-in" />
              ) : (
                <Circle className="h-3 w-3 text-slate-300 shrink-0" />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

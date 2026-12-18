"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "../../lib/utils";
import { Label } from "./label";
import type { InputValidationState } from "./input";

export interface ValidatedFieldProps {
  label?: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  state?: InputValidationState;
  error?: string | null;
  successMessage?: string | null;
  hint?: string | null;
  className?: string;
  children: React.ReactNode;
}

export function ValidatedField({
  label,
  htmlFor,
  required,
  state = "idle",
  error,
  successMessage,
  hint,
  className,
  children,
}: ValidatedFieldProps) {
  const effectiveState: InputValidationState = error ? "error" : state;

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor={htmlFor}
            className={cn(
              "text-sm font-semibold transition-colors",
              effectiveState === "error"
                ? "text-rose-700"
                : effectiveState === "valid"
                ? "text-emerald-800"
                : "text-slate-700"
            )}
          >
            {label}
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </Label>

          {effectiveState === "valid" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 animate-pop-in">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {successMessage || "ถูกต้อง"}
            </span>
          )}
        </div>
      )}

      <div className={cn(effectiveState === "error" && "animate-shake")}>
        {children}
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs text-rose-600 font-medium animate-pop-in"
        >
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
          <Info className="h-3 w-3 mt-0.5 shrink-0 text-slate-400" />
          <span>{hint}</span>
        </p>
      ) : null}
    </div>
  );
}


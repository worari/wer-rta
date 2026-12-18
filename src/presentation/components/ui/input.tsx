import * as React from "react";
import { cn } from "../../lib/utils";

export type InputValidationState = "idle" | "valid" | "error" | "warning";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  validationState?: InputValidationState;
}

const validationRingMap: Record<InputValidationState, string> = {
  idle: "border-slate-300 focus-visible:border-[#0f4c5c] focus-visible:ring-[#0f4c5c]/25",
  valid:
    "border-emerald-500/80 bg-emerald-50/20 focus-visible:border-emerald-600 focus-visible:ring-emerald-500/25",
  error:
    "border-rose-500 bg-rose-50/25 focus-visible:border-rose-600 focus-visible:ring-rose-500/25",
  warning:
    "border-amber-500 bg-amber-50/20 focus-visible:border-amber-600 focus-visible:ring-amber-500/25",
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, validationState = "idle", ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={validationState === "error" || props["aria-invalid"]}
        className={cn(
          "flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-[3px] hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-150",
          validationRingMap[validationState],
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };

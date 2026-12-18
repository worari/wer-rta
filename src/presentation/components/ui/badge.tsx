"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded px-2 py-0.5 text-xs font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/40",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#0f4c5c] text-white hover:bg-[#0c3d4a]",
        secondary:
          "border-slate-200 bg-slate-100 text-slate-700",
        destructive:
          "border-rose-200 bg-rose-50 text-rose-700",
        outline: "text-slate-700 border-slate-300 bg-white",
        success:
          "border-emerald-200 bg-emerald-50 text-emerald-800",
        warning:
          "border-amber-200 bg-amber-50 text-amber-800",
        info:
          "border-blue-200 bg-blue-50 text-blue-800",
        purple:
          "border-purple-200 bg-purple-50 text-purple-800",
        gold:
          "border-amber-300 bg-amber-50 text-amber-900",
        army:
          "border-teal-200 bg-teal-50 text-[#0f4c5c]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  /** Pass a value (e.g. count) to trigger a tactile bump animation whenever it changes */
  bumpKey?: string | number;
}

function Badge({ className, variant, bumpKey, ...props }: BadgeProps) {
  const [bumping, setBumping] = React.useState(false);
  const prevKeyRef = React.useRef<string | number | undefined>(bumpKey);

  React.useEffect(() => {
    if (bumpKey === undefined) return;
    if (prevKeyRef.current !== undefined && prevKeyRef.current !== bumpKey) {
      setBumping(true);
      const timer = window.setTimeout(() => setBumping(false), 380);
      prevKeyRef.current = bumpKey;
      return () => window.clearTimeout(timer);
    }
    prevKeyRef.current = bumpKey;
  }, [bumpKey]);

  return (
    <div
      className={cn(
        badgeVariants({ variant }),
        bumping && "animate-badge-bump",
        className
      )}
      {...props}
    />
  );
}

export { Badge, badgeVariants };

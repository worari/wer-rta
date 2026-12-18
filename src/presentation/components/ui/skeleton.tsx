import * as React from "react";
import { cn } from "../../lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "full";
}

export function Skeleton({
  className,
  rounded = "md",
  ...props
}: SkeletonProps) {
  const radiusClass =
    rounded === "full"
      ? "rounded-full"
      : rounded === "lg"
      ? "rounded-lg"
      : rounded === "sm"
      ? "rounded-sm"
      : "rounded-md";

  return (
    <div
      aria-hidden="true"
      className={cn("skeleton-shimmer", radiusClass, className)}
      {...props}
    />
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="กำลังโหลดข้อมูลตาราง"
      className={cn("w-full space-y-2.5 p-4", className)}
    >
      <div className="grid gap-3 pb-2 border-b border-slate-200/80" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={`hdr-${idx}`} className="h-4 w-3/4" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={`row-${rowIdx}`}
          className="grid gap-3 py-2.5 border-b border-slate-100 last:border-b-0 items-center"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, colIdx) => (
            <Skeleton
              key={`cell-${rowIdx}-${colIdx}`}
              className={cn(
                "h-4",
                colIdx === 0 ? "w-5/6" : colIdx === columns - 1 ? "w-1/2 ml-auto" : "w-4/5"
              )}
            />
          ))}
        </div>
      ))}
      <span className="sr-only">กำลังโหลดข้อมูล...</span>
    </div>
  );
}

export function DashboardSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="กำลังโหลดภาพรวมระบบ"
      className={cn("space-y-6", className)}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={`kpi-${i}`}
            className="rounded-md border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-7 w-7" rounded="md" />
            </div>
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-md border border-slate-200 bg-white p-5 space-y-4">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-56 w-full" rounded="lg" />
        </div>
        <div className="rounded-md border border-slate-200 bg-white p-5 space-y-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-56 w-full" rounded="lg" />
        </div>
      </div>
      <span className="sr-only">กำลังโหลดภาพรวมระบบ...</span>
    </div>
  );
}

export function CardSkeleton({
  lines = 4,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="กำลังโหลดข้อมูล"
      className={cn(
        "rounded-lg border border-slate-200 bg-white p-5 space-y-3 shadow-xs",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 shrink-0" rounded="full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="space-y-2 pt-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={`line-${idx}`}
            className={cn("h-3.5", idx === lines - 1 ? "w-2/3" : "w-full")}
          />
        ))}
      </div>
      <span className="sr-only">กำลังโหลดข้อมูล...</span>
    </div>
  );
}


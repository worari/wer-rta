"use client";

import * as React from "react";
import { cn } from "../../lib/utils";

export interface SwipeAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  tone?: "primary" | "success" | "warning" | "destructive";
}

export interface SwipeActionItemProps {
  children: React.ReactNode;
  /** Actions revealed when swiping left (placed on the right side) */
  rightActions?: SwipeAction[];
  /** Actions revealed when swiping right (placed on the left side) */
  leftActions?: SwipeAction[];
  className?: string;
  disabled?: boolean;
}

const toneClassMap: Record<NonNullable<SwipeAction["tone"]>, string> = {
  primary: "bg-[#0f4c5c] hover:bg-[#0c3d4a] text-white",
  success: "bg-emerald-600 hover:bg-emerald-700 text-white",
  warning: "bg-amber-600 hover:bg-amber-700 text-white",
  destructive: "bg-rose-600 hover:bg-rose-700 text-white",
};

const ACTION_WIDTH = 72;

export function SwipeActionItem({
  children,
  rightActions = [],
  leftActions = [],
  className,
  disabled = false,
}: SwipeActionItemProps) {
  const [offsetX, setOffsetX] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);

  const startXRef = React.useRef<number | null>(null);
  const startYRef = React.useRef<number | null>(null);
  const startOffsetRef = React.useRef<number>(0);
  const directionLockedRef = React.useRef<"horizontal" | "vertical" | null>(null);

  const maxRightReveal = rightActions.length * ACTION_WIDTH;
  const maxLeftReveal = leftActions.length * ACTION_WIDTH;

  const close = () => setOffsetX(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || (maxRightReveal === 0 && maxLeftReveal === 0)) return;
    // Ignore pointer starts on interactive buttons/inputs inside the row
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, select, textarea, [role='switch']")) {
      return;
    }

    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    startOffsetRef.current = offsetX;
    directionLockedRef.current = null;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startXRef.current === null || startYRef.current === null) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (directionLockedRef.current === null) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        directionLockedRef.current = "horizontal";
      } else if (Math.abs(dy) > 8) {
        directionLockedRef.current = "vertical";
        setDragging(false);
        return;
      } else {
        return;
      }
    }

    if (directionLockedRef.current === "horizontal") {
      const next = startOffsetRef.current + dx;
      const clamped = Math.max(-maxRightReveal, Math.min(maxLeftReveal, next));
      setOffsetX(clamped);
    }
  };

  const handlePointerEnd = () => {
    if (!dragging) return;
    setDragging(false);

    if (offsetX < -(maxRightReveal * 0.35) && maxRightReveal > 0) {
      setOffsetX(-maxRightReveal);
    } else if (offsetX > maxLeftReveal * 0.35 && maxLeftReveal > 0) {
      setOffsetX(maxLeftReveal);
    } else {
      setOffsetX(0);
    }

    startXRef.current = null;
    startYRef.current = null;
    directionLockedRef.current = null;
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg select-none touch-pan-y",
        className
      )}
    >
      {/* Left actions (revealed when swiping right) */}
      {leftActions.length > 0 && (
        <div
          className="absolute inset-y-0 left-0 flex items-stretch"
          style={{ width: maxLeftReveal }}
        >
          {leftActions.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                close();
                act.onClick();
              }}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold transition-colors active:scale-95",
                toneClassMap[act.tone || "success"]
              )}
            >
              {act.icon}
              <span className="leading-tight text-center">{act.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Right actions (revealed when swiping left) */}
      {rightActions.length > 0 && (
        <div
          className="absolute inset-y-0 right-0 flex items-stretch"
          style={{ width: maxRightReveal }}
        >
          {rightActions.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                close();
                act.onClick();
              }}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold transition-colors active:scale-95",
                toneClassMap[act.tone || "destructive"]
              )}
            >
              {act.icon}
              <span className="leading-tight text-center">{act.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Foreground swipeable surface */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={() => {
          if (dragging) handlePointerEnd();
        }}
        onClick={() => {
          if (offsetX !== 0) close();
        }}
        className={cn(
          "relative z-10 bg-white",
          !dragging && "transition-transform duration-200 ease-out"
        )}
        style={{ transform: `translate3d(${offsetX}px, 0, 0)` }}
      >
        {children}
      </div>
    </div>
  );
}


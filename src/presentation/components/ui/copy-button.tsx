"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";

export interface CopyButtonProps {
  value: string;
  label?: string;
  toastMessage?: string;
  showText?: boolean;
  size?: "xs" | "sm" | "default";
  variant?: "ghost" | "outline" | "subtle";
  className?: string;
}

export function CopyButton({
  value,
  label,
  toastMessage,
  showText = false,
  size = "xs",
  variant = "ghost",
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!value) return;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopied(true);
      toast.success(
        toastMessage || (label ? `คัดลอก ${label} แล้ว` : "คัดลอกลงคลิปบอร์ดแล้ว"),
        { description: value.length > 48 ? `${value.slice(0, 48)}...` : value, duration: 2200 }
      );

      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("ไม่สามารถคัดลอกข้อมูลได้");
    }
  };

  const sizeClass =
    size === "xs"
      ? "h-6 px-1.5 text-[11px] gap-1"
      : size === "sm"
      ? "h-7 px-2 text-xs gap-1.5"
      : "h-8 px-2.5 text-xs gap-1.5";

  const variantClass =
    variant === "outline"
      ? "border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
      : variant === "subtle"
      ? "bg-slate-100 hover:bg-slate-200/80 text-slate-700"
      : "hover:bg-slate-100 text-slate-500 hover:text-[#0f4c5c]";

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "คัดลอกแล้ว" : `คัดลอก${label ? ` ${label}` : ""}`}
      aria-label={copied ? "คัดลอกแล้ว" : `คัดลอก${label ? ` ${label}` : ""}`}
      className={cn(
        "inline-flex items-center justify-center rounded-md font-medium transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f4c5c]/50 select-none shrink-0",
        sizeClass,
        copied
          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
          : variantClass,
        className
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600 animate-pop-in" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {showText && (
        <span>{copied ? "คัดลอกแล้ว" : label || "คัดลอก"}</span>
      )}
    </button>
  );
}


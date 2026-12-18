import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 ease-out active:scale-[0.97] active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f4c5c]/55 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100 disabled:active:translate-y-0 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#0f4c5c] text-white hover:bg-[#0c3d4a] shadow-xs hover:shadow-sm border border-[#0f4c5c]",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700 shadow-xs hover:shadow-sm border border-rose-600",
        outline:
          "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-400 shadow-2xs",
        secondary:
          "border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/80 hover:text-slate-900",
        ghost:
          "hover:bg-slate-100 hover:text-slate-900 text-slate-700 border border-transparent",
        link: "text-[#0f4c5c] hover:text-[#1e3a8a] underline-offset-4 hover:underline border border-transparent active:scale-100 active:translate-y-0",
        navy: "bg-[#1e3a8a] text-white hover:bg-[#172e6e] shadow-xs hover:shadow-sm border border-[#1e3a8a]",
        gold: "bg-amber-600 text-white font-medium hover:bg-amber-700 shadow-xs hover:shadow-sm border border-amber-600",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-md px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows an inline spinner, disables clicks, and sets aria-busy */
  loading?: boolean;
  /** Optional text shown while loading (defaults to children) */
  loadingText?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(
          buttonVariants({ variant, size, className }),
          loading && "cursor-wait"
        )}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            <span>{loadingText ?? children}</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };

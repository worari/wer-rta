import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#0f4c5c] text-white hover:bg-[#0c3d4a] shadow-xs border border-[#0f4c5c]",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700 shadow-xs border border-rose-600",
        outline:
          "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-400 shadow-2xs",
        secondary:
          "border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/80 hover:text-slate-900",
        ghost:
          "hover:bg-slate-100 hover:text-slate-900 text-slate-700 border border-transparent",
        link: "text-[#0f4c5c] hover:text-[#1e3a8a] underline-offset-4 hover:underline border border-transparent",
        navy: "bg-[#1e3a8a] text-white hover:bg-[#172e6e] shadow-xs border border-[#1e3a8a]",
        gold: "bg-amber-600 text-white font-medium hover:bg-amber-700 shadow-xs border border-amber-600",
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
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };

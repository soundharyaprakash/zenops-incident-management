"use client";

import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/utils";

const PRIMARY_STYLE =
  "bg-brand-500 text-white hover:bg-brand-600 dark:hover:bg-brand-400 border border-transparent font-medium shadow-glass hover:shadow-glass-hover";

const VARIANTS = {
  default: PRIMARY_STYLE,
  primary: PRIMARY_STYLE,
  secondary:
    "bg-surface dark:bg-raised text-text-default border border-border dark:ring-1 dark:ring-white/12 hover:bg-sunken dark:hover:bg-overlay font-medium shadow-subtle dark:shadow-none",
  ghost:
    "bg-transparent text-text-secondary hover:bg-sunken dark:hover:bg-raised hover:text-text-default border border-transparent",
  danger:
    "bg-danger text-white hover:opacity-95 border border-transparent font-medium shadow-glass-danger hover:shadow-glass-danger-hover",
  outline:
    "bg-transparent text-text-default border border-border-strong dark:ring-1 dark:ring-white/15 hover:bg-sunken dark:hover:bg-raised",
};

const SIZES = {
  xs: "h-6 px-2 text-[11px] leading-4 rounded-md",
  sm: "h-7 px-2.5 text-[12px] leading-4 rounded-button-sm",
  md: "h-8 px-3 text-[13px] rounded-button",
  lg: "h-9 px-4 text-[13px] rounded-button-lg",
  icon: "h-8 w-8 rounded-button p-0",
  "icon-sm": "h-7 w-7 rounded-button-sm p-0",
};

export const Button = React.forwardRef(function Button(
  { className, variant = "secondary", size = "md", asChild = false, ...props },
  ref
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      style={{ transition: "all 180ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
        VARIANTS[variant] || VARIANTS.secondary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    />
  );
});

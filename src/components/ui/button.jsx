"use client";

import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/utils";

const VARIANTS = {
  primary:
    "bg-primary text-primary-fg hover:opacity-90 border border-transparent font-medium",
  secondary:
    "bg-surface text-text border border-border hover:bg-surface-2 font-medium",
  ghost:
    "bg-transparent text-text hover:bg-surface-2 border border-transparent",
  danger:
    "bg-danger text-white hover:opacity-90 border border-transparent font-medium",
  outline:
    "bg-transparent text-text border border-border hover:bg-surface-2",
};

const SIZES = {
  xs: "h-6 px-2 text-xs rounded-[5px]",
  sm: "h-7 px-2.5 text-xs rounded-md",
  md: "h-8 px-3 text-[13px] rounded-md",
  lg: "h-9 px-4 text-[13px] rounded-md",
  icon: "h-8 w-8 rounded-md p-0",
  "icon-sm": "h-7 w-7 rounded-md p-0",
};

export const Button = React.forwardRef(function Button(
  { className, variant = "secondary", size = "md", asChild = false, ...props },
  ref
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-fast disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
        VARIANTS[variant] || VARIANTS.secondary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    />
  );
});

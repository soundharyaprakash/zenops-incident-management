"use client";

import React from "react";
import { cn } from "@/utils";

export const Input = React.forwardRef(function Input(
  { className, type = "text", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-3 py-1 text-[13px] text-text-default placeholder:text-text-muted hover:border-border-strong focus:bg-surface disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-fast",
        className
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef(function Textarea(
  { className, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[76px] w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-3 py-2 text-[13px] text-text-default placeholder:text-text-muted hover:border-border-strong focus:bg-surface disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-fast",
        className
      )}
      {...props}
    />
  );
});

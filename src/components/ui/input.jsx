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
        "flex h-8 w-full rounded-md border border-border bg-surface px-2.5 py-1 text-[13px] text-text placeholder:text-text-muted hover:bg-surface-2/60 focus:bg-surface disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-fast",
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
        "flex min-h-[76px] w-full rounded-md border border-border bg-surface px-2.5 py-2 text-[13px] text-text placeholder:text-text-muted hover:bg-surface-2/60 focus:bg-surface disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-fast",
        className
      )}
      {...props}
    />
  );
});

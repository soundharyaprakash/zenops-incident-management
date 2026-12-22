"use client";

import React from "react";
import { cn } from "@/utils";

/**
 * Surface card container matching ZenOps design tokens.
 * @param {{ variant?: "surface" | "raised" | "sunken", className?: string }} props
 */
export const Card = React.forwardRef(function Card(
  { className, variant = "surface", ...props },
  ref
) {
  const variantCls =
    variant === "raised"
      ? "bg-raised shadow-raised dark:shadow-none"
      : variant === "sunken"
      ? "bg-sunken shadow-none"
      : "bg-surface shadow-card dark:shadow-none";

  return (
    <div
      ref={ref}
      className={cn(
        "rounded-card border border-border text-text-default",
        variantCls,
        className
      )}
      {...props}
    />
  );
});

export const CardHeader = React.forwardRef(function CardHeader(
  { className, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      className={cn("flex flex-col space-y-1 p-4 sm:p-5", className)}
      {...props}
    />
  );
});

export const CardTitle = React.forwardRef(function CardTitle(
  { className, ...props },
  ref
) {
  return (
    <h3
      ref={ref}
      className={cn(
        "text-sm sm:text-base font-bold tracking-[-0.015em] text-text-default",
        className
      )}
      {...props}
    />
  );
});

export const CardDescription = React.forwardRef(function CardDescription(
  { className, ...props },
  ref
) {
  return (
    <p
      ref={ref}
      className={cn("text-xs text-text-muted", className)}
      {...props}
    />
  );
});

export const CardContent = React.forwardRef(function CardContent(
  { className, ...props },
  ref
) {
  return (
    <div ref={ref} className={cn("p-4 pt-0 sm:p-5 sm:pt-0", className)} {...props} />
  );
});

export const CardFooter = React.forwardRef(function CardFooter(
  { className, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      className={cn("flex items-center p-4 pt-0 sm:p-5 sm:pt-0", className)}
      {...props}
    />
  );
});

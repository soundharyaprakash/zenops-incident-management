"use client";
/* eslint-disable @next/next/no-img-element */

import React from "react";
import { cn } from "@/utils";

/**
 * ZenOps brand logo.
 * Kept inside `public/brand/`. No background, border, or padding box.
 *
 * @param {{
 *   collapsed?: boolean,
 *   surface?: "auto" | "dark" | "light",
 *   heightClass?: string,
 *   className?: string,
 * }} props
 * - `surface="auto"`: follows light/dark theme via `.dark` CSS rules (no flicker/hydration mismatch).
 * - `surface="dark"`: always renders `zenops-logo-dark.png` (e.g., navy `#0B1426` auth panel in light mode).
 * - `surface="light"`: always renders `zenops-logo-light.png`.
 */
export function BrandLogo({
  collapsed = false,
  surface = "auto",
  heightClass = "h-8",
  className,
}) {
  if (collapsed) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center w-8 h-8 shrink-0",
          className
        )}
        aria-label="ZenOps"
      >
        <svg
          width="28"
          height="16"
          viewBox="0 0 64 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="zenops-inf-grad" x1="0" y1="16" x2="64" y2="16" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1F5FFF" />
              <stop offset="55%" stopColor="#00C8F0" />
              <stop offset="100%" stopColor="#2EF0B0" />
            </linearGradient>
          </defs>
          <path
            d="M17.5 6C11.15 6 6 10.48 6 16C6 21.52 11.15 26 17.5 26C23.5 26 27.6 21.5 32 16C36.4 10.5 40.5 6 46.5 6C52.85 6 58 10.48 58 16C58 21.52 52.85 26 46.5 26C40.5 26 36.4 21.5 32 16C27.6 10.5 23.5 6 17.5 6Z"
            stroke="url(#zenops-inf-grad)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (surface === "dark") {
    return (
      <span className={cn("inline-flex items-center select-none shrink-0", className)}>
        <img
          src="/brand/zenops-logo-dark.png"
          alt="ZenOps"
          className={cn(heightClass, "w-auto object-contain block")}
        />
      </span>
    );
  }

  if (surface === "light") {
    return (
      <span className={cn("inline-flex items-center select-none shrink-0", className)}>
        <img
          src="/brand/zenops-logo-light.png"
          alt="ZenOps"
          className={cn(heightClass, "w-auto object-contain block")}
        />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center select-none shrink-0", className)}>
      <img
        src="/brand/zenops-logo-light.png"
        alt="ZenOps"
        className={cn("zenops-logo-light", heightClass, "w-auto object-contain")}
      />
      <img
        src="/brand/zenops-logo-dark.png"
        alt="ZenOps"
        className={cn("zenops-logo-dark", heightClass, "w-auto object-contain")}
      />
    </span>
  );
}

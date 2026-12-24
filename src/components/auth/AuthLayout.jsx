"use client";
/* eslint-disable @next/next/no-img-element */

import React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Clock, Flame, Moon, Route, Sun } from "lucide-react";
import { BrandLogo } from "@/components/itsm/BrandLogo";
import { Button } from "@/components/ui/button";
import { IncidentFlowVisual } from "./IncidentFlowVisual";

const FEATURES = [
  {
    icon: Route,
    title: "Smart routing",
    desc: "CI, service & category rules route every ticket on intake.",
  },
  {
    icon: Clock,
    title: "Live SLA clocks",
    desc: "Business-calendar response & resolution timers with pause/resume.",
  },
  {
    icon: Flame,
    title: "Major incident command",
    desc: "War room, stakeholder updates & mandatory PIR governance.",
  },
];

/**
 * Shared split layout for all ZenOps Incident Management auth pages.
 * Designed to fit 1366x768 without page scroll; hides left panel below 1024px.
 */
export function AuthLayout({ children, title, subtitle }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col lg:flex-row bg-app text-text-default">
      {/* Left Brand Panel (~42%, hidden below 1024px) */}
      <aside className="hidden lg:flex lg:w-[42%] shrink-0 flex-col justify-between bg-[#0B1426] text-white p-8 xl:p-10 relative overflow-hidden">
        {/* Subtle brand gradient atmospheric glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#0166FC]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-[#34F4B8]/10 blur-3xl"
        />

        <div className="relative z-10 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/login" aria-label="ZenOps Incident Management" className="inline-flex items-center shrink-0">
              <BrandLogo surface="dark" heightClass="h-10" />
            </Link>
            <span className="inline-flex items-center rounded-full border border-[#01B5F9]/35 bg-[#01B5F9]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#7CE7FF]">
              Enterprise Incident Management
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-[30px] xl:text-[34px] font-bold leading-[1.15] tracking-tight text-white">
              Detect it early.
              <span
                className="block bg-clip-text text-transparent mt-0.5"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, #0166FC 0%, #01B5F9 35%, #06DAE1 70%, #34F4B8 100%)",
                }}
              >
                Resolve it before users feel it.
              </span>
            </h1>
          </div>

          <ul className="space-y-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <li key={feat.title} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-[#06DAE1]">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white">{feat.title}</div>
                    <div className="text-xs text-slate-400 leading-snug">{feat.desc}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Signature Visual */}
        <div className="relative z-10 mt-6">
          <IncidentFlowVisual />
        </div>
      </aside>

      {/* Right Form Panel (~58%) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 relative bg-app">
        {/* Top bar: compact brand header (< 1024px) + theme toggle */}
        <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between">
          <Link href="/login" aria-label="ZenOps" className="lg:hidden inline-flex items-center shrink-0">
            <BrandLogo surface="auto" heightClass="h-10" />
          </Link>
          <span className="hidden lg:inline-block text-[11px] text-text-muted">
            ZenDev Software Technologies · Demo Environment
          </span>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Toggle theme"
            title="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Moon className="h-4 w-4 dark:hidden" strokeWidth={1.5} />
            <Sun className="h-4 w-4 hidden dark:block" strokeWidth={1.5} />
          </Button>
        </header>

        {/* Centered Form Card */}
        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 pb-6 overflow-y-auto">
          <div className="w-full max-w-[420px] rounded-xl border border-border bg-surface p-5 sm:p-6 shadow-card animate-fade-in-up">
            {(title || subtitle) && (
              <div className="mb-4 space-y-1">
                {title && (
                  <h2 className="text-lg font-bold tracking-tight text-text-default">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-xs text-text-muted">{subtitle}</p>
                )}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

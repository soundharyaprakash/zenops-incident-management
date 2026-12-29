"use client";

import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, Filter, UserCheck } from "lucide-react";
import { cn } from "@/utils";

const STAGES = [
  {
    id: "alert",
    label: "Alert",
    icon: Activity,
    detail: "Prometheus detects VPN gateway latency & opens P1 alert.",
    slaSec: 18,
    color: "#F4506E",
    statusText: "P1 · Detecting",
  },
  {
    id: "triage",
    label: "Triage",
    icon: Filter,
    detail: "Deduplicates fingerprint, links CI & evaluates P1 priority.",
    slaSec: 13,
    color: "#01B5F9",
    statusText: "Priority P1",
  },
  {
    id: "assigned",
    label: "Assigned",
    icon: UserCheck,
    detail: "Smart routing assigns Network Ops & starts response SLA.",
    slaSec: 7,
    color: "#0166FC",
    statusText: "Network Ops",
  },
  {
    id: "resolved",
    label: "Resolved",
    icon: CheckCircle2,
    detail: "Fix verified, SLA met & post-incident timeline captured.",
    slaSec: 0,
    color: "#34F4B8",
    statusText: "SLA Met",
  },
];

/**
 * Animated "Incident flow" visual for the AuthLayout left panel.
 * Respects `prefers-reduced-motion` (stops auto-stepping when reduced motion is preferred).
 */
export function IncidentFlowVisual() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STAGES.length);
    }, 2200);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const displayIdx = hoveredIdx !== null ? hoveredIdx : activeIdx;
  const stage = STAGES[displayIdx];
  const isResolved = displayIdx === STAGES.length - 1;

  // Ring geometry for SLA countdown
  const radius = 13;
  const circumference = 2 * Math.PI * radius;
  const progress = isResolved ? 1 : (3 - displayIdx) / 3;
  const dashOffset = circumference * (1 - progress);
  const cardLeftPct = (displayIdx / (STAGES.length - 1)) * 100;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3.5 backdrop-blur-sm">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-slate-300">
          Incident flow
        </span>
        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-400">
          Sample flow
        </span>
      </div>

      {/* Nodes & Animated Gradient Connectors */}
      <div className="relative pt-1 pb-1">
        {/* Background + animated gradient path line */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 12"
          preserveAspectRatio="none"
          className="absolute top-[22px] left-[22px] right-[22px] h-3 w-[calc(100%-44px)] pointer-events-none"
        >
          <defs>
            <linearGradient id="zen-flow-line" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0166FC" />
              <stop offset="35%" stopColor="#01B5F9" />
              <stop offset="70%" stopColor="#06DAE1" />
              <stop offset="100%" stopColor="#34F4B8" />
            </linearGradient>
          </defs>
          <line x1="0" y1="6" x2="360" y2="6" stroke="rgba(148,163,184,0.22)" strokeWidth="2" />
          <line
            x1="0"
            y1="6"
            x2={(displayIdx / (STAGES.length - 1)) * 360}
            y2="6"
            stroke="url(#zen-flow-line)"
            strokeWidth="2.5"
            strokeLinecap="round"
            style={{ transition: reducedMotion ? "none" : "x2 550ms cubic-bezier(0.22,1,0.36,1)" }}
          />
          {!reducedMotion && (
            <circle r="3.5" cy="6" fill="#34F4B8" opacity="0.9">
              <animate
                attributeName="cx"
                from="0"
                to="360"
                dur="4s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                dur="4s"
                repeatCount="indefinite"
              />
            </circle>
          )}
        </svg>

        <div className="relative grid grid-cols-4 gap-1">
          {STAGES.map((st, idx) => {
            const Icon = st.icon;
            const active = idx === displayIdx;
            const passed = idx < displayIdx;
            return (
              <button
                key={st.id}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                aria-label={`${st.label}: ${st.detail}`}
                className="group flex flex-col items-center gap-1.5 cursor-pointer outline-none"
              >
                <span
                  className={cn(
                    "relative flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300",
                    active &&
                      "scale-110 border-[#06DAE1] bg-[#0F2442] text-white shadow-[0_0_16px_rgba(1,181,249,0.45)]",
                    passed &&
                      "border-[#34F4B8]/60 bg-[#0D2E2C] text-[#34F4B8]",
                    !active && !passed && "border-white/15 bg-[#0E1A30] text-slate-400"
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span
                  className={cn(
                    "text-[11px] font-medium transition-colors",
                    active ? "text-white" : passed ? "text-[#34F4B8]/90" : "text-slate-400"
                  )}
                >
                  {st.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Moving Sample Ticket Card with SLA Ring */}
      <div className="relative pt-1">
        <div
          className="rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2.5 transition-all duration-500"
          style={{
            borderColor: isResolved ? "rgba(52,244,184,0.45)" : "rgba(1,181,249,0.35)",
            backgroundColor: isResolved ? "rgba(15,169,143,0.14)" : "rgba(15,31,58,0.85)",
          }}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold",
                  isResolved ? "bg-[#34F4B8]/20 text-[#34F4B8]" : "bg-rose-500/20 text-rose-300"
                )}
              >
                P1
              </span>
              <span className="font-mono text-[11px] font-semibold text-white">
                INC-000100
              </span>
              <span className="text-[11px] text-slate-300 truncate">
                VPN down
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight line-clamp-1">
              {stage.detail}
            </p>
          </div>

          {/* SLA Countdown Ring */}
          <div className="relative h-9 w-9 shrink-0 flex items-center justify-center">
            <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
              <circle
                cx="18"
                cy="18"
                r={radius}
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r={radius}
                fill="none"
                stroke={isResolved ? "#34F4B8" : "#01B5F9"}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: reducedMotion ? "none" : "stroke-dashoffset 500ms ease-out, stroke 300ms ease" }}
              />
            </svg>
            <span
              className={cn(
                "absolute font-mono text-[9px] font-bold tabular-nums",
                isResolved ? "text-[#34F4B8]" : "text-white"
              )}
            >
              {isResolved ? "OK" : `${stage.slaSec}m`}
            </span>
          </div>
        </div>

        {/* Subtle indicator dot showing ticket position across the 4 stages */}
        <div className="mt-2 h-0.5 w-full rounded-full bg-white/5 relative overflow-hidden">
          <div
            className="absolute top-0 h-full w-1/4 rounded-full"
            style={{
              left: `${(cardLeftPct * 3) / 4}%`,
              background: isResolved
                ? "#34F4B8"
                : "linear-gradient(90deg, #0166FC 0%, #01B5F9 60%, #06DAE1 100%)",
              transition: reducedMotion ? "none" : "left 550ms cubic-bezier(0.22,1,0.36,1)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

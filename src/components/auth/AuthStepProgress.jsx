"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/utils";

const STEPS = [
  { id: 1, label: "Email" },
  { id: 2, label: "Verify OTP" },
  { id: 3, label: "Reset password" },
];

export function AuthStepProgress({ currentStep = 1 }) {
  return (
    <nav aria-label="Password reset progress" className="mb-4">
      <ol className="flex items-center gap-2">
        {STEPS.map((step, idx) => {
          const done = step.id < currentStep;
          const active = step.id === currentStep;
          return (
            <React.Fragment key={step.id}>
              <li className="flex items-center gap-1.5 shrink-0">
                <span
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                    done && "bg-success text-white",
                    active && "bg-gradient-to-r from-[#0166FC] to-[#01B5F9] text-white shadow-sm",
                    !done && !active && "bg-sunken border border-border text-text-muted"
                  )}
                >
                  {done ? <Check className="h-3 w-3" strokeWidth={3} /> : step.id}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-medium whitespace-nowrap",
                    active ? "text-text-default" : done ? "text-success" : "text-text-muted"
                  )}
                >
                  {step.label}
                </span>
              </li>
              {idx < STEPS.length - 1 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    "h-[2px] flex-1 rounded-full transition-colors",
                    step.id < currentStep
                      ? "bg-success"
                      : "bg-border"
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

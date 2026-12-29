"use client";

import React from "react";
import { Check, Circle } from "lucide-react";
import { evaluatePasswordStrength } from "@/lib/auth/demoAuth";
import { cn } from "@/utils";

const SCORE_COLORS = [
  "bg-border",
  "bg-danger",
  "bg-warning",
  "bg-warning",
  "bg-[#01B5F9]",
  "bg-[#34F4B8]",
];

export function PasswordStrength({ password = "", showChecklist = true }) {
  const { score, max, label, rules } = evaluatePasswordStrength(password);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-text-muted">Password strength</span>
        <span
          className={cn(
            "font-medium",
            score === 0 && "text-text-muted",
            score >= 1 && score <= 2 && "text-danger",
            score === 3 && "text-warning",
            score === 4 && "text-primary",
            score === 5 && "text-success"
          )}
        >
          {label}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={max} aria-label="Password strength">
        {Array.from({ length: max }).map((_, idx) => (
          <span
            key={idx}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-200",
              idx < score ? SCORE_COLORS[score] : "bg-sunken border border-border"
            )}
          />
        ))}
      </div>

      {showChecklist && (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 text-[11px]">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className={cn(
                "flex items-center gap-1.5 transition-colors",
                rule.met ? "text-success" : "text-text-muted"
              )}
            >
              {rule.met ? (
                <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} />
              ) : (
                <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" />
              )}
              <span className="truncate">{rule.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

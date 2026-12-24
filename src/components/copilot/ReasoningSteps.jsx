"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, CheckCircle2 } from "lucide-react";

export function ReasoningSteps({ steps = [], defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (!steps?.length) return null;
  return (
    <div className="mb-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-[10.5px] font-medium text-text-muted hover:text-text-default cursor-pointer"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <span>{steps.length} reasoning step{steps.length === 1 ? "" : "s"}</span>
      </button>
      {open && (
        <ul className="mt-1 space-y-1 pl-1 text-[10.5px] text-text-muted">
          {steps.map((step, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 text-success shrink-0" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

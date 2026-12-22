"use client";

import React from "react";
import { ErrorState } from "@/components/itsm/ErrorState";

export default function IncidentsErrorBoundary({ error, reset }) {
  return (
    <div className="max-w-2xl mx-auto py-8">
      <ErrorState
        title="Something went wrong in Incident Management"
        message={error?.message || "A client error interrupted rendering. Retry to recover."}
        errorId={`ERR-${Date.now().toString(36).toUpperCase()}`}
        onRetry={() => reset?.()}
      />
    </div>
  );
}

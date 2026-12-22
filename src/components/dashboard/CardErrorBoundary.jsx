"use client";

import React from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Per-card error boundary so a single failing widget never breaks the dashboard.
 */
export class CardErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-lg border border-border bg-surface p-5 flex flex-col items-center justify-center text-center gap-2 min-h-[160px]">
          <AlertCircle className="h-5 w-5 text-danger" strokeWidth={1.5} />
          <p className="text-[12px] text-text-muted">Couldn&apos;t load this section.</p>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => this.setState({ hasError: false })}
          >
            <RotateCw className="h-3 w-3" /> Retry
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

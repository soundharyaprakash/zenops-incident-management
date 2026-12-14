"use client";

import React, { useState } from "react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { StateStepper } from "@/components/itsm/StateStepper";
import { JournalComposer } from "@/components/itsm/JournalComposer";
import { JournalEntry } from "@/components/itsm/JournalEntry";
import { ReferencePicker } from "@/components/itsm/ReferencePicker";
import { DependentSelect } from "@/components/itsm/DependentSelect";
import { KpiTile } from "@/components/itsm/KpiTile";
import { EmptyState } from "@/components/itsm/EmptyState";
import { TableSkeleton } from "@/components/itsm/Skeletons";
import { AiSuggestionChip } from "@/components/itsm/AiSuggestionChip";
import { MiniDependencyGraph } from "@/components/itsm/MiniDependencyGraph";
import { AuditTimeline } from "@/components/itsm/AuditTimeline";
import { ALL_STATES } from "@/lib/rules/stateMachine";
import { CATEGORY_TREE } from "@/data/services";
import { USERS } from "@/data/users";
import { useIncidentStore } from "@/store/useIncidentStore";

export default function DevComponentsPage() {
  const incidents = useIncidentStore((s) => s.incidents);
  const sample = incidents[0];
  const [pickedUser, setPickedUser] = useState("usr-01");
  const [cat, setCat] = useState("Network");
  const [sub, setSub] = useState("VPN");

  const now = Date.now();
  const slaOnTrack = { targetMinutes: 240, startedAt: new Date(now - 30 * 60_000).toISOString(), calendar: "IST 24x7" };
  const slaAtRisk = { targetMinutes: 240, startedAt: new Date(now - 231 * 60_000).toISOString(), calendar: "IST 24x7" };
  const slaBreached = { targetMinutes: 240, startedAt: new Date(now - 265 * 60_000).toISOString(), calendar: "IST 24x7" };
  const slaPaused = { targetMinutes: 240, startedAt: new Date(now - 90 * 60_000).toISOString(), isPaused: true, pausedAt: new Date(now - 10 * 60_000).toISOString(), calendar: "IST Business Hours" };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-lg font-semibold">ZenOps ITSM Component Library</h1>
        <p className="text-xs text-text-muted">
          All reusable components in light/dark themes. Toggle theme from the top bar to audit contrast.
        </p>
      </div>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">Priority & State Badges</h2>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((p) => (
            <PriorityBadge key={p} priority={p} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_STATES.map((s) => (
            <StateBadge key={s} state={s} />
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">SLA Timers (Shared 1s Ticker)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SlaTimer sla={slaOnTrack} />
          <SlaTimer sla={slaAtRisk} />
          <SlaTimer sla={slaBreached} />
          <SlaTimer sla={slaPaused} />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">RecordId, UserChip, CiChip</h2>
        <div className="flex flex-wrap items-center gap-4">
          <RecordId id="INC-000100" />
          <UserChip userId="usr-01" showTitle />
          <UserChip userId="usr-system" />
          <UserChip />
          <CiChip ciId="ci-vpn-gw" />
          <CiChip ciId="ci-web-prd-03" />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">StateStepper & AiSuggestionChip</h2>
        {sample && <StateStepper incident={sample} />}
        <div className="max-w-md">
          <AiSuggestionChip
            label="Software › Email"
            confidence={92}
            onAccept={() => {}}
            onDismiss={() => {}}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">KpiTile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <KpiTile label="Open Incidents" value={48} delta="+6%" isPositive={false} sparkline={[32, 36, 35, 41, 44, 48]} />
          <KpiTile label="SLA Compliance" value="94.2%" delta="+1.8%" isPositive deltaPositiveGood sparkline={[89, 91, 90, 92, 93, 94.2]} />
          <KpiTile label="MTTR" value="3h 18m" delta="-12m" isPositive={false} sparkline={[240, 230, 215, 210, 204, 198]} />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">ReferencePicker & DependentSelect</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ReferencePicker
            value={pickedUser}
            onChange={setPickedUser}
            items={USERS.map((u) => ({ id: u.id, label: u.name, sublabel: `${u.department} · ${u.location}` }))}
          />
          <DependentSelect
            tree={CATEGORY_TREE}
            category={cat}
            subcategory={sub}
            onCategoryChange={setCat}
            onSubcategoryChange={setSub}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">JournalComposer & JournalEntry</h2>
        <JournalComposer onSubmit={async () => {}} />
        <JournalEntry
          entry={{
            id: "demo-1",
            type: "work_note",
            authorId: "usr-08",
            createdAt: new Date(now - 12 * 60_000).toISOString(),
            body: "Internal note: Checking BGP peer status on Company-VPN-GW-01.",
          }}
        />
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">MiniDependencyGraph & AuditTimeline</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MiniDependencyGraph ciId="ci-vpn-gw" />
          <AuditTimeline audit={sample?.audit || []} />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">EmptyState & TableSkeleton</h2>
        <EmptyState title="No incidents match" description="Try clearing one of your active filters." />
        <TableSkeleton rows={3} />
      </section>
    </div>
  );
}

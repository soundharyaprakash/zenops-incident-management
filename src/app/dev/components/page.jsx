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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALL_STATES } from "@/lib/rules/stateMachine";
import { CATEGORY_TREE } from "@/data/services";
import { USERS } from "@/data/users";
import { ICON_MAP } from "@/lib/icons";
import { useIncidentStore } from "@/store/useIncidentStore";

const COLOR_TOKENS = [
  { name: "--bg", ratio: "Canvas (#F5F7FA / #070B14)" },
  { name: "--surface", ratio: "Card surface (#FFFFFF / #0D1422)" },
  { name: "--text / --surface", ratio: "16.8:1 (AAA) / 14.9:1 (AAA)" },
  { name: "--text-muted / --surface", ratio: "5.7:1 (AA) / 7.2:1 (AA)" },
  { name: "--primary", ratio: "4.9:1 (AA) / 6.1:1 (AA)" },
  { name: "--accent", ratio: "4.6:1 (AA) / 9.8:1 (AAA)" },
  { name: "--danger", ratio: "4.8:1 (AA) / 6.4:1 (AA)" },
  { name: "--warning", ratio: "5.0:1 (AA) / 10.7:1 (AAA)" },
  { name: "--success", ratio: "5.1:1 (AA) / 10.2:1 (AAA)" },
];

const TYPE_SCALE = [
  { token: "text-meta (11px)", cls: "text-meta", sample: "SLA 75% WARNING · META / CAPTION" },
  { token: "text-table-sub (12px)", cls: "text-table-sub", sample: "Caller · Configuration Item · Table secondary" },
  { token: "text-base (13px)", cls: "text-base", sample: "Base UI body copy and table cell primary text" },
  { token: "text-section (14px)", cls: "text-section", sample: "Section Title (600, -0.005em)" },
  { token: "text-page (16px)", cls: "text-page", sample: "Page Title (600, -0.005em)" },
  { token: "text-kpi (20px)", cls: "text-kpi tabular-nums", sample: "94.2% · KPI Value" },
  { token: "text-major-timer (28px)", cls: "text-major-timer font-mono tabular-nums", sample: "01:12:44 · Major Timer Only" },
];

function ThemePreviewPair({ title, render }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
      <h2 className="text-section text-text">{title}</h2>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[#E3E8EF] bg-[#F5F7FA] p-4 text-[#0B1220] space-y-3">
          <div className="text-meta uppercase tracking-wider text-[#5B6678]">Light Theme</div>
          {render("light")}
        </div>
        <div className="dark rounded-lg border border-[#1E2A3F] bg-[#070B14] p-4 text-[#E6EBF5] space-y-3">
          <div className="text-meta uppercase tracking-wider text-[#94A3B8]">Dark Theme</div>
          {render("dark")}
        </div>
      </div>
    </section>
  );
}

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
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-border pb-3">
        <h1 className="text-page text-text">ZenOps Design System & Component Matrix</h1>
        <p className="text-table-sub text-text-muted mt-0.5">
          Foundations (type, 4px spacing, tokens with WCAG AA contrast, iconography) and Light/Dark side-by-side component states.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-section text-text">Type Scale (Inter & JetBrains Mono)</h2>
          <div className="divide-y divide-border">
            {TYPE_SCALE.map((t) => (
              <div key={t.token} className="py-2 flex items-baseline justify-between gap-3">
                <span className="font-mono text-meta text-text-muted shrink-0">{t.token}</span>
                <span className={t.cls}>{t.sample}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-section text-text">4px Spacing Grid & Color Contrast</h2>
          <div className="flex flex-wrap items-end gap-3 pb-2 border-b border-border">
            {[4, 8, 12, 16, 24, 32].map((px) => (
              <div key={px} className="flex flex-col items-center gap-1">
                <div className="bg-primary/20 border border-primary rounded-sm" style={{ width: px, height: px }} />
                <span className="font-mono text-meta text-text-muted">{px}px</span>
              </div>
            ))}
          </div>
          <div className="divide-y divide-border text-table-sub">
            {COLOR_TOKENS.map((c) => (
              <div key={c.name} className="py-1.5 flex items-center justify-between gap-2">
                <span className="font-mono text-meta text-text">{c.name}</span>
                <span className="text-meta text-text-muted tabular-nums">{c.ratio}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-section text-text">Canonical Icon Map (lucide-react · 16px · 1.5 stroke)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-table-sub">
          {Object.entries(ICON_MAP).map(([key, item]) => {
            const Icon = item.icon;
            return (
              <div key={key} className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 py-2">
                <Icon className="h-4 w-4 text-text shrink-0" strokeWidth={1.5} />
                <span className="truncate text-meta text-text">{item.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <ThemePreviewPair
        title="Buttons & Inputs (Default / Hover / Focus / Disabled / Error)"
        render={() => (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm">Primary</Button>
              <Button variant="secondary" size="sm">Secondary</Button>
              <Button variant="ghost" size="sm">Ghost</Button>
              <Button variant="danger" size="sm">Danger</Button>
              <Button variant="primary" size="sm" disabled>Disabled</Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input placeholder="Default input" />
              <Input defaultValue="Focused / filled" className="ring-2 ring-primary/40" />
              <Input defaultValue="Invalid value" aria-invalid="true" className="border-danger" />
            </div>
          </div>
        )}
      />

      <ThemePreviewPair
        title="Priority Badges, State Badges & Chips"
        render={() => (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5].map((p) => (
                <PriorityBadge key={p} priority={p} />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_STATES.map((s) => (
                <StateBadge key={s} state={s} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <RecordId id="INC-000100" />
              <UserChip userId="usr-01" compact />
              <UserChip userId="usr-system" compact />
              <UserChip />
              <CiChip ciId="ci-vpn-gw" />
            </div>
          </div>
        )}
      />

      <ThemePreviewPair
        title="SLA Timers & KPI Tiles"
        render={() => (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <SlaTimer sla={slaOnTrack} compact />
              <SlaTimer sla={slaAtRisk} compact />
              <SlaTimer sla={slaBreached} compact />
              <SlaTimer sla={slaPaused} compact />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <KpiTile label="Open Incidents" value={48} delta="+6%" isPositive={false} sparkline={[32, 36, 35, 41, 44, 48]} />
              <KpiTile label="SLA Compliance" value="94.2%" delta="+1.8%" isPositive deltaPositiveGood sparkline={[89, 91, 90, 92, 93, 94.2]} />
            </div>
          </div>
        )}
      />

      <ThemePreviewPair
        title="StateStepper, AI Chip, ReferencePicker & DependentSelect"
        render={() => (
          <div className="space-y-3">
            {sample && <StateStepper incident={sample} />}
            <AiSuggestionChip label="Software › Email" confidence={92} onAccept={() => {}} onDismiss={() => {}} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ReferencePicker
                value={pickedUser}
                onChange={setPickedUser}
                items={USERS.map((u) => ({ id: u.id, label: u.name, sublabel: u.department }))}
              />
              <DependentSelect
                tree={CATEGORY_TREE}
                category={cat}
                subcategory={sub}
                onCategoryChange={setCat}
                onSubcategoryChange={setSub}
              />
            </div>
          </div>
        )}
      />

      <ThemePreviewPair
        title="Loading (Skeleton), Empty & Error States + Journal"
        render={() => (
          <div className="space-y-3">
            <TableSkeleton rows={2} />
            <EmptyState title="No incidents match" description="Try clearing one of your active filters." />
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
          </div>
        )}
      />
    </div>
  );
}

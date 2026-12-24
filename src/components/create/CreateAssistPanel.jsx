"use client";

import React from "react";
import Link from "next/link";
import { Flame, Sparkles, GitBranch, BookOpen, ExternalLink, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AiSuggestionChip } from "@/components/itsm/AiSuggestionChip";
import { StateBadge } from "@/components/itsm/StateBadge";

export function CreateAssistPanel({
  aiSuggestion,
  aiDismissed,
  aiAccepted,
  onAcceptAi,
  onDismissAi,
  assist,
  parentId,
  setValue,
  attachedKbIds,
  setAttachedKbIds,
  selectedCi,
}) {
  return (
    <aside className="space-y-3 lg:sticky lg:top-20">
      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Live Assist
        </div>

        {/* 1. AI Categorization */}
        {aiSuggestion && !aiDismissed && (
          <AiSuggestionChip
            label={`${aiSuggestion.category} › ${aiSuggestion.subcategory}`}
            confidence={aiSuggestion.confidence}
            accepted={aiAccepted}
            onAccept={onAcceptAi}
            onDismiss={onDismissAi}
          />
        )}

        {/* 2. Active Major Incident Match */}
        {assist.majorMatches.length > 0 && (
          <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-danger">
              <Flame className="h-3.5 w-3.5" /> Active Major Incident
            </div>
            {assist.majorMatches.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="font-medium text-text">
                  <span className="font-mono">{m.id}</span> · {m.shortDescription}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="xs"
                    variant={parentId === m.id ? "primary" : "secondary"}
                    onClick={() => setValue("parentId", parentId === m.id ? "" : m.id)}
                  >
                    <GitBranch className="h-3 w-3" />
                    {parentId === m.id ? "Linked as child ✓" : "Link as child"}
                  </Button>
                  <Link href={`/incidents/major/${m.id}`} className="text-primary hover:underline">
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 3. Possible Duplicates */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Possible Duplicates ({assist.duplicates.length})
          </div>
          {assist.duplicates.length === 0 ? (
            <p className="text-xs text-text-muted">
              Type a short description to scan for similar open incidents.
            </p>
          ) : (
            <div className="space-y-1.5">
              {assist.duplicates.map((d) => (
                <div key={d.id} className="rounded-md border border-border bg-surface-2 p-2 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-primary">{d.id}</span>
                    <StateBadge state={d.state} />
                  </div>
                  <div className="text-text line-clamp-2">{d.shortDescription}</div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setValue("parentId", d.id)}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      {parentId === d.id ? "Linked ✓" : "Link as child"}
                    </button>
                    <Link href={`/incidents/${d.id}`} className="text-text-muted hover:text-text inline-flex items-center gap-0.5">
                      Open <ExternalLink className="h-2.5 w-2.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Suggested Knowledge / Known Errors */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Knowledge & Known Errors ({assist.knowledge.length})
          </div>
          {assist.knowledge.length === 0 ? (
            <p className="text-xs text-text-muted">
              Relevant KB articles and Known Error workarounds appear here automatically.
            </p>
          ) : (
            <div className="space-y-1.5">
              {assist.knowledge.map((kb) => {
                const attached = attachedKbIds.includes(kb.id);
                return (
                  <div key={kb.id} className="rounded-md border border-border bg-surface-2 p-2 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-accent">{kb.id}</span>
                      <span className="text-[10px] text-text-muted">{kb.type}</span>
                    </div>
                    <div className="font-medium text-text">{kb.title}</div>
                    <div className="text-[11px] text-text-muted line-clamp-2">{kb.workaround}</div>
                    <Button
                      type="button"
                      size="xs"
                      variant={attached ? "primary" : "outline"}
                      onClick={() =>
                        setAttachedKbIds((prev) =>
                          attached ? prev.filter((x) => x !== kb.id) : [...prev, kb.id]
                        )
                      }
                    >
                      {attached ? (
                        <><Check className="h-3 w-3" /> Attached</>
                      ) : (
                        <><BookOpen className="h-3 w-3" /> Attach to incident</>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Recent Changes on Selected CI */}
        {selectedCi && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
              Recent Changes on {selectedCi.name}
            </div>
            {selectedCi.recentChanges?.length ? (
              <div className="space-y-1.5">
                {selectedCi.recentChanges.map((chg) => (
                  <div key={chg.id} className="rounded-md border border-border bg-surface-2 p-2 text-xs">
                    <div className="font-mono text-[11px] text-primary">{chg.id}</div>
                    <div className="text-text">{chg.title}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted">No recent changes recorded.</p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

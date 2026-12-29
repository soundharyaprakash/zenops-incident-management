"use client";

import React, { useState } from "react";
import { Lock, Mail, Send, BookOpen, MessageSquarePlus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getCannedResponses, getKnowledgeArticles } from "@/services/incident-service";

const CANNED_RESPONSES = getCannedResponses();
const KNOWLEDGE_ARTICLES = getKnowledgeArticles();
import { cn } from "@/utils";

/**
 * Journal composer with Work note (internal) vs Additional comment (emails caller) toggle,
 * canned responses, knowledge article insert, and optional caller-reply simulation.
 */
export function JournalComposer({
  onSubmit,
  showSimulateCaller = false,
  onSimulateCallerReply,
  submitting = false,
  allowWorkNotes = true,
}) {
  const [mode, setMode] = useState(allowWorkNotes ? "work_note" : "comment"); // 'work_note' | 'comment'
  const [body, setBody] = useState("");
  const effectiveMode = allowWorkNotes ? mode : "comment";

  const handleSend = async (e) => {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    await onSubmit?.({ type: effectiveMode, body: body.trim() });
    setBody("");
  };

  return (
    <form
      onSubmit={handleSend}
      className={cn(
        "rounded-lg border p-3 transition-colors duration-fast",
        effectiveMode === "work_note"
          ? "border-warning-border bg-warning-bg/30"
          : "border-info-border/70 bg-surface"
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <div className="inline-flex rounded-md border border-border bg-surface-2 p-0.5">
          {allowWorkNotes && (
            <button
              type="button"
              onClick={() => setMode("work_note")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                effectiveMode === "work_note"
                  ? "bg-warning-bg text-warning border border-warning-border"
                  : "text-text-muted hover:text-text"
              )}
            >
              <Lock className="h-3 w-3" />
              Work note (Internal)
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode("comment")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              effectiveMode === "comment"
                ? "bg-info-bg text-info border border-info-border"
                : "text-text-muted hover:text-text"
            )}
          >
            <Mail className="h-3 w-3" />
            Additional comment
          </button>
        </div>

        <span className="text-[11px] text-text-muted">
          {effectiveMode === "work_note"
            ? "Visible to IT staff only"
            : "Visible to caller · will email caller"}
        </span>
      </div>

      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSend(e);
          }
        }}
        placeholder={
          effectiveMode === "work_note"
            ? "Add internal investigation notes, @mention teammates… (⌘+Enter to post)"
            : "Write a response to the caller… (⌘+Enter to send)"
        }
        rows={3}
        className="bg-surface"
      />

      <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" size="xs" variant="ghost">
                <MessageSquarePlus className="h-3.5 w-3.5" /> Canned
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Canned Responses</DropdownMenuLabel>
              {CANNED_RESPONSES.map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  onClick={() => setBody((prev) => (prev ? `${prev}\n${c.text}` : c.text))}
                >
                  <span className="truncate">{c.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" size="xs" variant="ghost">
                <BookOpen className="h-3.5 w-3.5" /> Insert KB
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>Knowledge & Known Errors</DropdownMenuLabel>
              {KNOWLEDGE_ARTICLES.map((kb) => (
                <DropdownMenuItem
                  key={kb.id}
                  onClick={() =>
                    setBody((prev) =>
                      prev
                        ? `${prev}\n[${kb.id}] ${kb.title}: ${kb.workaround}`
                        : `[${kb.id}] ${kb.title}\nWorkaround: ${kb.workaround}`
                    )
                  }
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-[11px] text-primary">{kb.id}</span>
                    <span className="truncate text-xs">{kb.title}</span>
                  </div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {showSimulateCaller && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onSimulateCallerReply}
              title="Demo helper: simulate caller replying while On Hold"
            >
              <User className="h-3 w-3" /> Simulate caller reply
            </Button>
          )}
        </div>

        <Button
          type="submit"
          size="sm"
          variant="primary"
          disabled={!body.trim() || submitting}
        >
          <Send className="h-3.5 w-3.5" />
          {effectiveMode === "work_note" ? "Post work note" : "Send comment"}
        </Button>
      </div>
    </form>
  );
}

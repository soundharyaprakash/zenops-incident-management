"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { useCopilot } from "./CopilotProvider";
import {
  getSuggestedPromptsForContext,
  mergeFollowUpSuggestions,
} from "@/lib/copilot/suggestedPrompts";
import { MarkdownText } from "./MarkdownText";
import { CopilotCardRenderer } from "./CopilotCards";
import { ReasoningSteps } from "./ReasoningSteps";
import { SourceChips } from "./SourceChips";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { cn } from "@/utils";

export function CopilotPanel({ anchor = null }) {
  const { formatDateTime } = useTimezone();
  const formatMsgTime = (iso) => formatDateTime(iso, { includeAbbreviation: true });
  const {
    isOpen,
    close,
    messages,
    isThinking,
    isStreaming,
    insights,
    contextChipDismissed,
    dismissContextChip,
    sendMessage,
    regenerateMessage,
    retryMessage,
    setFeedback,
    clearChat,
    currentContext,
  } = useCopilot();

  const [inputValue, setInputValue] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const panelRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);

  const pageSuggestions = useMemo(
    () => getSuggestedPromptsForContext(currentContext, 4),
    [currentContext]
  );

  const displayPageLabel = currentContext.pageLabel || currentContext.pageTitle;

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => textareaRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isThinking, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(Math.min(el.scrollHeight, 96), 38)}px`;
  }, [inputValue]);

  const handleSend = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isThinking) return;
    setInputValue("");
    await sendMessage(trimmed);
  };

  const handleKeyDownInput = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  // Compute safe desktop/tablet positioning next to the robot (mobile stays inset-3)
  const panelStyle = {};
  if (anchor && typeof window !== "undefined" && window.innerWidth >= 640) {
    const side = anchor.side === "left" ? "left" : "right";
    const maxH = Math.min(640, Math.max(360, window.innerHeight - 96));
    const preferredBottom = (anchor.bottomOffset ?? 24) + 106;
    const clampedBottom = Math.max(
      16,
      Math.min(preferredBottom, window.innerHeight - maxH - 16)
    );
    panelStyle.bottom = `${Math.round(clampedBottom)}px`;
    panelStyle.height = `${Math.round(maxH)}px`;
    if (side === "left") {
      panelStyle.left = "20px";
      panelStyle.right = "auto";
    } else {
      panelStyle.right = "20px";
      panelStyle.left = "auto";
    }
  }

  return (
    <div
      id="zenops-copilot-dialog"
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label="ZenOps Copilot AI Assistant"
      style={panelStyle}
      className={cn(
        "fixed z-[70] flex flex-col bg-surface text-text-default rounded-2xl border border-border-strong dark:ring-1 dark:ring-white/10 shadow-xl overflow-hidden animate-copilot-panel-in no-print",
        anchor?.side === "left" ? "origin-bottom-left" : "origin-bottom-right",
        "inset-3 w-auto h-auto",
        "sm:inset-auto sm:bottom-[96px] sm:right-[24px] sm:w-[400px] sm:h-[min(640px,calc(100vh-120px))]"
      )}
    >
      {/* 1. HEADER */}
      <div className="px-4 py-3 border-b border-border dark:border-white/10 bg-surface flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
            style={{ background: "var(--brand-gradient)" }}
            aria-hidden="true"
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-text-default leading-tight truncate">
              ZenOps Copilot
            </h2>
            <p className="text-[11px] text-text-muted truncate" title={currentContext.tenantName}>
              {currentContext.tenantName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={clearChat}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-default hover:bg-sunken transition-colors cursor-pointer"
            aria-label="New chat"
            title="New chat"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={close}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-default hover:bg-sunken transition-colors cursor-pointer"
            aria-label="Close ZenOps Copilot"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. CONTEXT CHIP ROW */}
      {!contextChipDismissed && (
        <div className="px-4 py-2 border-b border-border/70 dark:border-white/10 bg-sunken/50 shrink-0 flex items-center justify-between gap-2">
          <div
            data-testid="copilot-context-chip"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface dark:bg-raised border border-border dark:ring-1 dark:ring-white/10 text-[11px] text-text-secondary min-w-0 max-w-full"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
            <span className="text-text-muted shrink-0">Viewing:</span>
            {currentContext.entity ? (
              <span className="truncate font-medium text-text-default">
                <span>{displayPageLabel}</span>
                <span className="text-text-muted mx-1">·</span>
                <span className="font-mono font-semibold text-primary">
                  {currentContext.entity.id}
                </span>
              </span>
            ) : (
              <span className="truncate font-medium text-text-default">
                {displayPageLabel}
              </span>
            )}
            <button
              type="button"
              onClick={dismissContextChip}
              className="ml-0.5 p-0.5 rounded-full text-text-muted hover:text-text-default hover:bg-sunken transition-colors shrink-0 cursor-pointer"
              aria-label="Remove page context"
              title="Remove context"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 3. SCROLLABLE MESSAGE LIST */}
      <div
        aria-live="polite"
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 min-h-0"
      >
        {/* Empty State (Insights in exact same position as CMDB panel) */}
        {messages.length === 0 && !isThinking && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5 shadow-xs"
                style={{ background: "var(--brand-gradient)" }}
                aria-hidden="true"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-sunken dark:bg-raised px-3.5 py-2.5 text-[13px] text-text-default leading-relaxed space-y-1.5">
                <p className="font-semibold text-text-default">
                  Hi{currentContext.userName ? ` ${currentContext.userName.split(" ")[0]}` : ""}! Ask me anything about Incidents.
                </p>
                <p className="text-xs text-text-secondary leading-relaxed">
                  I can inspect live P1 outages, SLA risk, unassigned tickets, and propose RBAC-checked actions for{" "}
                  <span className="font-semibold text-text-default">{currentContext.tenantName}</span>.
                </p>
              </div>
            </div>

            {insights.length > 0 && (
              <div className="space-y-1.5 pl-9" data-testid="copilot-page-insights">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-text-muted">
                  Insights for this page
                </p>
                <div className="space-y-1.5">
                  {insights.map((ins) => (
                    <button
                      key={ins.id}
                      type="button"
                      onClick={() => sendMessage(ins.prompt)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-surface dark:bg-raised hover:bg-selected dark:hover:bg-overlay border border-border dark:ring-1 dark:ring-white/10 transition-colors flex items-start gap-2 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "w-2 h-2 rounded-full shrink-0 mt-1",
                          ins.severity === "critical"
                            ? "bg-rose-500"
                            : ins.severity === "warning"
                            ? "bg-amber-500"
                            : "bg-primary"
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="text-xs font-semibold text-text-default block truncate">
                          {ins.label}
                        </span>
                        <span className="text-[11px] text-text-muted block truncate">
                          {ins.detail}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 pl-9">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-text-muted">
                Suggested for this page
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pageSuggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-full border border-border bg-surface hover:bg-selected hover:border-primary/40 px-2.5 py-1 text-[11px] font-medium text-text-secondary hover:text-primary transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex flex-col items-end gap-1">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary text-white px-3.5 py-2 text-[13px] leading-relaxed">
                  {msg.text}
                </div>
                <span className="text-[10px] text-text-muted px-1" suppressHydrationWarning>
                  {formatMsgTime(msg.createdAt)}
                </span>
              </div>
            );
          }

          const chips = mergeFollowUpSuggestions(msg.followUps, pageSuggestions, 4);
          return (
            <div key={msg.id} className="flex items-start gap-2.5">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5 shadow-xs"
                style={{ background: "var(--brand-gradient)" }}
                aria-hidden="true"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                {msg.reasoning?.length > 0 && <ReasoningSteps steps={msg.reasoning} />}

                {msg.error ? (
                  <div className="rounded-2xl rounded-tl-sm border border-danger-border bg-danger-bg/60 px-3.5 py-2.5 text-xs text-danger space-y-2">
                    <div className="flex items-start gap-1.5">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{msg.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => retryMessage(msg.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-danger-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-bg cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> Retry
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl rounded-tl-sm bg-sunken dark:bg-raised px-3.5 py-2.5 text-[13px] text-text-default leading-relaxed">
                    <MarkdownText text={msg.text} />
                  </div>
                )}

                {msg.cards?.length > 0 && (
                  <div className="space-y-2">
                    {msg.cards.map((card, idx) => (
                      <CopilotCardRenderer key={card.proposalId || `${msg.id}-c-${idx}`} messageId={msg.id} card={card} />
                    ))}
                  </div>
                )}

                {msg.sources?.length > 0 && <SourceChips sources={msg.sources} />}

                {!msg.error && !isStreaming && chips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {chips.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="rounded-full border border-border bg-surface hover:bg-selected hover:border-primary/40 px-2.5 py-1 text-[10.5px] font-medium text-text-secondary hover:text-primary transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Actions footer */}
                {!msg.error && (
                  <div className="flex items-center justify-between gap-2 text-[10px] text-text-muted pt-0.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        aria-label="Copy response"
                        className="p-1 rounded hover:bg-sunken hover:text-text-default cursor-pointer"
                      >
                        {copiedId === msg.id ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedback(msg.id, "up")}
                        aria-label="Thumbs up"
                        className={cn("p-1 rounded hover:bg-sunken cursor-pointer", msg.feedback === "up" && "text-success")}
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedback(msg.id, "down")}
                        aria-label="Thumbs down"
                        className={cn("p-1 rounded hover:bg-sunken cursor-pointer", msg.feedback === "down" && "text-danger")}
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => regenerateMessage(msg.id)}
                        aria-label="Regenerate response"
                        className="p-1 rounded hover:bg-sunken hover:text-text-default cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                    </div>
                    <span suppressHydrationWarning>{formatMsgTime(msg.createdAt)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Thinking indicator */}
        {isThinking && (
          <div className="flex items-start gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
              style={{ background: "var(--brand-gradient)" }}
              aria-hidden="true"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="rounded-2xl rounded-tl-sm bg-sunken dark:bg-raised px-3.5 py-2.5 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-copilot-dot" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-copilot-dot [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-copilot-dot [animation-delay:300ms]" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 4. INPUT BAR */}
      <div className="border-t border-border dark:border-white/10 bg-surface p-3 shrink-0">
        <div className="flex items-end gap-2 rounded-xl border border-border bg-sunken/60 px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-primary/40">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDownInput}
            placeholder="Ask about incidents, SLAs, or actions…"
            className="flex-1 resize-none bg-transparent text-[13px] text-text-default placeholder:text-text-muted focus:outline-none max-h-24 leading-relaxed py-1"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!inputValue.trim() || isThinking}
            aria-label="Send message"
            style={inputValue.trim() ? { background: "var(--brand-gradient)" } : undefined}
            className={cn(
              "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition-all cursor-pointer",
              inputValue.trim()
                ? "text-white shadow-sm hover:brightness-110"
                : "bg-border/60 text-text-muted cursor-not-allowed"
            )}
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

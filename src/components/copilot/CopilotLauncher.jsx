"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellOff, Bell, Eye, EyeOff, FileText, RotateCcw, Sparkles, X } from "lucide-react";
import { useCopilot } from "./CopilotProvider";
import { CopilotPanel } from "./CopilotPanel";
import { CopilotPet } from "./CopilotPet";
import {
  DEFAULT_PET_PREFS,
  PET_EDGE_MARGIN,
  PET_SIZE,
  clampPetBottom,
  loadPetPrefs,
  savePetPrefs,
} from "@/lib/copilot/petPrefs";
import { cn } from "@/utils";

const DRAG_THRESHOLD_PX = 5;
const SLEEP_IDLE_MS = 90_000;

function getHighestSeverity(insights = []) {
  if (insights.some((i) => i.severity === "critical")) return "critical";
  if (insights.some((i) => i.severity === "warning")) return "warning";
  if (insights.some((i) => i.severity === "info")) return "info";
  return null;
}

export function CopilotLauncher() {
  const {
    isOpen,
    open,
    toggle,
    isThinking,
    isStreaming,
    petFeedback,
    insights,
    sendMessage,
    launcherButtonRef,
  } = useCopilot();

  const [hasLoadedPanel, setHasLoadedPanel] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [prefs, setPrefs] = useState(DEFAULT_PET_PREFS);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState(null); // { left, bottom } while dragging
  const [isIdleSleep, setIsIdleSleep] = useState(false);

  const dragRef = useRef({
    pointerId: null,
    startX: 0,
    startY: 0,
    startLeft: 0,
    startBottom: 24,
    moved: false,
  });
  const justDraggedRef = useRef(false);
  const menuRef = useRef(null);
  const idleTimerRef = useRef(null);

  // Hydration-safe prefs load & resize clamping
  useEffect(() => {
    setMounted(true);
    setPrefs(loadPetPrefs());
    const onResize = () => {
      setPrefs((prev) => ({
        ...prev,
        bottomOffset: clampPetBottom(prev.bottomOffset, window.innerHeight),
      }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Persist prefs to localStorage["zenops.copilot.pet"]
  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePetPrefs(next);
      return next;
    });
  }, []);

  // Lazy-mount panel on first open
  useEffect(() => {
    if (isOpen && !hasLoadedPanel) setHasLoadedPanel(true);
  }, [isOpen, hasLoadedPanel]);

  // Global Ctrl+J / Cmd+J shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggle]);

  // Close context menu on outside click or Esc
  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  // Idle timer for sleeping state (resets on open, thinking, streaming, or pointer hover)
  const resetSleepTimer = useCallback(() => {
    setIsIdleSleep(false);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setIsIdleSleep(true);
    }, SLEEP_IDLE_MS);
  }, []);

  useEffect(() => {
    resetSleepTimer();
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [isOpen, isThinking, isStreaming, petFeedback, resetSleepTimer]);

  // Determine severity & urgent alert guard (never sleep during critical insight or SLA breaching soon)
  const highestSeverity = useMemo(() => getHighestSeverity(insights), [insights]);
  const hasUrgentAlert = useMemo(
    () =>
      insights.some(
        (i) => i.severity === "critical" || i.id === "ins-sla-30m"
      ),
    [insights]
  );

  // Derive 6 robot states from CopilotProvider
  const petState = useMemo(() => {
    if (isThinking) return "thinking";
    if (isStreaming) return "talking";
    if (petFeedback === "error") return "error";
    if (petFeedback === "success") return "success";
    if ((prefs.dnd || isIdleSleep) && !hasUrgentAlert && !isOpen) return "sleeping";
    return "idle";
  }, [isThinking, isStreaming, petFeedback, prefs.dnd, isIdleSleep, hasUrgentAlert, isOpen]);

  // Pointer Events drag (mouse & touch). < 5px = click, >= 5px = drag (never opens chat after drag).
  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    resetSleepTimer();
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: rect.left,
      startBottom: window.innerHeight - rect.bottom,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

    d.moved = true;
    setIsDragging(true);
    setMenuOpen(false);

    const maxLeft = Math.max(PET_EDGE_MARGIN, window.innerWidth - PET_SIZE - PET_EDGE_MARGIN);
    const nextLeft = Math.max(PET_EDGE_MARGIN, Math.min(maxLeft, d.startLeft + dx));
    const nextBottom = clampPetBottom(d.startBottom - dy, window.innerHeight);
    setDragPos({ left: nextLeft, bottom: nextBottom });
  };

  const handlePointerUp = (e) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const didDrag = d.moved;
    dragRef.current.pointerId = null;
    dragRef.current.moved = false;

    if (didDrag) {
      justDraggedRef.current = true;
      setTimeout(() => { justDraggedRef.current = false; }, 120);
      setIsDragging(false);
      if (dragPos) {
        const centerX = dragPos.left + PET_SIZE / 2;
        const side = centerX < window.innerWidth / 2 ? "left" : "right";
        const bottomOffset = clampPetBottom(dragPos.bottom, window.innerHeight);
        updatePrefs({ side, bottomOffset });
      }
      setDragPos(null);
    }
  };

  const handleButtonClick = (e) => {
    if (justDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    resetSleepTimer();
    toggle();
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    resetSleepTimer();
    setMenuOpen((v) => !v);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      setMenuOpen(true);
    }
  };

  const handleSummarize = () => {
    setMenuOpen(false);
    if (!isOpen) open();
    sendMessage("Summarize this page");
  };

  const handleResetPosition = () => {
    setMenuOpen(false);
    updatePrefs({ side: "right", bottomOffset: DEFAULT_PET_PREFS.bottomOffset });
  };

  const isMobileViewport = mounted && typeof window !== "undefined" && window.innerWidth < 768;
  const side = prefs.side === "left" ? "left" : "right";
  const restingStyle = dragPos
    ? { left: `${dragPos.left}px`, bottom: `${dragPos.bottom}px`, right: "auto" }
    : isMobileViewport
    ? undefined
    : {
        bottom: `${prefs.bottomOffset}px`,
        [side]: `${PET_EDGE_MARGIN}px`,
      };

  const ariaLabel = isOpen
    ? "Close ZenOps Copilot"
    : !prefs.dnd && insights.length > 0
    ? `Open ZenOps Copilot (${insights.length} ${highestSeverity || "info"} insight${insights.length === 1 ? "" : "s"})`
    : "Open ZenOps Copilot";

  return (
    <>
      {hasLoadedPanel && (
        <CopilotPanel anchor={{ side, bottomOffset: prefs.bottomOffset }} />
      )}

      <div
        style={restingStyle}
        className={cn(
          "fixed z-[70] group no-print",
          isMobileViewport && "bottom-[72px] right-[16px]",
          !mounted && "bottom-[72px] md:bottom-[24px] right-[16px] md:right-[24px]",
          !dragPos && "transition-[left,right,bottom] duration-200 ease-out motion-reduce:transition-none",
          isOpen && "max-sm:hidden"
        )}
      >
        {/* Hover / Focus Tooltip */}
        {!menuOpen && !isDragging && (
          <div
            role="tooltip"
            className={cn(
              "pointer-events-none absolute bottom-full mb-2 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-overlay text-white text-[11px] font-medium whitespace-nowrap shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150",
              side === "left" ? "left-0" : "right-0"
            )}
          >
            {isOpen ? "Close Copilot (Esc)" : "Ask Copilot (Ctrl+J) · Drag to move · Right-click menu"}
          </div>
        )}

        {/* Right-click / Keyboard Context Menu */}
        {menuOpen && (
          <div
            ref={menuRef}
            role="menu"
            aria-label="Copilot robot menu"
            className={cn(
              "absolute bottom-full mb-2 w-48 rounded-xl border border-border-strong bg-surface text-text-default shadow-xl p-1 text-xs z-[80]",
              side === "left" ? "left-0" : "right-0"
            )}
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleSummarize}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-sunken cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Summarize this page</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                updatePrefs({ dnd: !prefs.dnd });
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-sunken cursor-pointer"
            >
              {prefs.dnd ? (
                <Bell className="h-3.5 w-3.5 text-success shrink-0" />
              ) : (
                <BellOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>{prefs.dnd ? "Turn off Do not disturb" : "Do not disturb"}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleResetPosition}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-sunken cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-text-muted shrink-0" />
              <span>Reset position</span>
            </button>
            <div className="my-1 border-t border-border" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                updatePrefs({ hidden: !prefs.hidden });
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-sunken cursor-pointer"
            >
              {prefs.hidden ? (
                <Eye className="h-3.5 w-3.5 text-primary shrink-0" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>{prefs.hidden ? "Show robot" : "Hide robot"}</span>
            </button>
          </div>
        )}

        {/* Launcher Button: Mini Robot or Fallback Round Button */}
        {prefs.hidden ? (
          <button
            ref={launcherButtonRef}
            type="button"
            onClick={handleButtonClick}
            onContextMenu={handleContextMenu}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-haspopup="menu"
            aria-controls="zenops-copilot-dialog"
            style={{ background: "var(--brand-gradient)", touchAction: "none" }}
            className={cn(
              "relative w-14 h-14 rounded-full text-white flex items-center justify-center cursor-grab active:cursor-grabbing select-none transition-all duration-200",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-app",
              "hover:scale-[1.08] hover:brightness-110 hover:shadow-[0_0_26px_rgba(25,200,240,0.6)]",
              !isOpen && "animate-copilot-float animate-copilot-glow motion-reduce:animate-none",
              isOpen && "shadow-lg"
            )}
          >
            <span className="relative w-6 h-6 flex items-center justify-center" aria-hidden="true">
              <Sparkles
                className={cn(
                  "w-6 h-6 text-white absolute transition-all duration-200",
                  isOpen ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"
                )}
              />
              <X
                className={cn(
                  "w-6 h-6 text-white absolute transition-all duration-200",
                  isOpen ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"
                )}
              />
            </span>
          </button>
        ) : (
          <button
            ref={launcherButtonRef}
            type="button"
            onClick={handleButtonClick}
            onContextMenu={handleContextMenu}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerEnter={resetSleepTimer}
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-haspopup="menu"
            aria-controls="zenops-copilot-dialog"
            style={{ touchAction: "none" }}
            className={cn(
              "relative w-16 h-16 rounded-full flex items-center justify-center bg-transparent cursor-grab active:cursor-grabbing select-none",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-app",
              "hover:scale-[1.05] transition-transform duration-150 motion-reduce:transition-none"
            )}
          >
            <CopilotPet
              state={petState}
              insightCount={insights.length}
              highestSeverity={highestSeverity}
              dnd={prefs.dnd}
              isOpen={isOpen}
              isDragging={isDragging}
            />
          </button>
        )}
      </div>
    </>
  );
}

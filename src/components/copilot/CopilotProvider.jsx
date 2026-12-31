"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useIncidentStore } from "@/store/useIncidentStore";
import { filterIncidentForRole, hasPermission, isRequesterRole } from "@/lib/rules/rbacRules";
import { resolvePageContext } from "@/lib/copilot/pageContext";
import { computeIncidentInsights } from "@/lib/copilot/insights";
import { previewReasoningSteps, respond } from "@/lib/copilot/mockEngine";
import { getCiMap, getUserMap, transitionIncident, updateIncident } from "@/services/incident-service";

const USER_MAP = getUserMap();
const CI_MAP = getCiMap();

const CopilotCtx = createContext(null);

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const ACTION_PERMISSION = {
  assign_responder: "incident:assign",
  escalate_priority: "incident:update",
  acknowledge_incident: "incident:update",
  create_postmortem: "major:command",
};

export function CopilotProvider({ children }) {
  const pathname = usePathname() || "/";
  const incidents = useIncidentStore((s) => s.incidents);
  const activeTenant = useIncidentStore((s) => s.activeTenant || "ZenDev Software Technologies");
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const settings = useIncidentStore((s) => s.settings);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isThinking, setIsThinking] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [petFeedback, setPetFeedback] = useState(null); // null | "success" | "error"
  const [petEntityOverride, setPetEntityOverride] = useState(null); // { type, id, label } | null
  const [contextChipDismissed, setContextChipDismissed] = useState(false);

  const launcherButtonRef = useRef(null);
  const streamRunRef = useRef(0);
  const feedbackTimerRef = useRef(null);
  const prevTenantRef = useRef(activeTenant);
  const prevRoleRef = useRef(currentRole);

  const flashPetFeedback = useCallback((kind, durationMs = 2000) => {
    setPetFeedback(kind);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setPetFeedback(null);
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Clear chat, abort in-flight streams & clear pet entity context when switching tenant
  useEffect(() => {
    if (prevTenantRef.current !== activeTenant) {
      prevTenantRef.current = activeTenant;
      streamRunRef.current += 1;
      setIsThinking(false);
      setIsStreaming(false);
      setMessages([]);
      setPetEntityOverride(null);
      setContextChipDismissed(false);
    }
  }, [activeTenant]);

  // Clear pet entity context on role change
  useEffect(() => {
    if (prevRoleRef.current !== currentRole) {
      prevRoleRef.current = currentRole;
      setPetEntityOverride(null);
    }
  }, [currentRole]);

  // Role-filtered incidents used for EVERY answer, insight, card, and source chip
  const visibleIncidents = useMemo(
    () =>
      incidents
        .map((inc) => filterIncidentForRole(inc, currentRole, currentUserId))
        .filter(Boolean),
    [incidents, currentRole, currentUserId]
  );

  const getIncidentById = useCallback(
    (id) => visibleIncidents.find((i) => i.id === id) || null,
    [visibleIncidents]
  );

  const resolvedPage = useMemo(
    () => resolvePageContext(pathname, { getIncidentById }),
    [pathname, getIncidentById]
  );

  useEffect(() => {
    setContextChipDismissed(false);
    setPetEntityOverride(null);
  }, [pathname]);

  const setPetEntityContext = useCallback(
    (type, id) => {
      if (!type || !id) return false;
      if (type === "incident") {
        const inc = visibleIncidents.find((i) => i.id === id);
        if (!inc) return false;
        setPetEntityOverride({
          type: "incident",
          id: inc.id,
          label: inc.shortDescription || inc.id,
        });
        setContextChipDismissed(false);
        return true;
      }
      if (type === "ci") {
        // Validate CI drops against CI data with role filtering (Requesters cannot view internal CIs)
        if (isRequesterRole(currentRole)) return false;
        const ci = CI_MAP[id];
        if (!ci) return false;
        setPetEntityOverride({
          type: "ci",
          id: ci.id,
          label: ci.name || ci.id,
        });
        setContextChipDismissed(false);
        return true;
      }
      return false;
    },
    [visibleIncidents, currentRole]
  );

  const clearPetEntityContext = useCallback(() => setPetEntityOverride(null), []);

  const currentContext = useMemo(() => {
    if (petEntityOverride) {
      return {
        ...resolvedPage,
        pageLabel: petEntityOverride.type === "ci" ? "CI" : "Incident",
        entity: petEntityOverride,
        petEntity: petEntityOverride,
        tenantName: activeTenant,
        userName: USER_MAP[currentUserId]?.name || "User",
        currentRole,
      };
    }
    return {
      ...resolvedPage,
      tenantName: activeTenant,
      userName: USER_MAP[currentUserId]?.name || "User",
      currentRole,
    };
  }, [resolvedPage, petEntityOverride, activeTenant, currentUserId, currentRole]);

  const insights = useMemo(
    () =>
      computeIncidentInsights({
        incidents: visibleIncidents,
        businessCalendar: settings?.businessCalendar,
      }),
    [visibleIncidents, settings?.businessCalendar]
  );

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    setTimeout(() => launcherButtonRef.current?.focus(), 0);
  }, []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);
  const dismissContextChip = useCallback(() => {
    setContextChipDismissed(true);
    setPetEntityOverride(null);
  }, []);

  const clearChat = useCallback(() => {
    streamRunRef.current += 1;
    setIsThinking(false);
    setIsStreaming(false);
    setMessages([]);
  }, []);

  const runAssistantResponse = useCallback(
    async (promptText, replaceMessageId = null) => {
      const runId = ++streamRunRef.current;
      const assistantId = replaceMessageId || makeId("asst");
      const createdAt = new Date().toISOString();

      setIsThinking(true);
      setIsStreaming(false);

      const previewSteps = previewReasoningSteps(promptText);
      const reply = respond({
        prompt: promptText,
        incidents: visibleIncidents,
        context: currentContext,
        currentRole,
        currentUserId,
        businessCalendar: settings?.businessCalendar,
        priorityMatrix: settings?.priorityMatrix,
      });

      await new Promise((r) => setTimeout(r, 320));
      if (streamRunRef.current !== runId) return;

      setIsThinking(false);
      setIsStreaming(true);

      const initialMsg = {
        id: assistantId,
        role: "assistant",
        prompt: promptText,
        text: "",
        reasoning: reply.reasoning || previewSteps,
        cards: [],
        sources: [],
        followUps: [],
        error: Boolean(reply.error),
        feedback: null,
        createdAt,
      };

      setMessages((prev) =>
        replaceMessageId
          ? prev.map((m) => (m.id === replaceMessageId ? initialMsg : m))
          : [...prev, initialMsg]
      );

      // Stream response at ~25ms per word
      const words = String(reply.text || "").split(" ");
      for (let i = 0; i < words.length; i++) {
        await new Promise((r) => setTimeout(r, 25));
        if (streamRunRef.current !== runId) return;
        const partial = words.slice(0, i + 1).join(" ");
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: partial } : m))
        );
      }

      if (streamRunRef.current !== runId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: reply.text,
                cards: reply.cards || [],
                sources: reply.sources || [],
                followUps: reply.followUps || [],
              }
            : m
        )
      );
      setIsStreaming(false);
      flashPetFeedback(reply.error ? "error" : "success", 2000);
    },
    [visibleIncidents, currentContext, currentRole, currentUserId, settings, flashPetFeedback]
  );

  const sendMessage = useCallback(
    async (text) => {
      const trimmed = String(text || "").trim();
      if (!trimmed || isThinking) return;
      const userMsg = {
        id: makeId("usr"),
        role: "user",
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      await runAssistantResponse(trimmed);
    },
    [isThinking, runAssistantResponse]
  );

  const regenerateMessage = useCallback(
    async (assistantMessageId) => {
      const target = messages.find((m) => m.id === assistantMessageId);
      if (!target?.prompt) return;
      await runAssistantResponse(target.prompt, assistantMessageId);
    },
    [messages, runAssistantResponse]
  );

  const retryMessage = regenerateMessage;

  const setFeedback = useCallback((messageId, feedback) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback } : m))
    );
  }, []);

  const dismissActionProposal = useCallback((messageId, proposalId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              cards: (m.cards || []).map((c) =>
                c.proposalId === proposalId ? { ...c, status: "dismissed" } : c
              ),
            }
          : m
      )
    );
  }, []);

  // All 4 actions & their Undo go strictly through incident-service.js
  const applyActionProposal = useCallback(
    async (messageId, card) => {
      const requiredPerm = ACTION_PERMISSION[card.actionKind] || "incident:update";
      if (!hasPermission(currentRole, requiredPerm)) {
        pushToast({
          title: "Permission denied",
          description: `Role "${currentRole}" lacks "${requiredPerm}".`,
          variant: "danger",
        });
        flashPetFeedback("error", 2000);
        return;
      }

      const inc = useIncidentStore.getState().incidents.find((i) => i.id === card.targetId);
      if (!inc) {
        pushToast({ title: "Incident not found", variant: "danger" });
        return;
      }

      try {
        if (card.actionKind === "assign_responder") {
          const prevAssignedToId = inc.assignedToId || null;
          const prevState = inc.state;
          await updateIncident(
            inc.id,
            {
              assignedToId: card.payload.assignedToId,
              ...(prevState === "New" ? { state: "Assigned" } : {}),
            },
            { expectedVersion: inc.version }
          );
          pushToast({
            title: `Assigned ${inc.id} to ${card.afterValue}`,
            variant: "success",
            onUndo: () =>
              updateIncident(inc.id, { assignedToId: prevAssignedToId, state: prevState }).catch(() => {}),
          });
        } else if (card.actionKind === "escalate_priority") {
          const prevImpact = inc.impact;
          const prevUrgency = inc.urgency;
          const prevPriority = inc.priority;
          await updateIncident(
            inc.id,
            {
              impact: card.payload.impact,
              urgency: card.payload.urgency,
              priority: card.payload.priority,
            },
            { expectedVersion: inc.version }
          );
          pushToast({
            title: `Escalated ${inc.id} to P${card.payload.priority}`,
            variant: "success",
            onUndo: () =>
              updateIncident(inc.id, {
                impact: prevImpact,
                urgency: prevUrgency,
                priority: prevPriority,
              }).catch(() => {}),
          });
        } else if (card.actionKind === "acknowledge_incident") {
          const prevState = inc.state;
          const prevAssignee = inc.assignedToId || null;
          await transitionIncident(inc.id, "In Progress", {
            assignedToId: card.payload.assignedToId,
            expectedVersion: inc.version,
          });
          pushToast({
            title: `Acknowledged ${inc.id} (In Progress)`,
            variant: "success",
            onUndo: () =>
              updateIncident(inc.id, { state: prevState, assignedToId: prevAssignee }).catch(() => {}),
          });
        } else if (card.actionKind === "create_postmortem") {
          if (!inc.isMajor) {
            pushToast({
              title: "Postmortem unavailable",
              description: "Only Major Incidents can have a Post-Incident Review.",
              variant: "warning",
            });
            return;
          }
          const prevPirId = inc.pirId || null;
          await updateIncident(inc.id, { pirId: card.payload.pirId }, { expectedVersion: inc.version });
          pushToast({
            title: `Created ${card.payload.pirId} for ${inc.id}`,
            variant: "success",
            onUndo: () => updateIncident(inc.id, { pirId: prevPirId }).catch(() => {}),
          });
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  cards: (m.cards || []).map((c) =>
                    c.proposalId === card.proposalId ? { ...c, status: "applied" } : c
                  ),
                }
              : m
          )
        );
        flashPetFeedback("success", 2000);
      } catch (err) {
        flashPetFeedback("error", 2000);
        pushToast({
          title: err.code === "VERSION_CONFLICT" ? "Version conflict" : "Action failed",
          description: err.message,
          variant: "danger",
        });
      }
    },
    [currentRole, pushToast, flashPetFeedback]
  );

  const value = useMemo(
    () => ({
      isOpen,
      open,
      close,
      toggle,
      messages,
      isThinking,
      isStreaming,
      petFeedback,
      petEntityOverride,
      setPetEntityContext,
      clearPetEntityContext,
      visibleIncidents,
      businessCalendar: settings?.businessCalendar,
      insights,
      contextChipDismissed,
      dismissContextChip,
      sendMessage,
      regenerateMessage,
      retryMessage,
      applyActionProposal,
      dismissActionProposal,
      setFeedback,
      clearChat,
      currentContext,
      launcherButtonRef,
    }),
    [
      isOpen,
      open,
      close,
      toggle,
      messages,
      isThinking,
      isStreaming,
      petFeedback,
      petEntityOverride,
      setPetEntityContext,
      clearPetEntityContext,
      visibleIncidents,
      settings?.businessCalendar,
      insights,
      contextChipDismissed,
      dismissContextChip,
      sendMessage,
      regenerateMessage,
      retryMessage,
      applyActionProposal,
      dismissActionProposal,
      setFeedback,
      clearChat,
      currentContext,
    ]
  );

  return <CopilotCtx.Provider value={value}>{children}</CopilotCtx.Provider>;
}

export function useCopilot() {
  const ctx = useContext(CopilotCtx);
  if (!ctx) throw new Error("useCopilot must be used inside CopilotProvider");
  return ctx;
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Clock, Info, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { calcPriority } from "@/lib/rules/calcPriority";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { resolveAssignmentGroup } from "@/lib/rules/routing";
import {
  createIncident,
  getBusinessServices,
  getCategoryTree,
  getCreateAssistSuggestions,
  getGroupMap,
  getServiceMap,
  getUserMap,
} from "@/services/incident-service";
import { useIncidentStore } from "@/store/useIncidentStore";

/**
 * Simplified Caller-Facing Self-Service Portal Variant (/portal/incidents/new).
 * - Category, Business Service, Short Description, Urgency, Details
 * - Live preview of Priority, Auto-routed Group, and SLA targets
 * - Similar open incidents show ONLY title and status for other users' tickets (privacy safe)
 * - No hardcoded assignmentGroupId; routing engine resolves it inside createIncident()
 */
export function PortalCreateScreen() {
  const BUSINESS_SERVICES = getBusinessServices();
  const CATEGORY_TREE = getCategoryTree();
  const SERVICE_MAP = getServiceMap();
  const GROUP_MAP = getGroupMap();
  const USER_MAP = getUserMap();

  const router = useRouter();
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const isRequester = isRequesterRole(currentRole);
  const settings = useIncidentStore((s) => s.settings);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [category, setCategory] = useState("Software");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [businessServiceId, setBusinessServiceId] = useState("svc-mail");
  const [urgency, setUrgency] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [fieldError, setFieldError] = useState("");

  const caller = USER_MAP[currentUserId];
  const assist = useMemo(
    () => getCreateAssistSuggestions({ shortDescription, callerId: currentUserId }),
    [shortDescription, currentUserId]
  );

  const preview = useMemo(() => {
    const impact = 3; // Self-service portal defaults to single-user impact
    const priority = calcPriority(impact, Number(urgency), settings.priorityMatrix);
    const service = SERVICE_MAP[businessServiceId] || null;
    const route = resolveAssignmentGroup({
      ci: null,
      service,
      category,
      routingRules: settings.routingRules,
    });
    const slaDef =
      settings.slaDefinitions.find((d) => d.priority === priority) ||
      settings.slaDefinitions[settings.slaDefinitions.length - 1];
    const vipMult = caller?.isVip ? slaDef.vipMultiplier : 1;
    return {
      priority,
      groupName: GROUP_MAP[route.groupId]?.name || route.groupId,
      responseMin: Math.round(slaDef.responseMin * vipMult),
      resolutionMin: Math.round(slaDef.resolutionMin * vipMult),
    };
  }, [urgency, businessServiceId, category, settings, caller, SERVICE_MAP, GROUP_MAP]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!category) {
      setFieldError("Please select a category.");
      return;
    }
    if (!businessServiceId) {
      setFieldError("Please select the affected service.");
      return;
    }
    if (!shortDescription.trim()) {
      setFieldError("Please describe what is happening.");
      return;
    }
    setFieldError("");
    setSubmitting(true);
    try {
      const created = await createIncident({
        callerId: currentUserId,
        affectedUserId: currentUserId,
        channel: "Portal",
        incidentType: "Service failure",
        category,
        subcategory: (CATEGORY_TREE[category] || [])[0] || "",
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        businessServiceId,
        impact: 3,
        urgency: Number(urgency),
      });
      pushToast({
        title: `Request submitted (${created.id})`,
        description: `Routed to ${GROUP_MAP[created.assignmentGroupId]?.name || created.assignmentGroupId}.`,
        variant: "success",
      });
      router.push(`/incidents/${created.id}`);
    } catch (err) {
      const msg = err?.message || "Could not submit request. Please try again.";
      setSubmitError(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-lg font-semibold">Report an IT Issue</h1>
          <p className="text-xs text-text-muted">
            Self-Service Portal · ZenDev Software Technologies
          </p>
        </div>
        {!isRequester && (
          <Button asChild size="sm" variant="ghost">
            <Link href="/incidents/new">Switch to Agent Form →</Link>
          </Button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              Category <span className="text-danger">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 lg:h-8 w-full rounded-md border border-border bg-surface px-2.5 text-base lg:text-[13px]"
            >
              {Object.keys(CATEGORY_TREE).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              Which service is affected? <span className="text-danger">*</span>
            </label>
            <select
              value={businessServiceId}
              onChange={(e) => setBusinessServiceId(e.target.value)}
              className="h-9 lg:h-8 w-full rounded-md border border-border bg-surface px-2.5 text-base lg:text-[13px]"
            >
              {BUSINESS_SERVICES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            What is happening? <span className="text-danger">*</span>
          </label>
          <Input
            required
            maxLength={160}
            value={shortDescription}
            onChange={(e) => {
              setShortDescription(e.target.value);
              if (fieldError) setFieldError("");
              if (submitError) setSubmitError("");
            }}
            placeholder="e.g., Unable to connect to Company VPN from home"
            className="text-base lg:text-[13px]"
          />
          {fieldError && (
            <p role="alert" className="mt-1 text-xs text-danger font-medium">
              {fieldError}
            </p>
          )}
        </div>

        {assist.knowledge.length > 0 && (
          <div className="rounded-md border border-info-border bg-info-bg p-3 space-y-1.5 text-xs">
            <div className="font-semibold text-info flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Quick self-help article found:
            </div>
            <div className="font-medium text-text">{assist.knowledge[0].title}</div>
            <div className="text-text-muted">{assist.knowledge[0].workaround}</div>
          </div>
        )}

        {/* Privacy-safe similar open incidents: ONLY title and status for other users' tickets */}
        {assist.duplicates.length > 0 && (
          <div className="rounded-md border border-border bg-sunken/50 p-3 space-y-2 text-xs">
            <div className="font-semibold text-text-default flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-primary" /> Similar open issues
            </div>
            <div className="divide-y divide-border/70">
              {assist.duplicates.map((dup) => (
                <div key={dup.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-text-default">{dup.shortDescription}</span>
                  <StateBadge state={dup.state} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            How urgent is this for you?
          </label>
          <select
            value={urgency}
            onChange={(e) => setUrgency(e.target.value)}
            className="h-9 lg:h-8 w-full rounded-md border border-border bg-surface px-2.5 text-base lg:text-[13px]"
          >
            <option value={1}>High — I cannot work at all</option>
            <option value={2}>Medium — I have a workaround</option>
            <option value={3}>Low — Minor inconvenience</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            Additional details
          </label>
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Any error messages or screenshots…"
            className="text-base lg:text-[13px]"
          />
        </div>

        {/* Live Preview: Priority, Assigned Group & SLA Targets */}
        <div className="rounded-md border border-border bg-sunken/60 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <PriorityBadge priority={preview.priority} compact />
            <span className="text-text-muted">
              Routed to: <strong className="text-text-default">{preview.groupName}</strong>
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-text-muted tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            <span>Resp: {preview.responseMin}m · Res: {Math.round(preview.resolutionMin / 60)}h</span>
          </div>
        </div>

        {submitError && (
          <div role="alert" className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger font-medium">
            {submitError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <div className="text-[11px] text-text-muted">
            {!shortDescription.trim() && !submitting && (
              <span>Enter &ldquo;What is happening?&rdquo; to enable submit.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.push(isRequester ? "/portal" : "/incidents")}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!shortDescription.trim() || submitting}>
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Submitting…" : "Submit Issue"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  Crown,
  Flame,
  HelpCircle,
  Lock,
  Paperclip,
  Sparkles,
  Unlock,
  GitBranch,
  BookOpen,
  ExternalLink,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/primitives";
import { ReferencePicker } from "@/components/itsm/ReferencePicker";
import { DependentSelect } from "@/components/itsm/DependentSelect";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { AiSuggestionChip } from "@/components/itsm/AiSuggestionChip";
import { StateBadge } from "@/components/itsm/StateBadge";
import { USERS, USER_MAP } from "@/data/users";
import { BUSINESS_SERVICES, SERVICE_MAP, CHANNELS, INCIDENT_TYPES } from "@/data/services";
import { CIS, CI_MAP } from "@/data/cis";
import { ENVIRONMENT_OPTIONS, ZENDEV_LOCATION_NODES } from "@/lib/location/locations";
import { GROUPS, GROUP_MAP } from "@/data/groups";
import { useIncidentStore } from "@/store/useIncidentStore";
import { calcPriority, IMPACT_OPTIONS, URGENCY_OPTIONS } from "@/lib/rules/calcPriority";
import { resolveAssignmentGroup } from "@/lib/rules/routing";
import { createIncident, getAiCategorization, getCreateAssistSuggestions } from "@/services/incident-service";
import { cn } from "@/utils";

export default function CreateIncidentPage() {
  const router = useRouter();
  const settings = useIncidentStore((s) => s.settings);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: "onBlur",
    defaultValues: {
      callerId: "usr-22",
      affectedUserId: "usr-22",
      channel: "Phone",
      incidentType: "Service failure",
      shortDescription: "",
      description: "",
      category: "Software",
      subcategory: "Email",
      businessServiceId: "svc-mail",
      serviceOffering: "Outlook Desktop Client",
      ciId: "ci-exchange-01",
      locationId: CI_MAP["ci-exchange-01"]?.locationId ?? "",
      environment: CI_MAP["ci-exchange-01"]?.environment ?? "",
      impact: 2,
      urgency: 2,
      priorityOverridden: false,
      priorityOverride: 2,
      priorityOverrideReason: "",
      assignmentGroupId: "grp-win",
      assignedToId: "",
      parentId: "",
    },
  });

  const callerId = watch("callerId");
  const shortDescription = watch("shortDescription");
  const category = watch("category");
  const subcategory = watch("subcategory");
  const businessServiceId = watch("businessServiceId");
  const ciId = watch("ciId");
  const locationId = watch("locationId");
  const environment = watch("environment");
  const incidentType = watch("incidentType");
  const impact = watch("impact");
  const urgency = watch("urgency");
  const priorityOverridden = watch("priorityOverridden");
  const priorityOverride = watch("priorityOverride");
  const assignmentGroupId = watch("assignmentGroupId");
  const assignedToId = watch("assignedToId");
  const parentId = watch("parentId");

  const [debouncedDesc, setDebouncedDesc] = useState("");
  const [aiDismissed, setAiDismissed] = useState(false);
  const [aiAccepted, setAiAccepted] = useState(false);
  const [attachedKbIds, setAttachedKbIds] = useState([]);
  const [userTouchedLocation, setUserTouchedLocation] = useState(false);
  const [userTouchedEnv, setUserTouchedEnv] = useState(false);
  const [userTouchedGroup, setUserTouchedGroup] = useState(false);
  const [routingHint, setRoutingHint] = useState("Routed by: CI support group");
  const [attachments, setAttachments] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedDesc(shortDescription), 260);
    return () => clearTimeout(t);
  }, [shortDescription]);

  const caller = USER_MAP[callerId];
  const selectedCi = CI_MAP[ciId];
  const selectedService = SERVICE_MAP[businessServiceId];

  const calculatedPriority = calcPriority(impact, urgency, settings.priorityMatrix);
  const effectivePriority = priorityOverridden ? Number(priorityOverride) : calculatedPriority;

  // Auto-route assignment group when CI changes (never overwrite a manually chosen group)
  const handleCiChange = (nextCiId) => {
    setValue("ciId", nextCiId);
    const ciObj = CI_MAP[nextCiId];
    if (ciObj?.businessServiceId) {
      setValue("businessServiceId", ciObj.businessServiceId);
    }
    if (!userTouchedGroup) {
      const route = resolveAssignmentGroup({
        ci: ciObj,
        service: ciObj?.businessServiceId ? SERVICE_MAP[ciObj.businessServiceId] : selectedService,
        category,
        routingRules: settings.routingRules,
      });
      setValue("assignmentGroupId", route.groupId);
      setValue("assignedToId", "");
      setRoutingHint(`Routed by: ${route.ruleName}`);
    }
    if (!userTouchedLocation) {
      setValue("locationId", ciObj?.locationId ?? "");
    }
    if (!userTouchedEnv) {
      setValue("environment", ciObj?.environment ?? "");
    }
  };

  const groupMembers = useMemo(
    () => USERS.filter((u) => u.groupIds.includes(assignmentGroupId)),
    [assignmentGroupId]
  );

  const aiSuggestion = useMemo(() => getAiCategorization(debouncedDesc), [debouncedDesc]);
  const assist = useMemo(
    () => getCreateAssistSuggestions({ shortDescription: debouncedDesc, callerId, ciId }),
    [debouncedDesc, callerId, ciId]
  );

  const ciRequired = incidentType === "Service failure" || incidentType === "Degradation";

  const onSubmit = async (data) => {
    if (!data.businessServiceId) {
      pushToast({ title: "Business service is required", variant: "danger" });
      return;
    }
    if (ciRequired && !data.ciId) {
      pushToast({ title: "Configuration item (CI) is required for failure/degradation types", variant: "danger" });
      return;
    }
    if (data.priorityOverridden && !data.priorityOverrideReason?.trim()) {
      pushToast({ title: "Priority override reason is required", variant: "danger" });
      return;
    }

    const created = await createIncident({
      ...data,
      locationId: data.locationId || null,
      environment: data.environment || null,
      priority: effectivePriority,
      knowledgeIds: attachedKbIds,
    });

    pushToast({
      title: `Created ${created.id}`,
      description: created.assignedToId ? "Auto-moved to Assigned state." : "Logged in New state.",
      variant: "success",
      action: (
        <Button asChild size="xs" variant="primary">
          <Link href={`/incidents/${created.id}`}>Open {created.id}</Link>
        </Button>
      ),
    });

    router.push(`/incidents/${created.id}`);
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="max-w-7xl mx-auto space-y-4 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-page font-semibold text-text">Create Incident</h1>
            <p className="text-secondary text-text-muted">
              Agent intake workspace · Required fields update dynamically based on incident type.
            </p>
          </div>
          <Button asChild size="sm" variant="ghost">
            <Link href="/portal/incidents/new">Preview Self-Service Portal →</Link>
          </Button>
        </div>

        {/* Numbered Anchored Stepper */}
        <nav aria-label="Form sections" className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-secondary">
          {[
            { id: "sec-caller", num: 1, label: "Caller" },
            { id: "sec-details", num: 2, label: "Details" },
            { id: "sec-class", num: 3, label: "Classification" },
            { id: "sec-priority", num: 4, label: "Impact & Priority" },
            { id: "sec-assign", num: 5, label: "Assignment" },
          ].map((s, idx) => (
            <React.Fragment key={s.id}>
              {idx > 0 && <span className="text-border">›</span>}
              <a
                href={`#${s.id}`}
                className="inline-flex items-center gap-1.5 rounded px-2 py-1 hover:bg-surface-2 text-text-muted hover:text-text font-medium"
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface-2 border border-border font-mono text-[10px] text-text">
                  {s.num}
                </span>
                <span>{s.label}</span>
              </a>
            </React.Fragment>
          ))}
        </nav>

        {Object.keys(errors).length > 0 && (
          <div role="alert" className="rounded-lg border border-danger-border bg-danger-bg px-4 py-2.5 text-secondary text-danger">
            Please resolve the highlighted fields before submitting: {Object.values(errors).map((e) => e.message).join(" · ")}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* Left Form Column */}
          <div className="space-y-4">
            {/* Caller Section */}
            <section id="sec-caller" className="rounded-lg border border-border bg-surface p-4 space-y-3 scroll-mt-20">
              <h2 className="text-meta font-semibold uppercase tracking-wider text-text-muted">
                1. Caller & Intake
              </h2>

              {caller?.isVip && (
                <div className="flex items-center gap-2 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-xs text-warning font-medium">
                  <Crown className="h-4 w-4 shrink-0" />
                  <span>VIP caller — stricter SLA applies (30% faster response & resolution targets).</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Caller <span className="text-danger">*</span>
                  </label>
                  <ReferencePicker
                    value={callerId}
                    onChange={(v) => {
                      setValue("callerId", v);
                      setValue("affectedUserId", v);
                    }}
                    items={USERS.map((u) => ({
                      id: u.id,
                      label: u.name,
                      sublabel: `${u.title} · ${u.location}${u.isVip ? " · VIP" : ""}`,
                    }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Affected user
                  </label>
                  <ReferencePicker
                    value={watch("affectedUserId")}
                    onChange={(v) => setValue("affectedUserId", v)}
                    items={USERS.map((u) => ({
                      id: u.id,
                      label: u.name,
                      sublabel: `${u.department} · ${u.location}`,
                    }))}
                  />
                </div>
              </div>

              {/* Auto-populated Caller Chips */}
              {caller && (
                <div className="flex flex-wrap gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-text-muted">
                  <span><strong className="text-text">Location:</strong> {caller.location}</span>
                  <span>·</span>
                  <span><strong className="text-text">Dept:</strong> {caller.department}</span>
                  <span>·</span>
                  <span><strong className="text-text">Phone:</strong> {caller.phone}</span>
                  <span>·</span>
                  <span><strong className="text-text">TZ:</strong> {caller.timezone}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">Channel</label>
                  <select
                    {...register("channel")}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    {CHANNELS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">Incident type</label>
                  <select
                    {...register("incidentType")}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    {INCIDENT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Description Section */}
            <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Issue Details
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setValue("shortDescription", "My outlook is crashing when I attach files")
                  }
                  className="text-[11px] text-primary hover:underline cursor-pointer"
                >
                  Try AI demo phrase
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-text-muted">
                    Short description <span className="text-danger">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-text-muted tabular-nums">
                    {(shortDescription || "").length}/160
                  </span>
                </div>
                <Input
                  maxLength={160}
                  placeholder="Concise summary of the symptom (e.g., My outlook is crashing when I attach files)"
                  {...register("shortDescription", { required: "Short description is required" })}
                />
                {errors.shortDescription && (
                  <p className="mt-1 text-xs text-danger">{errors.shortDescription.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Description
                </label>
                <Textarea
                  rows={4}
                  placeholder="Steps to reproduce, error codes, affected branch or users…"
                  {...register("description")}
                />
              </div>

              <div className="flex items-center justify-between rounded-md border border-dashed border-border bg-surface-2 px-3 py-2 text-xs text-text-muted">
                <span className="flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5" />
                  {attachments.length > 0
                    ? `${attachments.length} file(s) attached: ${attachments.join(", ")}`
                    : "Drag & drop screenshots or log files"}
                </span>
                <label className="text-primary font-medium cursor-pointer hover:underline">
                  Browse
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const names = Array.from(e.target.files || []).map((f) => f.name);
                      if (names.length) setAttachments((prev) => [...prev, ...names]);
                    }}
                  />
                </label>
              </div>
            </section>

            {/* Classification & CI */}
            <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Classification & CMDB
              </h2>

              <DependentSelect
                tree={settings.categoryTree}
                category={category}
                subcategory={subcategory}
                onCategoryChange={(c) => setValue("category", c)}
                onSubcategoryChange={(s) => setValue("subcategory", s)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Business service <span className="text-danger">*</span>
                  </label>
                  <select
                    value={businessServiceId}
                    onChange={(e) => {
                      const svc = SERVICE_MAP[e.target.value];
                      setValue("businessServiceId", e.target.value);
                      if (svc?.offerings?.[0]) setValue("serviceOffering", svc.offerings[0]);
                    }}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    {BUSINESS_SERVICES.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Service offering
                  </label>
                  <select
                    {...register("serviceOffering")}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    {(selectedService?.offerings || ["Standard"]).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Configuration item (CI) {ciRequired && <span className="text-danger">*</span>}
                </label>
                <ReferencePicker
                  value={ciId}
                  onChange={handleCiChange}
                  items={CIS.map((c) => ({
                    id: c.id,
                    label: c.name,
                    sublabel: `${c.class} · ${c.environment || "No Env"} · Trust ${c.trustScore}%`,
                  }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Location
                  </label>
                  <select
                    value={locationId || ""}
                    onChange={(e) => {
                      setUserTouchedLocation(true);
                      setValue("locationId", e.target.value);
                    }}
                    aria-label="Incident location"
                    className="h-8 w-full rounded-input border border-border bg-surface px-2.5 text-xs text-text-default"
                  >
                    <option value="">Unassigned</option>
                    {ZENDEV_LOCATION_NODES.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Environment
                  </label>
                  <select
                    value={environment || ""}
                    onChange={(e) => {
                      setUserTouchedEnv(true);
                      setValue("environment", e.target.value);
                    }}
                    aria-label="Incident environment"
                    className="h-8 w-full rounded-input border border-border bg-surface px-2.5 text-xs text-text-default"
                  >
                    <option value="">None (only under All)</option>
                    {ENVIRONMENT_OPTIONS.filter((e) => e !== "All").map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Impact, Urgency, Priority */}
            <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Impact, Urgency & Priority
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1.5">Impact</label>
                  <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-surface-2 p-0.5">
                    {IMPACT_OPTIONS.map((opt) => (
                      <Tooltip key={opt.value}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => setValue("impact", opt.value)}
                            className={cn(
                              "rounded-[4px] py-1.5 text-xs font-medium transition-colors cursor-pointer",
                              impact === opt.value
                                ? "bg-surface text-primary shadow-sm border border-border"
                                : "text-text-muted hover:text-text"
                            )}
                          >
                            {opt.short}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{opt.description}</TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1.5">Urgency</label>
                  <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-surface-2 p-0.5">
                    {URGENCY_OPTIONS.map((opt) => (
                      <Tooltip key={opt.value}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => setValue("urgency", opt.value)}
                            className={cn(
                              "rounded-[4px] py-1.5 text-xs font-medium transition-colors cursor-pointer",
                              urgency === opt.value
                                ? "bg-surface text-primary shadow-sm border border-border"
                                : "text-text-muted hover:text-text"
                            )}
                          >
                            {opt.short}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{opt.description}</TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                </div>
              </div>

              {/* Calculated Priority Pill + Matrix Popover + Override */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-2 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-text-muted">Calculated Priority:</span>
                  <PriorityBadge priority={effectivePriority} />
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
                      >
                        <HelpCircle className="h-3.5 w-3.5" /> How was this calculated?
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-3 text-xs">
                      <div className="font-semibold mb-2">Tenant Priority Matrix</div>
                      <table className="w-full border-collapse text-center font-mono text-[11px]">
                        <thead>
                          <tr className="text-text-muted">
                            <th className="p-1 text-left">Imp \ Urg</th>
                            <th className="p-1">High</th>
                            <th className="p-1">Med</th>
                            <th className="p-1">Low</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[1, 2, 3].map((imp) => (
                            <tr key={imp}>
                              <td className="p-1 text-left font-sans text-text-muted">
                                {imp === 1 ? "High" : imp === 2 ? "Med" : "Low"}
                              </td>
                              {[1, 2, 3].map((urg) => {
                                const val = calcPriority(imp, urg, settings.priorityMatrix);
                                const active = imp === impact && urg === urgency;
                                return (
                                  <td
                                    key={urg}
                                    className={cn(
                                      "p-1 border border-border",
                                      active && "bg-surface-3 text-primary font-bold"
                                    )}
                                  >
                                    P{val}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </PopoverContent>
                  </Popover>
                </div>

                <button
                  type="button"
                  onClick={() => setValue("priorityOverridden", !priorityOverridden)}
                  className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text cursor-pointer"
                >
                  {priorityOverridden ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {priorityOverridden ? "Cancel override" : "Override"}
                </button>
              </div>

              {priorityOverridden && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">
                      Override priority
                    </label>
                    <select
                      {...register("priorityOverride")}
                      className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                    >
                      <option value={1}>P1 Critical</option>
                      <option value={2}>P2 High</option>
                      <option value={3}>P3 Moderate</option>
                      <option value={4}>P4 Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">
                      Priority override reason <span className="text-danger">*</span>
                    </label>
                    <Input
                      placeholder="Required justification…"
                      {...register("priorityOverrideReason")}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Assignment */}
            <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Assignment
                </h2>
                <span className="text-[11px] text-accent font-medium">{routingHint}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Assignment group
                  </label>
                  <select
                    value={assignmentGroupId}
                    onChange={(e) => {
                      setUserTouchedGroup(true);
                      setValue("assignmentGroupId", e.target.value);
                      setValue("assignedToId", "");
                      setRoutingHint("Manually selected group");
                    }}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    {GROUPS.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-muted mb-1">
                    Assigned to (group members only)
                  </label>
                  <select
                    value={assignedToId}
                    onChange={(e) => {
                      setValue("assignedToId", e.target.value);
                      if (e.target.value) {
                        pushToast({
                          title: "Auto-transition on save",
                          description: "Incident will move from New → Assigned.",
                        });
                      }
                    }}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
                  >
                    <option value="">Unassigned</option>
                    {groupMembers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.title})</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Sticky Footer */}
            <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3 shadow-md">
              <Button type="button" variant="ghost" onClick={() => router.push("/incidents")}>
                Cancel
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => pushToast({ title: "Draft saved locally", variant: "success" })}
                >
                  Save draft
                </Button>
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? "Submitting…" : "Submit Incident"}
                </Button>
              </div>
            </div>
          </div>

          {/* Right Live Assist Panel */}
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
                  onAccept={() => {
                    setValue("category", aiSuggestion.category);
                    setValue("subcategory", aiSuggestion.subcategory);
                    if (aiSuggestion.serviceId) setValue("businessServiceId", aiSuggestion.serviceId);
                    setAiAccepted(true);
                    pushToast({ title: "AI categorization applied", variant: "success" });
                  }}
                  onDismiss={() => setAiDismissed(true)}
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
                            {attached ? <><Check className="h-3 w-3" /> Attached</> : <><BookOpen className="h-3 w-3" /> Attach to incident</>}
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
        </form>
      </div>
    </TooltipProvider>
  );
}

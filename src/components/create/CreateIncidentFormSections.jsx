"use client";

import React from "react";
import { Crown, HelpCircle, Lock, Paperclip, Unlock } from "lucide-react";
import { Input, Textarea } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/primitives";
import { ReferencePicker } from "@/components/itsm/ReferencePicker";
import { DependentSelect } from "@/components/itsm/DependentSelect";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { ENVIRONMENT_OPTIONS, ZENDEV_LOCATION_NODES } from "@/lib/location/locations";
import { calcPriority, IMPACT_OPTIONS, URGENCY_OPTIONS } from "@/lib/rules/calcPriority";
import { cn } from "@/utils";

export function CreateIncidentFormSections({
  register,
  errors,
  watch,
  setValue,
  settings,
  caller,
  callerId,
  shortDescription,
  category,
  subcategory,
  businessServiceId,
  selectedService,
  ciId,
  ciRequired,
  locationId,
  environment,
  impact,
  urgency,
  effectivePriority,
  priorityOverridden,
  assignmentGroupId,
  assignedToId,
  routingHint,
  groupMembers,
  attachments,
  setAttachments,
  USERS,
  USER_MAP,
  BUSINESS_SERVICES,
  SERVICE_MAP,
  CHANNELS,
  INCIDENT_TYPES,
  CIS,
  selectedCi,
  cmdbStatus,
  GROUPS,
  onCiChange,
  onUserTouchLocation,
  onUserTouchEnv,
  onUserTouchGroup,
  onSetRoutingHint,
  pushToast,
}) {
  return (
    <>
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
      <section id="sec-details" className="rounded-lg border border-border bg-surface p-4 space-y-3 scroll-mt-20">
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
      <section id="sec-class" className="rounded-lg border border-border bg-surface p-4 space-y-3 scroll-mt-20">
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
            onChange={onCiChange}
            placeholder={
              cmdbStatus === "missing"
                ? "Open CMDB first to load CIs"
                : "Select configuration item..."
            }
            emptyText={
              cmdbStatus === "missing"
                ? "Open CMDB first to load CIs"
                : "No matching records"
            }
            items={CIS.map((c) => ({
              id: c.id,
              label: c.name,
              sublabel: `${c.class} · ${c.environment || "No Env"} · Trust ${c.trustScore}%`,
            }))}
          />
          {cmdbStatus === "missing" && (
            <p className="mt-1 text-[11px] text-text-muted">
              Open CMDB first to load CIs
            </p>
          )}
          {cmdbStatus === "ready" && ciId && !selectedCi && (
            <p className="mt-1 text-[11px] text-warning">
              CI not found
            </p>
          )}
          {selectedCi && (
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs">
              <div className="min-w-0">
                <div className="text-[11px] text-text-muted">CI Owner</div>
                <div className="truncate font-medium text-text">
                  {USER_MAP?.[selectedCi.ownerId]?.name || selectedCi.ownerName || "—"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-text-muted">Business Criticality</div>
                <div className="truncate font-medium text-text">
                  {selectedCi.businessCriticality || "—"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-text-muted">Operational Status</div>
                <div className="truncate font-medium text-text">
                  {selectedCi.operationalStatus || "—"}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              Location
            </label>
            <select
              value={locationId || ""}
              onChange={(e) => {
                onUserTouchLocation();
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
                onUserTouchEnv();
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
      <section id="sec-priority" className="rounded-lg border border-border bg-surface p-4 space-y-3 scroll-mt-20">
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
      <section id="sec-assign" className="rounded-lg border border-border bg-surface p-4 space-y-3 scroll-mt-20">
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
                onUserTouchGroup();
                setValue("assignmentGroupId", e.target.value);
                setValue("assignedToId", "");
                onSetRoutingHint("Manually selected group");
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
    </>
  );
}

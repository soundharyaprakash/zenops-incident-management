"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/primitives";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { calcPriority } from "@/lib/rules/calcPriority";
import { resolveAssignmentGroup } from "@/lib/rules/routing";
import {
  createIncident,
  getAiCategorization,
  getBusinessServices,
  getChannels,
  getCreateAssistSuggestions,
  getGroups,
  getIncidentTypes,
  getServiceMap,
  getUserMap,
  getUsers,
} from "@/services/incident-service";
import { CreateIncidentFormSections } from "./CreateIncidentFormSections";
import { CreateAssistPanel } from "./CreateAssistPanel";

export function CreateIncidentScreen() {
  const USERS = getUsers();
  const USER_MAP = getUserMap();
  const BUSINESS_SERVICES = getBusinessServices();
  const SERVICE_MAP = getServiceMap();
  const CHANNELS = getChannels();
  const INCIDENT_TYPES = getIncidentTypes();
  const { status: cmdbStatus, cis: CIS, ciMap: CI_MAP } = useCmdbData();
  const GROUPS = getGroups();

  const router = useRouter();
  const settings = useIncidentStore((s) => s.settings);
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
      ciId: "",
      locationId: "",
      environment: "",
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
  const [routingHint, setRoutingHint] = useState("Routed by: Business Service Default");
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
    [USERS, assignmentGroupId]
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
            <CreateIncidentFormSections
              register={register}
              errors={errors}
              watch={watch}
              setValue={setValue}
              settings={settings}
              caller={caller}
              callerId={callerId}
              shortDescription={shortDescription}
              category={category}
              subcategory={subcategory}
              businessServiceId={businessServiceId}
              selectedService={selectedService}
              ciId={ciId}
              ciRequired={ciRequired}
              locationId={locationId}
              environment={environment}
              impact={impact}
              urgency={urgency}
              effectivePriority={effectivePriority}
              priorityOverridden={priorityOverridden}
              assignmentGroupId={assignmentGroupId}
              assignedToId={assignedToId}
              routingHint={routingHint}
              groupMembers={groupMembers}
              attachments={attachments}
              setAttachments={setAttachments}
              USERS={USERS}
              USER_MAP={USER_MAP}
              BUSINESS_SERVICES={BUSINESS_SERVICES}
              SERVICE_MAP={SERVICE_MAP}
              CHANNELS={CHANNELS}
              INCIDENT_TYPES={INCIDENT_TYPES}
              CIS={CIS}
              selectedCi={selectedCi}
              cmdbStatus={cmdbStatus}
              GROUPS={GROUPS}
              onCiChange={handleCiChange}
              onUserTouchLocation={() => setUserTouchedLocation(true)}
              onUserTouchEnv={() => setUserTouchedEnv(true)}
              onUserTouchGroup={() => setUserTouchedGroup(true)}
              onSetRoutingHint={setRoutingHint}
              pushToast={pushToast}
            />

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

          <CreateAssistPanel
            aiSuggestion={aiSuggestion}
            aiDismissed={aiDismissed}
            aiAccepted={aiAccepted}
            onAcceptAi={() => {
              setValue("category", aiSuggestion.category);
              setValue("subcategory", aiSuggestion.subcategory);
              if (aiSuggestion.serviceId) setValue("businessServiceId", aiSuggestion.serviceId);
              setAiAccepted(true);
              pushToast({ title: "AI categorization applied", variant: "success" });
            }}
            onDismissAi={() => setAiDismissed(true)}
            assist={assist}
            parentId={parentId}
            setValue={setValue}
            attachedKbIds={attachedKbIds}
            setAttachedKbIds={setAttachedKbIds}
            selectedCi={selectedCi}
          />
        </form>
      </div>
    </TooltipProvider>
  );
}

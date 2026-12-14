"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { BUSINESS_SERVICES } from "@/data/services";
import { createIncident, getCreateAssistSuggestions } from "@/services/incident-service";
import { useIncidentStore } from "@/store/useIncidentStore";

/**
 * Simplified Caller-Facing Self-Service Portal Variant (/portal/incidents/new).
 */
export default function PortalCreateIncidentPage() {
  const router = useRouter();
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [businessServiceId, setBusinessServiceId] = useState("svc-mail");
  const [urgency, setUrgency] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  const assist = getCreateAssistSuggestions({ shortDescription });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!shortDescription.trim()) return;
    setSubmitting(true);
    try {
      const created = await createIncident({
        callerId: currentUserId,
        affectedUserId: currentUserId,
        channel: "Portal",
        incidentType: "Service failure",
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        businessServiceId,
        impact: 3,
        urgency: Number(urgency),
        assignmentGroupId: "grp-sd",
      });
      pushToast({
        title: `Request submitted (${created.id})`,
        description: "Our Service Desk has received your ticket.",
        variant: "success",
      });
      router.push(`/incidents/${created.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Report an IT Issue</h1>
          <p className="text-xs text-text-muted">
            Self-Service Portal · ZenDev Software Technologies
          </p>
        </div>
        <Button asChild size="sm" variant="ghost">
          <Link href="/incidents/new">Switch to Agent Form →</Link>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            Which service is affected? <span className="text-danger">*</span>
          </label>
          <select
            value={businessServiceId}
            onChange={(e) => setBusinessServiceId(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
          >
            {BUSINESS_SERVICES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            What is happening? <span className="text-danger">*</span>
          </label>
          <Input
            required
            maxLength={160}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="e.g., Unable to connect to Company VPN from home"
          />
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

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            How urgent is this for you?
          </label>
          <select
            value={urgency}
            onChange={(e) => setUrgency(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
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
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" onClick={() => router.push("/incidents")}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!shortDescription.trim() || submitting}>
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Submitting…" : "Submit Issue"}
          </Button>
        </div>
      </form>
    </div>
  );
}

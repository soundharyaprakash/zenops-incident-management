"use client";

import React from "react";
import { usePermission } from "@/lib/rbac";

/**
 * Role-aware guard component.
 * @param {{ perform: string, fallback?: React.ReactNode, children: React.ReactNode }} props
 */
export function Can({ perform, fallback = null, children }) {
  const allowed = usePermission(perform);
  if (!allowed) return fallback;
  return <>{children}</>;
}

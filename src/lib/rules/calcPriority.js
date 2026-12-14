/**
 * Pure JS Priority Calculation Engine (Spec v1.21)
 * Impact (1=High, 2=Medium, 3=Low) x Urgency (1=High, 2=Medium, 3=Low) -> Priority (1..5)
 */

export const IMPACT_OPTIONS = [
  {
    value: 1,
    label: "1 – High",
    short: "High",
    description: "Enterprise-wide outage, multiple branches or revenue-critical service down.",
  },
  {
    value: 2,
    label: "2 – Medium",
    short: "Medium",
    description: "Department, single branch, or non-critical service degraded.",
  },
  {
    value: 3,
    label: "3 – Low",
    short: "Low",
    description: "Single user or minor inconvenience with workaround available.",
  },
];

export const URGENCY_OPTIONS = [
  {
    value: 1,
    label: "1 – High",
    short: "High",
    description: "Immediate work stoppage; no workaround available.",
  },
  {
    value: 2,
    label: "2 – Medium",
    short: "Medium",
    description: "Work degraded; temporary workaround exists.",
  },
  {
    value: 3,
    label: "3 – Low",
    short: "Low",
    description: "Can be scheduled during normal business operations.",
  },
];

export const PRIORITY_META = {
  1: { code: "P1", label: "Critical", shortLabel: "1 – Critical" },
  2: { code: "P2", label: "High", shortLabel: "2 – High" },
  3: { code: "P3", label: "Moderate", shortLabel: "3 – Moderate" },
  4: { code: "P4", label: "Low", shortLabel: "4 – Low" },
  5: { code: "P5", label: "Planning", shortLabel: "5 – Planning" },
};

/** Default tenant matrix (spec v1.21) */
export const DEFAULT_PRIORITY_MATRIX = {
  "1-1": 1,
  "1-2": 2,
  "1-3": 3,
  "2-1": 2,
  "2-2": 3,
  "2-3": 4,
  "3-1": 3,
  "3-2": 4,
  "3-3": 4,
};

/**
 * Calculate priority from Impact & Urgency using the active tenant matrix.
 * @param {number} impact 1..3
 * @param {number} urgency 1..3
 * @param {Record<string, number>} [matrix]
 * @returns {number} 1..5
 */
export function calcPriority(impact, urgency, matrix = DEFAULT_PRIORITY_MATRIX) {
  const key = `${impact}-${urgency}`;
  return matrix[key] ?? DEFAULT_PRIORITY_MATRIX[key] ?? 4;
}

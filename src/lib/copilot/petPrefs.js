export const PET_PREFS_KEY = "zenops.copilot.pet";

export const DEFAULT_PET_PREFS = {
  side: "right", // "left" | "right"
  bottomOffset: 24, // px from bottom of viewport on desktop
  dnd: false, // Do not disturb (suppresses badge & allows sleeping)
  hidden: false, // true = show original round button instead of robot
};

export const PET_SIZE = 64;
export const PET_EDGE_MARGIN = 16;
export const PET_TOP_MARGIN = 68;
export const PET_BOTTOM_MIN = 20;

export function clampPetBottom(bottomOffset, viewportHeight = 800) {
  const maxBottom = Math.max(
    PET_BOTTOM_MIN,
    viewportHeight - PET_SIZE - PET_TOP_MARGIN
  );
  const num = Number(bottomOffset);
  if (!Number.isFinite(num)) return DEFAULT_PET_PREFS.bottomOffset;
  return Math.round(Math.min(maxBottom, Math.max(PET_BOTTOM_MIN, num)));
}

export function loadPetPrefs() {
  if (typeof window === "undefined") return { ...DEFAULT_PET_PREFS };
  try {
    const raw = window.localStorage.getItem(PET_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PET_PREFS };
    const parsed = JSON.parse(raw);
    return {
      side: parsed?.side === "left" ? "left" : "right",
      bottomOffset: clampPetBottom(parsed?.bottomOffset, window.innerHeight),
      dnd: Boolean(parsed?.dnd),
      hidden: Boolean(parsed?.hidden),
    };
  } catch {
    return { ...DEFAULT_PET_PREFS };
  }
}

export function savePetPrefs(prefs) {
  if (typeof window === "undefined") return;
  try {
    const next = {
      side: prefs?.side === "left" ? "left" : "right",
      bottomOffset: Number.isFinite(Number(prefs?.bottomOffset))
        ? Math.round(Number(prefs.bottomOffset))
        : DEFAULT_PET_PREFS.bottomOffset,
      dnd: Boolean(prefs?.dnd),
      hidden: Boolean(prefs?.hidden),
    };
    window.localStorage.setItem(PET_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

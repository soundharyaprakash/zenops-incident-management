/**
 * Pure JS SLA Engine
 * Calculates live remaining time, percentage consumed, breach risk, and formatted countdowns.
 */

/**
 * Compute live SLA metrics for an SLA instance at timestamp `nowMs`.
 * @param {object} sla
 * @param {number} nowMs
 * @returns {{
 *   status: 'on_track'|'at_risk'|'breached'|'paused'|'met',
 *   percent: number,
 *   remainingMs: number,
 *   elapsedMs: number,
 *   targetMs: number,
 *   formattedRemaining: string,
 *   isBreached: boolean,
 *   isAtRisk: boolean,
 *   isPaused: boolean,
 *   isStopped: boolean,
 *   breachRiskPercent: number
 * }}
 */
export function computeSlaStatus(sla, nowMs = Date.now()) {
  if (!sla) {
    return {
      status: "on_track",
      percent: 0,
      remainingMs: 0,
      elapsedMs: 0,
      targetMs: 1,
      formattedRemaining: "—",
      isBreached: false,
      isAtRisk: false,
      isPaused: false,
      isStopped: false,
      breachRiskPercent: 0,
    };
  }

  const targetMs = Math.max(1, sla.targetMinutes * 60 * 1000);
  const pausedMs = sla.pausedTotalMs || 0;
  const startMs = new Date(sla.startedAt).getTime();

  let effectiveEndMs = nowMs;
  if (sla.stoppedAt) {
    effectiveEndMs = new Date(sla.stoppedAt).getTime();
  } else if (sla.isPaused && sla.pausedAt) {
    effectiveEndMs = new Date(sla.pausedAt).getTime();
  }

  const elapsedMs = Math.max(0, effectiveEndMs - startMs - pausedMs);
  const remainingMs = targetMs - elapsedMs;
  const percent = Math.round((elapsedMs / targetMs) * 100);
  const isBreached = remainingMs < 0;
  const isAtRisk = !isBreached && percent >= 75;
  const isPaused = Boolean(sla.isPaused && !sla.stoppedAt);
  const isStopped = Boolean(sla.stoppedAt);

  let status = "on_track";
  if (isStopped) {
    status = isBreached ? "breached" : "met";
  } else if (isPaused) {
    status = "paused";
  } else if (isBreached) {
    status = "breached";
  } else if (isAtRisk) {
    status = "at_risk";
  }

  const formattedRemaining = isBreached
    ? `Breached by ${formatDurationMs(Math.abs(remainingMs))}`
    : `${formatDurationMs(remainingMs)}`;

  const breachRiskPercent = Math.min(100, Math.max(0, percent));

  return {
    status,
    percent: Math.min(100, Math.max(0, percent)),
    remainingMs,
    elapsedMs,
    targetMs,
    formattedRemaining,
    isBreached,
    isAtRisk,
    isPaused,
    isStopped,
    breachRiskPercent,
  };
}

/**
 * Format milliseconds into compact human duration: e.g. "2d 4h", "1h 12m", "9m 42s".
 * @param {number} ms
 * @returns {string}
 */
export function formatDurationMs(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

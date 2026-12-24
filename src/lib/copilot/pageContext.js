/**
 * Resolve current Next.js pathname into Incident Management Copilot context.
 */
export function resolvePageContext(pathname = "/", { getIncidentById } = {}) {
  const path = String(pathname || "/").split("?")[0];

  const detailMatch = path.match(/^\/incidents\/(INC-\d{6})$/i);
  if (detailMatch) {
    const id = detailMatch[1].toUpperCase();
    const inc = getIncidentById ? getIncidentById(id) : null;
    return {
      routeKey: "incident_detail",
      pageLabel: "Incident",
      pageTitle: "Incident Workspace",
      entity: inc ? { id: inc.id, name: inc.shortDescription || inc.id } : { id, name: id },
    };
  }

  const majorDetailMatch = path.match(/^\/incidents\/major\/(INC-\d{6})$/i);
  if (majorDetailMatch) {
    const id = majorDetailMatch[1].toUpperCase();
    const inc = getIncidentById ? getIncidentById(id) : null;
    return {
      routeKey: "major_detail",
      pageLabel: "Major Incident",
      pageTitle: "Major Incident Command",
      entity: inc ? { id: inc.id, name: inc.shortDescription || inc.id } : { id, name: id },
    };
  }

  if (path.startsWith("/incidents/dashboard")) {
    return { routeKey: "dashboard", pageLabel: "Dashboard", pageTitle: "Operations Dashboard", entity: null };
  }
  if (path.startsWith("/incidents/board")) {
    return { routeKey: "board", pageLabel: "Kanban Board", pageTitle: "Incident Board", entity: null };
  }
  if (path.startsWith("/incidents/major")) {
    return { routeKey: "major", pageLabel: "Major Incidents", pageTitle: "Major Incidents", entity: null };
  }
  if (path.startsWith("/incidents/sla")) {
    return { routeKey: "sla", pageLabel: "SLA Monitor", pageTitle: "SLA Policies & Monitor", entity: null };
  }
  if (path.startsWith("/incidents/alerts")) {
    return { routeKey: "alerts", pageLabel: "Monitoring Alerts", pageTitle: "Monitoring Alerts", entity: null };
  }
  if (path.startsWith("/incidents/audit")) {
    return { routeKey: "audit", pageLabel: "Audit Log", pageTitle: "Audit Log", entity: null };
  }
  if (path.startsWith("/incidents/settings")) {
    return { routeKey: "settings", pageLabel: "Settings", pageTitle: "Incident Settings", entity: null };
  }
  if (path.startsWith("/incidents/new") || path.startsWith("/portal/incidents/new")) {
    return { routeKey: "create", pageLabel: "Create Incident", pageTitle: "Create Incident", entity: null };
  }

  return { routeKey: "queue", pageLabel: "Incident Queue", pageTitle: "Incident Queue", entity: null };
}

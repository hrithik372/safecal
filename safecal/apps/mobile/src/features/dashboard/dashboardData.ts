import {
  calculateChecklistProgress,
  getGuidanceSlugForEventCategory,
  type CalendarEvent,
  type ChecklistProgressSummary,
  type EventCategory,
  type Incident,
  type RankedAlarm,
} from '@safecal/core';
import type { PersistedChecklistTask, PersistedSupplyItem } from '@/db';

export const LOW_STOCK_THRESHOLD = 1;
export const UPCOMING_INSPECTION_DAYS = 30;
export const UPCOMING_EVENT_DAYS = 14;

export type DashboardAlertKind =
  | 'expired_supply'
  | 'overdue_task'
  | 'low_stock'
  | 'expiring_supply'
  | 'upcoming_reminder';

export interface DashboardAlert {
  id: string;
  kind: DashboardAlertKind;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  route: string;
}

export interface DashboardQuickAction {
  id: 'incident' | 'contacts' | 'guidance' | 'supplies' | 'calendar';
  label: string;
  accessibilityLabel: string;
  icon: 'alertTriangle' | 'users' | 'bookOpen' | 'packageCheck' | 'calendar';
  route: string;
  tone: 'emergency' | 'primary';
}

export interface DashboardInventorySummary {
  total: number;
  nonExpired: number;
  expired: number;
  expiringSoon: number;
  lowStock: number;
  /** Null when no supplies are tracked so the UI never fabricates a percentage. */
  healthyPercentage: number | null;
}

export interface DashboardPreparednessSummary {
  inventory: DashboardInventorySummary;
  checklists: ChecklistProgressSummary;
  upcomingInspectionsCount: number;
  incompleteEventsCount: number;
}

export interface DashboardSummary {
  activeIncidents: Incident[];
  upcomingEvents: CalendarEvent[];
  pendingTasks: Array<PersistedChecklistTask & { checklistTitle: string }>;
  preparedness: DashboardPreparednessSummary;
  alerts: DashboardAlert[];
  totalAlertsCount: number;
  personalizedGuidanceSlugs: string[];
  emptyFlags: {
    noEvents: boolean;
    noSupplies: boolean;
    noContacts: boolean;
    noChecklists: boolean;
  };
}

function addDaysIso(baseUtcMs: number, days: number): string {
  return new Date(baseUtcMs + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Single source of truth for Home Dashboard quick-action navigation shortcuts.
 */
export function buildDashboardQuickActions(): DashboardQuickAction[] {
  return [
    {
      id: 'incident',
      label: 'Incident',
      accessibilityLabel: 'Start emergency incident',
      icon: 'alertTriangle',
      route: '/modals/quick-playbook-picker',
      tone: 'emergency',
    },
    {
      id: 'contacts',
      label: 'Contacts',
      accessibilityLabel: 'Open emergency contacts',
      icon: 'users',
      route: '/contacts',
      tone: 'primary',
    },
    {
      id: 'guidance',
      label: 'Guidance',
      accessibilityLabel: 'Open emergency guidance',
      icon: 'bookOpen',
      route: '/(tabs)/guidance',
      tone: 'primary',
    },
    {
      id: 'supplies',
      label: 'Supplies',
      accessibilityLabel: 'Manage emergency supplies',
      icon: 'packageCheck',
      route: '/(tabs)/vault?segment=supplies',
      tone: 'primary',
    },
    {
      id: 'calendar',
      label: 'Calendar',
      accessibilityLabel: 'Open emergency calendar',
      icon: 'calendar',
      route: '/(tabs)/calendar',
      tone: 'primary',
    },
  ];
}

export interface AggregateDashboardInput {
  nowUtc?: number;
  incidents: readonly Incident[];
  events: readonly CalendarEvent[];
  supplies: readonly PersistedSupplyItem[];
  checklistTasks: readonly PersistedChecklistTask[];
  checklistTitlesById: ReadonlyMap<string, string>;
  contactsCount: number;
  checklistsCount: number;
  scheduledAlarms: readonly RankedAlarm[];
  preferredCategories: readonly EventCategory[];
  maxAlerts?: number;
}

/**
 * Pure aggregation helper computing all Home Dashboard sections from real
 * persisted records without duplicating storage or fabricating scores.
 */
export function aggregateDashboardSummary(
  input: AggregateDashboardInput,
): DashboardSummary {
  const nowUtc = input.nowUtc ?? Date.now();
  const todayIso = new Date(nowUtc).toISOString().slice(0, 10);
  const soonIso = addDaysIso(nowUtc, UPCOMING_INSPECTION_DAYS);
  const upcomingWindowEndUtc = nowUtc + UPCOMING_EVENT_DAYS * 86_400_000;
  const maxAlerts = input.maxAlerts ?? 6;
  const prefSet = new Set<EventCategory>(input.preferredCategories);

  // 1. Active & paused incidents
  const activeIncidents = input.incidents
    .filter((i) => i.deletedAtUtc === null && (i.state === 'active' || i.state === 'paused'))
    .sort((a, b) => {
      if (a.state !== b.state) return a.state === 'active' ? -1 : 1;
      return (b.startedAtUtc ?? b.updatedAtUtc) - (a.startedAtUtc ?? a.updatedAtUtc);
    });

  // 2. Upcoming non-deleted events (incomplete first, personalized tie-break)
  const liveEvents = input.events.filter((e) => e.deletedAtUtc === null);
  const pendingEvents = liveEvents.filter((e) => e.status === 'pending');
  const upcomingEvents = [...pendingEvents]
    .sort((a, b) => {
      const aInWindow = a.startAtUtc <= upcomingWindowEndUtc ? 0 : 1;
      const bInWindow = b.startAtUtc <= upcomingWindowEndUtc ? 0 : 1;
      if (aInWindow !== bInWindow) return aInWindow - bInWindow;
      const aPref = prefSet.has(a.category) ? 0 : 1;
      const bPref = prefSet.has(b.category) ? 0 : 1;
      if (aInWindow === 0 && bInWindow === 0 && aPref !== bPref) return aPref - bPref;
      return a.startAtUtc - b.startAtUtc;
    })
    .slice(0, 5);

  // 3. Inventory readiness (real counts only)
  const expiredSupplies = input.supplies.filter((s) => s.expiresOn < todayIso);
  const expiringSoonSupplies = input.supplies.filter(
    (s) => s.expiresOn >= todayIso && s.expiresOn <= soonIso,
  );
  const lowStockSupplies = input.supplies.filter((s) => s.quantity <= LOW_STOCK_THRESHOLD);
  const nonExpiredCount = input.supplies.length - expiredSupplies.length;
  const inventory: DashboardInventorySummary = {
    total: input.supplies.length,
    nonExpired: nonExpiredCount,
    expired: expiredSupplies.length,
    expiringSoon: expiringSoonSupplies.length,
    lowStock: lowStockSupplies.length,
    healthyPercentage:
      input.supplies.length > 0
        ? Math.round((nonExpiredCount / input.supplies.length) * 100)
        : null,
  };

  // 4. Checklist progress & pending high-priority/overdue tasks
  const checklistProgress = calculateChecklistProgress(input.checklistTasks, todayIso);
  const priorityRank = (p: string) => (p === 'critical' ? 0 : p === 'high' ? 1 : 2);
  const overdueTasks = input.checklistTasks.filter(
    (t) => !t.isCompleted && t.dueOn !== null && t.dueOn < todayIso,
  );
  const pendingTasks = input.checklistTasks
    .filter((t) => !t.isCompleted)
    .sort((a, b) => {
      const aOverdue = a.dueOn !== null && a.dueOn < todayIso ? 0 : 1;
      const bOverdue = b.dueOn !== null && b.dueOn < todayIso ? 0 : 1;
      if (aOverdue !== bOverdue) return aOverdue - bOverdue;
      const prDiff = priorityRank(a.priority) - priorityRank(b.priority);
      if (prDiff !== 0) return prDiff;
      if (a.dueOn && b.dueOn) return a.dueOn.localeCompare(b.dueOn);
      if (a.dueOn) return -1;
      if (b.dueOn) return 1;
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, 4)
    .map((t) => ({
      ...t,
      checklistTitle: input.checklistTitlesById.get(t.checklistId) ?? 'Checklist',
    }));

  const eventsDueSoonCount = pendingEvents.filter(
    (e) => e.startAtUtc >= nowUtc - 86_400_000 && e.startAtUtc <= upcomingWindowEndUtc,
  ).length;

  // 5. Alerts (strictly derived from real local data)
  const allAlerts: DashboardAlert[] = [];

  for (const s of expiredSupplies) {
    allAlerts.push({
      id: `expired:${s.id}`,
      kind: 'expired_supply',
      severity: 'critical',
      title: `Expired: ${s.name}`,
      subtitle: `Expired ${s.expiresOn} · ${s.locationNote || 'Check storage'}`,
      route: '/(tabs)/vault?segment=supplies',
    });
  }

  for (const t of overdueTasks) {
    allAlerts.push({
      id: `overdue:${t.id}`,
      kind: 'overdue_task',
      severity: 'critical',
      title: `Overdue task: ${t.title}`,
      subtitle: `Due ${t.dueOn} · ${input.checklistTitlesById.get(t.checklistId) ?? 'Checklist'}`,
      route: `/checklist/${t.checklistId}`,
    });
  }

  for (const s of lowStockSupplies) {
    // Avoid duplicating an expired item as a second low-stock alert card unless different context helps; keep separate id
    if (s.expiresOn < todayIso) continue;
    allAlerts.push({
      id: `lowstock:${s.id}`,
      kind: 'low_stock',
      severity: 'warning',
      title: `Low stock: ${s.name}`,
      subtitle: `Qty ${s.quantity}${s.unit ? ` ${s.unit}` : ''} · Restock soon`,
      route: '/(tabs)/vault?segment=supplies',
    });
  }

  for (const s of expiringSoonSupplies) {
    allAlerts.push({
      id: `expiring:${s.id}`,
      kind: 'expiring_supply',
      severity: 'warning',
      title: `Expiring soon: ${s.name}`,
      subtitle: `Expires ${s.expiresOn} · Inspect supply`,
      route: '/(tabs)/vault?segment=supplies',
    });
  }

  const nextReminders = [...input.scheduledAlarms]
    .filter((a) => a.fireAtUtc >= nowUtc)
    .sort((a, b) => a.fireAtUtc - b.fireAtUtc)
    .slice(0, 2);

  for (const alarm of nextReminders) {
    const route = alarm.deepLinkUri.startsWith('safecal://event/')
      ? `/event/${alarm.deepLinkUri.replace('safecal://event/', '')}`
      : alarm.deepLinkUri.startsWith('safecal://checklist/')
        ? `/checklist/${alarm.deepLinkUri.replace('safecal://checklist/', '')}`
        : alarm.deepLinkUri.startsWith('safecal://incident/')
          ? `/incident/${alarm.deepLinkUri.replace('safecal://incident/', '')}`
          : '/notifications';

    allAlerts.push({
      id: `reminder:${alarm.targetType}:${alarm.targetId}`,
      kind: 'upcoming_reminder',
      severity: 'info',
      title: `Upcoming reminder: ${alarm.title}`,
      subtitle: new Date(alarm.fireAtUtc).toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      route,
    });
  }

  const sevRank = (sev: DashboardAlert['severity']) =>
    sev === 'critical' ? 0 : sev === 'warning' ? 1 : 2;
  allAlerts.sort((a, b) => sevRank(a.severity) - sevRank(b.severity));

  // 6. Personalized guidance slugs (deduplicated)
  const personalizedGuidanceSlugs: string[] = [];
  const seenSlugs = new Set<string>();
  for (const cat of input.preferredCategories) {
    const slug = getGuidanceSlugForEventCategory(cat);
    if (!seenSlugs.has(slug)) {
      seenSlugs.add(slug);
      personalizedGuidanceSlugs.push(slug);
    }
  }

  return {
    activeIncidents,
    upcomingEvents,
    pendingTasks,
    preparedness: {
      inventory,
      checklists: checklistProgress,
      upcomingInspectionsCount: expiringSoonSupplies.length + eventsDueSoonCount,
      incompleteEventsCount: pendingEvents.length,
    },
    alerts: allAlerts.slice(0, maxAlerts),
    totalAlertsCount: allAlerts.length,
    personalizedGuidanceSlugs,
    emptyFlags: {
      noEvents: liveEvents.length === 0,
      noSupplies: input.supplies.length === 0,
      noContacts: input.contactsCount === 0,
      noChecklists: input.checklistsCount === 0,
    },
  };
}

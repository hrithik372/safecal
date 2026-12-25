import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  IOS_LOCAL_ALARM_CAP,
  STARTER_PLAYBOOKS,
  calculateReadinessScore,
  exportCalendarToICS,
  getStarterPlaybookBySlug,
  instantiatePlaybook,
  resolveRegionConfig,
  selectAlarmsWithinCap,
  transitionIncidentState,
  type ActionState,
  type AlarmCandidate,
  type CalendarEvent,
  type Incident,
  type IncidentAction,
  type Phase,
  type PlaybookTemplate,
  type Priority,
  type RankedAlarm,
  type ReadinessResult,
  type RegionConfig,
} from '@safecal/core';

export interface SupplyItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  expiresOn: string; // YYYY-MM-DD
  leadTimeDays: number;
  locationNote: string;
}

export type VaultKind = 'contact' | 'rally_point' | 'utility' | 'medical' | 'policy';

export interface VaultEntry {
  id: string;
  kind: VaultKind;
  title: string;
  subtitle: string;
  detail: string;
  phone?: string;
  isLocked: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'critical' | 'expiring' | 'digest';
  createdAtUtc: number;
  read: boolean;
  deepLinkUri: string;
}

export interface SafecalUser {
  displayName: string;
  email: string | null;
  isGuest: boolean;
}

export interface StoreState {
  booted: boolean;
  onboardingDone: boolean;
  householdType: 'family' | 'caregiver' | 'renter' | 'solo';
  regionCode: string;
  selectedHazards: string[];
  notificationsEnabled: boolean;
  biometricVaultLock: boolean;
  wakeLockEnabled: boolean;
  user: SafecalUser;
  events: CalendarEvent[];
  incidents: Incident[];
  incidentActions: IncidentAction[];
  supplies: SupplyItem[];
  vault: VaultEntry[];
  notifications: NotificationItem[];
  lastExportPreview: string | null;
  undoBanner: { message: string; undo: () => void } | null;
}

let seq = 100;
const makeId = () => `sc-${Date.now().toString(36)}-${++seq}`;
const getDeviceTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

function seedInitialData(now: number, tz: string) {
  const day = 86_400_000;
  const events: CalendarEvent[] = [
    {
      id: 'evt-smoke',
      circleId: 'personal',
      title: 'Test smoke & CO alarms',
      notes: 'Press test button on each floor and bedroom alarm.',
      phase: 'prepare',
      priority: 'critical',
      startAtUtc: now + day * 2,
      endAtUtc: now + day * 2 + 1_800_000,
      timezoneIana: tz,
      isAllDay: false,
      rrule: 'FREQ=MONTHLY;INTERVAL=6',
      status: 'pending',
      completedAtUtc: null,
      sourceSupplyId: null,
      sourceIncidentId: null,
      reminderOffsetsMin: [1440, 60],
      versionClock: 1,
      updatedAtUtc: now,
      deletedAtUtc: null,
    },
    {
      id: 'evt-water',
      circleId: 'personal',
      title: 'Rotate stored drinking water',
      notes: 'Replace 6-month stored jugs in pantry closet.',
      phase: 'expire',
      priority: 'high',
      startAtUtc: now + day * 5,
      endAtUtc: now + day * 5 + 1_800_000,
      timezoneIana: tz,
      isAllDay: false,
      rrule: 'FREQ=MONTHLY;INTERVAL=6',
      status: 'pending',
      completedAtUtc: null,
      sourceSupplyId: 'sup-water',
      sourceIncidentId: null,
      reminderOffsetsMin: [10080, 1440],
      versionClock: 1,
      updatedAtUtc: now,
      deletedAtUtc: null,
    },
    {
      id: 'evt-rally',
      circleId: 'personal',
      title: 'Review family evacuation rally point',
      notes: 'Walk both exits from bedrooms to mailbox corner.',
      phase: 'prepare',
      priority: 'high',
      startAtUtc: now - day * 1,
      endAtUtc: now - day * 1 + 1_200_000,
      timezoneIana: tz,
      isAllDay: false,
      rrule: 'FREQ=YEARLY',
      status: 'done',
      completedAtUtc: now - day * 1 + 600_000,
      sourceSupplyId: null,
      sourceIncidentId: null,
      reminderOffsetsMin: [1440],
      versionClock: 1,
      updatedAtUtc: now,
      deletedAtUtc: null,
    },
  ];

  const supplies: SupplyItem[] = [
    {
      id: 'sup-water',
      name: 'Emergency Drinking Water (12 gal)',
      category: 'Hydration',
      quantity: 12,
      expiresOn: '2027-01-12',
      leadTimeDays: 30,
      locationNote: 'Hallway pantry bottom shelf',
    },
    {
      id: 'sup-ext',
      name: 'ABC Fire Extinguisher',
      category: 'Fire Safety',
      quantity: 2,
      expiresOn: '2029-06-01',
      leadTimeDays: 60,
      locationNote: 'Kitchen & garage door wall',
    },
    {
      id: 'sup-firstaid',
      name: 'Family First-Aid Kit',
      category: 'Medical',
      quantity: 1,
      expiresOn: '2027-08-20',
      leadTimeDays: 30,
      locationNote: 'Upstairs linen closet',
    },
  ];

  const vault: VaultEntry[] = [
    {
      id: 'v-contact-1',
      kind: 'contact',
      title: 'Out-of-Area Family Contact',
      subtitle: 'Primary check-in contact',
      detail: 'Text first during outages to preserve voice lines.',
      phone: '+1-555-0142',
      isLocked: false,
    },
    {
      id: 'v-rally-1',
      kind: 'rally_point',
      title: 'Front Corner Streetlamp',
      subtitle: 'Primary Evacuation Rally Point',
      detail: 'Across driveway near oak tree — clear of fire truck access.',
      isLocked: false,
    },
    {
      id: 'v-util-1',
      kind: 'utility',
      title: 'Main Water Shut-Off Valve',
      subtitle: 'Basement north wall',
      detail: 'Turn red lever clockwise 90° until perpendicular to pipe.',
      isLocked: false,
    },
    {
      id: 'v-med-1',
      kind: 'medical',
      title: 'Household Allergy & Rx Summary',
      subtitle: 'Protected medical note',
      detail: 'Store exact allergies, dosages, and primary doctor number here.',
      isLocked: true,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'n-1',
      title: 'Smoke & CO alarm check coming up',
      body: 'Scheduled in 2 days. Takes about 5 minutes.',
      category: 'digest',
      createdAtUtc: now - 3_600_000,
      read: false,
      deepLinkUri: 'safecal://event/evt-smoke',
    },
    {
      id: 'n-2',
      title: 'Emergency drinking water nearing rotation',
      body: 'Expires Jan 12, 2027 · Hallway pantry bottom shelf.',
      category: 'expiring',
      createdAtUtc: now - 7_200_000,
      read: false,
      deepLinkUri: 'safecal://event/evt-water',
    },
  ];

  return { events, supplies, vault, notifications };
}

interface SafecalContextValue extends StoreState {
  region: RegionConfig;
  playbooks: readonly PlaybookTemplate[];
  activeIncident: Incident | undefined;
  readiness: ReadinessResult;
  scheduledAlarms: RankedAlarm[];
  completeOnboarding: (opts: {
    householdType: StoreState['householdType'];
    regionCode: string;
    selectedHazards: string[];
    notificationsEnabled: boolean;
  }) => void;
  setRegionCode: (code: string) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setBiometricVaultLock: (enabled: boolean) => void;
  setWakeLockEnabled: (enabled: boolean) => void;
  signInDemo: (displayName: string, email: string) => void;
  signOutToGuest: () => void;
  toggleEventDone: (eventId: string) => void;
  addEvent: (input: {
    title: string;
    notes?: string;
    phase: Phase;
    priority: Priority;
    startAtUtc: number;
    rrule?: string | null;
  }) => string;
  deleteEvent: (eventId: string) => void;
  startPlaybookIncident: (slug: string, mode?: 'immediate' | 'scheduled', anchorUtc?: number) => Incident | null;
  updateActionState: (actionId: string, state: ActionState, note?: string) => void;
  resolveIncident: (incidentId: string) => void;
  pauseIncident: (incidentId: string) => void;
  resumeIncident: (incidentId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  exportIcs: (redactSensitiveTitles?: boolean) => string;
  dismissUndo: () => void;
  addVaultEntry: (entry: Omit<VaultEntry, 'id'>) => void;
  addSupplyItem: (item: Omit<SupplyItem, 'id'>) => void;
}

const SafecalContext = createContext<SafecalContextValue | null>(null);

export function SafecalProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoreState>(() => {
    const now = Date.now();
    const seed = seedInitialData(now, getDeviceTz());
    return {
      booted: true,
      onboardingDone: false,
      householdType: 'family',
      regionCode: 'US',
      selectedHazards: ['severe-storm-hurricane', 'extended-power-outage', 'house-fire-evacuation'],
      notificationsEnabled: true,
      biometricVaultLock: false,
      wakeLockEnabled: true,
      user: { displayName: 'Household Guest', email: null, isGuest: true },
      events: seed.events,
      incidents: [],
      incidentActions: [],
      supplies: seed.supplies,
      vault: seed.vault,
      notifications: seed.notifications,
      lastExportPreview: null,
      undoBanner: null,
    };
  });

  const region = useMemo(() => resolveRegionConfig(state.regionCode), [state.regionCode]);

  const activeIncident = useMemo(
    () => state.incidents.find((inc) => inc.state === 'active' || inc.state === 'paused'),
    [state.incidents],
  );

  const readiness = useMemo(() => {
    const activeEvents = state.events.filter((e) => e.deletedAtUtc === null);
    const completed = activeEvents.filter((e) => e.status === 'done').length;
    const todayIso = new Date().toISOString().slice(0, 10);
    const nonExpired = state.supplies.filter((s) => s.expiresOn >= todayIso).length;
    return calculateReadinessScore({
      checksDueLast90d: Math.max(activeEvents.length, 1),
      checksCompletedOnTime: completed,
      totalTrackedSupplies: state.supplies.length,
      nonExpiredSupplies: nonExpired,
      hasEmergencyContact: state.vault.some((v) => v.kind === 'contact'),
      hasRallyPoint: state.vault.some((v) => v.kind === 'rally_point'),
      hasUtilityShutoff: state.vault.some((v) => v.kind === 'utility'),
    });
  }, [state.events, state.supplies, state.vault]);

  const scheduledAlarms = useMemo(() => {
    const now = Date.now();
    const candidates: AlarmCandidate[] = [];
    for (const evt of state.events) {
      if (evt.deletedAtUtc !== null || evt.status !== 'pending') continue;
      for (const offset of evt.reminderOffsetsMin) {
        candidates.push({
          targetType: 'event',
          targetId: `${evt.id}:${offset}`,
          fireAtUtc: evt.startAtUtc - offset * 60_000,
          phase: evt.phase,
          priority: evt.priority,
          isActiveIncident: false,
          title: evt.title,
          body: evt.notes ?? 'Upcoming Safecal action',
          deepLinkUri: `safecal://event/${evt.id}`,
        });
      }
    }
    for (const action of state.incidentActions) {
      if (action.state !== 'pending' && action.state !== 'deferred') continue;
      candidates.push({
        targetType: 'incident_action',
        targetId: action.id,
        fireAtUtc: action.deferredUntilUtc ?? action.dueAtUtc,
        phase: action.phase,
        priority: action.priority,
        isActiveIncident: activeIncident?.id === action.incidentId,
        title: action.title,
        body: action.bullets[0] ?? 'Open Incident Mode',
        deepLinkUri: `safecal://incident/${action.incidentId}`,
      });
    }
    return selectAlarmsWithinCap(candidates, now, IOS_LOCAL_ALARM_CAP);
  }, [state.events, state.incidentActions, activeIncident]);

  const completeOnboarding = useCallback<SafecalContextValue['completeOnboarding']>((opts) => {
    setState((prev) => ({
      ...prev,
      onboardingDone: true,
      householdType: opts.householdType,
      regionCode: opts.regionCode,
      selectedHazards: opts.selectedHazards,
      notificationsEnabled: opts.notificationsEnabled,
    }));
  }, []);

  const toggleEventDone = useCallback((eventId: string) => {
    setState((prev) => {
      const target = prev.events.find((e) => e.id === eventId);
      if (!target) return prev;
      const nextStatus = target.status === 'done' ? 'pending' : 'done';
      const now = Date.now();
      return {
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? { ...e, status: nextStatus, completedAtUtc: nextStatus === 'done' ? now : null, updatedAtUtc: now }
            : e,
        ),
        undoBanner: {
          message: nextStatus === 'done' ? `Completed "${target.title}"` : `Reopened "${target.title}"`,
          undo: () =>
            setState((cur) => ({
              ...cur,
              events: cur.events.map((e) => (e.id === eventId ? target : e)),
              undoBanner: null,
            })),
        },
      };
    });
  }, []);

  const addEvent = useCallback<SafecalContextValue['addEvent']>((input) => {
    const id = makeId();
    const now = Date.now();
    const evt: CalendarEvent = {
      id,
      circleId: 'personal',
      title: input.title.trim(),
      notes: input.notes?.trim() || null,
      phase: input.phase,
      priority: input.priority,
      startAtUtc: input.startAtUtc,
      endAtUtc: input.startAtUtc + 1_800_000,
      timezoneIana: getDeviceTz(),
      isAllDay: false,
      rrule: input.rrule ?? null,
      status: 'pending',
      completedAtUtc: null,
      sourceSupplyId: null,
      sourceIncidentId: null,
      reminderOffsetsMin: input.priority === 'critical' ? [60, 10] : [1440, 60],
      versionClock: 1,
      updatedAtUtc: now,
      deletedAtUtc: null,
    };
    setState((prev) => ({
      ...prev,
      events: [evt, ...prev.events].sort((a, b) => a.startAtUtc - b.startAtUtc),
    }));
    return id;
  }, []);

  const deleteEvent = useCallback((eventId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, deletedAtUtc: now } : e)),
    }));
  }, []);

  const startPlaybookIncident = useCallback<SafecalContextValue['startPlaybookIncident']>(
    (slug, mode = 'immediate', anchorUtc) => {
      const pb = getStarterPlaybookBySlug(slug);
      if (!pb) return null;
      const now = Date.now();
      const { incident, actions } = instantiatePlaybook({
        playbook: pb,
        circleId: 'personal',
        anchorTimeUtc: anchorUtc ?? now,
        timezoneIana: getDeviceTz(),
        mode,
        nowUtc: now,
        idFactory: makeId,
      });
      setState((prev) => ({
        ...prev,
        incidents: [incident, ...prev.incidents],
        incidentActions: [...actions, ...prev.incidentActions],
        notifications: [
          {
            id: makeId(),
            title: mode === 'immediate' ? `Active: ${incident.title}` : `Scheduled: ${incident.title}`,
            body: `${actions.length} timed action steps created offline.`,
            category: mode === 'immediate' ? 'critical' : 'digest',
            createdAtUtc: now,
            read: false,
            deepLinkUri: `safecal://incident/${incident.id}`,
          },
          ...prev.notifications,
        ],
      }));
      return incident;
    },
    [],
  );

  const updateActionState = useCallback((actionId: string, nextState: ActionState, note?: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      incidentActions: prev.incidentActions.map((a) =>
        a.id === actionId
          ? {
              ...a,
              state: nextState,
              completedAtUtc: nextState === 'done' ? now : a.completedAtUtc,
              deferredUntilUtc: nextState === 'deferred' ? now + 15 * 60_000 : null,
              note: note ?? a.note,
              versionClock: a.versionClock + 1,
              updatedAtUtc: now,
            }
          : a,
      ),
    }));
  }, []);

  const resolveIncident = useCallback((incidentId: string) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.incidents.find((i) => i.id === incidentId);
      if (!target) return prev;
      let updated = target;
      if (updated.state === 'active' || updated.state === 'paused') {
        updated = transitionIncidentState(updated, 'recovering', now);
      }
      if (updated.state === 'recovering') {
        updated = transitionIncidentState(updated, 'resolved', now);
      }
      return {
        ...prev,
        incidents: prev.incidents.map((i) => (i.id === incidentId ? updated : i)),
      };
    });
  }, []);

  const pauseIncident = useCallback((incidentId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((i) =>
        i.id === incidentId && i.state === 'active' ? transitionIncidentState(i, 'paused', now) : i,
      ),
    }));
  }, []);

  const resumeIncident = useCallback((incidentId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((i) =>
        i.id === incidentId && i.state === 'paused' ? transitionIncidentState(i, 'active', now) : i,
      ),
    }));
  }, []);

  const exportIcs = useCallback(
    (redactSensitiveTitles = false) => {
      const ics = exportCalendarToICS({
        calendarName: 'Safecal Household Plan',
        events: state.events,
        generatedAtUtc: Date.now(),
        redactSensitiveTitles,
      });
      setState((prev) => ({ ...prev, lastExportPreview: ics }));
      return ics;
    },
    [state.events],
  );

  const value = useMemo<SafecalContextValue>(
    () => ({
      ...state,
      region,
      playbooks: STARTER_PLAYBOOKS,
      activeIncident,
      readiness,
      scheduledAlarms,
      completeOnboarding,
      setRegionCode: (regionCode) => setState((p) => ({ ...p, regionCode })),
      setNotificationsEnabled: (notificationsEnabled) => setState((p) => ({ ...p, notificationsEnabled })),
      setBiometricVaultLock: (biometricVaultLock) => setState((p) => ({ ...p, biometricVaultLock })),
      setWakeLockEnabled: (wakeLockEnabled) => setState((p) => ({ ...p, wakeLockEnabled })),
      signInDemo: (displayName, email) =>
        setState((p) => ({ ...p, user: { displayName, email, isGuest: false } })),
      signOutToGuest: () =>
        setState((p) => ({ ...p, user: { displayName: 'Household Guest', email: null, isGuest: true } })),
      toggleEventDone,
      addEvent,
      deleteEvent,
      startPlaybookIncident,
      updateActionState,
      resolveIncident,
      pauseIncident,
      resumeIncident,
      markNotificationRead: (id) =>
        setState((p) => ({
          ...p,
          notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      markAllNotificationsRead: () =>
        setState((p) => ({
          ...p,
          notifications: p.notifications.map((n) => ({ ...n, read: true })),
        })),
      exportIcs,
      dismissUndo: () => setState((p) => ({ ...p, undoBanner: null })),
      addVaultEntry: (entry) =>
        setState((p) => ({ ...p, vault: [{ ...entry, id: makeId() }, ...p.vault] })),
      addSupplyItem: (item) =>
        setState((p) => ({ ...p, supplies: [{ ...item, id: makeId() }, ...p.supplies] })),
    }),
    [
      state,
      region,
      activeIncident,
      readiness,
      scheduledAlarms,
      completeOnboarding,
      toggleEventDone,
      addEvent,
      deleteEvent,
      startPlaybookIncident,
      updateActionState,
      resolveIncident,
      pauseIncident,
      resumeIncident,
      exportIcs,
    ],
  );

  return <SafecalContext.Provider value={value}>{children}</SafecalContext.Provider>;
}

export function useSafecal(): SafecalContextValue {
  const ctx = useContext(SafecalContext);
  if (!ctx) {
    throw new Error('useSafecal must be used within SafecalProvider');
  }
  return ctx;
}

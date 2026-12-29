import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  REGIONAL_RESOURCES,
  STARTER_PLAYBOOKS,
  calculateChecklistProgress,
  calculateReadinessScore,
  exportCalendarToICS,
  getUnconnectedAlertFeedSnapshot,
  recommendChecklistCategoriesFromEvents,
  resolveRegionConfig,
  type ActionEventLog,
  type ActionState,
  type CalendarEvent,
  type ChecklistCategoryId,
  type ChecklistPhase,
  type ChecklistProgressSummary,
  type ContactCategory,
  type EmergencyContact,
  type EventCategory,
  type EventChecklistItem,
  type HouseholdMember,
  type Incident,
  type IncidentAction,
  type OfficialAlertFeedSnapshot,
  type Phase,
  type PlaybookTemplate,
  type PreparednessGoal,
  type Priority,
  type RankedAlarm,
  type ReadinessResult,
  type RegionConfig,
  type RegionalResource,
  type SafecalErrorCode,
} from '@safecal/core';
import { buildReminderPlan, type ReminderPlan } from '@/services/reminders';
import {
  cancelAllSafecalNotifications,
  configureNotificationHandler,
  getNotificationPermissionStatus,
  requestNotificationPermission as requestNativeNotificationPermission,
  sendImmediateTestNotification,
  syncOsScheduledNotifications,
  type NotificationPermissionState,
} from '@/services/nativeNotifications';
import { compactOutboxMutations, type SyncStatus } from '@/services/syncEngine';
import { purgeSafecalExportCache } from '@/services/binderExport';
import {
  DatabaseError,
  auditDatabaseConsistency,
  createSafecalBackup,
  initializeSafecalDatabase,
  repairSafeConsistencyIssues,
  resetCorruptedLocalDatabase,
  restoreSafecalBackup,
  retryableDbWrite,
  toSafeDatabaseErrorMessage,
  validateSafecalBackup,
  type BackupSummaryCounts,
  type ConsistencyRepairResult,
  type DataConsistencyReport,
  type IntegrityCheckResult,
  type PersistedChecklist,
  type PersistedChecklistTask,
  type PersistedGuidanceState,
  type PersistedNotification,
  type PersistedSettings,
  type PersistedSupplyItem,
  type PersistedVaultEntry,
  type SafecalDatabaseHandle,
  type VaultKind,
} from '@/db';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

export type SupplyItem = PersistedSupplyItem;
export type { VaultKind };
export type VaultEntry = PersistedVaultEntry;
export type NotificationItem = PersistedNotification;

export interface SafecalUser {
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarPreset: string;
  isGuest: boolean;
}

export interface StoreState {
  booted: boolean;
  dbStatus: 'initializing' | 'ready' | 'error';
  dbError: { code: SafecalErrorCode; message: string; recoverable: boolean } | null;
  writeError: string | null;
  isDbEncrypted: boolean;
  schemaVersion: number;
  pendingOutboxCount: number;
  onboardingDone: boolean;
  householdType: 'family' | 'caregiver' | 'renter' | 'solo';
  regionCode: string;
  countryCode: string;
  preferredLanguage: string;
  preferredCategories: EventCategory[];
  preparednessGoal: PreparednessGoal;
  selectedHazards: string[];
  notificationsEnabled: boolean;
  notifCalendarEnabled: boolean;
  notifChecklistEnabled: boolean;
  notifPreparationEnabled: boolean;
  notifIncidentEnabled: boolean;
  notifSoundEnabled: boolean;
  notifVibrationEnabled: boolean;
  defaultReminderMin: number;
  digestDayOfWeek: number;
  digestHourLocal: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  biometricVaultLock: boolean;
  wakeLockEnabled: boolean;
  user: SafecalUser;
  events: CalendarEvent[];
  playbooks: readonly PlaybookTemplate[];
  incidents: Incident[];
  incidentActions: IncidentAction[];
  supplies: SupplyItem[];
  vault: VaultEntry[];
  notifications: NotificationItem[];
  guidanceStates: PersistedGuidanceState[];
  checklists: PersistedChecklist[];
  checklistTasks: PersistedChecklistTask[];
  householdMembers: HouseholdMember[];
  regionalResources: Array<RegionalResource & { cachedAtUtc: number }>;
  lastExportPreview: string | null;
  undoBanner: { message: string; undo: () => void } | null;
}

const getDeviceTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

function settingsToStatePatch(settings: PersistedSettings): Partial<StoreState> {
  return {
    onboardingDone: settings.onboardingDone,
    householdType: settings.householdType,
    regionCode: settings.regionCode,
    countryCode: settings.countryCode,
    preferredLanguage: settings.preferredLanguage,
    preferredCategories: settings.preferredCategories,
    preparednessGoal: settings.preparednessGoal,
    selectedHazards: settings.selectedHazards,
    notificationsEnabled: settings.notificationsEnabled,
    notifCalendarEnabled: settings.notifCalendarEnabled,
    notifChecklistEnabled: settings.notifChecklistEnabled,
    notifPreparationEnabled: settings.notifPreparationEnabled,
    notifIncidentEnabled: settings.notifIncidentEnabled,
    notifSoundEnabled: settings.notifSoundEnabled,
    notifVibrationEnabled: settings.notifVibrationEnabled,
    defaultReminderMin: settings.defaultReminderMin,
    digestDayOfWeek: settings.digestDayOfWeek,
    digestHourLocal: settings.digestHourLocal,
    quietHoursStart: settings.quietHoursStart,
    quietHoursEnd: settings.quietHoursEnd,
    biometricVaultLock: settings.biometricVaultLock,
    wakeLockEnabled: settings.wakeLockEnabled,
    lastExportPreview: settings.lastExportPreview,
    user: {
      displayName: settings.displayName,
      email: settings.email,
      phone: settings.phone,
      avatarPreset: settings.avatarPreset,
      isGuest: settings.isGuest,
    },
  };
}

interface SafecalContextValue extends StoreState {
  region: RegionConfig;
  activeIncident: Incident | undefined;
  readiness: ReadinessResult;
  scheduledAlarms: RankedAlarm[];
  reminderPlan: ReminderPlan;
  notificationPermission: NotificationPermissionState;
  notificationSyncError: string | null;
  officialAlertFeed: OfficialAlertFeedSnapshot;
  requestNotificationPermissions: () => Promise<NotificationPermissionState>;
  sendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  cancelAllScheduledNotifications: () => Promise<void>;
  retryDatabaseInit: () => Promise<void>;
  resetCorruptedDatabase: () => Promise<void>;
  runDatabaseIntegrityCheck: () => IntegrityCheckResult | null;
  runConsistencyAudit: () => DataConsistencyReport | null;
  repairConsistencyIssues: () => ConsistencyRepairResult | null;
  compactSyncOutbox: () => { removedCount: number; remainingCount: number } | null;
  syncStatus: SyncStatus;
  clearWriteError: () => void;
  setThemePreference: (pref: ThemePreference) => void;
  setIncidentLightMode: (enabled: boolean) => void;
  completeOnboarding: (opts: {
    householdType: StoreState['householdType'];
    regionCode: string;
    selectedHazards: string[];
    notificationsEnabled: boolean;
  }) => void;
  updateUserProfile: (patch: {
    displayName?: string;
    email?: string | null;
    phone?: string | null;
    avatarPreset?: string;
    countryCode?: string;
    regionCode?: string;
    preferredLanguage?: string;
    householdType?: StoreState['householdType'];
    selectedHazards?: string[];
    preferredCategories?: EventCategory[];
    preparednessGoal?: PreparednessGoal;
  }) => { ok: true } | { ok: false; error: string };
  addHouseholdMember: (input: {
    fullName: string;
    relationship: string;
    phone?: string | null;
    email?: string | null;
    notes?: string | null;
    isDependent?: boolean;
  }) => { ok: true; member: HouseholdMember } | { ok: false; error: string };
  updateHouseholdMember: (
    id: string,
    input: {
      fullName: string;
      relationship: string;
      phone?: string | null;
      email?: string | null;
      notes?: string | null;
      isDependent?: boolean;
      sortOrder?: number;
    },
  ) => { ok: true; member: HouseholdMember } | { ok: false; error: string };
  deleteHouseholdMember: (id: string) => void;
  updateNotificationPreferences: (patch: {
    notificationsEnabled?: boolean;
    notifCalendarEnabled?: boolean;
    notifChecklistEnabled?: boolean;
    notifPreparationEnabled?: boolean;
    notifIncidentEnabled?: boolean;
    notifSoundEnabled?: boolean;
    notifVibrationEnabled?: boolean;
    defaultReminderMin?: number;
    digestDayOfWeek?: number;
    digestHourLocal?: number;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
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
    category?: EventCategory;
    phase: Phase;
    priority: Priority;
    startAtUtc: number;
    endAtUtc?: number | null;
    isAllDay?: boolean;
    rrule?: string | null;
    reminderOffsetsMin?: number[];
    checklist?: EventChecklistItem[];
  }) => string | null;
  updateEvent: (event: CalendarEvent) => boolean;
  toggleEventChecklistItem: (eventId: string, itemId: string) => void;
  deleteEvent: (eventId: string) => void;
  restoreEvent: (eventId: string) => void;
  startPlaybookIncident: (
    slug: string,
    mode?: 'immediate' | 'scheduled',
    anchorUtc?: number,
    details?: {
      category?: EventCategory;
      severity?: Priority;
      description?: string | null;
      notes?: string | null;
      sourceCalendarEventId?: string | null;
    },
  ) => Incident | null;
  startCustomIncident: (input: {
    title: string;
    category: EventCategory;
    severity: Priority;
    description?: string | null;
    notes?: string | null;
    startedAtUtc?: number;
    sourceCalendarEventId?: string | null;
  }) => { ok: true; incident: Incident } | { ok: false; error: string };
  updateIncidentDetails: (
    incidentId: string,
    patch: {
      title?: string;
      category?: EventCategory;
      severity?: Priority;
      description?: string | null;
      notes?: string | null;
      startedAtUtc?: number;
    },
  ) => { ok: true; incident: Incident } | { ok: false; error: string };
  addIncidentAction: (
    incidentId: string,
    input: {
      title: string;
      bullets?: string[];
      phase?: Phase;
      priority?: Priority;
      isCritical?: boolean;
    },
  ) => { ok: true; action: IncidentAction } | { ok: false; error: string };
  getIncidentActionLogs: (
    incidentId: string,
  ) => Array<ActionEventLog & { actionTitle: string }>;
  reopenIncident: (incidentId: string) => void;
  updateActionState: (actionId: string, state: ActionState, note?: string) => void;
  resolveIncident: (incidentId: string) => void;
  pauseIncident: (incidentId: string) => void;
  resumeIncident: (incidentId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  exportIcs: (redactSensitiveTitles?: boolean) => string;
  createLocalBackupJson: () => { ok: true; json: string; counts: BackupSummaryCounts } | { ok: false; error: string };
  restoreLocalBackupJson: (
    rawJson: string,
  ) => { ok: true; counts: BackupSummaryCounts } | { ok: false; error: string };
  clearLocalDataCategory: (
    category:
      | 'events'
      | 'incidents'
      | 'supplies'
      | 'vault'
      | 'contacts'
      | 'notifications'
      | 'household_members'
      | 'checklists',
  ) => { ok: true } | { ok: false; error: string };
  dismissUndo: () => void;
  addVaultEntry: (entry: Omit<VaultEntry, 'id' | 'sortOrder'>) => void;
  updateVaultEntry: (entry: VaultEntry) => void;
  deleteVaultEntry: (id: string) => void;
  addSupplyItem: (item: Omit<SupplyItem, 'id'>) => void;
  updateSupplyItem: (item: SupplyItem) => void;
  deleteSupplyItem: (id: string) => void;
  bookmarkedGuidanceSlugs: string[];
  recentGuidanceSlugs: string[];
  toggleGuidanceBookmark: (slug: string) => void;
  recordGuidanceView: (slug: string) => void;
  checklistDashboard: {
    overallProgress: ChecklistProgressSummary;
    highPriorityPending: Array<PersistedChecklistTask & { checklistTitle: string }>;
    recentlyUpdated: Array<{ checklist: PersistedChecklist; progress: ChecklistProgressSummary }>;
    upcomingDeadlines: Array<PersistedChecklistTask & { checklistTitle: string }>;
    recommendedCategories: ChecklistCategoryId[];
  };
  createChecklist: (input: {
    category: ChecklistCategoryId;
    title: string;
    description?: string;
    phase: ChecklistPhase;
    sourceEventId?: string | null;
    sourceGuidanceSlug?: string | null;
  }) => PersistedChecklist | null;
  createChecklistFromPlaybook: (
    playbookSlug: string,
    opts?: { sourceEventId?: string | null; sourceGuidanceSlug?: string | null },
  ) => PersistedChecklist | null;
  addChecklistTask: (input: {
    checklistId: string;
    title: string;
    notes?: string | null;
    priority?: Priority;
    phase?: ChecklistPhase;
    dueOn?: string | null;
  }) => { ok: true; task: PersistedChecklistTask } | { ok: false; error: string };
  updateChecklistTask: (
    taskId: string,
    patch: {
      title?: string;
      notes?: string | null;
      priority?: Priority;
      phase?: ChecklistPhase;
      dueOn?: string | null;
    },
  ) => { ok: true; task: PersistedChecklistTask } | { ok: false; error: string };
  toggleChecklistTask: (taskId: string) => void;
  deleteChecklistTask: (taskId: string) => void;
  reorderChecklistTasks: (checklistId: string, orderedTaskIds: readonly string[]) => void;
  resetChecklist: (checklistId: string) => void;
  deleteChecklist: (checklistId: string) => void;
  contacts: EmergencyContact[];
  favoriteContacts: EmergencyContact[];
  addEmergencyContact: (input: {
    fullName: string;
    phone: string;
    relationship: string;
    category: ContactCategory;
    email?: string;
    notes?: string;
    isFavorite?: boolean;
  }) => { ok: true; contact: EmergencyContact } | { ok: false; error: string };
  updateEmergencyContact: (
    id: string,
    input: {
      fullName: string;
      phone: string;
      relationship: string;
      category: ContactCategory;
      email?: string;
      notes?: string;
      isFavorite?: boolean;
      priorityOrder?: number;
    },
  ) => { ok: true; contact: EmergencyContact } | { ok: false; error: string };
  toggleFavoriteContact: (id: string) => void;
  reorderContacts: (orderedIds: readonly string[]) => void;
  deleteEmergencyContact: (id: string) => void;
}

const SafecalContext = createContext<SafecalContextValue | null>(null);

const INITIAL_EMPTY_STATE: StoreState = {
  booted: false,
  dbStatus: 'initializing',
  dbError: null,
  writeError: null,
  isDbEncrypted: false,
  schemaVersion: 0,
  pendingOutboxCount: 0,
  onboardingDone: false,
  householdType: 'family',
  regionCode: 'US',
  countryCode: 'US',
  preferredLanguage: 'en',
  preferredCategories: [],
  preparednessGoal: 'balanced',
  selectedHazards: [],
  notificationsEnabled: true,
  notifCalendarEnabled: true,
  notifChecklistEnabled: true,
  notifPreparationEnabled: true,
  notifIncidentEnabled: true,
  notifSoundEnabled: true,
  notifVibrationEnabled: true,
  defaultReminderMin: 60,
  digestDayOfWeek: 6,
  digestHourLocal: 10,
  quietHoursStart: null,
  quietHoursEnd: null,
  biometricVaultLock: false,
  wakeLockEnabled: true,
  user: {
    displayName: 'Household Guest',
    email: null,
    phone: null,
    avatarPreset: 'shield',
    isGuest: true,
  },
  events: [],
  playbooks: STARTER_PLAYBOOKS,
  incidents: [],
  incidentActions: [],
  supplies: [],
  vault: [],
  notifications: [],
  guidanceStates: [],
  checklists: [],
  checklistTasks: [],
  householdMembers: [],
  regionalResources: [],
  lastExportPreview: null,
  undoBanner: null,
};

export function SafecalProvider({ children }: { children: React.ReactNode }) {
  const { setPreference: setThemePrefContext, setIncidentLightOverride: setIncidentOverrideContext } =
    useTheme();
  const dbRef = useRef<SafecalDatabaseHandle | null>(null);
  const lastSyncSigRef = useRef<string | null>(null);
  const [state, setState] = useState<StoreState>(INITIAL_EMPTY_STATE);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>('undetermined');
  const [notificationSyncError, setNotificationSyncError] = useState<string | null>(null);
  const officialAlertFeed = useMemo(() => getUnconnectedAlertFeedSnapshot(), []);

  const refreshNotificationPermission = useCallback(async () => {
    const status = await getNotificationPermissionStatus();
    setNotificationPermission(status);
    return status;
  }, []);

  useEffect(() => {
    configureNotificationHandler(state.notifSoundEnabled);
    void refreshNotificationPermission();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshNotificationPermission();
      }
    });
    return () => sub.remove();
  }, [refreshNotificationPermission, state.notifSoundEnabled]);

  const hydrateFromHandle = useCallback(
    (handle: SafecalDatabaseHandle) => {
      dbRef.current = handle;
      const snap = handle.repository.loadSnapshot();
      const outboxCount = handle.repository.countPendingOutbox();

      setThemePrefContext(snap.settings.themeMode);
      setIncidentOverrideContext(snap.settings.incidentLightOverride);

      setState((prev) => ({
        ...prev,
        booted: true,
        dbStatus: 'ready',
        dbError: null,
        writeError: null,
        isDbEncrypted: handle.isEncrypted,
        schemaVersion: handle.schemaVersion,
        pendingOutboxCount: outboxCount,
        ...settingsToStatePatch(snap.settings),
        events: snap.events,
        playbooks: snap.playbooks.length > 0 ? snap.playbooks : STARTER_PLAYBOOKS,
        incidents: snap.incidents,
        incidentActions: snap.incidentActions,
        supplies: snap.supplies,
        vault: snap.vault,
        notifications: snap.notifications,
        guidanceStates: snap.guidanceStates,
        checklists: snap.checklists,
        checklistTasks: snap.checklistTasks,
        householdMembers: snap.householdMembers,
        regionalResources:
          snap.regionalResources.length > 0
            ? snap.regionalResources
            : REGIONAL_RESOURCES.map((r) => ({ ...r, cachedAtUtc: 0 })),
      }));
    },
    [setIncidentOverrideContext, setThemePrefContext],
  );

  const refreshSnapshot = useCallback(
    (extra?: Partial<StoreState>) => {
      const handle = dbRef.current;
      if (!handle) return;
      const snap = handle.repository.loadSnapshot();
      setState((prev) => ({
        ...prev,
        writeError: null,
        pendingOutboxCount: handle.repository.countPendingOutbox(),
        ...settingsToStatePatch(snap.settings),
        events: snap.events,
        playbooks: snap.playbooks.length > 0 ? snap.playbooks : STARTER_PLAYBOOKS,
        incidents: snap.incidents,
        incidentActions: snap.incidentActions,
        supplies: snap.supplies,
        vault: snap.vault,
        notifications: snap.notifications,
        guidanceStates: snap.guidanceStates,
        checklists: snap.checklists,
        checklistTasks: snap.checklistTasks,
        householdMembers: snap.householdMembers,
        regionalResources:
          snap.regionalResources.length > 0
            ? snap.regionalResources
            : REGIONAL_RESOURCES.map((r) => ({ ...r, cachedAtUtc: 0 })),
        ...extra,
      }));
    },
    [],
  );

  const runDbMutation = useCallback(
    <T,>(fn: (handle: SafecalDatabaseHandle) => T): T | null => {
      const handle = dbRef.current;
      if (!handle) {
        setState((prev) => ({
          ...prev,
          writeError: 'Local storage is not ready yet. Please wait and try again.',
        }));
        return null;
      }
      try {
        return retryableDbWrite(() => fn(handle));
      } catch (error) {
        setState((prev) => ({
          ...prev,
          writeError: toSafeDatabaseErrorMessage(error),
        }));
        return null;
      }
    },
    [],
  );

  const initialize = useCallback(async () => {
    setState((prev) => ({ ...prev, dbStatus: 'initializing', dbError: null }));
    try {
      const handle = await initializeSafecalDatabase();
      hydrateFromHandle(handle);
    } catch (error) {
      const coreCode: SafecalErrorCode =
        error instanceof DatabaseError ? error.coreCode : 'DB_MIGRATION_FAILED';
      const recoverable = error instanceof DatabaseError ? error.recoverable : true;
      setState((prev) => ({
        ...prev,
        booted: true,
        dbStatus: 'error',
        dbError: {
          code: coreCode,
          message: toSafeDatabaseErrorMessage(error),
          recoverable,
        },
      }));
    }
  }, [hydrateFromHandle]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const resetCorruptedDatabase = useCallback(async () => {
    setState((prev) => ({ ...prev, dbStatus: 'initializing', dbError: null }));
    try {
      await purgeSafecalExportCache();
      await cancelAllSafecalNotifications();
      const handle = await resetCorruptedLocalDatabase();
      hydrateFromHandle(handle);
    } catch (error) {
      const coreCode: SafecalErrorCode =
        error instanceof DatabaseError ? error.coreCode : 'DB_KEY_UNAVAILABLE';
      setState((prev) => ({
        ...prev,
        booted: true,
        dbStatus: 'error',
        dbError: {
          code: coreCode,
          message: toSafeDatabaseErrorMessage(error),
          recoverable: false,
        },
      }));
    }
  }, [hydrateFromHandle]);

  const runDatabaseIntegrityCheck = useCallback((): IntegrityCheckResult | null => {
    const handle = dbRef.current;
    if (!handle) return null;
    return handle.repository.runIntegrityCheck();
  }, []);

  const runConsistencyAudit = useCallback((): DataConsistencyReport | null => {
    const handle = dbRef.current;
    if (!handle) return null;
    return auditDatabaseConsistency(handle.executor);
  }, []);

  const repairConsistencyIssues = useCallback((): ConsistencyRepairResult | null => {
    const res = runDbMutation((h) => repairSafeConsistencyIssues(h.executor));
    if (res) refreshSnapshot();
    return res;
  }, [refreshSnapshot, runDbMutation]);

  const compactSyncOutbox = useCallback(() => {
    const res = runDbMutation((h) => compactOutboxMutations(h.executor));
    if (res) refreshSnapshot();
    return res;
  }, [refreshSnapshot, runDbMutation]);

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

  const reminderPlan = useMemo(
    () =>
      buildReminderPlan({
        events: state.events,
        incidents: state.incidents,
        incidentActions: state.incidentActions,
        checklistTasks: state.checklistTasks,
        supplies: state.supplies,
        preferences: {
          notificationsEnabled: state.notificationsEnabled,
          calendarEnabled: state.notifCalendarEnabled,
          checklistEnabled: state.notifChecklistEnabled,
          preparationEnabled: state.notifPreparationEnabled,
          incidentEnabled: state.notifIncidentEnabled,
          soundEnabled: state.notifSoundEnabled,
          vibrationEnabled: state.notifVibrationEnabled,
          defaultReminderMin: state.defaultReminderMin,
          quietHoursStart: state.quietHoursStart,
          quietHoursEnd: state.quietHoursEnd,
        },
        permissionStatus: notificationPermission,
      }),
    [
      state.events,
      state.incidents,
      state.incidentActions,
      state.checklistTasks,
      state.supplies,
      state.notificationsEnabled,
      state.notifCalendarEnabled,
      state.notifChecklistEnabled,
      state.notifPreparationEnabled,
      state.notifIncidentEnabled,
      state.notifSoundEnabled,
      state.notifVibrationEnabled,
      state.defaultReminderMin,
      state.quietHoursStart,
      state.quietHoursEnd,
      notificationPermission,
    ],
  );
  const scheduledAlarms = reminderPlan.alarms;

  // Persist reconciled alarm metadata and sync native OS notifications when changed.
  useEffect(() => {
    const handle = dbRef.current;
    if (!handle || state.dbStatus !== 'ready') return;

    const alarmSig = [
      notificationPermission,
      state.notificationsEnabled ? 1 : 0,
      state.notifSoundEnabled ? 1 : 0,
      state.notifVibrationEnabled ? 1 : 0,
      ...scheduledAlarms.map((a) => `${a.targetType}:${a.targetId}@${a.fireAtUtc}`),
    ].join('|');

    if (lastSyncSigRef.current === alarmSig) return;
    lastSyncSigRef.current = alarmSig;

    try {
      handle.repository.replaceScheduledAlarms(scheduledAlarms);
    } catch {
      // Non-fatal metadata update.
    }

    if (notificationPermission === 'granted') {
      void syncOsScheduledNotifications(scheduledAlarms, {
        soundEnabled: state.notifSoundEnabled,
        vibrationEnabled: state.notifVibrationEnabled,
      }).then((res) => {
        setNotificationSyncError(res.error);
      });
    } else if (notificationPermission === 'denied' && !state.notificationsEnabled) {
      void cancelAllSafecalNotifications();
    }
  }, [
    scheduledAlarms,
    state.dbStatus,
    state.notificationsEnabled,
    state.notifSoundEnabled,
    state.notifVibrationEnabled,
    notificationPermission,
  ]);

  const requestNotificationPermissions = useCallback(async () => {
    const next = await requestNativeNotificationPermission();
    setNotificationPermission(next);
    return next;
  }, []);

  const sendTestNotification = useCallback(async () => {
    const result = await sendImmediateTestNotification({
      soundEnabled: state.notifSoundEnabled,
      vibrationEnabled: state.notifVibrationEnabled,
    });
    if (result.ok) {
      setNotificationPermission('granted');
    } else {
      void refreshNotificationPermission();
    }
    return result;
  }, [refreshNotificationPermission, state.notifSoundEnabled, state.notifVibrationEnabled]);

  const cancelAllScheduledNotifications = useCallback(async () => {
    await cancelAllSafecalNotifications();
    lastSyncSigRef.current = null;
    runDbMutation((h) => {
      h.repository.replaceScheduledAlarms([]);
      return true;
    });
  }, [runDbMutation]);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      setThemePrefContext(pref);
      runDbMutation((h) => {
        h.repository.updateSettings({ themeMode: pref });
      });
    },
    [runDbMutation, setThemePrefContext],
  );

  const setIncidentLightMode = useCallback(
    (enabled: boolean) => {
      setIncidentOverrideContext(enabled);
      runDbMutation((h) => {
        h.repository.updateSettings({ incidentLightOverride: enabled });
      });
    },
    [runDbMutation, setIncidentOverrideContext],
  );

  const updateSettingsAndRefresh = useCallback(
    (patch: Partial<PersistedSettings>) => {
      const updated = runDbMutation((h) => h.repository.updateSettings(patch));
      if (updated) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const completeOnboarding = useCallback<SafecalContextValue['completeOnboarding']>(
    (opts) => {
      updateSettingsAndRefresh({
        onboardingDone: true,
        householdType: opts.householdType,
        regionCode: opts.regionCode,
        selectedHazards: opts.selectedHazards,
        notificationsEnabled: opts.notificationsEnabled,
      });
    },
    [updateSettingsAndRefresh],
  );

  const toggleEventDone = useCallback(
    (eventId: string) => {
      const target = state.events.find((e) => e.id === eventId);
      if (!target) return;
      const nextStatus = target.status === 'done' ? 'pending' : 'done';
      const saved = runDbMutation((h) => h.repository.setEventStatus(eventId, nextStatus));
      if (!saved) return;

      refreshSnapshot({
        undoBanner: {
          message:
            nextStatus === 'done'
              ? `Completed "${target.title}"`
              : `Reopened "${target.title}"`,
          undo: () => {
            const reverted = runDbMutation((h) =>
              h.repository.upsertEvent({
                ...target,
                versionClock: saved.versionClock + 1,
                updatedAtUtc: Date.now(),
              }),
            );
            if (reverted) refreshSnapshot({ undoBanner: null });
          },
        },
      });
    },
    [refreshSnapshot, runDbMutation, state.events],
  );

  const addEvent = useCallback<SafecalContextValue['addEvent']>(
    (input) => {
      const now = Date.now();
      const id = `sc-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const reminderOffsets =
        input.reminderOffsetsMin !== undefined
          ? [...new Set(input.reminderOffsetsMin)].sort((a, b) => b - a)
          : input.priority === 'critical'
            ? [60, 15]
            : [1440, 60];
      const saved = runDbMutation((h) =>
        h.repository.upsertEvent({
          id,
          circleId: 'personal',
          title: input.title.trim(),
          notes: input.notes?.trim() || null,
          category: input.category ?? 'general',
          phase: input.phase,
          priority: input.priority,
          startAtUtc: input.startAtUtc,
          endAtUtc: input.endAtUtc ?? input.startAtUtc + 1_800_000,
          timezoneIana: getDeviceTz(),
          isAllDay: input.isAllDay ?? false,
          rrule: input.rrule ?? null,
          status: 'pending',
          completedAtUtc: null,
          sourceSupplyId: null,
          sourceIncidentId: null,
          reminderOffsetsMin: reminderOffsets,
          checklist: input.checklist ?? [],
          versionClock: 1,
          updatedAtUtc: now,
          deletedAtUtc: null,
        }),
      );
      if (!saved) return null;
      refreshSnapshot();
      return saved.id;
    },
    [refreshSnapshot, runDbMutation],
  );

  const updateEvent = useCallback(
    (event: CalendarEvent): boolean => {
      const saved = runDbMutation((h) =>
        h.repository.upsertEvent({
          ...event,
          reminderOffsetsMin: [...new Set(event.reminderOffsetsMin)].sort((a, b) => b - a),
          versionClock: event.versionClock + 1,
          updatedAtUtc: Date.now(),
        }),
      );
      if (!saved) return false;
      refreshSnapshot();
      return true;
    },
    [refreshSnapshot, runDbMutation],
  );

  const toggleEventChecklistItem = useCallback(
    (eventId: string, itemId: string) => {
      const target = state.events.find((e) => e.id === eventId);
      if (!target) return;
      const nextChecklist = target.checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      );
      const saved = runDbMutation((h) =>
        h.repository.upsertEvent({
          ...target,
          checklist: nextChecklist,
          versionClock: target.versionClock + 1,
          updatedAtUtc: Date.now(),
        }),
      );
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation, state.events],
  );

  const deleteEvent = useCallback(
    (eventId: string) => {
      const ok = runDbMutation((h) => {
        h.repository.softDeleteEvent(eventId);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const restoreEvent = useCallback(
    (eventId: string) => {
      const restored = runDbMutation((h) => h.repository.restoreEvent(eventId));
      if (restored) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const startPlaybookIncident = useCallback<SafecalContextValue['startPlaybookIncident']>(
    (slug, mode = 'immediate', anchorUtc, details) => {
      const created = runDbMutation((h) => {
        const pb = h.repository.getPlaybookBySlug(slug);
        if (!pb) return null;
        const result = h.repository.createIncidentFromPlaybook({
          playbook: pb,
          mode,
          anchorTimeUtc: anchorUtc ?? Date.now(),
          timezoneIana: getDeviceTz(),
          category: details?.category,
          severity: details?.severity,
          description: details?.description ?? null,
          notes: details?.notes ?? null,
          sourceCalendarEventId: details?.sourceCalendarEventId ?? null,
        });
        h.repository.addNotification({
          title:
            mode === 'immediate'
              ? `Active: ${result.incident.title}`
              : `Scheduled: ${result.incident.title}`,
          body: `${result.actions.length} action steps saved offline.`,
          category: mode === 'immediate' ? 'critical' : 'digest',
          deepLinkUri: `safecal://incident/${result.incident.id}`,
          isOfficial: false,
          sourceName: null,
        });
        return result.incident;
      });
      if (created) refreshSnapshot();
      return created;
    },
    [refreshSnapshot, runDbMutation],
  );

  const startCustomIncident = useCallback<SafecalContextValue['startCustomIncident']>(
    (input) => {
      const handle = dbRef.current;
      if (!handle) {
        return { ok: false, error: 'Local storage is not ready yet.' };
      }
      try {
        const result = handle.repository.createCustomIncident({
          ...input,
          timezoneIana: getDeviceTz(),
        });
        handle.repository.addNotification({
          title: `Active: ${result.incident.title}`,
          body: `Custom incident started offline (${result.actions.length} steps).`,
          category: input.severity === 'critical' ? 'critical' : 'digest',
          deepLinkUri: `safecal://incident/${result.incident.id}`,
          isOfficial: false,
          sourceName: null,
        });
        refreshSnapshot();
        return { ok: true, incident: result.incident };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const updateIncidentDetails = useCallback<SafecalContextValue['updateIncidentDetails']>(
    (incidentId, patch) => {
      const handle = dbRef.current;
      if (!handle) {
        return { ok: false, error: 'Local storage is not ready yet.' };
      }
      try {
        const incident = handle.repository.updateIncidentDetails(incidentId, patch);
        refreshSnapshot();
        return { ok: true, incident };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const addIncidentAction = useCallback<SafecalContextValue['addIncidentAction']>(
    (incidentId, input) => {
      const handle = dbRef.current;
      if (!handle) {
        return { ok: false, error: 'Local storage is not ready yet.' };
      }
      try {
        const action = handle.repository.addIncidentAction(incidentId, input);
        refreshSnapshot();
        return { ok: true, action };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const getIncidentActionLogs = useCallback<SafecalContextValue['getIncidentActionLogs']>(
    (incidentId) => {
      const handle = dbRef.current;
      if (!handle) return [];
      try {
        return handle.repository.listIncidentActionLogs(incidentId);
      } catch {
        return [];
      }
    },
    [],
  );

  const reopenIncident = useCallback(
    (incidentId: string) => {
      const ok = runDbMutation((h) => {
        const current = h.repository.listIncidents().find((i) => i.id === incidentId);
        if (!current) return false;
        let curState = current.state;
        if (curState === 'resolved') {
          h.repository.transitionIncident(incidentId, 'recovering');
          curState = 'recovering';
        }
        if (curState === 'recovering' || curState === 'paused') {
          h.repository.transitionIncident(incidentId, 'active');
        }
        h.repository.addNotification({
          title: `Reopened: ${current.title}`,
          body: 'Incident returned to active response mode.',
          category: 'critical',
          deepLinkUri: `safecal://incident/${incidentId}`,
          isOfficial: false,
          sourceName: null,
        });
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const updateActionState = useCallback(
    (actionId: string, nextState: ActionState, note?: string) => {
      const updated = runDbMutation((h) =>
        h.repository.updateIncidentActionState(actionId, nextState, note),
      );
      if (updated) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const resolveIncident = useCallback(
    (incidentId: string) => {
      const ok = runDbMutation((h) => {
        const current = h.repository.listIncidents().find((i) => i.id === incidentId);
        if (!current) return false;
        let curState = current.state;
        if (curState === 'active' || curState === 'paused') {
          h.repository.transitionIncident(incidentId, 'recovering');
          curState = 'recovering';
        }
        if (curState === 'recovering') {
          h.repository.transitionIncident(incidentId, 'resolved');
        }
        h.repository.addNotification({
          title: `Resolved: ${current.title}`,
          body: 'Incident log saved offline. Open recovery steps for follow-up.',
          category: 'digest',
          deepLinkUri: `safecal://incident/${incidentId}`,
          isOfficial: false,
          sourceName: null,
        });
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const pauseIncident = useCallback(
    (incidentId: string) => {
      const ok = runDbMutation((h) => {
        const current = h.repository.listIncidents().find((i) => i.id === incidentId);
        h.repository.transitionIncident(incidentId, 'paused');
        if (current) {
          h.repository.addNotification({
            title: `Paused: ${current.title}`,
            body: 'Tap to resume active incident mode whenever ready.',
            category: 'digest',
            deepLinkUri: `safecal://incident/${incidentId}`,
            isOfficial: false,
            sourceName: null,
          });
        }
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const resumeIncident = useCallback(
    (incidentId: string) => {
      const ok = runDbMutation((h) => {
        const current = h.repository.listIncidents().find((i) => i.id === incidentId);
        h.repository.transitionIncident(incidentId, 'active');
        if (current) {
          h.repository.addNotification({
            title: `Resumed: ${current.title}`,
            body: 'Incident returned to active response mode.',
            category: 'critical',
            deepLinkUri: `safecal://incident/${incidentId}`,
            isOfficial: false,
            sourceName: null,
          });
        }
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      runDbMutation((h) => {
        h.repository.markNotificationRead(id);
        return true;
      });
      refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const markAllNotificationsRead = useCallback(() => {
    runDbMutation((h) => {
      h.repository.markAllNotificationsRead();
      return true;
    });
    refreshSnapshot();
  }, [refreshSnapshot, runDbMutation]);

  const deleteNotification = useCallback(
    (id: string) => {
      runDbMutation((h) => {
        h.repository.deleteNotification(id);
        return true;
      });
      refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const clearAllNotifications = useCallback(() => {
    runDbMutation((h) => {
      h.repository.clearAllNotifications();
      return true;
    });
    refreshSnapshot();
  }, [refreshSnapshot, runDbMutation]);

  const exportIcs = useCallback(
    (redactSensitiveTitles = false) => {
      const ics = exportCalendarToICS({
        calendarName: 'Safecal Household Plan',
        events: state.events,
        generatedAtUtc: Date.now(),
        redactSensitiveTitles,
      });
      updateSettingsAndRefresh({ lastExportPreview: ics });
      return ics;
    },
    [state.events, updateSettingsAndRefresh],
  );

  const createLocalBackupJson = useCallback<SafecalContextValue['createLocalBackupJson']>(() => {
    const handle = dbRef.current;
    if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
    try {
      const payload = createSafecalBackup(handle.repository, handle.schemaVersion);
      return {
        ok: true,
        json: JSON.stringify(payload, null, 2),
        counts: {
          events: payload.data.events.length,
          incidents: payload.data.incidents.length,
          supplies: payload.data.supplies.length,
          vaultEntries: payload.data.vault.length,
          checklists: payload.data.checklists.length,
          checklistTasks: payload.data.checklistTasks.length,
          householdMembers: payload.data.householdMembers.length,
          notifications: payload.data.notifications.length,
        },
      };
    } catch (error) {
      return { ok: false, error: toSafeDatabaseErrorMessage(error) };
    }
  }, []);

  const restoreLocalBackupJson = useCallback<SafecalContextValue['restoreLocalBackupJson']>(
    (rawJson) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      const validated = validateSafecalBackup(rawJson);
      if (!validated.ok) return { ok: false, error: validated.error };
      try {
        const counts = restoreSafecalBackup(
          handle.executor,
          handle.repository,
          validated.payload,
        );
        hydrateFromHandle(handle);
        return { ok: true, counts };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [hydrateFromHandle],
  );

  const clearLocalDataCategory = useCallback<SafecalContextValue['clearLocalDataCategory']>(
    (category) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        handle.repository.clearDataCategory(category);
        refreshSnapshot();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const addVaultEntry = useCallback(
    (entry: Omit<VaultEntry, 'id' | 'sortOrder'>) => {
      const saved = runDbMutation((h) =>
        h.repository.upsertVaultEntry({ ...entry, sortOrder: state.vault.length + 1 }),
      );
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation, state.vault.length],
  );

  const updateVaultEntry = useCallback(
    (entry: VaultEntry) => {
      const saved = runDbMutation((h) => h.repository.upsertVaultEntry(entry));
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const deleteVaultEntry = useCallback(
    (id: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteVaultEntry(id);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const addSupplyItem = useCallback(
    (item: Omit<SupplyItem, 'id'>) => {
      const saved = runDbMutation((h) => h.repository.upsertSupplyItem(item));
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const updateSupplyItem = useCallback(
    (item: SupplyItem) => {
      const saved = runDbMutation((h) => h.repository.upsertSupplyItem(item));
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const deleteSupplyItem = useCallback(
    (id: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteSupplyItem(id);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const bookmarkedGuidanceSlugs = useMemo(
    () => state.guidanceStates.filter((g) => g.isBookmarked).map((g) => g.slug),
    [state.guidanceStates],
  );

  const recentGuidanceSlugs = useMemo(
    () =>
      state.guidanceStates
        .filter((g) => g.lastViewedAtUtc !== null)
        .sort((a, b) => (b.lastViewedAtUtc ?? 0) - (a.lastViewedAtUtc ?? 0))
        .map((g) => g.slug),
    [state.guidanceStates],
  );

  const toggleGuidanceBookmark = useCallback(
    (slug: string) => {
      const saved = runDbMutation((h) => h.repository.toggleGuidanceBookmark(slug));
      if (saved) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const recordGuidanceView = useCallback(
    (slug: string) => {
      const ok = runDbMutation((h) => {
        h.repository.recordGuidanceView(slug);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const checklistDashboard = useMemo(() => {
    const overallProgress = calculateChecklistProgress(state.checklistTasks);
    const titleById = new Map(state.checklists.map((c) => [c.id, c.title]));
    const rankPriority = (p: Priority) => (p === 'critical' ? 0 : p === 'high' ? 1 : 2);

    const highPriorityPending = state.checklistTasks
      .filter((t) => !t.isCompleted && (t.priority === 'critical' || t.priority === 'high'))
      .sort((a, b) => rankPriority(a.priority) - rankPriority(b.priority) || a.sortOrder - b.sortOrder)
      .slice(0, 4)
      .map((t) => ({ ...t, checklistTitle: titleById.get(t.checklistId) ?? 'Checklist' }));

    const recentlyUpdated = [...state.checklists]
      .sort((a, b) => b.updatedAtUtc - a.updatedAtUtc)
      .slice(0, 3)
      .map((checklist) => ({
        checklist,
        progress: calculateChecklistProgress(
          state.checklistTasks.filter((t) => t.checklistId === checklist.id),
        ),
      }));

    const upcomingDeadlines = state.checklistTasks
      .filter((t) => !t.isCompleted && Boolean(t.dueOn))
      .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))
      .slice(0, 4)
      .map((t) => ({ ...t, checklistTitle: titleById.get(t.checklistId) ?? 'Checklist' }));

    const recommendedCategories = recommendChecklistCategoriesFromEvents(state.events);

    return {
      overallProgress,
      highPriorityPending,
      recentlyUpdated,
      upcomingDeadlines,
      recommendedCategories,
    };
  }, [state.checklists, state.checklistTasks, state.events]);

  const createChecklist = useCallback<SafecalContextValue['createChecklist']>(
    (input) => {
      const saved = runDbMutation((h) => h.repository.createChecklist(input));
      if (saved) refreshSnapshot();
      return saved;
    },
    [refreshSnapshot, runDbMutation],
  );

  const createChecklistFromPlaybook = useCallback<
    SafecalContextValue['createChecklistFromPlaybook']
  >(
    (playbookSlug, opts) => {
      const saved = runDbMutation((h) => {
        const pb = h.repository.getPlaybookBySlug(playbookSlug);
        if (!pb) return null;
        return h.repository.createChecklistFromPlaybook({
          playbook: pb,
          sourceEventId: opts?.sourceEventId ?? null,
          sourceGuidanceSlug: opts?.sourceGuidanceSlug ?? null,
        }).checklist;
      });
      if (saved) refreshSnapshot();
      return saved;
    },
    [refreshSnapshot, runDbMutation],
  );

  const addChecklistTask = useCallback<SafecalContextValue['addChecklistTask']>(
    (input) => {
      const handle = dbRef.current;
      if (!handle) {
        return { ok: false, error: 'Local storage is not ready yet.' };
      }
      try {
        const task = handle.repository.addChecklistTask(input);
        refreshSnapshot();
        return { ok: true, task };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const updateChecklistTask = useCallback<SafecalContextValue['updateChecklistTask']>(
    (taskId, patch) => {
      const handle = dbRef.current;
      if (!handle) {
        return { ok: false, error: 'Local storage is not ready yet.' };
      }
      try {
        const task = handle.repository.updateChecklistTask(taskId, patch);
        refreshSnapshot();
        return { ok: true, task };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const toggleChecklistTask = useCallback(
    (taskId: string) => {
      const updated = runDbMutation((h) => h.repository.toggleChecklistTask(taskId));
      if (updated) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const deleteChecklistTask = useCallback(
    (taskId: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteChecklistTask(taskId);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const reorderChecklistTasks = useCallback(
    (checklistId: string, orderedTaskIds: readonly string[]) => {
      const ok = runDbMutation((h) => {
        h.repository.reorderChecklistTasks(checklistId, orderedTaskIds);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const resetChecklist = useCallback(
    (checklistId: string) => {
      const ok = runDbMutation((h) => {
        h.repository.resetChecklist(checklistId);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const deleteChecklist = useCallback(
    (checklistId: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteChecklist(checklistId);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const contacts = useMemo<EmergencyContact[]>(
    () =>
      state.vault
        .filter((v) => v.kind === 'contact' && Boolean(v.phone))
        .map((v) => ({
          id: v.id,
          fullName: v.title,
          phone: v.phone ?? '',
          relationship: v.relationship ?? v.subtitle,
          category: v.contactCategory ?? 'other',
          ...(v.email ? { email: v.email } : {}),
          ...(v.detail ? { notes: v.detail } : {}),
          isFavorite: Boolean(v.isFavorite),
          priorityOrder: v.sortOrder,
        }))
        .sort((a, b) => {
          if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
          if (a.priorityOrder !== b.priorityOrder) return a.priorityOrder - b.priorityOrder;
          return a.fullName.localeCompare(b.fullName);
        }),
    [state.vault],
  );

  const favoriteContacts = useMemo(
    () => contacts.filter((c) => c.isFavorite),
    [contacts],
  );

  const addEmergencyContact = useCallback<SafecalContextValue['addEmergencyContact']>(
    (input) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        const contact = handle.repository.upsertEmergencyContact(input);
        refreshSnapshot();
        return { ok: true, contact };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const updateEmergencyContact = useCallback<SafecalContextValue['updateEmergencyContact']>(
    (id, input) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        const contact = handle.repository.upsertEmergencyContact({ ...input, id });
        refreshSnapshot();
        return { ok: true, contact };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const toggleFavoriteContact = useCallback(
    (id: string) => {
      const target = contacts.find((c) => c.id === id);
      if (!target) return;
      const ok = runDbMutation((h) => {
        h.repository.upsertEmergencyContact({
          ...target,
          isFavorite: !target.isFavorite,
        });
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [contacts, refreshSnapshot, runDbMutation],
  );

  const reorderContacts = useCallback(
    (orderedIds: readonly string[]) => {
      const ok = runDbMutation((h) => {
        h.repository.reorderVaultEntries(orderedIds);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const updateUserProfile = useCallback<SafecalContextValue['updateUserProfile']>(
    (patch) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        handle.repository.updateSettings({
          ...patch,
          ...(patch.countryCode && !patch.regionCode ? { regionCode: patch.countryCode } : {}),
        });
        refreshSnapshot();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const addHouseholdMember = useCallback<SafecalContextValue['addHouseholdMember']>(
    (input) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        const member = handle.repository.upsertHouseholdMember(input);
        refreshSnapshot();
        return { ok: true, member };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const updateHouseholdMember = useCallback<SafecalContextValue['updateHouseholdMember']>(
    (id, input) => {
      const handle = dbRef.current;
      if (!handle) return { ok: false, error: 'Local storage is not ready yet.' };
      try {
        const member = handle.repository.upsertHouseholdMember({ ...input, id });
        refreshSnapshot();
        return { ok: true, member };
      } catch (error) {
        return { ok: false, error: toSafeDatabaseErrorMessage(error) };
      }
    },
    [refreshSnapshot],
  );

  const deleteHouseholdMember = useCallback(
    (id: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteHouseholdMember(id);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const deleteEmergencyContact = useCallback(
    (id: string) => {
      const ok = runDbMutation((h) => {
        h.repository.deleteVaultEntry(id);
        return true;
      });
      if (ok) refreshSnapshot();
    },
    [refreshSnapshot, runDbMutation],
  );

  const value = useMemo<SafecalContextValue>(
    () => ({
      ...state,
      region,
      activeIncident,
      readiness,
      scheduledAlarms,
      reminderPlan,
      notificationPermission,
      notificationSyncError,
      officialAlertFeed,
      requestNotificationPermissions,
      sendTestNotification,
      cancelAllScheduledNotifications,
      retryDatabaseInit: initialize,
      resetCorruptedDatabase,
      runDatabaseIntegrityCheck,
      runConsistencyAudit,
      repairConsistencyIssues,
      compactSyncOutbox,
      syncStatus: 'offline_only' as SyncStatus,
      clearWriteError: () => setState((p) => ({ ...p, writeError: null })),
      setThemePreference,
      setIncidentLightMode,
      completeOnboarding,
      updateUserProfile,
      addHouseholdMember,
      updateHouseholdMember,
      deleteHouseholdMember,
      updateNotificationPreferences: (patch) => updateSettingsAndRefresh(patch),
      setRegionCode: (regionCode) => updateSettingsAndRefresh({ regionCode }),
      setNotificationsEnabled: (notificationsEnabled) =>
        updateSettingsAndRefresh({ notificationsEnabled }),
      setBiometricVaultLock: (biometricVaultLock) =>
        updateSettingsAndRefresh({ biometricVaultLock }),
      setWakeLockEnabled: (wakeLockEnabled) =>
        updateSettingsAndRefresh({ wakeLockEnabled }),
      signInDemo: (displayName, email) =>
        updateSettingsAndRefresh({ displayName, email, isGuest: false }),
      signOutToGuest: () =>
        updateSettingsAndRefresh({
          displayName: 'Household Guest',
          email: null,
          isGuest: true,
        }),
      toggleEventDone,
      addEvent,
      updateEvent,
      toggleEventChecklistItem,
      deleteEvent,
      restoreEvent,
      startPlaybookIncident,
      startCustomIncident,
      updateIncidentDetails,
      addIncidentAction,
      getIncidentActionLogs,
      reopenIncident,
      updateActionState,
      resolveIncident,
      pauseIncident,
      resumeIncident,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearAllNotifications,
      exportIcs,
      createLocalBackupJson,
      restoreLocalBackupJson,
      clearLocalDataCategory,
      dismissUndo: () => setState((p) => ({ ...p, undoBanner: null })),
      addVaultEntry,
      updateVaultEntry,
      deleteVaultEntry,
      addSupplyItem,
      updateSupplyItem,
      deleteSupplyItem,
      bookmarkedGuidanceSlugs,
      recentGuidanceSlugs,
      toggleGuidanceBookmark,
      recordGuidanceView,
      checklistDashboard,
      createChecklist,
      createChecklistFromPlaybook,
      addChecklistTask,
      updateChecklistTask,
      toggleChecklistTask,
      deleteChecklistTask,
      reorderChecklistTasks,
      resetChecklist,
      deleteChecklist,
      contacts,
      favoriteContacts,
      addEmergencyContact,
      updateEmergencyContact,
      toggleFavoriteContact,
      reorderContacts,
      deleteEmergencyContact,
    }),
    [
      state,
      region,
      activeIncident,
      readiness,
      scheduledAlarms,
      reminderPlan,
      notificationPermission,
      notificationSyncError,
      officialAlertFeed,
      requestNotificationPermissions,
      sendTestNotification,
      cancelAllScheduledNotifications,
      initialize,
      resetCorruptedDatabase,
      runDatabaseIntegrityCheck,
      runConsistencyAudit,
      repairConsistencyIssues,
      compactSyncOutbox,
      setThemePreference,
      setIncidentLightMode,
      completeOnboarding,
      updateSettingsAndRefresh,
      updateUserProfile,
      addHouseholdMember,
      updateHouseholdMember,
      deleteHouseholdMember,
      toggleEventDone,
      addEvent,
      updateEvent,
      toggleEventChecklistItem,
      deleteEvent,
      restoreEvent,
      startPlaybookIncident,
      startCustomIncident,
      updateIncidentDetails,
      addIncidentAction,
      getIncidentActionLogs,
      reopenIncident,
      updateActionState,
      resolveIncident,
      pauseIncident,
      resumeIncident,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearAllNotifications,
      exportIcs,
      createLocalBackupJson,
      restoreLocalBackupJson,
      clearLocalDataCategory,
      addVaultEntry,
      updateVaultEntry,
      deleteVaultEntry,
      addSupplyItem,
      updateSupplyItem,
      deleteSupplyItem,
      bookmarkedGuidanceSlugs,
      recentGuidanceSlugs,
      toggleGuidanceBookmark,
      recordGuidanceView,
      checklistDashboard,
      createChecklist,
      createChecklistFromPlaybook,
      addChecklistTask,
      updateChecklistTask,
      toggleChecklistTask,
      deleteChecklistTask,
      reorderChecklistTasks,
      resetChecklist,
      deleteChecklist,
      contacts,
      favoriteContacts,
      addEmergencyContact,
      updateEmergencyContact,
      toggleFavoriteContact,
      reorderContacts,
      deleteEmergencyContact,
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

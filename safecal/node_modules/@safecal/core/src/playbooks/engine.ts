import {
  PlaybookTemplateSchema,
  type ActionEventLog,
  type Incident,
  type IncidentAction,
  type IncidentState,
  type PlaybookTemplate,
} from '../schemas/domain.js';

const MS_PER_MIN = 60_000;

const ALLOWED_TRANSITIONS: Readonly<Record<IncidentState, readonly IncidentState[]>> = {
  draft: ['scheduled', 'active', 'archived'],
  scheduled: ['active', 'draft', 'archived'],
  active: ['paused', 'recovering'],
  paused: ['active', 'recovering'],
  recovering: ['resolved', 'active'],
  resolved: ['archived', 'recovering'],
  archived: [],
};

export interface InstantiatePlaybookParams {
  playbook: PlaybookTemplate;
  circleId: string;
  anchorTimeUtc: number;
  timezoneIana: string;
  mode: 'immediate' | 'scheduled';
  nowUtc?: number;
  sourcePlaybookId?: string | null;
  actorId?: string | null;
  idFactory: () => string;
}

export function instantiatePlaybook(params: InstantiatePlaybookParams): {
  incident: Incident;
  actions: IncidentAction[];
  initialLog: ActionEventLog[];
} {
  const playbook = PlaybookTemplateSchema.parse(params.playbook);
  const nowUtc = params.nowUtc ?? params.anchorTimeUtc;
  const incidentId = params.idFactory();
  const state: IncidentState = params.mode === 'immediate' ? 'active' : 'scheduled';

  const incident: Incident = {
    id: incidentId,
    circleId: params.circleId,
    sourcePlaybookId: params.sourcePlaybookId ?? null,
    playbookSlug: playbook.slug,
    playbookVersion: playbook.version,
    title: playbook.title,
    state,
    anchorTimeUtc: params.anchorTimeUtc,
    timezoneIana: params.timezoneIana,
    startedAtUtc: params.mode === 'immediate' ? nowUtc : null,
    resolvedAtUtc: null,
    versionClock: 1,
    updatedAtUtc: nowUtc,
    deletedAtUtc: null,
  };

  const sortedSteps = [...playbook.steps].sort((a, b) => a.order - b.order);

  const actions: IncidentAction[] = sortedSteps.map((step) => ({
    id: params.idFactory(),
    incidentId,
    sortOrder: step.order,
    offsetMinutes: step.offsetMinutes,
    dueAtUtc: params.anchorTimeUtc + step.offsetMinutes * MS_PER_MIN,
    phase: step.phase,
    priority: step.priority,
    roleTag: step.roleTag,
    title: step.title,
    bullets: [...step.bullets],
    isCritical: step.isCritical,
    escalationAfterMin: step.escalationAfterMin,
    state: 'pending',
    deferredUntilUtc: null,
    completedAtUtc: null,
    note: null,
    versionClock: 1,
    updatedAtUtc: nowUtc,
  }));

  const initialLog: ActionEventLog[] = actions.map((action) => ({
    id: params.idFactory(),
    opId: params.idFactory(),
    incidentActionId: action.id,
    actorId: params.actorId ?? null,
    eventType: 'created',
    payload: { dueAtUtc: action.dueAtUtc, playbookSlug: playbook.slug, version: playbook.version },
    occurredAtUtc: nowUtc,
  }));

  return { incident, actions, initialLog };
}

export function shiftIncidentAnchor(
  incident: Incident,
  actions: readonly IncidentAction[],
  newAnchorTimeUtc: number,
  nowUtc: number = Date.now(),
): { incident: Incident; updatedActions: IncidentAction[] } {
  const updatedIncident: Incident = {
    ...incident,
    anchorTimeUtc: newAnchorTimeUtc,
    versionClock: incident.versionClock + 1,
    updatedAtUtc: nowUtc,
  };

  const updatedActions: IncidentAction[] = actions.map((action) => {
    if (action.state !== 'pending' && action.state !== 'deferred') {
      return action;
    }
    return {
      ...action,
      dueAtUtc: newAnchorTimeUtc + action.offsetMinutes * MS_PER_MIN,
      deferredUntilUtc: null,
      state: 'pending',
      versionClock: action.versionClock + 1,
      updatedAtUtc: nowUtc,
    };
  });

  return { incident: updatedIncident, updatedActions };
}

export function canTransitionIncidentState(from: IncidentState, to: IncidentState): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function transitionIncidentState(
  incident: Incident,
  nextState: IncidentState,
  nowUtc: number = Date.now(),
): Incident {
  if (!canTransitionIncidentState(incident.state, nextState)) {
    throw new Error(`Invalid incident state transition: ${incident.state} -> ${nextState}`);
  }
  return {
    ...incident,
    state: nextState,
    startedAtUtc:
      nextState === 'active' && incident.startedAtUtc === null ? nowUtc : incident.startedAtUtc,
    resolvedAtUtc: nextState === 'resolved' ? nowUtc : incident.resolvedAtUtc,
    versionClock: incident.versionClock + 1,
    updatedAtUtc: nowUtc,
  };
}

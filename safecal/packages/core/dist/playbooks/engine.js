import { PlaybookTemplateSchema, } from '../schemas/domain.js';
export function mapPlaybookCategoryToEventCategory(category) {
    switch (category) {
        case 'weather':
            return 'severe_weather';
        case 'utility':
            return 'power_outage';
        case 'home_safety':
            return 'fire_safety';
        case 'natural_hazard':
            return 'severe_weather';
        case 'medical':
            return 'medical';
        case 'preparedness':
        default:
            return 'general';
    }
}
const MS_PER_MIN = 60_000;
const ALLOWED_TRANSITIONS = {
    draft: ['scheduled', 'active', 'archived'],
    scheduled: ['active', 'draft', 'archived'],
    active: ['paused', 'recovering'],
    paused: ['active', 'recovering'],
    recovering: ['resolved', 'active'],
    resolved: ['archived', 'recovering'],
    archived: [],
};
export function instantiatePlaybook(params) {
    const playbook = PlaybookTemplateSchema.parse(params.playbook);
    const nowUtc = params.nowUtc ?? params.anchorTimeUtc;
    const incidentId = params.idFactory();
    const state = params.mode === 'immediate' ? 'active' : 'scheduled';
    const maxPriority = playbook.steps.some((s) => s.isCritical || s.priority === 'critical')
        ? 'critical'
        : playbook.steps.some((s) => s.priority === 'high')
            ? 'high'
            : 'normal';
    const incident = {
        id: incidentId,
        circleId: params.circleId,
        sourcePlaybookId: params.sourcePlaybookId ?? null,
        playbookSlug: playbook.slug,
        playbookVersion: playbook.version,
        title: playbook.title,
        category: params.category ?? mapPlaybookCategoryToEventCategory(playbook.category),
        severity: params.severity ?? maxPriority,
        description: params.description ?? null,
        notes: params.notes ?? null,
        sourceCalendarEventId: params.sourceCalendarEventId ?? null,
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
    const actions = sortedSteps.map((step) => ({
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
    const initialLog = actions.map((action) => ({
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
export function shiftIncidentAnchor(incident, actions, newAnchorTimeUtc, nowUtc = Date.now()) {
    const updatedIncident = {
        ...incident,
        anchorTimeUtc: newAnchorTimeUtc,
        versionClock: incident.versionClock + 1,
        updatedAtUtc: nowUtc,
    };
    const updatedActions = actions.map((action) => {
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
export function canTransitionIncidentState(from, to) {
    return ALLOWED_TRANSITIONS[from].includes(to);
}
export function transitionIncidentState(incident, nextState, nowUtc = Date.now()) {
    if (!canTransitionIncidentState(incident.state, nextState)) {
        throw new Error(`Invalid incident state transition: ${incident.state} -> ${nextState}`);
    }
    return {
        ...incident,
        state: nextState,
        startedAtUtc: nextState === 'active' && incident.startedAtUtc === null ? nowUtc : incident.startedAtUtc,
        resolvedAtUtc: nextState === 'resolved' ? nowUtc : incident.resolvedAtUtc,
        versionClock: incident.versionClock + 1,
        updatedAtUtc: nowUtc,
    };
}
//# sourceMappingURL=engine.js.map
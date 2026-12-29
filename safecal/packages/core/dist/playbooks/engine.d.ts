import { type ActionEventLog, type EventCategory, type Incident, type IncidentAction, type IncidentState, type PlaybookCategory, type PlaybookTemplate, type Priority } from '../schemas/domain.js';
export declare function mapPlaybookCategoryToEventCategory(category: PlaybookCategory): EventCategory;
export interface InstantiatePlaybookParams {
    playbook: PlaybookTemplate;
    circleId: string;
    anchorTimeUtc: number;
    timezoneIana: string;
    mode: 'immediate' | 'scheduled';
    nowUtc?: number;
    sourcePlaybookId?: string | null;
    actorId?: string | null;
    category?: EventCategory;
    severity?: Priority;
    description?: string | null;
    notes?: string | null;
    sourceCalendarEventId?: string | null;
    idFactory: () => string;
}
export declare function instantiatePlaybook(params: InstantiatePlaybookParams): {
    incident: Incident;
    actions: IncidentAction[];
    initialLog: ActionEventLog[];
};
export declare function shiftIncidentAnchor(incident: Incident, actions: readonly IncidentAction[], newAnchorTimeUtc: number, nowUtc?: number): {
    incident: Incident;
    updatedActions: IncidentAction[];
};
export declare function canTransitionIncidentState(from: IncidentState, to: IncidentState): boolean;
export declare function transitionIncidentState(incident: Incident, nextState: IncidentState, nowUtc?: number): Incident;

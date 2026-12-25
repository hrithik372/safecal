import { type ActionEventLog, type Incident, type IncidentAction, type IncidentState, type PlaybookTemplate } from '../schemas/domain.js';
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

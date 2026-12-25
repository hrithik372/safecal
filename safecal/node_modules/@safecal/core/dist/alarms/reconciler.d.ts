import type { Phase, Priority } from '../schemas/domain.js';
export type AlarmChannel = 'routine' | 'expiration' | 'critical';
export interface AlarmCandidate {
    targetType: 'event' | 'incident_action' | 'supply';
    targetId: string;
    fireAtUtc: number;
    phase: Phase;
    priority: Priority;
    isActiveIncident: boolean;
    title: string;
    body: string;
    deepLinkUri: string;
}
export interface RankedAlarm extends AlarmCandidate {
    priorityScore: number;
    channel: AlarmChannel;
}
export declare const IOS_LOCAL_ALARM_CAP = 64;
export declare const ANDROID_LOCAL_ALARM_CAP = 200;
export declare function scoreAlarmCandidate(candidate: AlarmCandidate): {
    priorityScore: number;
    channel: AlarmChannel;
};
/**
 * Priority-ranked rolling window selector to stay safely beneath OS local
 * notification caps (notably iOS's hard limit of 64 pending notifications).
 */
export declare function selectAlarmsWithinCap(candidates: readonly AlarmCandidate[], nowUtc: number, maxSlots?: number): RankedAlarm[];

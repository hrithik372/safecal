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

export const IOS_LOCAL_ALARM_CAP = 64;
export const ANDROID_LOCAL_ALARM_CAP = 200;

export function scoreAlarmCandidate(candidate: AlarmCandidate): {
  priorityScore: number;
  channel: AlarmChannel;
} {
  if (candidate.isActiveIncident && candidate.priority === 'critical') {
    return { priorityScore: 1000, channel: 'critical' };
  }
  if (candidate.isActiveIncident) {
    return { priorityScore: 850, channel: 'critical' };
  }
  if (candidate.priority === 'critical' || candidate.phase === 'respond') {
    return { priorityScore: 700, channel: 'critical' };
  }
  if (candidate.phase === 'expire' || candidate.priority === 'high') {
    return { priorityScore: 400, channel: 'expiration' };
  }
  return { priorityScore: 100, channel: 'routine' };
}

/**
 * Priority-ranked rolling window selector to stay safely beneath OS local
 * notification caps (notably iOS's hard limit of 64 pending notifications).
 */
export function selectAlarmsWithinCap(
  candidates: readonly AlarmCandidate[],
  nowUtc: number,
  maxSlots: number = IOS_LOCAL_ALARM_CAP,
): RankedAlarm[] {
  if (maxSlots <= 0) return [];

  const future = candidates.filter((c) => c.fireAtUtc >= nowUtc + 1_000);
  const scored: RankedAlarm[] = future.map((candidate) => {
    const { priorityScore, channel } = scoreAlarmCandidate(candidate);
    return {
      ...candidate,
      priorityScore,
      channel,
    };
  });

  scored.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (a.fireAtUtc !== b.fireAtUtc) {
      return a.fireAtUtc - b.fireAtUtc;
    }
    return a.targetId.localeCompare(b.targetId);
  });

  return scored.slice(0, maxSlots);
}

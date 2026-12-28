import { z } from 'zod';

/**
 * Pure TypeScript architecture contract for future verified official emergency
 * alert integrations (e.g., CAP v1.2, NWS, NDMA, GDACS).
 *
 * Strictly separated from locally scheduled preparedness reminders so the app
 * never confuses user reminders with official government/authority warnings.
 */

export const AlertVerificationStatusSchema = z.enum([
  'verified',
  'unverified',
  'stale',
]);
export type AlertVerificationStatus = z.infer<typeof AlertVerificationStatusSchema>;

export const AlertSeveritySchema = z.enum([
  'extreme',
  'severe',
  'moderate',
  'minor',
  'unknown',
]);
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;

export const AlertFeedConnectionStateSchema = z.enum([
  'not_connected',
  'fresh',
  'stale',
  'unavailable',
]);
export type AlertFeedConnectionState = z.infer<typeof AlertFeedConnectionStateSchema>;

export const OfficialAlertSchema = z.object({
  id: z.string().min(1),
  sourceAgency: z.string().min(1),
  sourceUrl: z.string().url().nullable(),
  regionCode: z.string().min(2),
  headline: z.string().min(1),
  description: z.string().min(1),
  severity: AlertSeveritySchema,
  verificationStatus: AlertVerificationStatusSchema,
  issuedAtUtc: z.number().int(),
  expiresAtUtc: z.number().int().nullable(),
  fetchedAtUtc: z.number().int(),
});
export type OfficialAlert = z.infer<typeof OfficialAlertSchema>;

export interface OfficialAlertFeedSnapshot {
  connectionState: AlertFeedConnectionState;
  statusMessage: string;
  lastCheckedAtUtc: number | null;
  alerts: OfficialAlert[];
}

export const STALE_ALERT_THRESHOLD_MS = 6 * 60 * 60_000; // 6 hours

export function evaluateOfficialAlertStatus(
  alert: OfficialAlert,
  nowUtc: number = Date.now(),
): AlertVerificationStatus {
  if (alert.verificationStatus === 'unverified') return 'unverified';
  if (alert.expiresAtUtc !== null && nowUtc > alert.expiresAtUtc) return 'stale';
  if (nowUtc - alert.fetchedAtUtc > STALE_ALERT_THRESHOLD_MS) return 'stale';
  return 'verified';
}

export function getUnconnectedAlertFeedSnapshot(): OfficialAlertFeedSnapshot {
  return {
    connectionState: 'not_connected',
    statusMessage:
      'Official external emergency alert feeds (e.g., CAP v1.2 / national weather agencies) are not connected in this version. Always rely on official government broadcasts and WEA mobile alerts for real-time warnings.',
    lastCheckedAtUtc: null,
    alerts: [],
  };
}

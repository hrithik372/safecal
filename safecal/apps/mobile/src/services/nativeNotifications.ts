import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { RankedAlarm } from '@safecal/core';
import type { NotificationPreferences } from './reminders';

export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unavailable';

export const NOTIFICATION_CHANNELS = {
  routine: 'safecal-routine',
  expiration: 'safecal-expiration',
  critical: 'safecal-critical',
} as const;

let handlerConfigured = false;
let latestSoundEnabled = true;

/**
 * Safely configures foreground presentation behavior once on app boot and
 * keeps sound preference synchronized dynamically without re-registering.
 */
export function configureNotificationHandler(soundEnabled = true): void {
  latestSoundEnabled = soundEnabled;
  if (handlerConfigured || Platform.OS === 'web') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: latestSoundEnabled,
        shouldSetBadge: true,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Gracefully skip on unsupported runtimes
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.granted) return 'granted';
    if (res.canAskAgain) return 'undetermined';
    return 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const res = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    if (res.granted) return 'granted';
    return 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function configureAndroidNotificationChannels(
  prefs: Pick<NotificationPreferences, 'soundEnabled' | 'vibrationEnabled'>,
): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.routine, {
      name: 'Safety Readiness & Drills',
      importance: Notifications.AndroidImportance.DEFAULT,
      enableVibrate: prefs.vibrationEnabled,
      sound: prefs.soundEnabled ? 'default' : null,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.expiration, {
      name: 'Supply Expirations',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: prefs.vibrationEnabled,
      sound: prefs.soundEnabled ? 'default' : null,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.critical, {
      name: 'Critical Emergency Reminders',
      importance: Notifications.AndroidImportance.MAX,
      enableVibrate: true,
      sound: 'default',
      bypassDnd: false,
    });
  } catch {
    // Ignore channel setup errors on non-Android/unsupported simulators
  }
}

/**
 * Reconciles OS-scheduled notifications against the desired ranked alarm plan:
 * - Cancels any previous Safecal-managed notification no longer in the desired set.
 * - Schedules only new alarms using deterministic identifiers (prevents duplicates).
 */
export async function syncOsScheduledNotifications(
  desiredAlarms: readonly RankedAlarm[],
  prefs: Pick<NotificationPreferences, 'soundEnabled' | 'vibrationEnabled'>,
): Promise<{ scheduled: number; cancelled: number; error: string | null }> {
  if (Platform.OS === 'web') {
    return { scheduled: 0, cancelled: 0, error: 'Native local notifications are unavailable on web.' };
  }

  try {
    const permission = await getNotificationPermissionStatus();
    if (permission !== 'granted') {
      return { scheduled: 0, cancelled: 0, error: null };
    }

    await configureAndroidNotificationChannels(prefs);

    const existing = await Notifications.getAllScheduledNotificationsAsync();
    const desiredIds = new Set(desiredAlarms.map((a) => `safecal:${a.targetType}:${a.targetId}`));
    const existingIds = new Set<string>();
    let cancelled = 0;

    for (const req of existing) {
      if (!req.identifier.startsWith('safecal:')) continue;
      if (!desiredIds.has(req.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(req.identifier);
        cancelled += 1;
      } else {
        existingIds.add(req.identifier);
      }
    }

    let scheduled = 0;
    const nowMs = Date.now();
    for (const alarm of desiredAlarms) {
      const id = `safecal:${alarm.targetType}:${alarm.targetId}`;
      if (existingIds.has(id)) continue;

      const secondsUntil = Math.max(1, Math.round((alarm.fireAtUtc - nowMs) / 1000));
      const channelId =
        alarm.channel === 'critical'
          ? NOTIFICATION_CHANNELS.critical
          : alarm.channel === 'expiration'
            ? NOTIFICATION_CHANNELS.expiration
            : NOTIFICATION_CHANNELS.routine;

      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: alarm.title,
          body: alarm.body,
          sound: alarm.channel === 'critical' || prefs.soundEnabled ? 'default' : undefined,
          data: { deepLinkUri: alarm.deepLinkUri, channel: alarm.channel },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: secondsUntil,
          repeats: false,
          ...(Platform.OS === 'android' ? { channelId } : {}),
        },
      });
      scheduled += 1;
    }

    return { scheduled, cancelled, error: null };
  } catch (err) {
    return {
      scheduled: 0,
      cancelled: 0,
      error: err instanceof Error ? err.message : 'Failed to sync native notifications.',
    };
  }
}

export async function cancelAllSafecalNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore on unsupported runtime
  }
}

export async function sendImmediateTestNotification(
  prefs: Pick<NotificationPreferences, 'soundEnabled' | 'vibrationEnabled'>,
): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      message: 'Local OS notifications are only supported on iOS and Android devices.',
    };
  }
  const perm = await requestNotificationPermission();
  if (perm !== 'granted') {
    return {
      ok: false,
      message:
        'Notification permission is denied. Enable notifications for Safecal in device Settings.',
    };
  }
  try {
    await configureAndroidNotificationChannels(prefs);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Safecal Test Alert',
        body: 'Offline local notifications are active on this device.',
        sound: prefs.soundEnabled ? 'default' : undefined,
        data: { deepLinkUri: 'safecal://notifications' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        repeats: false,
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNELS.critical } : {}),
      },
    });
    return { ok: true, message: 'Test notification scheduled to arrive in ~1 second.' };
  } catch {
    return {
      ok: false,
      message: 'Unable to schedule a native test notification in this runtime.',
    };
  }
}

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function NotificationsScreen() {
  const { palette } = useTheme();
  const {
    notifications,
    notificationsEnabled,
    markNotificationRead,
    markAllNotificationsRead,
  } = useSafecal();

  const openNotification = (id: string, uri: string) => {
    markNotificationRead(id);
    if (uri.startsWith('safecal://event/')) {
      router.push(`/event/${uri.replace('safecal://event/', '')}`);
    } else if (uri.startsWith('safecal://incident/')) {
      router.push(`/incident/${uri.replace('safecal://incident/', '')}`);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/settings/notifications')}
              accessibilityLabel="Alert settings"
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Settings size={20} color={palette.textPrimary} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={styles.content}
      >
        {!notificationsEnabled && (
          <Card style={{ backgroundColor: palette.warningSoft, borderColor: palette.warning }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.warning }]}>
              Reminders are paused
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
              Turn on local alerts so upcoming safety checks and expirations notify you.
            </Text>
            <Button
              label="Open Alert Settings"
              variant="secondary"
              onPress={() => router.push('/settings/notifications')}
            />
          </Card>
        )}

        <View style={styles.rowBetween}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {notifications.filter((n) => !n.read).length} unread
          </Text>
          <Pressable onPress={markAllNotificationsRead}>
            <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>
              Mark all read
            </Text>
          </Pressable>
        </View>

        {notifications.map((n) => (
          <Pressable key={n.id} onPress={() => openNotification(n.id, n.deepLinkUri)}>
            <Card
              style={{
                borderLeftWidth: n.read ? 1 : 4,
                borderLeftColor:
                  n.category === 'critical'
                    ? palette.emergency
                    : n.category === 'expiring'
                      ? palette.warning
                      : palette.primary,
              }}
            >
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                {n.title}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                {n.body}
              </Text>
              <Text style={[TYPOGRAPHY.badge, { color: palette.textMuted }]}>
                {n.category.toUpperCase()} · {new Date(n.createdAtUtc).toLocaleTimeString()}
              </Text>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

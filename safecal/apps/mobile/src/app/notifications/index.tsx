import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Button,
  EmptyState,
  IconButton,
  InfoPanel,
  ScreenContainer,
} from '@/components/ui';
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

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerRight: () => (
            <IconButton
              icon="settings"
              accessibilityLabel="Alert settings"
              size={20}
              onPress={() => router.push('/settings/notifications')}
            />
          ),
        }}
      />
      <ScreenContainer>
        {!notificationsEnabled && (
          <InfoPanel
            tone="warning"
            title="Reminders are paused"
            message="Turn on local alerts so upcoming safety checks and expirations notify you."
            action={
              <Button
                label="Open Alert Settings"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/settings/notifications')}
              />
            }
          />
        )}

        <View style={styles.rowBetween}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {unread} unread
          </Text>
          {unread > 0 && (
            <Button
              label="Mark all read"
              variant="ghost"
              size="sm"
              fullWidth={false}
              onPress={markAllNotificationsRead}
            />
          )}
        </View>

        {notifications.length === 0 ? (
          <EmptyState
            icon="bell"
            title="No notifications yet"
            message="Upcoming readiness reminders and incident updates will appear here."
          />
        ) : (
          notifications.map((n) => (
            <ActionListRow
              key={n.id}
              title={n.title}
              subtitle={`${n.body} · ${n.category.toUpperCase()}`}
              accentColor={
                n.read
                  ? undefined
                  : n.category === 'critical'
                    ? palette.emergency
                    : n.category === 'expiring'
                      ? palette.warning
                      : palette.primary
              }
              onPress={() => openNotification(n.id, n.deepLinkUri)}
              showChevron
            />
          ))
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: SPACE[8],
  },
});

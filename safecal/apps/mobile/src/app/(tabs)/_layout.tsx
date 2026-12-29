import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { EmergencyFab } from '@/components/EmergencyFab';
import { ActiveIncidentIndicator, AppIcon, InfoPanel, UndoSnackbar } from '@/components/ui';
import { useSafecal } from '@/store/SafecalStore';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n/I18nProvider';
import { SPACE, TOUCH_TARGET } from '@/theme/tokens';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { t } = useI18n();
  const { activeIncident, undoBanner, dismissUndo, writeError, clearWriteError } = useSafecal();

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: palette.card },
          headerTintColor: palette.textPrimary,
          headerTitleStyle: { fontWeight: '600' },
          tabBarStyle: {
            backgroundColor: palette.card,
            borderTopColor: palette.border,
            minHeight: TOUCH_TARGET.tabBar,
            paddingTop: 6,
          },
          tabBarActiveTintColor: palette.primary,
          tabBarInactiveTintColor: palette.textMuted,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarAccessibilityLabel: t('tabs.home'),
            tabBarIcon: ({ color, size }) => <AppIcon name="home" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="calendar/index"
          options={{
            title: t('tabs.calendar'),
            tabBarAccessibilityLabel: t('tabs.calendar'),
            tabBarIcon: ({ color, size }) => (
              <AppIcon name="calendar" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="guidance/index"
          options={{
            title: t('tabs.guidance'),
            tabBarAccessibilityLabel: t('tabs.guidance'),
            tabBarIcon: ({ color, size }) => (
              <AppIcon name="bookOpen" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="vault/index"
          options={{
            title: t('tabs.vault'),
            tabBarAccessibilityLabel: t('tabs.vault'),
            tabBarIcon: ({ color, size }) => <AppIcon name="shield" color={color} size={size} />,
          }}
        />
      </Tabs>

      {activeIncident && (
        <View style={[styles.floatingBar, { bottom: undoBanner ? 196 : 140 }]}>
          <ActiveIncidentIndicator
            compact
            title={activeIncident.title}
            statusLabel={activeIncident.state === 'paused' ? 'Paused Incident' : 'Active Incident'}
            onPress={() => router.push(`/incident/${activeIncident.id}`)}
          />
        </View>
      )}

      {writeError && (
        <View style={[styles.floatingBar, { bottom: activeIncident ? 210 : 140 }]}>
          <InfoPanel
            tone="emergency"
            title="Save failed"
            message={writeError}
            action={
              <UndoSnackbar
                message="Dismiss error notice"
                actionLabel="OK"
                onAction={clearWriteError}
                onDismiss={clearWriteError}
              />
            }
          />
        </View>
      )}

      {undoBanner && (
        <UndoSnackbar
          message={undoBanner.message}
          onAction={undoBanner.undo}
          onDismiss={dismissUndo}
          style={styles.undoPosition}
        />
      )}

      <EmergencyFab />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  floatingBar: {
    position: 'absolute',
    left: SPACE[3],
    right: SPACE[3],
  },
  undoPosition: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[4],
    bottom: 140,
  },
});

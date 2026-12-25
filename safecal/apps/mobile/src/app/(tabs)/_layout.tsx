import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Home,
  Shield,
} from 'lucide-react-native';
import { EmergencyFab } from '@/components/EmergencyFab';
import { useSafecal } from '@/store/SafecalStore';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { activeIncident, undoBanner, dismissUndo } = useSafecal();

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
            title: 'Home',
            tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="calendar/index"
          options={{
            title: 'Calendar',
            tabBarIcon: ({ color, size }) => <Calendar size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="guidance/index"
          options={{
            title: 'Guidance',
            tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="vault/index"
          options={{
            title: 'Vault',
            tabBarIcon: ({ color, size }) => <Shield size={size} color={color} />,
          }}
        />
      </Tabs>

      {activeIncident && (
        <Pressable
          onPress={() => router.push(`/incident/${activeIncident.id}`)}
          style={[styles.activeBanner, { backgroundColor: palette.emergencyCall }]}
        >
          <AlertTriangle size={16} color="#FFFFFF" />
          <Text style={[TYPOGRAPHY.caption, { color: '#FFFFFF', flex: 1 }]}>
            {activeIncident.state === 'paused' ? 'Paused: ' : 'Active: '}
            {activeIncident.title}
          </Text>
          <Text style={[TYPOGRAPHY.badge, { color: '#FFFFFF' }]}>RESUME</Text>
        </Pressable>
      )}

      {undoBanner && (
        <View style={[styles.undoToast, { backgroundColor: '#111827' }]}>
          <Text style={[TYPOGRAPHY.caption, { color: '#FFFFFF', flex: 1 }]}>
            {undoBanner.message}
          </Text>
          <Pressable onPress={undoBanner.undo} hitSlop={8}>
            <Text style={[TYPOGRAPHY.badge, { color: '#2DD4BF' }]}>UNDO</Text>
          </Pressable>
          <Pressable onPress={dismissUndo} hitSlop={8}>
            <Text style={[TYPOGRAPHY.badge, { color: '#94A3B8' }]}>✕</Text>
          </Pressable>
        </View>
      )}

      <EmergencyFab />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  activeBanner: {
    position: 'absolute',
    left: SPACE[3],
    right: SPACE[3],
    bottom: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderRadius: 12,
  },
  undoToast: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[4],
    bottom: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderRadius: 12,
  },
});

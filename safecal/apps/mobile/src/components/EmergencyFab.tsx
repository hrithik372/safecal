import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

/**
 * Persistent 1-tap emergency entry point visible across all 4 calm tabs.
 * Opens Quick Playbook Picker (2 taps total to active Incident Mode).
 */
export function EmergencyFab() {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/modals/quick-playbook-picker')}
      accessibilityRole="button"
      accessibilityLabel="Start emergency incident"
      style={({ pressed }) => [
        styles.fab,
        {
          backgroundColor: palette.emergencyCall,
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <AlertTriangle size={18} color="#FFFFFF" strokeWidth={2.4} />
      <Text style={[TYPOGRAPHY.button, { color: '#FFFFFF' }]}>Incident</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: SPACE[4],
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE[4],
    height: 48,
    borderRadius: RADIUS.full,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});

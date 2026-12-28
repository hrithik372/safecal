import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, OfflinePill } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function UserProfileScreen() {
  const { palette } = useTheme();
  const { user, region, householdType, readiness, signOutToGuest } = useSafecal();

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <OfflinePill />
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          {user.displayName}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          {user.isGuest
            ? 'Guest Mode · All data stored locally on device'
            : `${user.email} · Synced Account (Phase 2 preview)`}
        </Text>
        {user.isGuest ? (
          <Button
            label="Create Account / Sign In"
            onPress={() => router.push('/(auth)/login')}
          />
        ) : (
          <Button
            label="Sign Out to Guest Mode"
            variant="secondary"
            onPress={signOutToGuest}
          />
        )}
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Household Snapshot
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Profile: {householdType} · Region: {region.label} ({region.emergencyNumber})
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Readiness Score: {readiness.score}%
        </Text>
      </Card>

      <Button
        label="Emergency Contacts & Directory"
        variant="secondary"
        leftIcon="users"
        onPress={() => router.push('/contacts')}
      />
      <Button label="Settings" variant="secondary" onPress={() => router.push('/settings')} />
      <Button
        label="Data & .ics Export"
        variant="secondary"
        onPress={() => router.push('/settings/data')}
      />
      <Button
        label="Help & Support"
        variant="outline"
        onPress={() => router.push('/support')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
});

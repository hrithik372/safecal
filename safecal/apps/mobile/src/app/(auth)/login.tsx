import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, OfflinePill } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function LoginScreen() {
  const { palette } = useTheme();
  const { signInDemo, completeOnboarding, onboardingDone } = useSafecal();
  const [email, setEmail] = useState('');

  const handleSignIn = () => {
    signInDemo('Household Member', email.trim() || 'family@example.com');
    if (!onboardingDone) {
      completeOnboarding({
        householdType: 'family',
        regionCode: 'US',
        selectedHazards: ['severe-storm-hurricane', 'extended-power-outage'],
        notificationsEnabled: true,
      });
      router.replace('/(tabs)');
    } else {
      router.back();
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { backgroundColor: palette.canvas }]}>
      <OfflinePill />
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Sign in to unlock cloud backups & Shared Circles (Phase 2). Your local Guest
        data stays safely on this device.
      </Text>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor={palette.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[
            styles.input,
            {
              color: palette.textPrimary,
              borderColor: palette.borderStrong,
              backgroundColor: palette.input,
            },
          ]}
        />
        <Button label="Continue with Magic Link (Demo)" onPress={handleSignIn} />
      </Card>

      <Button
        label="Need an account? Register"
        variant="secondary"
        onPress={() => router.push('/(auth)/register')}
      />
      <Button
        label="Continue Offline in Guest Mode"
        variant="outline"
        onPress={() => router.back()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: SPACE[5], gap: SPACE[4], flexGrow: 1 },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE[3],
    fontSize: 15,
  },
});

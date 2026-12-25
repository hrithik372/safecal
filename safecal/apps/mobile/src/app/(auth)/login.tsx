import React, { useState } from 'react';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  InfoPanel,
  OfflinePill,
  ScreenContainer,
  TextField,
} from '@/components/ui';
import { SPACE } from '@/theme/tokens';

export default function LoginScreen() {
  const { signInDemo, completeOnboarding, onboardingDone } = useSafecal();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = () => {
    const trimmed = email.trim();
    if (trimmed && !trimmed.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    signInDemo('Household Member', trimmed || 'family@example.com');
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
    <ScreenContainer keyboardAware>
      <OfflinePill />
      <InfoPanel
        tone="info"
        message="Sign in to unlock cloud backups & Shared Circles (Phase 2). Your local Guest data stays safely on this device."
      />

      <Card style={{ gap: SPACE[4] }}>
        <TextField
          label="Email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setError(null);
          }}
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          errorText={error}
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
    </ScreenContainer>
  );
}

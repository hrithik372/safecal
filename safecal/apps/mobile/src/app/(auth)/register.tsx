import React, { useState } from 'react';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, InfoPanel, ScreenContainer, TextField } from '@/components/ui';
import { SPACE } from '@/theme/tokens';

export default function RegisterScreen() {
  const { signInDemo, completeOnboarding, onboardingDone } = useSafecal();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleRegister = () => {
    const trimmedEmail = email.trim();
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    signInDemo(name.trim() || 'Household Owner', trimmedEmail || 'family@example.com');
    if (!onboardingDone) {
      completeOnboarding({
        householdType: 'family',
        regionCode: 'US',
        selectedHazards: ['severe-storm-hurricane', 'extended-power-outage'],
        notificationsEnabled: true,
      });
      router.replace('/(tabs)');
    } else {
      router.dismissAll();
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <InfoPanel
        tone="safety"
        message="Upgrading preserves every existing local event, supply item, and Vault entry."
      />

      <Card style={{ gap: SPACE[4] }}>
        <TextField
          label="Display Name"
          value={name}
          onChangeText={setName}
          placeholder="Maya Patel"
        />
        <TextField
          label="Email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setError(null);
          }}
          placeholder="maya@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          errorText={error}
        />
        <Button label="Create Account & Keep Local Data" onPress={handleRegister} />
      </Card>
    </ScreenContainer>
  );
}

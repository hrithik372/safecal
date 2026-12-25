import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function RegisterScreen() {
  const { palette } = useTheme();
  const { signInDemo, completeOnboarding, onboardingDone } = useSafecal();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const handleRegister = () => {
    signInDemo(name.trim() || 'Household Owner', email.trim() || 'family@example.com');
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
    <ScrollView contentContainerStyle={[styles.scroll, { backgroundColor: palette.canvas }]}>
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Upgrading preserves every existing local event, supply item, and Vault entry.
      </Text>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Display Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Maya Patel"
          placeholderTextColor={palette.textMuted}
          style={[
            styles.input,
            { color: palette.textPrimary, borderColor: palette.borderStrong, backgroundColor: palette.input },
          ]}
        />
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="maya@example.com"
          placeholderTextColor={palette.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[
            styles.input,
            { color: palette.textPrimary, borderColor: palette.borderStrong, backgroundColor: palette.input },
          ]}
        />
        <Button label="Create Account & Keep Local Data" onPress={handleRegister} />
      </Card>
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

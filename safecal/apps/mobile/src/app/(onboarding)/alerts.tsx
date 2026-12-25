import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafecal, type StoreState } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ScreenContainer,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function OnboardingAlertsScreen() {
  const { palette } = useTheme();
  const { completeOnboarding } = useSafecal();
  const params = useLocalSearchParams<{
    household?: string;
    regionCode?: string;
    hazards?: string;
  }>();
  const [enabled, setEnabled] = useState(true);
  const [tested, setTested] = useState(false);

  const finish = () => {
    completeOnboarding({
      householdType: (params.household as StoreState['householdType']) ?? 'family',
      regionCode: params.regionCode ?? 'US',
      selectedHazards: params.hazards ? params.hazards.split(',').filter(Boolean) : [],
      notificationsEnabled: enabled,
    });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]}>
      <ScreenContainer scroll={false} contentStyle={styles.container}>
        <View style={{ gap: SPACE[4] }}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>Step 3 of 3</Text>
          <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
            Reliable local alerts
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
            Safecal schedules priority alarms directly on your device so reminders still
            fire when cellular or Wi-Fi is down.
          </Text>

          <Card>
            <ToggleRow
              icon="bellRing"
              label="Enable local reminders"
              description="Routine checks are batched weekly to avoid alert fatigue."
              value={enabled}
              onValueChange={setEnabled}
            />
          </Card>

          {tested && (
            <SuccessMessage message="Test alert preview sent." />
          )}

          <Button
            label={tested ? 'Send Another Test Alert' : 'Send Test Alert'}
            variant="secondary"
            leftIcon="bellRing"
            onPress={() => setTested(true)}
          />
        </View>

        <Button label="Build My Readiness Calendar" onPress={finish} />
      </ScreenContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { justifyContent: 'space-between' },
});

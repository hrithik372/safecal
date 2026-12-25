import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BellRing, CheckCircle2 } from 'lucide-react-native';
import { useSafecal, type StoreState } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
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
      <View style={styles.container}>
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
            <View style={styles.row}>
              <BellRing size={22} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  Enable local reminders
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  Routine checks are batched weekly to avoid alert fatigue.
                </Text>
              </View>
              <Switch value={enabled} onValueChange={setEnabled} />
            </View>
          </Card>

          <Button
            label={tested ? 'Test Alert Preview Sent' : 'Send Test Alert'}
            variant="secondary"
            icon={tested ? <CheckCircle2 size={18} color={palette.success} /> : undefined}
            onPress={() => setTested(true)}
          />
        </View>

        <Button label="Build My Readiness Calendar" onPress={finish} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: SPACE[5], justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
});

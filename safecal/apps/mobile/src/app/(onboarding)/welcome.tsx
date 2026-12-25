import React from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { palette } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={[styles.logo, { backgroundColor: palette.primary }]}>
            <ShieldCheck size={36} color={palette.onPrimary} strokeWidth={2.2} />
          </View>
          <Text style={[TYPOGRAPHY.display, { color: palette.textPrimary }]}>
            Calm readiness, built for real emergencies
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
            Organize recurring safety checks, expiration dates, emergency guidance, and
            one-tap action timelines — all available offline on your device.
          </Text>
        </View>

        <Card>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
            No account required. Safecal complements, and never replaces, official
            emergency services.
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button
            label="Get Started Offline (Recommended)"
            onPress={() => router.push('/(onboarding)/profile')}
          />
          <Button
            label="Already have an account? Sign In"
            variant="outline"
            onPress={() => router.push('/(auth)/login')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    padding: SPACE[5],
    justifyContent: 'space-between',
  },
  hero: {
    gap: SPACE[4],
    marginTop: SPACE[8],
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    gap: SPACE[3],
    marginBottom: SPACE[4],
  },
});

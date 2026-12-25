import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

/**
 * Splash / Boot Router:
 * Non-blocking offline-first initialization. Never waits for network.
 */
export default function SplashBootScreen() {
  const { onboardingDone, activeIncident } = useSafecal();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!onboardingDone) {
        router.replace('/(onboarding)/welcome');
      } else if (activeIncident?.state === 'active') {
        router.replace(`/incident/${activeIncident.id}`);
      } else {
        router.replace('/(tabs)');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [onboardingDone, activeIncident]);

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <ShieldCheck size={44} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <Text style={[TYPOGRAPHY.display, styles.brand]}>Safecal</Text>
      <Text style={[TYPOGRAPHY.caption, styles.tagline]}>
        Offline-ready emergency calendar
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[3],
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#FFFFFF',
  },
  tagline: {
    color: '#CCFBF1',
  },
});

import React, { useEffect } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { ErrorState, ScreenContainer } from '@/components/ui';
import { useSafecal } from '@/store/SafecalStore';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

/**
 * Splash / Boot Router:
 * Opens the encrypted SQLCipher database locally before routing.
 * Never waits for network connectivity.
 */
export default function SplashBootScreen() {
  const {
    dbStatus,
    dbError,
    onboardingDone,
    activeIncident,
    retryDatabaseInit,
    resetCorruptedDatabase,
  } = useSafecal();

  useEffect(() => {
    if (dbStatus !== 'ready') return;
    const timer = setTimeout(() => {
      if (!onboardingDone) {
        router.replace('/(onboarding)/welcome');
      } else if (activeIncident?.state === 'active') {
        router.replace(`/incident/${activeIncident.id}`);
      } else {
        router.replace('/(tabs)');
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [dbStatus, onboardingDone, activeIncident]);

  if (dbStatus === 'error' && dbError) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Could Not Open Local Database"
          message={`${dbError.message} (${dbError.code})`}
          retryLabel="Retry Unlock"
          onRetry={() => void retryDatabaseInit()}
          secondaryLabel="Reset Local Database"
          onSecondaryAction={() => {
            Alert.alert(
              'Reset Encrypted Database?',
              'This permanently deletes unreadable local records and creates a new encrypted database.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Reset & Reinitialize',
                  style: 'destructive',
                  onPress: () => void resetCorruptedDatabase(),
                },
              ],
            );
          }}
        />
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <ShieldCheck size={44} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <Text style={[TYPOGRAPHY.display, styles.brand]}>Safecal</Text>
      <Text style={[TYPOGRAPHY.caption, styles.tagline]}>
        {dbStatus === 'initializing'
          ? 'Unlocking encrypted local storage...'
          : 'Offline-ready emergency calendar'}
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

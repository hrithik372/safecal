import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { SafecalProvider } from '@/store/SafecalStore';
import { I18nProvider } from '@/i18n/I18nProvider';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';

function routeFromDeepLink(uri: string): void {
  if (uri.startsWith('safecal://event/')) {
    router.push(`/event/${uri.replace('safecal://event/', '')}`);
  } else if (uri.startsWith('safecal://checklist/')) {
    router.push(`/checklist/${uri.replace('safecal://checklist/', '')}`);
  } else if (uri.startsWith('safecal://incident/')) {
    router.push(`/incident/${uri.replace('safecal://incident/', '')}`);
  } else if (uri.startsWith('safecal://guidance/')) {
    router.push(`/guidance/${uri.replace('safecal://guidance/', '')}`);
  } else if (uri === 'safecal://vault') {
    router.push('/(tabs)/vault');
  } else if (uri === 'safecal://notifications') {
    router.push('/notifications');
  }
}

function RootNavigator() {
  const { palette, resolvedMode } = useTheme();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const uri = response?.notification?.request?.content?.data?.deepLinkUri;
        if (typeof uri === 'string' && uri.length > 0) {
          routeFromDeepLink(uri);
        }
      });
    } catch {
      // Ignore on unsupported runtimes
    }
    return () => {
      sub?.remove();
    };
  }, []);

  return (
    <>
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.card },
          headerTintColor: palette.textPrimary,
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: palette.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen
          name="(auth)"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="event/[eventId]" options={{ title: 'Event Details' }} />
        <Stack.Screen name="guidance/[slug]" options={{ title: 'Emergency Guidance' }} />
        <Stack.Screen name="checklists/index" options={{ title: 'Action Checklists' }} />
        <Stack.Screen name="checklist/[contextId]" options={{ title: 'Action Checklist' }} />
        <Stack.Screen name="contacts/index" options={{ title: 'Emergency Contacts' }} />
        <Stack.Screen name="contacts/[contactId]" options={{ title: 'Contact Details' }} />
        <Stack.Screen name="incidents/index" options={{ title: 'Incidents & History' }} />
        <Stack.Screen name="binder/index" options={{ title: 'Emergency Binder' }} />
        <Stack.Screen name="resources/index" options={{ title: 'Regional Resources' }} />
        <Stack.Screen
          name="incident/[incidentId]"
          options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }}
        />
        <Stack.Screen
          name="incident/[incidentId]/recovery"
          options={{ title: 'Recovery & Log' }}
        />
        <Stack.Screen name="notifications/index" options={{ title: 'Notifications' }} />
        <Stack.Screen name="profile/index" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
        <Stack.Screen name="settings/notifications" options={{ title: 'Alert Settings' }} />
        <Stack.Screen name="settings/security" options={{ title: 'Security & Privacy' }} />
        <Stack.Screen name="settings/data" options={{ title: 'Data & Exports' }} />
        <Stack.Screen name="support/index" options={{ title: 'Help & Support' }} />
        <Stack.Screen name="support/legal" options={{ title: 'Legal & Sources' }} />
        <Stack.Screen name="support/guide/[topic]" options={{ title: 'Offline Guide' }} />
        <Stack.Screen
          name="modals/quick-playbook-picker"
          options={{ presentation: 'modal', title: 'Start Emergency Response' }}
        />
        <Stack.Screen
          name="modals/quick-vault"
          options={{ presentation: 'modal', title: 'Contacts & Shut-offs' }}
        />
        <Stack.Screen
          name="modals/event-editor"
          options={{ presentation: 'modal', title: 'New Safety Event' }}
        />
        <Stack.Screen
          name="modals/contact-editor"
          options={{ presentation: 'modal', title: 'Emergency Contact' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <ThemeProvider>
          <SafecalProvider>
            <I18nProvider>
              <RootNavigator />
            </I18nProvider>
          </SafecalProvider>
        </ThemeProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

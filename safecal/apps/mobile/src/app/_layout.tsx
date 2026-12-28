import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { SafecalProvider } from '@/store/SafecalStore';

function RootNavigator() {
  const { palette, resolvedMode } = useTheme();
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
      <ThemeProvider>
        <SafecalProvider>
          <RootNavigator />
        </SafecalProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

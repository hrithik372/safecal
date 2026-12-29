import React from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, InfoPanel } from '@/components/ui';
import { COLORS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Root React Error Boundary protecting Safecal from unexpected render crashes.
 * Never displays raw stack traces, SQL errors, encryption keys, or user PII.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally silent: avoids leaking sensitive user data into device logs.
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    try {
      router.replace('/(tabs)');
    } catch {
      // ignore if router is unavailable
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const p = COLORS.light;
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: p.canvas }]}>
        <View style={styles.container}>
          <Text
            accessibilityRole="header"
            style={[TYPOGRAPHY.screenTitle, { color: p.textPrimary }]}
          >
            Something went wrong
          </Text>
          <InfoPanel
            tone="warning"
            title="Your local data is safe"
            message="Safecal encountered an unexpected display issue. Saved contacts, events, incidents, and checklists remain stored offline."
          />
          <Button label="Try Again" onPress={this.handleReset} />
          <Button
            label="Return to Home Dashboard"
            variant="secondary"
            onPress={this.handleGoHome}
          />
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACE[5],
    gap: SPACE[4],
  },
});

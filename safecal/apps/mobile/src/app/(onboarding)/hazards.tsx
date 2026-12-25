import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function OnboardingHazardsScreen() {
  const { palette } = useTheme();
  const { playbooks } = useSafecal();
  const params = useLocalSearchParams<{ household?: string; regionCode?: string }>();
  const [selected, setSelected] = useState<string[]>([
    'severe-storm-hurricane',
    'extended-power-outage',
    'house-fire-evacuation',
  ]);

  const toggle = (slug: string) =>
    setSelected((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>Step 2 of 3</Text>
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          Pick your priority playbooks
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          All 8 starter guides stay saved offline; selections shape your 90-day readiness plan.
        </Text>

        <View style={styles.list}>
          {playbooks.map((pb) => {
            const active = selected.includes(pb.slug);
            return (
              <Pressable
                key={pb.slug}
                onPress={() => toggle(pb.slug)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: SPACE[3],
                  padding: SPACE[3],
                  borderRadius: RADIUS.md,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? palette.primary : palette.border,
                  backgroundColor: active ? palette.primarySoft : palette.card,
                }}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                    {pb.title}
                  </Text>
                  <PhaseBadge phase={pb.steps[0]?.phase ?? 'prepare'} />
                </View>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: active ? palette.primary : palette.borderStrong,
                    backgroundColor: active ? palette.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {active && <Check size={14} color={palette.onPrimary} strokeWidth={3} />}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Button
          label="Next: Alert Check"
          onPress={() =>
            router.push({
              pathname: '/(onboarding)/alerts',
              params: {
                household: params.household ?? 'family',
                regionCode: params.regionCode ?? 'US',
                hazards: selected.join(','),
              },
            })
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: SPACE[5], gap: SPACE[4] },
  list: { gap: SPACE[2] },
});

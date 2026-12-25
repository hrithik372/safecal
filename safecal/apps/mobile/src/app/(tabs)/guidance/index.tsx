import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  EmptyState,
  InfoPanel,
  PhaseBadge,
  ScreenContainer,
  SearchInput,
} from '@/components/ui';
import { SPACE } from '@/theme/tokens';

export default function GuidanceLibraryScreen() {
  const { playbooks, region } = useSafecal();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return playbooks;
    return playbooks.filter(
      (pb) =>
        pb.title.toLowerCase().includes(q) ||
        pb.category.toLowerCase().includes(q) ||
        pb.steps.some((s) => s.title.toLowerCase().includes(q)),
    );
  }, [playbooks, query]);

  return (
    <>
      <Stack.Screen options={{ title: 'Emergency Guidance' }} />
      <ScreenContainer bottomPadding={156}>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search storms, fire, power, medical..."
          accessibilityLabel="Search emergency guidance playbooks"
        />

        <InfoPanel
          tone="safety"
          message={`All 8 starter playbooks are available offline. Emergency number for ${region.label}: ${region.emergencyNumber}.`}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon="search"
            title="No matching playbooks"
            message={`No guidance found for "${query}". Try searching fire, storm, water, or medical.`}
            actionLabel="Clear Search"
            onAction={() => setQuery('')}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((pb) => (
              <ActionListRow
                key={pb.slug}
                title={pb.title}
                subtitle={`${pb.steps.length} timed steps · v${pb.version}`}
                onPress={() => router.push(`/guidance/${pb.slug}`)}
                trailing={<PhaseBadge phase={pb.steps[0]?.phase ?? 'prepare'} />}
                showChevron
              />
            ))}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[2] },
});

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function GuidanceLibraryScreen() {
  const { palette } = useTheme();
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
      <ScrollView
        style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={styles.content}
      >
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search storms, fire, power, medical..."
          placeholderTextColor={palette.textMuted}
          style={[
            styles.search,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
              color: palette.textPrimary,
            },
          ]}
        />

        <Card style={{ backgroundColor: palette.primarySoft, borderColor: palette.primary }}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
            All 8 starter playbooks are stored offline. Region emergency number:{' '}
            {region.emergencyNumber}.
          </Text>
        </Card>

        <View style={styles.list}>
          {filtered.map((pb) => (
            <Pressable
              key={pb.slug}
              onPress={() => router.push(`/guidance/${pb.slug}`)}
              style={[
                styles.row,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {pb.title}
                </Text>
                <View style={styles.meta}>
                  <PhaseBadge phase={pb.steps[0]?.phase ?? 'prepare'} />
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {pb.steps.length} steps · v{pb.version}
                  </Text>
                </View>
              </View>
              <ChevronRight size={20} color={palette.textMuted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: 150 },
  search: {
    height: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE[4],
    fontSize: 15,
  },
  list: { gap: SPACE[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE[4],
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
});

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import {
  GUIDANCE_CATALOG,
  GUIDANCE_CATEGORIES,
  getGuidanceSlugForEventCategory,
  searchGuidance,
  type GuidanceCategoryId,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  AppIcon,
  EmptyState,
  InfoPanel,
  OfflinePill,
  PhaseBadge,
  ScreenContainer,
  SearchInput,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, OPACITY, RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';
import {
  GUIDANCE_CATEGORY_ICONS,
  getGuidanceSeverityStyle,
} from '@/features/guidance/categoryIcons';

type GuidanceTab = 'browse' | 'saved' | 'recent';

export default function GuidanceLibraryScreen() {
  const { palette, shadows } = useTheme();
  const {
    playbooks,
    region,
    preferredCategories,
    bookmarkedGuidanceSlugs,
    recentGuidanceSlugs,
    toggleGuidanceBookmark,
  } = useSafecal();

  const [tab, setTab] = useState<GuidanceTab>('browse');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GuidanceCategoryId>('all');

  const bookmarkedSet = useMemo(
    () => new Set(bookmarkedGuidanceSlugs),
    [bookmarkedGuidanceSlugs],
  );

  const searchResults = useMemo(
    () => searchGuidance(query, selectedCategory),
    [query, selectedCategory],
  );

  const savedEntries = useMemo(
    () => GUIDANCE_CATALOG.filter((e) => bookmarkedSet.has(e.slug)),
    [bookmarkedSet],
  );

  const recentEntries = useMemo(
    () =>
      recentGuidanceSlugs
        .map((slug) => GUIDANCE_CATALOG.find((e) => e.slug === slug))
        .filter((e): e is NonNullable<typeof e> => Boolean(e)),
    [recentGuidanceSlugs],
  );

  const activeList =
    tab === 'saved'
      ? savedEntries
      : tab === 'recent'
        ? recentEntries
        : searchResults;

  const recommendedEntries = useMemo(() => {
    const slugs = new Set(preferredCategories.map(getGuidanceSlugForEventCategory));
    return GUIDANCE_CATALOG.filter((e) => slugs.has(e.slug));
  }, [preferredCategories]);

  const showCategoryGrid = tab === 'browse' && !query.trim() && selectedCategory === 'all';

  return (
    <>
      <Stack.Screen options={{ title: 'Emergency Guidance' }} />
      <ScreenContainer bottomPadding={156}>
        <SearchInput
          value={query}
          onChangeText={(q) => {
            setQuery(q);
            if (tab !== 'browse') setTab('browse');
          }}
          placeholder="Search floods, fire, heat, chemical, symptoms..."
          accessibilityLabel="Search emergency guidance and playbooks"
        />

        <SegmentedControl<GuidanceTab>
          options={[
            { id: 'browse', label: 'Browse' },
            { id: 'saved', label: `Saved (${savedEntries.length})` },
            { id: 'recent', label: `Recent (${recentEntries.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />

        <InfoPanel
          tone="safety"
          title="Offline Guidance Ready"
          message={`All 10 core safety guides & 8 playbooks work offline. External agency reference links require internet. Emergency number (${region.code}): ${region.emergencyNumber}.`}
          action={
            <ActionListRow
              title="Browse Verified Regional Resources"
              subtitle="Official disaster, weather, fire, police & medical agencies"
              onPress={() => router.push('/resources')}
              showChevron
            />
          }
        />

        {showCategoryGrid && recommendedEntries.length > 0 && (
          <>
            <SectionHeader
              title="Recommended for Your Profile"
              actionLabel="Edit"
              onAction={() => router.push('/profile')}
            />
            <View style={styles.list}>
              {recommendedEntries.slice(0, 3).map((entry) => {
                const sev = getGuidanceSeverityStyle(entry.severity, palette);
                return (
                  <ActionListRow
                    key={`rec-${entry.slug}`}
                    title={entry.title}
                    subtitle={`Matches your profile preference · ${sev.label}`}
                    accentColor={palette.primary}
                    onPress={() => router.push(`/guidance/${entry.slug}`)}
                    showChevron
                  />
                );
              })}
            </View>
          </>
        )}

        {showCategoryGrid && (
          <>
            <SectionHeader title="Emergency Categories (10)" />
            <View style={styles.grid}>
              {GUIDANCE_CATEGORIES.map((cat) => {
                const entry = GUIDANCE_CATALOG.find((e) => e.category === cat.id);
                const sev = getGuidanceSeverityStyle(entry?.severity ?? 'moderate', palette);
                const icon = GUIDANCE_CATEGORY_ICONS[cat.id];
                const isSaved = entry ? bookmarkedSet.has(entry.slug) : false;

                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      if (entry) router.push(`/guidance/${entry.slug}`);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${cat.title}, ${sev.label}, available offline`}
                    style={({ pressed }) => [
                      styles.catCard,
                      shadows.card,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                        opacity: pressed ? OPACITY.pressed : 1,
                      },
                    ]}
                  >
                    <View style={styles.catCardTop}>
                      <View style={[styles.iconWrap, { backgroundColor: sev.bg }]}>
                        <AppIcon name={icon} color={sev.color} size={20} strokeWidth={2.1} />
                      </View>
                      {isSaved && (
                        <AppIcon name="bookmarkCheck" color={palette.primary} size={16} />
                      )}
                    </View>
                    <Text
                      maxFontSizeMultiplier={1.4}
                      numberOfLines={2}
                      style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                    >
                      {cat.shortTitle}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.2}
                      numberOfLines={1}
                      style={[TYPOGRAPHY.badge, { color: sev.color }]}
                    >
                      {sev.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {tab === 'browse' && (query.trim().length > 0 || selectedCategory !== 'all') && (
          <SectionHeader
            title={`Results (${searchResults.length})`}
            actionLabel="Reset"
            onAction={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
          />
        )}

        {tab === 'saved' && <SectionHeader title="Saved & Bookmarked Guidance" />}
        {tab === 'recent' && <SectionHeader title="Recently Viewed" />}

        {activeList.length === 0 ? (
          <EmptyState
            icon={tab === 'saved' ? 'bookmark' : tab === 'recent' ? 'clock' : 'search'}
            title={
              tab === 'saved'
                ? 'No saved guidance yet'
                : tab === 'recent'
                  ? 'No recently viewed guides'
                  : 'No matching guidance'
            }
            message={
              tab === 'saved'
                ? 'Tap the bookmark icon on any emergency guide for instant quick access.'
                : tab === 'recent'
                  ? 'Guides you open appear here automatically for quick offline reference.'
                  : `Nothing matched "${query}". Try searching flood, smoke, stroke, power, or heat.`
            }
            actionLabel={tab === 'browse' ? 'Clear Search' : 'Browse All Guides'}
            onAction={() => {
              setQuery('');
              setSelectedCategory('all');
              setTab('browse');
            }}
          />
        ) : (
          <View style={styles.list}>
            {activeList.map((entry) => {
              const sev = getGuidanceSeverityStyle(entry.severity, palette);
              const isSaved = bookmarkedSet.has(entry.slug);
              return (
                <ActionListRow
                  key={entry.slug}
                  title={entry.title}
                  subtitle={`${sev.label} · Offline · Reviewed ${entry.lastReviewed}`}
                  accentColor={sev.color}
                  onPress={() => router.push(`/guidance/${entry.slug}`)}
                  trailing={
                    <Pressable
                      onPress={() => toggleGuidanceBookmark(entry.slug)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={isSaved ? `Remove ${entry.title} bookmark` : `Bookmark ${entry.title}`}
                    >
                      <AppIcon
                        name={isSaved ? 'bookmarkCheck' : 'bookmark'}
                        color={isSaved ? palette.primary : palette.textMuted}
                        size={20}
                      />
                    </Pressable>
                  }
                  showChevron
                />
              );
            })}
          </View>
        )}

        {tab === 'browse' && !query.trim() && (
          <>
            <SectionHeader title={`Action Playbooks (${playbooks.length})`} />
            <OfflinePill label="Playbooks stored in local SQLite" />
            <View style={styles.list}>
              {playbooks.map((pb) => (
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
          </>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  catCard: {
    width: '48.6%',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACE[3],
    gap: SPACE[2],
    minHeight: 108,
    justifyContent: 'space-between',
  },
  catCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: SPACE[2],
  },
});

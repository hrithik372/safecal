import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import {
  REGIONAL_RESOURCE_CATEGORIES,
  filterRegionalResources,
  getRegionalResourceCategoryLabel,
  isResourceStale,
  listSupportedRegions,
  type RegionalResourceCategory,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { isSafeExternalHttpsUrl } from '@/security/securityUtils';
import {
  AppIcon,
  Button,
  Card,
  EmptyState,
  FilterChips,
  InfoPanel,
  OfflinePill,
  ScreenContainer,
  SearchInput,
  SectionHeader,
  type ChipOption,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

const CATEGORY_FILTERS: readonly ChipOption<'all' | RegionalResourceCategory>[] = [
  { id: 'all', label: 'All' },
  ...REGIONAL_RESOURCE_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
];

export default function RegionalResourcesScreen() {
  const { palette } = useTheme();
  const {
    region,
    regionCode,
    setRegionCode,
    regionalResources,
  } = useSafecal();

  const [selectedRegion, setSelectedRegion] = useState<string>(regionCode);
  const [category, setCategory] = useState<'all' | RegionalResourceCategory>('all');
  const [query, setQuery] = useState('');

  const regions = useMemo(() => listSupportedRegions(), []);
  const regionChips: ChipOption<string>[] = useMemo(
    () => [
      ...regions.map((r) => ({ id: r.code, label: r.code })),
      { id: 'ALL', label: 'All Regions' },
    ],
    [regions],
  );

  const filtered = useMemo(
    () =>
      filterRegionalResources(regionalResources, {
        regionCode: selectedRegion,
        category,
        query,
      }),
    [regionalResources, selectedRegion, category, query],
  );

  const activeRegionMeta =
    selectedRegion === 'ALL'
      ? null
      : regions.find((r) => r.code === selectedRegion) ?? region;

  const openOfficialUrl = (url: string) => {
    if (!isSafeExternalHttpsUrl(url)) return;
    Linking.openURL(url).catch(() => {
      // ignore if browser cannot open link while offline
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Regional Resources' }} />
      <ScreenContainer>
        <View style={styles.topRow}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
          >
            Cached locally for offline access
          </Text>
          <OfflinePill label="Verified Registry" />
        </View>

        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search agency, police, fire, weather, poison..."
          accessibilityLabel="Search regional emergency resources"
        />

        <SectionHeader title="Country / Region" />
        <FilterChips
          options={regionChips}
          value={selectedRegion}
          onChange={(code) => {
            setSelectedRegion(code);
            if (code !== 'ALL') {
              setRegionCode(code);
            }
          }}
        />

        <FilterChips
          options={CATEGORY_FILTERS}
          value={category}
          onChange={setCategory}
        />

        {activeRegionMeta && !activeRegionMeta.verified && (
          <InfoPanel
            tone="warning"
            title="Region Not Verified"
            message={activeRegionMeta.verificationNote}
          />
        )}

        {activeRegionMeta && activeRegionMeta.verified && (
          <InfoPanel
            tone="safety"
            title={`${activeRegionMeta.label} (${activeRegionMeta.code})`}
            message={`${activeRegionMeta.verificationNote} External URLs require internet; phone numbers and summaries remain available offline.`}
          />
        )}

        <SectionHeader
          title={`Resources (${filtered.length})`}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon="globe"
            title="No matching resources"
            message={
              selectedRegion !== 'ALL' && !regions.some((r) => r.code === selectedRegion)
                ? 'Official resources for this region have not been verified in Safecal yet. Confirm numbers locally.'
                : 'Try clearing the search query or switching to All categories.'
            }
            actionLabel="Show All Regions"
            onAction={() => {
              setSelectedRegion('ALL');
              setCategory('all');
              setQuery('');
            }}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((res) => {
              const stale = isResourceStale(res.verifiedAt);
              const badgeColor =
                res.status === 'verified' && !stale
                  ? palette.primary
                  : res.status === 'needs_review' || stale
                    ? palette.warning
                    : palette.textMuted;

              return (
                <Card key={res.id} accentColor={badgeColor} style={{ gap: SPACE[2] }}>
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: palette.elevated, borderColor: badgeColor },
                      ]}
                    >
                      <AppIcon
                        name={res.status === 'verified' && !stale ? 'shieldCheck' : 'info'}
                        color={badgeColor}
                        size={12}
                      />
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.badge, { color: badgeColor }]}
                      >
                        {stale ? 'STALE' : res.status.replace('_', ' ').toUpperCase()} · {res.regionCode}
                      </Text>
                    </View>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}
                    >
                      Verified {res.verifiedAt}
                    </Text>
                  </View>

                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                  >
                    {res.title}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.caption, { color: palette.primary, fontWeight: '600' }]}
                  >
                    {getRegionalResourceCategoryLabel(res.category)} · {res.agencyName}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                  >
                    {res.offlineSummary}
                  </Text>

                  <View style={styles.actions}>
                    {res.phone && (
                      <Button
                        label={`Call ${res.phone}`}
                        variant="emergency"
                        size="sm"
                        leftIcon="phone"
                        fullWidth={false}
                        style={{ flex: 1 }}
                        onPress={() => confirmAndCall(res.title, res.phone!, true)}
                      />
                    )}
                    <Button
                      label="Official Website"
                      variant="outline"
                      size="sm"
                      leftIcon="externalLink"
                      fullWidth={false}
                      style={{ flex: 1 }}
                      onPress={() => openOfficialUrl(res.officialUrl)}
                    />
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  list: { gap: SPACE[3] },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
});

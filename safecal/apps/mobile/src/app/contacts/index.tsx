import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import {
  CONTACT_CATEGORIES,
  filterAndSortContacts,
  getContactCategoryLabel,
  listSupportedRegions,
  type ContactCategory,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  AppIcon,
  Button,
  Card,
  EmptyState,
  FilterChips,
  IconButton,
  InfoPanel,
  LoadingIndicator,
  ScreenContainer,
  SearchInput,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { isSafeExternalHttpsUrl } from '@/security/securityUtils';

type DirectoryTab = 'personal' | 'official';

const FILTER_OPTIONS: ReadonlyArray<{ id: 'all' | 'favorites' | ContactCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favourites' },
  ...CONTACT_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
];

export default function EmergencyContactsScreen() {
  const { palette } = useTheme();
  const {
    dbStatus,
    contacts,
    favoriteContacts,
    region,
    regionCode,
    setRegionCode,
    toggleFavoriteContact,
    reorderContacts,
  } = useSafecal();

  const [tab, setTab] = useState<DirectoryTab>('personal');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorites' | ContactCategory>('all');
  const regions = useMemo(() => listSupportedRegions(), []);

  const visibleContacts = useMemo(
    () =>
      filterAndSortContacts(contacts, {
        query,
        category: filter === 'all' || filter === 'favorites' ? 'all' : filter,
        favoritesOnly: filter === 'favorites',
      }),
    [contacts, query, filter],
  );

  const moveContact = (contactId: string, direction: -1 | 1) => {
    const orderedIds = contacts.map((c) => c.id);
    const idx = orderedIds.indexOf(contactId);
    const swapIdx = idx + direction;
    if (idx === -1 || swapIdx < 0 || swapIdx >= orderedIds.length) return;
    const next = [...orderedIds];
    const [moved] = next.splice(idx, 1);
    next.splice(swapIdx, 0, moved!);
    reorderContacts(next);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Emergency Contacts',
          headerRight: () => (
            <IconButton
              icon="plus"
              color={palette.primary}
              accessibilityLabel="Add emergency contact"
              onPress={() => router.push('/modals/contact-editor')}
            />
          ),
        }}
      />

      <ScreenContainer>
        <SegmentedControl<DirectoryTab>
          options={[
            { id: 'personal', label: `My Contacts (${contacts.length})` },
            { id: 'official', label: 'Emergency Services' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {dbStatus === 'initializing' ? (
          <LoadingIndicator label="Loading encrypted contacts..." />
        ) : tab === 'personal' ? (
          <>
            <SearchInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search name, relationship, or phone..."
              accessibilityLabel="Search emergency contacts"
            />

            <FilterChips
              options={FILTER_OPTIONS}
              value={filter}
              onChange={setFilter}
            />

            {favoriteContacts.length > 0 && !query.trim() && filter === 'all' && (
              <>
                <SectionHeader title="Favourite Quick-Call" />
                <View style={styles.favRow}>
                  {favoriteContacts.slice(0, 4).map((c) => (
                    <Card key={`fav-${c.id}`} style={styles.favCard}>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        numberOfLines={1}
                        style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                      >
                        {c.fullName}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.2}
                        numberOfLines={1}
                        style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
                      >
                        {c.relationship}
                      </Text>
                      <Button
                        label="Call"
                        size="sm"
                        leftIcon="phone"
                        onPress={() => confirmAndCall(c.fullName, c.phone)}
                      />
                    </Card>
                  ))}
                </View>
              </>
            )}

            <SectionHeader
              title={`Saved Personal Contacts (${visibleContacts.length})`}
              actionLabel="Add Contact"
              onAction={() => router.push('/modals/contact-editor')}
            />

            {visibleContacts.length === 0 ? (
              <EmptyState
                icon="users"
                title={
                  contacts.length === 0
                    ? 'No personal emergency contacts saved'
                    : 'No matching contacts'
                }
                message={
                  contacts.length === 0
                    ? 'Add family, medical professionals, or neighbours so they remain available offline during an emergency.'
                    : 'Try another search term or switch category filters.'
                }
                actionLabel={contacts.length === 0 ? 'Add First Contact' : 'Clear Filters'}
                onAction={() => {
                  if (contacts.length === 0) {
                    router.push('/modals/contact-editor');
                  } else {
                    setQuery('');
                    setFilter('all');
                  }
                }}
              />
            ) : (
              visibleContacts.map((c, idx) => (
                <Card
                  key={c.id}
                  accentColor={c.isFavorite ? palette.warning : palette.primary}
                  style={{ gap: SPACE[2] }}
                >
                  <Pressable
                    onPress={() => router.push(`/contacts/${c.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.fullName}, ${c.relationship}, ${c.phone}`}
                    style={styles.contactHeader}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                      >
                        {c.fullName}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                      >
                        {c.relationship} · {getContactCategoryLabel(c.category)}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.primary }]}
                      >
                        {c.phone}
                      </Text>
                    </View>

                    <IconButton
                      icon="star"
                      size={20}
                      color={c.isFavorite ? palette.warning : palette.textMuted}
                      accessibilityLabel={
                        c.isFavorite ? `Remove ${c.fullName} from favourites` : `Mark ${c.fullName} as favourite`
                      }
                      onPress={() => toggleFavoriteContact(c.id)}
                    />
                  </Pressable>

                  <View style={styles.actionsBar}>
                    <Button
                      label="Call"
                      size="sm"
                      leftIcon="phone"
                      fullWidth={false}
                      onPress={() => confirmAndCall(c.fullName, c.phone)}
                    />
                    <Button
                      label="Details"
                      size="sm"
                      variant="secondary"
                      fullWidth={false}
                      onPress={() => router.push(`/contacts/${c.id}`)}
                    />
                    {!query.trim() && filter === 'all' && (
                      <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>
                        <IconButton
                          icon="arrowUp"
                          size={16}
                          accessibilityLabel="Increase contact priority"
                          disabled={idx === 0}
                          onPress={() => moveContact(c.id, -1)}
                        />
                        <IconButton
                          icon="arrowDown"
                          size={16}
                          accessibilityLabel="Decrease contact priority"
                          disabled={idx === visibleContacts.length - 1}
                          onPress={() => moveContact(c.id, 1)}
                        />
                      </View>
                    )}
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          <>
            <InfoPanel
              tone={region.verified ? 'info' : 'warning'}
              title={
                region.verified
                  ? 'Official Emergency Services Directory'
                  : 'Region Not Verified'
              }
              message={region.verificationNote}
            />

            <Card style={{ gap: SPACE[3] }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Select Your Region
              </Text>
              <FilterChips
                scrollable={false}
                value={regionCode}
                onChange={setRegionCode}
                options={[
                  ...regions.map((r) => ({ id: r.code, label: r.label })),
                  { id: 'GLOBAL', label: 'Other / Unverified' },
                ]}
              />
              <Button
                label="Browse All Official Regional Resources"
                variant="secondary"
                leftIcon="globe"
                onPress={() => router.push('/resources')}
              />
            </Card>

            {region.verified ? (
              <>
                <SectionHeader title={`${region.label} — Official Numbers`} />
                {region.services.map((svc) => (
                  <Card key={svc.number} accentColor={palette.emergency}>
                    <View style={styles.contactHeader}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.badge, { color: palette.emergency }]}>
                          OFFICIAL EMERGENCY SERVICE
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                          {svc.label}
                        </Text>
                        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                          {svc.description}
                        </Text>
                      </View>
                    </View>
                    <Button
                      label={`Call ${svc.number}`}
                      variant="emergency"
                      leftIcon="phone"
                      onPress={() => confirmAndCall(svc.label, svc.number, true)}
                    />
                  </Card>
                ))}

                {region.sourceName && region.sourceUrl && (
                  <Card>
                    <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                      Reference Source
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                      {region.sourceName}
                    </Text>
                    <Button
                      label="Open Official Source (Requires Internet)"
                      variant="outline"
                      size="sm"
                      rightIcon="externalLink"
                      onPress={() => {
                        if (region.sourceUrl && isSafeExternalHttpsUrl(region.sourceUrl)) {
                          Linking.openURL(region.sourceUrl).catch(() => undefined);
                        }
                      }}
                    />
                  </Card>
                )}
              </>
            ) : (
              <EmptyState
                icon="globe"
                title="Unverified Regional Directory"
                message="Safecal does not invent emergency numbers. Please confirm official numbers with your local government or select a verified country above."
              />
            )}
          </>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  favRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  favCard: {
    width: '48.6%',
    gap: SPACE[2],
  },
  contactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148,163,184,0.3)',
    paddingTop: SPACE[2],
  },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getContactCategoryLabel } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  EmptyState,
  InfoPanel,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';
import { confirmAndCall } from '@/features/contacts/callHelper';

/**
 * Stress-friendly Emergency Quick Access modal opened from Active Incident Mode.
 * Shows official emergency number (with verification badge), favourite contacts,
 * and utility shut-offs — zero auto-dialing (requires explicit confirmation).
 */
export default function QuickVaultModal() {
  const { palette } = useTheme();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const { vault, contacts, favoriteContacts, region } = useSafecal();

  const showingUtilities = kind === 'utility';
  const utilities = vault.filter((v) => v.kind === 'utility' || v.kind === 'rally_point');
  const displayContacts = favoriteContacts.length > 0 ? favoriteContacts : contacts.slice(0, 4);

  return (
    <ScreenContainer>
      {region.verified ? (
        <Button
          label={`Call Official Emergency (${region.emergencyNumber})`}
          variant="emergency"
          leftIcon="phone"
          onPress={() => confirmAndCall(`${region.label} Emergency Services`, region.emergencyNumber, true)}
        />
      ) : (
        <InfoPanel
          tone="warning"
          title="Region Not Verified"
          message={region.verificationNote}
          action={
            <Button
              label="Select Region in Directory"
              variant="secondary"
              size="sm"
              onPress={() => {
                router.back();
                router.push('/contacts');
              }}
            />
          }
        />
      )}

      {!showingUtilities && (
        <>
          <SectionHeader
            title={
              favoriteContacts.length > 0
                ? 'Favourite Emergency Contacts'
                : 'Saved Personal Contacts'
            }
            actionLabel="Manage"
            onAction={() => {
              router.back();
              router.push('/contacts');
            }}
          />
          {displayContacts.length === 0 ? (
            <EmptyState
              icon="users"
              title="No personal contacts saved"
              message="Add family or medical contacts so they appear here during emergencies."
              actionLabel="Add Contact"
              onAction={() => {
                router.back();
                router.push('/modals/contact-editor');
              }}
            />
          ) : (
            displayContacts.map((c) => (
              <Card key={c.id} accentColor={c.isFavorite ? palette.warning : palette.primary}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {c.fullName}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  {c.relationship} · {getContactCategoryLabel(c.category)}
                </Text>
                <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.primary }]}>
                  {c.phone}
                </Text>
                <View style={styles.btnRow}>
                  <Button
                    label="Call"
                    size="sm"
                    leftIcon="phone"
                    fullWidth={false}
                    style={{ flex: 1 }}
                    onPress={() => confirmAndCall(c.fullName, c.phone)}
                  />
                  <Button
                    label="Details"
                    size="sm"
                    variant="secondary"
                    fullWidth={false}
                    style={{ flex: 1 }}
                    onPress={() => {
                      router.back();
                      router.push(`/contacts/${c.id}`);
                    }}
                  />
                </View>
              </Card>
            ))
          )}
        </>
      )}

      <SectionHeader title="Shut-Offs & Rally Points" />
      {utilities.length === 0 ? (
        <EmptyState
          icon="shield"
          title="No shut-off guides saved"
          message="Add utility valve locations and rally points in your Vault."
        />
      ) : (
        utilities.map((entry) => (
          <Card key={entry.id}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              {entry.title}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              {entry.subtitle}
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
              {entry.detail}
            </Text>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  btnRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
});

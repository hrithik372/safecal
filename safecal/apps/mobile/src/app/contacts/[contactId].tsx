import React from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getContactCategoryLabel } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  IconButton,
  InfoPanel,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';
import { confirmAndCall } from '@/features/contacts/callHelper';

export default function ContactDetailScreen() {
  const { palette } = useTheme();
  const { contactId } = useLocalSearchParams<{ contactId: string }>();
  const { contacts, toggleFavoriteContact, deleteEmergencyContact } = useSafecal();
  const contact = contacts.find((c) => c.id === contactId);

  if (!contact) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Contact not found"
          message="This emergency contact may have been removed."
          retryLabel="Back to Contacts"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const confirmDelete = () => {
    Alert.alert(
      'Delete Emergency Contact?',
      `Remove "${contact.fullName}" from your device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteEmergencyContact(contact.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Contact Details',
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconButton
                icon="star"
                color={contact.isFavorite ? palette.warning : palette.textMuted}
                accessibilityLabel={
                  contact.isFavorite ? 'Remove from favourites' : 'Add to favourites'
                }
                onPress={() => toggleFavoriteContact(contact.id)}
              />
              <IconButton
                icon="edit"
                color={palette.primary}
                accessibilityLabel="Edit contact"
                onPress={() =>
                  router.push({ pathname: '/modals/contact-editor', params: { contactId: contact.id } })
                }
              />
            </View>
          ),
        }}
      />

      <ScreenContainer>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: palette.primarySoft }]}>
            <Text style={[TYPOGRAPHY.badge, { color: palette.primary }]}>
              {getContactCategoryLabel(contact.category)}
            </Text>
          </View>
          {contact.isFavorite && (
            <View style={[styles.badge, { backgroundColor: palette.warningSoft }]}>
              <Text style={[TYPOGRAPHY.badge, { color: palette.warning }]}>Favourite</Text>
            </View>
          )}
        </View>

        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          {contact.fullName}
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          {contact.relationship}
        </Text>

        <Card>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Phone Number</Text>
          <Text style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.textPrimary }]}>
            {contact.phone}
          </Text>
          {contact.email && (
            <>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted, marginTop: SPACE[2] }]}>
                Email
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: palette.textPrimary }]}>{contact.email}</Text>
            </>
          )}
        </Card>

        {contact.notes && (
          <Card>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Notes</Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>{contact.notes}</Text>
          </Card>
        )}

        <InfoPanel
          tone="safety"
          message="Stored offline in your encrypted local database. Calls require explicit confirmation before dialing."
        />

        <Button
          label={`Call ${contact.fullName}`}
          variant="primary"
          leftIcon="phone"
          onPress={() => confirmAndCall(contact.fullName, contact.phone)}
        />
        {contact.email && (
          <Button
            label="Send Email"
            variant="secondary"
            leftIcon="mail"
            onPress={() => Linking.openURL(`mailto:${contact.email}`)}
          />
        )}
        <Button
          label="Edit Contact"
          variant="outline"
          leftIcon="edit"
          onPress={() =>
            router.push({ pathname: '/modals/contact-editor', params: { contactId: contact.id } })
          }
        />
        <Button
          label="Delete Contact"
          variant="ghost"
          leftIcon="trash"
          onPress={confirmDelete}
        />
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
});

import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CONTACT_CATEGORIES, type ContactCategory } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  FilterChips,
  InfoPanel,
  ScreenContainer,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function ContactEditorModal() {
  const { palette } = useTheme();
  const params = useLocalSearchParams<{ contactId?: string }>();
  const { contacts, addEmergencyContact, updateEmergencyContact } = useSafecal();

  const existing = useMemo(
    () => (params.contactId ? contacts.find((c) => c.id === params.contactId) ?? null : null),
    [contacts, params.contactId],
  );

  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [relationship, setRelationship] = useState(existing?.relationship ?? '');
  const [category, setCategory] = useState<ContactCategory>(existing?.category ?? 'family');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [isFavorite, setIsFavorite] = useState(existing?.isFavorite ?? false);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    setError(null);
    const payload = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      relationship: relationship.trim(),
      category,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
      isFavorite,
    };

    const result = existing
      ? updateEmergencyContact(existing.id, {
          ...payload,
          priorityOrder: existing.priorityOrder,
        })
      : addEmergencyContact(payload);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{ title: existing ? 'Edit Emergency Contact' : 'Add Emergency Contact' }}
      />
      <ScreenContainer keyboardAware>
        {error && <InfoPanel tone="emergency" title="Check Contact Info" message={error} />}

        <Card style={{ gap: SPACE[4] }}>
          <TextField
            label="Full Name"
            required
            value={fullName}
            onChangeText={(t) => {
              setFullName(t);
              setError(null);
            }}
            placeholder="e.g., Dr. Priya Nair or Spouse Name"
          />

          <TextField
            label="Phone Number"
            required
            value={phone}
            onChangeText={(t) => {
              setPhone(t);
              setError(null);
            }}
            placeholder="Include country/area code"
            keyboardType="phone-pad"
          />

          <TextField
            label="Relationship"
            required
            value={relationship}
            onChangeText={(t) => {
              setRelationship(t);
              setError(null);
            }}
            placeholder="e.g., Spouse, Parent, Physician, Neighbour"
          />

          <View style={{ gap: SPACE[2] }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Category</Text>
            <FilterChips<ContactCategory>
              scrollable={false}
              value={category}
              onChange={setCategory}
              options={CONTACT_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel }))}
            />
          </View>

          <TextField
            label="Email (Optional)"
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <TextField
            label="Notes (Optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Best time to reach, alternate contact instructions..."
            multiline
          />

          <ToggleRow
            icon="star"
            label="Mark as Favourite"
            description="Shown first in Emergency Quick Access and Active Incident Mode."
            value={isFavorite}
            onValueChange={setIsFavorite}
          />
        </Card>

        <Button label={existing ? 'Save Contact Changes' : 'Save Emergency Contact'} onPress={save} />
      </ScreenContainer>
    </>
  );
}

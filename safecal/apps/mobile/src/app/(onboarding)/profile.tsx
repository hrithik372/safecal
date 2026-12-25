import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { listSupportedRegions } from '@safecal/core';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

const HOUSEHOLDS = [
  { id: 'family' as const, label: 'Household & Family', desc: 'Weather, power outages & home checks' },
  { id: 'caregiver' as const, label: 'Caregiver Household', desc: 'Medication, backups & medical summary' },
  { id: 'renter' as const, label: 'Apartment / Renter', desc: 'Evacuation, kit expirations & contacts' },
  { id: 'solo' as const, label: 'Solo / Traveler', desc: 'Personal safety & local emergency numbers' },
];

export default function OnboardingProfileScreen() {
  const { palette } = useTheme();
  const [household, setHousehold] = useState<'family' | 'caregiver' | 'renter' | 'solo'>('family');
  const [regionCode, setRegionCode] = useState('US');
  const regions = listSupportedRegions();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>Step 1 of 3</Text>
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          Your household & region
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          Used to set local emergency numbers, units, and starter readiness defaults.
        </Text>

        <View style={styles.group}>
          {HOUSEHOLDS.map((item) => {
            const active = household === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setHousehold(item.id)}
                style={{
                  padding: SPACE[4],
                  borderRadius: RADIUS.lg,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? palette.primary : palette.border,
                  backgroundColor: active ? palette.primarySoft : palette.card,
                }}
              >
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {item.label}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  {item.desc}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Card>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            Emergency Number Region
          </Text>
          <View style={styles.chipWrap}>
            {regions.map((r) => {
              const selected = regionCode === r.code;
              return (
                <Pressable
                  key={r.code}
                  onPress={() => setRegionCode(r.code)}
                  style={{
                    paddingHorizontal: SPACE[3],
                    paddingVertical: SPACE[2],
                    borderRadius: RADIUS.full,
                    backgroundColor: selected ? palette.primary : palette.elevated,
                  }}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.badge,
                      { color: selected ? palette.onPrimary : palette.textPrimary },
                    ]}
                  >
                    {r.code} · {r.emergencyNumber}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Button
          label="Next: Select Hazards"
          onPress={() =>
            router.push({
              pathname: '/(onboarding)/hazards',
              params: { household, regionCode },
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
  group: { gap: SPACE[3] },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2], marginTop: SPACE[2] },
});

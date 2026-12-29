import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import {
  isValidPhoneNumber,
  listSupportedRegions,
  type EventCategory,
  type HouseholdMember,
  type PreparednessGoal,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  AppIcon,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterChips,
  IconButton,
  InfoPanel,
  OfflinePill,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  TextField,
  ToggleRow,
  type ChipOption,
  type IconName,
} from '@/components/ui';
import { EVENT_CATEGORIES } from '@/features/calendar/categories';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

const AVATAR_PRESETS: readonly { id: string; icon: IconName; label: string }[] = [
  { id: 'shield', icon: 'shield', label: 'Shield' },
  { id: 'home', icon: 'home', label: 'Home' },
  { id: 'users', icon: 'users', label: 'Family' },
  { id: 'heartPulse', icon: 'heartPulse', label: 'Care' },
  { id: 'user', icon: 'user', label: 'Person' },
  { id: 'star', icon: 'star', label: 'Star' },
];

const LANGUAGES: readonly ChipOption<string>[] = [
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ் (Tamil)' },
  { id: 'es', label: 'Español' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'ar', label: 'العربية' },
];

const HOUSEHOLD_OPTIONS: readonly ChipOption<'family' | 'caregiver' | 'renter' | 'solo'>[] = [
  { id: 'family', label: 'Family' },
  { id: 'caregiver', label: 'Caregiver' },
  { id: 'renter', label: 'Renter' },
  { id: 'solo', label: 'Solo' },
];

const GOAL_OPTIONS: readonly ChipOption<PreparednessGoal>[] = [
  { id: 'essential', label: 'Essential' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'comprehensive', label: 'Comprehensive' },
];

export default function UserProfileScreen() {
  const { palette, preference } = useTheme();
  const {
    user,
    region,
    regionCode,
    countryCode,
    preferredLanguage,
    preferredCategories,
    preparednessGoal,
    householdType,
    householdMembers,
    readiness,
    incidents,
    updateUserProfile,
    addHouseholdMember,
    updateHouseholdMember,
    deleteHouseholdMember,
  } = useSafecal();

  const regions = listSupportedRegions();

  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [avatar, setAvatar] = useState(user.avatarPreset);
  const [country, setCountry] = useState(countryCode || regionCode);
  const [language, setLanguage] = useState(preferredLanguage);
  const [household, setHousehold] = useState(householdType);
  const [goal, setGoal] = useState<PreparednessGoal>(preparednessGoal);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<HouseholdMember | null>(null);
  const [mName, setMName] = useState('');
  const [mRel, setMRel] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mNotes, setMNotes] = useState('');
  const [mDependent, setMDependent] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);

  const avatarMeta =
    AVATAR_PRESETS.find((a) => a.id === user.avatarPreset) ?? AVATAR_PRESETS[0]!;

  const openProfileEditor = () => {
    setName(user.displayName);
    setEmail(user.email ?? '');
    setPhone(user.phone ?? '');
    setAvatar(user.avatarPreset);
    setCountry(countryCode || regionCode);
    setLanguage(preferredLanguage);
    setHousehold(householdType);
    setGoal(preparednessGoal);
    setProfileError(null);
    setEditingProfile(true);
  };

  const saveProfile = () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setProfileError('Display name is required.');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileError('Enter a valid email address or leave blank.');
      return;
    }
    if (trimmedPhone && !isValidPhoneNumber(trimmedPhone, 'family')) {
      setProfileError('Enter a valid phone number (6–15 digits) or leave blank.');
      return;
    }

    const res = updateUserProfile({
      displayName: trimmedName,
      email: trimmedEmail || null,
      phone: trimmedPhone || null,
      avatarPreset: avatar,
      countryCode: country,
      regionCode: country,
      preferredLanguage: language,
      householdType: household,
      preparednessGoal: goal,
    });
    if (!res.ok) {
      setProfileError(res.error);
      return;
    }
    setEditingProfile(false);
    setStatusMsg('Profile saved offline.');
  };

  const togglePreferredCategory = (catId: EventCategory) => {
    const next = preferredCategories.includes(catId)
      ? preferredCategories.filter((c) => c !== catId)
      : [...preferredCategories, catId];
    const res = updateUserProfile({ preferredCategories: next });
    if (res.ok) {
      setStatusMsg('Emergency preferences updated.');
    }
  };

  const openAddMember = () => {
    setEditingMember(null);
    setMName('');
    setMRel('');
    setMPhone('');
    setMEmail('');
    setMNotes('');
    setMDependent(false);
    setMemberError(null);
    setShowMemberModal(true);
  };

  const openEditMember = (member: HouseholdMember) => {
    setEditingMember(member);
    setMName(member.fullName);
    setMRel(member.relationship);
    setMPhone(member.phone ?? '');
    setMEmail(member.email ?? '');
    setMNotes(member.notes ?? '');
    setMDependent(member.isDependent);
    setMemberError(null);
    setShowMemberModal(true);
  };

  const saveMember = () => {
    const payload = {
      fullName: mName.trim(),
      relationship: mRel.trim(),
      phone: mPhone.trim() || null,
      email: mEmail.trim() || null,
      notes: mNotes.trim() || null,
      isDependent: mDependent,
    };
    const res = editingMember
      ? updateHouseholdMember(editingMember.id, payload)
      : addHouseholdMember(payload);
    if (!res.ok) {
      setMemberError(res.error);
      return;
    }
    setShowMemberModal(false);
    setStatusMsg(editingMember ? 'Household member updated.' : 'Household member added.');
  };

  const confirmDeleteMember = (member: HouseholdMember) => {
    Alert.alert(
      'Remove Household Member?',
      `Remove ${member.fullName} from your local household profile?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            deleteHouseholdMember(member.id);
            setStatusMsg('Household member removed.');
          },
        },
      ],
    );
  };

  const activeLanguageLabel =
    LANGUAGES.find((l) => l.id === preferredLanguage)?.label ?? preferredLanguage.toUpperCase();

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Profile & Household',
          headerRight: () => (
            <IconButton
              icon="edit"
              accessibilityLabel="Edit profile"
              color={palette.primary}
              onPress={openProfileEditor}
            />
          ),
        }}
      />
      <ScreenContainer>
        {statusMsg && <SuccessMessage message={statusMsg} />}

        {/* Identity Card */}
        <Card style={{ gap: SPACE[3] }}>
          <View style={styles.identityRow}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: palette.primarySoft, borderColor: palette.primary },
              ]}
            >
              <AppIcon name={avatarMeta.icon} color={palette.primary} size={28} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}
              >
                {user.displayName}
              </Text>
              <OfflinePill label="Local Profile · Offline" />
            </View>
          </View>

          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
            {user.email ? `Email: ${user.email}` : 'No email saved (optional)'}
            {user.phone ? `\nPhone: ${user.phone}` : ''}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
            Country / Region: {region.label} ({region.code}
            {region.verified ? ` · ${region.emergencyNumber}` : ' · Unverified directory'})
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
            Language: {activeLanguageLabel} · Household: {householdType} · Goal: {preparednessGoal}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>
            Readiness Score: {readiness.score}%
          </Text>

          <Button
            label="Edit Profile & Preferences"
            variant="secondary"
            leftIcon="edit"
            onPress={openProfileEditor}
          />
        </Card>

        {/* Emergency Category Preferences */}
        <SectionHeader
          title="Priority Emergency Categories"
          subtitle="Personalizes Dashboard tips, Guidance highlights & Calendar defaults"
        />
        <Card>
          <View style={styles.chipWrap}>
            {EVENT_CATEGORIES.map((cat) => {
              const selected = preferredCategories.includes(cat.id);
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => togglePreferredCategory(cat.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected ? palette.primary : palette.elevated,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <AppIcon
                    name={cat.icon}
                    color={selected ? palette.onPrimary : palette.textSecondary}
                    size={14}
                  />
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[
                      TYPOGRAPHY.badge,
                      { color: selected ? palette.onPrimary : palette.textPrimary },
                    ]}
                  >
                    {cat.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Household Members */}
        <SectionHeader
          title={`Household Members (${householdMembers.length})`}
          actionLabel="Add Member"
          onAction={openAddMember}
        />

        {householdMembers.length === 0 ? (
          <EmptyState
            icon="users"
            title="No household members added"
            message="Save family or household members offline so emergency contacts and dependent notes stay handy."
            actionLabel="Add Household Member"
            onAction={openAddMember}
          />
        ) : (
          <View style={styles.list}>
            {householdMembers.map((member) => (
              <ActionListRow
                key={member.id}
                title={`${member.fullName}${member.isDependent ? ' · Dependent' : ''}`}
                subtitle={`${member.relationship}${member.phone ? ` · ${member.phone}` : ''}${member.notes ? ` · ${member.notes}` : ''}`}
                accentColor={member.isDependent ? palette.warning : palette.primary}
                onPress={() => openEditMember(member)}
                trailing={
                  <View style={styles.memberActions}>
                    {member.phone && (
                      <IconButton
                        icon="phone"
                        color={palette.primary}
                        accessibilityLabel={`Call ${member.fullName}`}
                        onPress={() => confirmAndCall(member.fullName, member.phone!)}
                      />
                    )}
                    <IconButton
                      icon="trash"
                      color={palette.textMuted}
                      accessibilityLabel={`Remove ${member.fullName}`}
                      onPress={() => confirmDeleteMember(member)}
                    />
                  </View>
                }
              />
            ))}
          </View>
        )}

        {/* Privacy & Location Transparency */}
        <InfoPanel
          tone="safety"
          title="Privacy & Local-Only Storage"
          message="Your profile and household list stay stored offline on this device. No cloud authentication or backend sync is active in this build. Safecal never collects precise GPS location without explicit permission — region settings use your manual selection."
        />

        {/* Integrated Settings & Quick Links */}
        <SectionHeader title="Settings & Connected Modules" />
        <View style={styles.list}>
          <ActionListRow
            title="Emergency Contacts & Official Directory"
            subtitle={`Uses region ${region.code} · Works offline`}
            onPress={() => router.push('/contacts')}
            showChevron
          />
          <ActionListRow
            title="Incidents & History"
            subtitle={`${incidents.length} recorded incident(s)`}
            onPress={() => router.push('/incidents')}
            showChevron
          />
          <ActionListRow
            title="Appearance & Region Settings"
            subtitle={`Theme: ${preference.toUpperCase()} · Language: ${activeLanguageLabel}`}
            onPress={() => router.push('/settings')}
            showChevron
          />
          <ActionListRow
            title="Notification Preferences"
            subtitle="Categories, sound, vibration & quiet hours"
            onPress={() => router.push('/settings/notifications')}
            showChevron
          />
          <ActionListRow
            title="Security & Privacy"
            subtitle="Vault lock, DB encryption & integrity checks"
            onPress={() => router.push('/settings/security')}
            showChevron
          />
          <ActionListRow
            title="Emergency Binder (PDF & Sharing)"
            subtitle="Export contacts, plans, and opt-in records offline"
            onPress={() => router.push('/binder')}
            showChevron
          />
          <ActionListRow
            title="Data & .ics Export"
            subtitle="Export calendar offline"
            onPress={() => router.push('/settings/data')}
            showChevron
          />
          <ActionListRow
            title="Help & Support"
            subtitle="Offline guides, legal & agency sources"
            onPress={() => router.push('/support')}
            showChevron
          />
        </View>
      </ScreenContainer>

      {/* Edit Profile Modal */}
      <Modal
        visible={editingProfile}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingProfile(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
          <View
            style={[
              styles.sheet,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ScrollView
              contentContainerStyle={{ gap: SPACE[3] }}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                Edit Profile
              </Text>
              {profileError && <ErrorState title="Invalid Profile" message={profileError} />}

              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Avatar Icon (Offline)
              </Text>
              <View style={styles.chipWrap}>
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatar === preset.id;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => setAvatar(preset.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${preset.label} avatar`}
                      style={[
                        styles.avatarPick,
                        {
                          backgroundColor: selected ? palette.primarySoft : palette.elevated,
                          borderColor: selected ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <AppIcon
                        name={preset.icon}
                        color={selected ? palette.primary : palette.textSecondary}
                        size={20}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <TextField
                label="Full / Display Name"
                required
                value={name}
                onChangeText={setName}
                placeholder="Your name"
              />
              <TextField
                label="Email (Optional)"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TextField
                label="Phone Number (Optional)"
                value={phone}
                onChangeText={setPhone}
                placeholder="+1 555 010 9999"
                keyboardType="phone-pad"
              />

              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Country / Emergency Region
              </Text>
              <FilterChips
                options={regions.map((r) => ({ id: r.code, label: `${r.code} · ${r.label}` }))}
                value={country}
                onChange={setCountry}
                scrollable={false}
              />

              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Preferred Language
              </Text>
              <FilterChips
                options={LANGUAGES}
                value={language}
                onChange={setLanguage}
                scrollable={false}
              />

              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Household Profile
              </Text>
              <FilterChips
                options={HOUSEHOLD_OPTIONS}
                value={household}
                onChange={setHousehold}
                scrollable={false}
              />

              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Preparedness Goal
              </Text>
              <FilterChips
                options={GOAL_OPTIONS}
                value={goal}
                onChange={setGoal}
                scrollable={false}
              />

              <Button label="Save Profile" onPress={saveProfile} />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setEditingProfile(false)}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Household Member Modal */}
      <Modal
        visible={showMemberModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMemberModal(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
          <View
            style={[
              styles.sheet,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ScrollView
              contentContainerStyle={{ gap: SPACE[3] }}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                {editingMember ? 'Edit Household Member' : 'Add Household Member'}
              </Text>
              {memberError && <ErrorState title="Check Details" message={memberError} />}

              <TextField
                label="Full Name"
                required
                value={mName}
                onChangeText={setMName}
                placeholder="e.g., Arjun Patel"
              />
              <TextField
                label="Relationship"
                required
                value={mRel}
                onChangeText={setMRel}
                placeholder="e.g., Spouse, Child, Parent, Roommate"
              />
              <TextField
                label="Phone Number (Optional)"
                value={mPhone}
                onChangeText={setMPhone}
                placeholder="+1 555 010 9999"
                keyboardType="phone-pad"
              />
              <TextField
                label="Email (Optional)"
                value={mEmail}
                onChangeText={setMEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TextField
                label="Notes / Special Needs (Optional)"
                value={mNotes}
                onChangeText={setMNotes}
                placeholder="Medications, mobility, school pickup, allergies..."
                multiline
              />
              <ToggleRow
                label="Child / Dependent"
                description="Highlights this member for evacuation and care planning."
                value={mDependent}
                onValueChange={setMDependent}
              />

              <Button label={editingMember ? 'Save Member' : 'Add Member'} onPress={saveMember} />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setShowMemberModal(false)}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  list: { gap: SPACE[2] },
  memberActions: { flexDirection: 'row', alignItems: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACE[5],
    gap: SPACE[3],
    maxHeight: '90%',
  },
  avatarPick: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

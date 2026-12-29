import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import {
  DEFAULT_BINDER_INCLUDE_OPTIONS,
  buildEmergencyBinderData,
  exportCalendarToICS,
  renderEmergencyBinderHtml,
  type BinderIncludeOptions,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  exportAndShareIcsFile,
  generateAndShareBinderPdf,
} from '@/services/binderExport';
import {
  ActionListRow,
  Button,
  Card,
  ErrorState,
  InfoPanel,
  LoadingIndicator,
  OfflinePill,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

export default function EmergencyBinderScreen() {
  const { palette } = useTheme();
  const {
    user,
    householdType,
    preferredLanguage,
    preparednessGoal,
    readiness,
    region,
    householdMembers,
    contacts,
    vault,
    supplies,
    events,
    playbooks,
    incidents,
    checklists,
    checklistTasks,
  } = useSafecal();

  const [options, setOptions] = useState<BinderIncludeOptions>(
    DEFAULT_BINDER_INCLUDE_OPTIONS,
  );
  const [exporting, setExporting] = useState<'pdf' | 'ics' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const toggleOpt = (key: keyof BinderIncludeOptions, value: boolean) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
    setFeedback(null);
  };

  const binderData = useMemo(() => {
    // Group tasks in O(n) instead of filtering per checklist (O(c * n))
    const tasksByChecklist = new Map<string, typeof checklistTasks>();
    for (const task of checklistTasks) {
      const bucket = tasksByChecklist.get(task.checklistId);
      if (bucket) {
        bucket.push(task);
      } else {
        tasksByChecklist.set(task.checklistId, [task]);
      }
    }

    const checklistSummaries = checklists.map((cl) => {
      const tasks = tasksByChecklist.get(cl.id) ?? [];
      let completedCount = 0;
      const pendingCriticalTitles: string[] = [];
      for (const t of tasks) {
        if (t.isCompleted) {
          completedCount += 1;
        } else if (t.priority === 'critical' || t.priority === 'high') {
          pendingCriticalTitles.push(t.title);
        }
      }
      return {
        id: cl.id,
        title: cl.title,
        phase: cl.phase,
        completedCount,
        totalCount: tasks.length,
        pendingCriticalTitles,
      };
    });

    return buildEmergencyBinderData(
      {
        generatedAtUtc: Date.now(),
        user: {
          displayName: user.displayName,
          email: user.email,
          phone: user.phone,
          householdType,
          preferredLanguage,
          preparednessGoal,
          readinessScore: readiness.score,
        },
        region,
        householdMembers,
        contacts,
        vaultEntries: vault.map((v) => ({
          id: v.id,
          kind: v.kind,
          title: v.title,
          subtitle: v.subtitle,
          detail: v.detail,
          phone: v.phone,
          isLocked: v.isLocked,
        })),
        supplies,
        events,
        playbooks,
        incidents,
        checklists: checklistSummaries,
      },
      options,
    );
  }, [
    user,
    householdType,
    preferredLanguage,
    preparednessGoal,
    readiness.score,
    region,
    householdMembers,
    contacts,
    vault,
    supplies,
    events,
    playbooks,
    incidents,
    checklists,
    checklistTasks,
    options,
  ]);

  const runPdfExport = async () => {
    setExporting('pdf');
    setFeedback(null);
    const html = renderEmergencyBinderHtml(binderData);
    const res = await generateAndShareBinderPdf({
      html,
      fileName: `safecal-emergency-binder-${new Date().toISOString().slice(0, 10)}.pdf`,
      share: true,
    });
    setExporting(null);
    setFeedback({
      tone: res.ok ? 'success' : 'error',
      message: res.message,
    });
  };

  const confirmAndExportPdf = () => {
    if (binderData.hasSensitiveData) {
      Alert.alert(
        'Privacy Warning Before Sharing',
        `This PDF includes sensitive local data: ${binderData.sensitiveSectionsIncluded.join(', ')}.\n\nOnly share it with trusted recipients or store it in a secure location.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Export & Share PDF', onPress: () => void runPdfExport() },
        ],
      );
      return;
    }
    void runPdfExport();
  };

  const runIcsExport = async () => {
    setExporting('ics');
    setFeedback(null);
    const ics = exportCalendarToICS({
      calendarName: 'Safecal Emergency Calendar',
      events,
      generatedAtUtc: Date.now(),
      redactSensitiveTitles: options.redactSensitiveCalendarTitles,
    });
    const res = await exportAndShareIcsFile({
      icsContent: ics,
      fileName: `safecal-emergency-calendar-${new Date().toISOString().slice(0, 10)}.ics`,
      share: true,
    });
    setExporting(null);
    setFeedback({
      tone: res.ok ? 'success' : 'error',
      message: res.message,
    });
  };

  const confirmAndExportIcs = () => {
    if (!options.redactSensitiveCalendarTitles && events.length > 0) {
      Alert.alert(
        'Share Emergency Calendar (.ics)?',
        'Event titles and preparation notes will be included in plaintext inside the .ics file. Enable "Redact calendar titles" if sharing broadly.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Export & Share .ics', onPress: () => void runIcsExport() },
        ],
      );
      return;
    }
    void runIcsExport();
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Emergency Binder' }} />
      <ScreenContainer>
        <View style={styles.topRow}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
          >
            Centralized offline preparedness packet
          </Text>
          <OfflinePill label="Generated Offline" />
        </View>

        {feedback?.tone === 'success' && <SuccessMessage message={feedback.message} />}
        {feedback?.tone === 'error' && (
          <ErrorState
            title="Export Failed"
            message={feedback.message}
            retryLabel="Dismiss"
            onRetry={() => setFeedback(null)}
          />
        )}

        {exporting && (
          <Card>
            <LoadingIndicator
              label={
                exporting === 'pdf'
                  ? 'Building Emergency Binder PDF offline...'
                  : 'Preparing .ics calendar file...'
              }
            />
          </Card>
        )}

        <InfoPanel
          tone="warning"
          title="Privacy & Sharing Notice"
          message="Sensitive sections (Medical Notes, Document Metadata, and Locked Vault items) are OFF by default. Files are generated strictly on this device and never uploaded without your explicit share action."
        />

        {binderData.missingDataWarnings.length > 0 && (
          <InfoPanel
            tone="info"
            title="Missing / Excluded Information"
            message={binderData.missingDataWarnings.join(' · ')}
          />
        )}

        {/* Section Selection Toggles */}
        <SectionHeader title="Choose What to Include" />
        <Card style={{ gap: SPACE[1] }}>
          <ToggleRow
            label="Household Profile & Readiness"
            description={`${user.displayName} · ${readiness.score}% ready`}
            value={options.householdProfile}
            onValueChange={(v) => toggleOpt('householdProfile', v)}
          />
          <ToggleRow
            label={`Official Emergency Directory (${region.code})`}
            description={region.verified ? `Verified · ${region.services.length} services` : 'Unverified fallback warning'}
            value={options.officialDirectory}
            onValueChange={(v) => toggleOpt('officialDirectory', v)}
          />
          <ToggleRow
            label={`Personal Emergency Contacts (${contacts.length})`}
            description="Sensitive: includes names, phones & relationships."
            value={options.emergencyContacts}
            onValueChange={(v) => toggleOpt('emergencyContacts', v)}
          />
          <ToggleRow
            label={`Household Members (${householdMembers.length})`}
            description="Sensitive: includes member names & dependent notes."
            value={options.householdMembers}
            onValueChange={(v) => toggleOpt('householdMembers', v)}
          />
          <ToggleRow
            label="Rally Points & Utility Shut-Offs"
            description="Meeting locations and gas/water/power instructions."
            value={options.rallyPointsAndUtilities}
            onValueChange={(v) => toggleOpt('rallyPointsAndUtilities', v)}
          />
          <ToggleRow
            label="Medical Notes (Opt-in)"
            description="Sensitive user-entered health & allergy notes from Vault."
            value={options.medicalNotes}
            onValueChange={(v) => toggleOpt('medicalNotes', v)}
          />
          <ToggleRow
            label="Document & Policy Metadata (Opt-in)"
            description="Sensitive insurance/ID notes stored in Vault."
            value={options.documentMetadata}
            onValueChange={(v) => toggleOpt('documentMetadata', v)}
          />
          <ToggleRow
            label="Include Locked Vault Entries (Opt-in)"
            description="Unlocks locked items inside this exported PDF only."
            value={options.includeLockedVaultItems}
            onValueChange={(v) => toggleOpt('includeLockedVaultItems', v)}
          />
          <ToggleRow
            label={`Emergency Plans & Incidents (${playbooks.length} plans, ${incidents.length} logs)`}
            value={options.emergencyPlansAndIncidents}
            onValueChange={(v) => toggleOpt('emergencyPlansAndIncidents', v)}
          />
          <ToggleRow
            label={`Action Checklists (${checklists.length})`}
            value={options.checklistsSummary}
            onValueChange={(v) => toggleOpt('checklistsSummary', v)}
          />
          <ToggleRow
            label={`Supplies Inventory (${supplies.length})`}
            value={options.suppliesInventory}
            onValueChange={(v) => toggleOpt('suppliesInventory', v)}
          />
          <ToggleRow
            label={`Calendar Events (${events.filter((e) => e.deletedAtUtc === null).length})`}
            value={options.calendarEvents}
            onValueChange={(v) => toggleOpt('calendarEvents', v)}
          />
          <ToggleRow
            label="Redact Calendar Event Titles"
            description="Replaces specific titles/notes with generic phase labels."
            value={options.redactSensitiveCalendarTitles}
            onValueChange={(v) => toggleOpt('redactSensitiveCalendarTitles', v)}
          />
        </Card>

        {/* Export Actions */}
        <Button
          label={exporting === 'pdf' ? 'Generating PDF...' : 'Export & Share PDF Binder'}
          leftIcon="download"
          disabled={exporting !== null}
          onPress={confirmAndExportPdf}
        />
        <Button
          label={exporting === 'ics' ? 'Generating .ics...' : 'Export & Share Calendar (.ics)'}
          variant="secondary"
          leftIcon="calendar"
          disabled={exporting !== null}
          onPress={confirmAndExportIcs}
        />
        <Button
          label={showPreview ? 'Hide On-Screen Preview' : 'Preview Binder Contents'}
          variant="outline"
          onPress={() => setShowPreview((p) => !p)}
        />

        {/* On-Screen Centralized Preview */}
        {showPreview && (
          <View style={styles.previewList}>
            <SectionHeader title="Binder Preview (Offline Snapshot)" />

            <Card style={{ gap: SPACE[1] }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Included Sections Summary
              </Text>
              <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textSecondary }]}>
                Contacts: {binderData.contacts.length} · Household:{' '}
                {binderData.householdMembers.length} · Shut-offs/Rally:{' '}
                {binderData.rallyPointsAndUtilities.length}
              </Text>
              <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textSecondary }]}>
                Medical: {binderData.medicalNotes.length} · Documents:{' '}
                {binderData.documentMetadata.length} · Supplies: {binderData.supplies.length}
              </Text>
              <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textSecondary }]}>
                Plans: {binderData.emergencyPlans.length} · Incidents:{' '}
                {binderData.recentIncidents.length} · Checklists: {binderData.checklists.length} ·
                Events: {binderData.upcomingEvents.length}
              </Text>
            </Card>

            {binderData.officialDirectory && (
              <ActionListRow
                title={`Official Emergency Services (${binderData.officialDirectory.regionCode})`}
                subtitle={
                  binderData.officialDirectory.verified
                    ? binderData.officialDirectory.services
                        .map((s) => `${s.label}: ${s.number}`)
                        .join(' · ')
                    : binderData.officialDirectory.verificationNote
                }
                accentColor={
                  binderData.officialDirectory.verified ? palette.primary : palette.warning
                }
                onPress={() => router.push('/contacts')}
                showChevron
              />
            )}

            {binderData.contacts.map((c) => (
              <ActionListRow
                key={`b-c-${c.id}`}
                title={c.fullName}
                subtitle={`${c.relationship} · ${c.phone}`}
                onPress={() => router.push(`/contacts/${c.id}`)}
                showChevron
              />
            ))}

            {binderData.rallyPointsAndUtilities.map((entry) => (
              <Card key={`b-v-${entry.id}`}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {entry.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  {entry.detail}
                </Text>
              </Card>
            ))}

            {binderData.medicalNotes.map((entry) => (
              <Card key={`b-m-${entry.id}`} accentColor={palette.emergency}>
                <Text style={[TYPOGRAPHY.badge, { color: palette.emergency }]}>
                  SENSITIVE · MEDICAL NOTE
                </Text>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {entry.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  {entry.detail}
                </Text>
              </Card>
            ))}

            {binderData.documentMetadata.map((entry) => (
              <Card key={`b-d-${entry.id}`} accentColor={palette.warning}>
                <Text style={[TYPOGRAPHY.badge, { color: palette.warning }]}>
                  SENSITIVE · DOCUMENT METADATA
                </Text>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {entry.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  {entry.detail}
                </Text>
              </Card>
            ))}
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
  previewList: {
    gap: SPACE[2],
  },
});

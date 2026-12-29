import React, { useEffect } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  getGuidanceByPlaybookSlug,
  getGuidanceBySlug,
  getStarterPlaybookBySlug,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { isSafeExternalHttpsUrl } from '@/security/securityUtils';
import {
  AppIcon,
  Button,
  Card,
  ErrorState,
  IconButton,
  InfoPanel,
  OfflinePill,
  PhaseBadge,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';
import { getGuidanceSeverityStyle } from '@/features/guidance/categoryIcons';

function BulletSection({
  title,
  icon,
  accentColor,
  items,
  numbered = false,
  highlight = false,
  highlightBg,
}: {
  title: string;
  icon: Parameters<typeof AppIcon>[0]['name'];
  accentColor: string;
  items: readonly string[];
  numbered?: boolean;
  highlight?: boolean;
  highlightBg?: string;
}) {
  const { palette } = useTheme();
  return (
    <Card
      style={[
        { gap: SPACE[2] },
        highlight
          ? {
              borderColor: accentColor,
              borderWidth: 1.5,
              backgroundColor: highlightBg ?? palette.card,
            }
          : undefined,
      ]}
    >
      <View style={styles.sectionHeader}>
        <AppIcon name={icon} color={accentColor} size={18} strokeWidth={2.2} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.sectionTitle, { color: highlight ? accentColor : palette.textPrimary, flex: 1 }]}
        >
          {title}
        </Text>
      </View>
      {items.map((item, idx) => (
        <Text
          key={idx}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.body, { color: palette.textPrimary }]}
        >
          {numbered ? `${idx + 1}. ${item}` : `• ${item}`}
        </Text>
      ))}
    </Card>
  );
}

export default function GuidanceDetailScreen() {
  const { palette } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    region,
    playbooks,
    vault,
    bookmarkedGuidanceSlugs,
    toggleGuidanceBookmark,
    recordGuidanceView,
    startPlaybookIncident,
    createChecklistFromPlaybook,
  } = useSafecal();

  // Resolve either a GuidanceEntry slug OR a legacy Playbook slug seamlessly.
  const guidance = slug
    ? getGuidanceBySlug(slug) ?? getGuidanceByPlaybookSlug(slug)
    : undefined;
  const linkedPlaybookSlug = guidance?.linkedPlaybookSlug ?? slug ?? null;
  const playbook = linkedPlaybookSlug
    ? playbooks.find((p) => p.slug === linkedPlaybookSlug) ??
      getStarterPlaybookBySlug(linkedPlaybookSlug)
    : undefined;

  const canonicalSlug = guidance?.slug ?? playbook?.slug;
  const isBookmarked = canonicalSlug
    ? bookmarkedGuidanceSlugs.includes(canonicalSlug)
    : false;

  useEffect(() => {
    if (canonicalSlug) {
      recordGuidanceView(canonicalSlug);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canonicalSlug]);

  if (!guidance && !playbook) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Guidance not found"
          message="Return to the Emergency Guidance library to browse offline guides."
          retryLabel="Back to Guidance"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const activatePlaybook = (mode: 'immediate' | 'scheduled') => {
    if (!playbook) return;
    const incident = startPlaybookIncident(playbook.slug, mode);
    if (incident) {
      router.push(
        mode === 'immediate' ? `/incident/${incident.id}` : `/checklist/${incident.id}`,
      );
    }
  };

  const title = guidance?.title ?? playbook!.title;
  const sev = guidance
    ? getGuidanceSeverityStyle(guidance.severity, palette)
    : getGuidanceSeverityStyle('high', palette);
  const emergencyContacts = vault.filter((v) => v.kind === 'contact' && v.phone);

  return (
    <>
      <Stack.Screen
        options={{
          title: guidance?.shortTitle ?? 'Guidance',
          headerRight: () =>
            canonicalSlug ? (
              <IconButton
                icon={isBookmarked ? 'bookmarkCheck' : 'bookmark'}
                color={isBookmarked ? palette.primary : palette.textPrimary}
                accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Save guidance'}
                onPress={() => toggleGuidanceBookmark(canonicalSlug)}
              />
            ) : undefined,
        }}
      />

      <ScreenContainer>
        <View style={styles.badgeRow}>
          <View style={[styles.sevBadge, { backgroundColor: sev.bg, borderColor: sev.border }]}>
            <Text style={[TYPOGRAPHY.badge, { color: sev.color }]}>{sev.label}</Text>
          </View>
          <OfflinePill label="Available Offline" />
        </View>

        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          Reviewed {guidance?.lastReviewed ?? playbook!.reviewDate} · General preparedness guidance
        </Text>

        <InfoPanel
          tone="emergency"
          title="Follow Official Local Authorities"
          message={`This guide provides general safety information — not location-specific orders. In life-threatening emergencies, call local emergency services (${region.emergencyNumber}) immediately.`}
          action={
            region.verified ? (
              <Button
                label={`Call Emergency (${region.emergencyNumber})`}
                variant="emergency"
                leftIcon="phone"
                onPress={() =>
                  confirmAndCall(
                    `${region.label} Emergency Services`,
                    region.emergencyNumber,
                    true,
                  )
                }
              />
            ) : (
              <Button
                label="Open Regional Directory"
                variant="secondary"
                leftIcon="globe"
                onPress={() => router.push('/resources')}
              />
            )
          }
        />

        {guidance && (
          <>
            <Card>
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                Overview
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
                {guidance.overview}
              </Text>
            </Card>

            <BulletSection
              highlight
              title="Immediate Safety Actions"
              icon="alertTriangle"
              accentColor={palette.emergency}
              highlightBg={palette.emergencySoft}
              items={guidance.immediateActions}
              numbered
            />

            <BulletSection
              title="Warning Signs"
              icon="clock"
              accentColor={palette.warning}
              items={guidance.warningSigns}
            />

            <BulletSection
              title="Step-by-Step Instructions"
              icon="listChecks"
              accentColor={palette.primary}
              items={guidance.steps}
              numbered
            />

            <BulletSection
              highlight
              title="What to Avoid"
              icon="ban"
              accentColor={palette.warning}
              highlightBg={palette.warningSoft}
              items={guidance.avoid}
            />

            <BulletSection
              title="Required Emergency Supplies"
              icon="packageCheck"
              accentColor={palette.primary}
              items={guidance.supplies}
            />

            <BulletSection
              title="When to Seek Professional Assistance"
              icon="phone"
              accentColor={palette.emergency}
              items={guidance.seekHelpWhen}
            />

            <BulletSection
              title="Recovery & Post-Emergency Precautions"
              icon="refresh"
              accentColor={palette.recovery}
              items={guidance.recoverySteps}
            />

            <Card style={{ gap: SPACE[2] }}>
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                Reliable Reference Sources
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                External links below require an internet connection to open.
              </Text>
              {guidance.sources.map((src) => (
                <Pressable
                  key={src.url}
                  onPress={() => {
                    if (isSafeExternalHttpsUrl(src.url)) {
                      Linking.openURL(src.url).catch(() => undefined);
                    }
                  }}
                  accessibilityRole="link"
                  accessibilityLabel={`${src.organization}: ${src.title}, requires internet`}
                  style={[
                    styles.sourceRow,
                    { backgroundColor: palette.elevated, borderColor: palette.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                      {src.organization}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                      {src.title} · Requires internet
                    </Text>
                  </View>
                  <AppIcon name="externalLink" color={palette.primary} size={16} />
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {playbook && (
          <Card style={{ gap: SPACE[3] }}>
            <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
              Linked Action Playbook: {playbook.title}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
              {playbook.steps.length} timed steps ready offline. Save or launch into Incident Mode or a checklist.
            </Text>
            <View style={{ gap: SPACE[2] }}>
              <Button
                label="Activate Incident Mode Now"
                variant="emergency"
                leftIcon="alertTriangle"
                onPress={() => activatePlaybook('immediate')}
              />
              <Button
                label="Open as Emergency Checklist"
                variant="outline"
                leftIcon="listChecks"
                onPress={() => activatePlaybook('scheduled')}
              />
              <Button
                label="Save Reusable Checklist From Playbook"
                variant="secondary"
                leftIcon="clipboardCheck"
                onPress={() => {
                  const created = createChecklistFromPlaybook(playbook.slug, {
                    sourceGuidanceSlug: guidance?.slug ?? null,
                  });
                  if (created) router.push(`/checklist/${created.id}`);
                }}
              />
            </View>

            {playbook.steps.map((step) => (
              <View
                key={step.order}
                style={[styles.playbookStep, { borderTopColor: palette.border }]}
              >
                <View style={styles.stepHeader}>
                  <PhaseBadge phase={step.phase} />
                  <Text style={[TYPOGRAPHY.badge, { color: palette.textMuted }]}>
                    T{step.offsetMinutes >= 0 ? `+${step.offsetMinutes}` : step.offsetMinutes}m
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {step.order}. {step.title}
                </Text>
                {step.bullets.map((b, i) => (
                  <Text key={i} style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                    • {b}
                  </Text>
                ))}
              </View>
            ))}
          </Card>
        )}

        {emergencyContacts.length > 0 && (
          <Card style={{ gap: SPACE[2] }}>
            <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
              Saved Vault Contacts
            </Text>
            {emergencyContacts.slice(0, 2).map((c) => (
              <Button
                key={c.id}
                label={`Call ${c.title} (${c.phone})`}
                variant="secondary"
                leftIcon="phone"
                onPress={() => confirmAndCall(c.title, c.phone!)}
              />
            ))}
          </Card>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
  },
  sevBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    padding: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  playbookStep: {
    borderTopWidth: 1,
    paddingTop: SPACE[3],
    gap: 4,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

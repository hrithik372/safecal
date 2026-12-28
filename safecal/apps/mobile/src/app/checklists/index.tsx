import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import {
  calculateChecklistProgress,
  type ChecklistCategoryId,
  type ChecklistPhase,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Button,
  Card,
  EmptyState,
  FilterChips,
  IconButton,
  LoadingIndicator,
  PhaseBadge,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

type PhaseTab = 'all' | ChecklistPhase;

const CATEGORY_OPTIONS: ReadonlyArray<{ id: ChecklistCategoryId; label: string }> = [
  { id: 'general_preparedness', label: 'General' },
  { id: 'flood_preparedness', label: 'Flood' },
  { id: 'fire_safety', label: 'Fire' },
  { id: 'cyclone_preparedness', label: 'Cyclone' },
  { id: 'earthquake_preparedness', label: 'Earthquake' },
  { id: 'medical_preparedness', label: 'Medical' },
  { id: 'power_outage_preparedness', label: 'Power' },
  { id: 'emergency_evacuation', label: 'Evacuation' },
  { id: 'post_emergency_recovery', label: 'Recovery' },
];

export default function ChecklistsHubScreen() {
  const { palette } = useTheme();
  const {
    dbStatus,
    checklists,
    checklistTasks,
    checklistDashboard,
    playbooks,
    createChecklist,
    createChecklistFromPlaybook,
  } = useSafecal();

  const [phaseTab, setPhaseTab] = useState<PhaseTab>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPlaybookModal, setShowPlaybookModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPhase, setNewPhase] = useState<ChecklistPhase>('prepare');
  const [newCategory, setNewCategory] = useState<ChecklistCategoryId>('general_preparedness');
  const [formError, setFormError] = useState<string | null>(null);

  const enrichedChecklists = useMemo(() => {
    return checklists
      .filter((c) => (phaseTab === 'all' ? true : c.phase === phaseTab))
      .map((c) => ({
        checklist: c,
        progress: calculateChecklistProgress(
          checklistTasks.filter((t) => t.checklistId === c.id),
        ),
      }));
  }, [checklists, checklistTasks, phaseTab]);

  const recommendedChecklists = useMemo(() => {
    const recSet = new Set(checklistDashboard.recommendedCategories);
    return checklists
      .filter((c) => recSet.has(c.category))
      .slice(0, 3)
      .map((c) => ({
        checklist: c,
        progress: calculateChecklistProgress(
          checklistTasks.filter((t) => t.checklistId === c.id),
        ),
      }));
  }, [checklists, checklistTasks, checklistDashboard.recommendedCategories]);

  const handleCreateCustom = () => {
    if (!newTitle.trim()) {
      setFormError('Enter a name for your checklist.');
      return;
    }
    const created = createChecklist({
      title: newTitle.trim(),
      description: newDesc.trim(),
      phase: newPhase,
      category: newCategory,
    });
    if (!created) {
      setFormError('Could not save checklist to local storage.');
      return;
    }
    setShowCreateModal(false);
    setNewTitle('');
    setNewDesc('');
    setFormError(null);
    router.push(`/checklist/${created.id}`);
  };

  const handleCreateFromPlaybook = (slug: string) => {
    const created = createChecklistFromPlaybook(slug);
    setShowPlaybookModal(false);
    if (created) {
      router.push(`/checklist/${created.id}`);
    }
  };

  const overall = checklistDashboard.overallProgress;

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Action Checklists',
          headerRight: () => (
            <IconButton
              icon="plus"
              accessibilityLabel="Create custom checklist"
              color={palette.primary}
              onPress={() => setShowCreateModal(true)}
            />
          ),
        }}
      />

      <ScreenContainer>
        {dbStatus === 'initializing' ? (
          <LoadingIndicator label="Loading saved checklists..." />
        ) : (
          <>
            <Card>
              <View style={styles.summaryTop}>
                <View>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                  >
                    Overall Checklist Progress
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.textPrimary }]}
                  >
                    {overall.percentage}% Complete
                  </Text>
                </View>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}
                >
                  {overall.completed}/{overall.total} tasks
                </Text>
              </View>
              <ProgressBar
                value={overall.percentage}
                accessibilityLabel="Overall checklist progress"
              />
              <View style={styles.statRow}>
                <Text style={[TYPOGRAPHY.caption, { color: palette.warning }]}>
                  {overall.highPriorityPending} high-priority pending
                </Text>
                {overall.overdueCount > 0 && (
                  <Text style={[TYPOGRAPHY.caption, { color: palette.emergency }]}>
                    {overall.overdueCount} overdue
                  </Text>
                )}
              </View>
              <View style={styles.quickBtnRow}>
                <Button
                  label="From Playbook"
                  variant="secondary"
                  size="sm"
                  leftIcon="bookOpen"
                  fullWidth={false}
                  style={{ flex: 1 }}
                  onPress={() => setShowPlaybookModal(true)}
                />
                <Button
                  label="New Checklist"
                  size="sm"
                  leftIcon="plus"
                  fullWidth={false}
                  style={{ flex: 1 }}
                  onPress={() => setShowCreateModal(true)}
                />
              </View>
            </Card>

            {recommendedChecklists.length > 0 && (
              <>
                <SectionHeader title="Recommended From Your Calendar" />
                <View style={styles.list}>
                  {recommendedChecklists.map(({ checklist, progress }) => (
                    <ActionListRow
                      key={`rec-${checklist.id}`}
                      title={checklist.title}
                      subtitle={`${progress.completed}/${progress.total} done · ${progress.percentage}%`}
                      accentColor={palette.warning}
                      onPress={() => router.push(`/checklist/${checklist.id}`)}
                      trailing={<PhaseBadge phase={checklist.phase} />}
                      showChevron
                    />
                  ))}
                </View>
              </>
            )}

            <SegmentedControl<PhaseTab>
              options={[
                { id: 'all', label: 'All' },
                { id: 'prepare', label: 'Prepare' },
                { id: 'respond', label: 'Respond' },
                { id: 'recover', label: 'Recover' },
              ]}
              value={phaseTab}
              onChange={setPhaseTab}
            />

            {enrichedChecklists.length === 0 ? (
              <EmptyState
                icon="listChecks"
                title="No checklists in this phase"
                message="Switch phase tabs or create a custom checklist."
                actionLabel="Show All Checklists"
                onAction={() => setPhaseTab('all')}
              />
            ) : (
              <View style={styles.list}>
                {enrichedChecklists.map(({ checklist, progress }) => (
                  <Card
                    key={checklist.id}
                    onPress={() => router.push(`/checklist/${checklist.id}`)}
                    accessibilityLabel={`${checklist.title}, ${progress.percentage}% complete`}
                    style={{ gap: SPACE[2] }}
                  >
                    <View style={styles.cardHeader}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary, flex: 1 }]}
                      >
                        {checklist.title}
                      </Text>
                      <PhaseBadge phase={checklist.phase} />
                    </View>
                    {checklist.description.length > 0 && (
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        numberOfLines={2}
                        style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                      >
                        {checklist.description}
                      </Text>
                    )}
                    <ProgressBar
                      value={progress.percentage}
                      height={6}
                      accessibilityLabel={`${checklist.title} completion`}
                    />
                    <View style={styles.summaryTop}>
                      <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}>
                        {progress.completed} of {progress.total} done ({progress.percentage}%)
                      </Text>
                      {progress.highPriorityPending > 0 && (
                        <Text style={[TYPOGRAPHY.badge, { color: palette.warning }]}>
                          {progress.highPriorityPending} urgent left
                        </Text>
                      )}
                    </View>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </ScreenContainer>

      {/* Create Custom Checklist Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                New Custom Checklist
              </Text>
              <IconButton
                icon="x"
                accessibilityLabel="Close modal"
                onPress={() => setShowCreateModal(false)}
              />
            </View>
            <TextField
              label="Checklist Name"
              required
              value={newTitle}
              onChangeText={(t) => {
                setNewTitle(t);
                setFormError(null);
              }}
              placeholder="e.g., School Pickup Plan"
              errorText={formError}
            />
            <TextField
              label="Description"
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Short purpose or household context"
            />
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Phase</Text>
            <FilterChips<ChecklistPhase>
              scrollable={false}
              value={newPhase}
              onChange={setNewPhase}
              options={[
                { id: 'prepare', label: 'Prepare' },
                { id: 'respond', label: 'Respond' },
                { id: 'recover', label: 'Recover' },
              ]}
            />
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Category</Text>
            <FilterChips<ChecklistCategoryId>
              value={newCategory}
              onChange={setNewCategory}
              options={CATEGORY_OPTIONS}
            />
            <Button label="Create Checklist" onPress={handleCreateCustom} />
          </View>
        </View>
      </Modal>

      {/* Create from Playbook Modal */}
      <Modal
        visible={showPlaybookModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPlaybookModal(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                Create Checklist From Playbook
              </Text>
              <IconButton
                icon="x"
                accessibilityLabel="Close modal"
                onPress={() => setShowPlaybookModal(false)}
              />
            </View>
            {playbooks.map((pb) => (
              <Pressable
                key={pb.slug}
                onPress={() => handleCreateFromPlaybook(pb.slug)}
                style={[styles.pbRow, { backgroundColor: palette.elevated, borderColor: palette.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                    {pb.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {pb.steps.length} deduplicated steps
                  </Text>
                </View>
                <PhaseBadge phase={pb.steps[0]?.phase ?? 'prepare'} />
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  quickBtnRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
  list: {
    gap: SPACE[2],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACE[5],
    gap: SPACE[3],
    maxHeight: '88%',
  },
  pbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    padding: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});

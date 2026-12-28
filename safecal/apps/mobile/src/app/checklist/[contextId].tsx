import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  calculateChecklistProgress,
  type ChecklistPhase,
  type Priority,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import type { PersistedChecklistTask } from '@/db';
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
  PhaseBadge,
  PriorityBadge,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  TextField,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

/**
 * Unified Action Checklist screen:
 * 1) Persistent Emergency Action Checklists (category, custom, or playbook-derived)
 * 2) Active/Scheduled Incident Action Checklists (existing route preserved intact)
 */
export default function ActionChecklistScreen() {
  const { palette } = useTheme();
  const { contextId } = useLocalSearchParams<{ contextId: string }>();
  const {
    checklists,
    checklistTasks,
    incidents,
    incidentActions,
    updateActionState,
    addChecklistTask,
    updateChecklistTask,
    toggleChecklistTask,
    deleteChecklistTask,
    reorderChecklistTasks,
    resetChecklist,
    deleteChecklist,
  } = useSafecal();

  const [incidentFilter, setIncidentFilter] = useState<'all' | 'remaining' | 'done'>('all');
  const [sortMode, setSortMode] = useState<'manual' | 'priority'>('manual');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<PersistedChecklistTask | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('high');
  const [taskPhase, setTaskPhase] = useState<ChecklistPhase>('prepare');
  const [taskDueOn, setTaskDueOn] = useState('');
  const [taskError, setTaskError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const checklist = checklists.find((c) => c.id === contextId);
  const incident = incidents.find((i) => i.id === contextId);

  const tasksForChecklist = useMemo(() => {
    const base = checklistTasks
      .filter((t) => t.checklistId === contextId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (sortMode === 'priority') {
      const rank = (p: Priority) => (p === 'critical' ? 0 : p === 'high' ? 1 : 2);
      return [...base].sort(
        (a, b) => rank(a.priority) - rank(b.priority) || a.sortOrder - b.sortOrder,
      );
    }
    return base;
  }, [checklistTasks, contextId, sortMode]);

  const checklistProgress = useMemo(
    () => calculateChecklistProgress(tasksForChecklist),
    [tasksForChecklist],
  );

  // ── Mode 1: Persistent Action Checklist ──────────────────────────────────
  if (checklist) {
    const pendingTasks = tasksForChecklist.filter((t) => !t.isCompleted);
    const completedTasks = tasksForChecklist.filter((t) => t.isCompleted);

    const openAddModal = () => {
      setEditingTask(null);
      setTaskTitle('');
      setTaskNotes('');
      setTaskPriority('high');
      setTaskPhase(checklist.phase);
      setTaskDueOn('');
      setTaskError(null);
      setShowTaskModal(true);
    };

    const openEditModal = (task: PersistedChecklistTask) => {
      setEditingTask(task);
      setTaskTitle(task.title);
      setTaskNotes(task.notes ?? '');
      setTaskPriority(task.priority);
      setTaskPhase(task.phase);
      setTaskDueOn(task.dueOn ?? '');
      setTaskError(null);
      setShowTaskModal(true);
    };

    const saveTask = () => {
      const due = taskDueOn.trim() || null;
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) {
        setTaskError('Use YYYY-MM-DD deadline format (or leave blank).');
        return;
      }

      if (editingTask) {
        const res = updateChecklistTask(editingTask.id, {
          title: taskTitle,
          notes: taskNotes.trim() || null,
          priority: taskPriority,
          phase: taskPhase,
          dueOn: due,
        });
        if (!res.ok) {
          setTaskError(res.error);
          return;
        }
        setFeedbackBanner('Task updated offline.');
      } else {
        const res = addChecklistTask({
          checklistId: checklist.id,
          title: taskTitle,
          notes: taskNotes.trim() || null,
          priority: taskPriority,
          phase: taskPhase,
          dueOn: due,
        });
        if (!res.ok) {
          setTaskError(res.error);
          return;
        }
        setFeedbackBanner('Custom task added.');
      }
      setShowTaskModal(false);
    };

    const moveTask = (taskId: string, direction: -1 | 1) => {
      const ordered = checklistTasks
        .filter((t) => t.checklistId === checklist.id)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = ordered.findIndex((t) => t.id === taskId);
      const swapIdx = idx + direction;
      if (idx === -1 || swapIdx < 0 || swapIdx >= ordered.length) return;
      const next = [...ordered];
      const [moved] = next.splice(idx, 1);
      next.splice(swapIdx, 0, moved!);
      reorderChecklistTasks(
        checklist.id,
        next.map((t) => t.id),
      );
    };

    const confirmDeleteTask = (task: PersistedChecklistTask) => {
      Alert.alert('Delete Task?', `Remove "${task.title}" from this checklist?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteChecklistTask(task.id),
        },
      ]);
    };

    const confirmReset = () => {
      Alert.alert(
        'Reset Checklist?',
        'Mark all tasks in this checklist as incomplete so you can run it again?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reset Progress',
            style: 'destructive',
            onPress: () => {
              resetChecklist(checklist.id);
              setFeedbackBanner('Checklist progress reset.');
            },
          },
        ],
      );
    };

    const confirmDeleteChecklist = () => {
      Alert.alert(
        'Delete Checklist?',
        `Remove "${checklist.title}" from your saved checklists?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete Checklist',
            style: 'destructive',
            onPress: () => {
              deleteChecklist(checklist.id);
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
            title: checklist.title,
            headerRight: () => (
              <IconButton
                icon="plus"
                color={palette.primary}
                accessibilityLabel="Add custom task"
                onPress={openAddModal}
              />
            ),
          }}
        />
        <ScreenContainer>
          {feedbackBanner && (
            <SuccessMessage
              message={feedbackBanner}
              action={
                <Button
                  label="Dismiss"
                  size="sm"
                  variant="ghost"
                  fullWidth={false}
                  onPress={() => setFeedbackBanner(null)}
                />
              }
            />
          )}

          <Card style={{ gap: SPACE[2] }}>
            <View style={styles.headerRow}>
              <PhaseBadge phase={checklist.phase} />
              <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}>
                {checklistProgress.completed}/{checklistProgress.total} ({checklistProgress.percentage}%)
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
              {checklist.title}
            </Text>
            {checklist.description.length > 0 && (
              <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
                {checklist.description}
              </Text>
            )}
            <ProgressBar
              value={checklistProgress.percentage}
              accessibilityLabel="Checklist completion percentage"
            />
            {checklist.sourceReference && (
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Source: {checklist.sourceReference}
              </Text>
            )}

            <View style={styles.actionRow}>
              <Button
                label="Add Task"
                size="sm"
                leftIcon="plus"
                fullWidth={false}
                style={{ flex: 1 }}
                onPress={openAddModal}
              />
              <Button
                label="Reset"
                size="sm"
                variant="secondary"
                leftIcon="rotateCcw"
                fullWidth={false}
                onPress={confirmReset}
              />
            </View>

            {checklist.sourceGuidanceSlug && (
              <Button
                label="Open Reference Guidance"
                variant="outline"
                size="sm"
                leftIcon="bookOpen"
                onPress={() => router.push(`/guidance/${checklist.sourceGuidanceSlug}`)}
              />
            )}
          </Card>

          <FilterChips
            scrollable={false}
            value={sortMode}
            onChange={setSortMode}
            options={[
              { id: 'manual', label: 'Manual Order' },
              { id: 'priority', label: 'By Priority' },
            ]}
          />

          <SectionHeader title={`Pending (${pendingTasks.length})`} />
          {pendingTasks.length === 0 ? (
            <EmptyState
              icon="checkCircle"
              title="All tasks complete"
              message="Everything in this checklist is marked done. You can reset it anytime for a new drill or season."
              actionLabel="Add Custom Task"
              onAction={openAddModal}
            />
          ) : (
            pendingTasks.map((task, idx) => (
              <Card
                key={task.id}
                accentColor={
                  task.priority === 'critical'
                    ? palette.emergency
                    : task.priority === 'high'
                      ? palette.warning
                      : palette.primary
                }
                style={{ gap: SPACE[2] }}
              >
                <View style={styles.taskTop}>
                  <Pressable
                    onPress={() => toggleChecklistTask(task.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: false }}
                    accessibilityLabel={`Complete ${task.title}`}
                    style={styles.checkHit}
                  >
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          borderColor:
                            task.priority === 'critical' ? palette.emergency : palette.primary,
                        },
                      ]}
                    />
                  </Pressable>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                    >
                      {task.title}
                    </Text>
                    {task.notes && (
                      <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                        {task.notes}
                      </Text>
                    )}
                    <View style={styles.metaRow}>
                      <PriorityBadge priority={task.priority} />
                      {task.dueOn && (
                        <Text style={[TYPOGRAPHY.badge, TABULAR_NUMS, { color: palette.warning }]}>
                          Due {task.dueOn}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>

                <View style={styles.taskControls}>
                  {sortMode === 'manual' && (
                    <View style={{ flexDirection: 'row' }}>
                      <IconButton
                        icon="arrowUp"
                        size={16}
                        accessibilityLabel="Move task up"
                        disabled={idx === 0}
                        onPress={() => moveTask(task.id, -1)}
                      />
                      <IconButton
                        icon="arrowDown"
                        size={16}
                        accessibilityLabel="Move task down"
                        disabled={idx === pendingTasks.length - 1}
                        onPress={() => moveTask(task.id, 1)}
                      />
                    </View>
                  )}
                  <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>
                    <IconButton
                      icon="edit"
                      size={16}
                      accessibilityLabel={`Edit ${task.title}`}
                      onPress={() => openEditModal(task)}
                    />
                    <IconButton
                      icon="trash"
                      size={16}
                      color={palette.emergency}
                      accessibilityLabel={`Delete ${task.title}`}
                      onPress={() => confirmDeleteTask(task)}
                    />
                  </View>
                </View>
              </Card>
            ))
          )}

          {completedTasks.length > 0 && (
            <>
              <SectionHeader title={`Completed (${completedTasks.length})`} />
              {completedTasks.map((task) => (
                <ActionListRow
                  key={task.id}
                  title={task.title}
                  subtitle={task.notes ?? 'Completed'}
                  checked
                  onToggleCheck={() => toggleChecklistTask(task.id)}
                  trailing={
                    <IconButton
                      icon="trash"
                      size={16}
                      color={palette.textMuted}
                      accessibilityLabel={`Delete ${task.title}`}
                      onPress={() => confirmDeleteTask(task)}
                    />
                  }
                />
              ))}
            </>
          )}

          {!checklist.isSystemTemplate && (
            <Button
              label="Delete Custom Checklist"
              variant="ghost"
              leftIcon="trash"
              onPress={confirmDeleteChecklist}
            />
          )}
        </ScreenContainer>

        {/* Add / Edit Task Modal */}
        <Modal
          visible={showTaskModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowTaskModal(false)}
        >
          <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
            <View style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.headerRow}>
                <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                  {editingTask ? 'Edit Task' : 'Add Custom Task'}
                </Text>
                <IconButton
                  icon="x"
                  accessibilityLabel="Close task modal"
                  onPress={() => setShowTaskModal(false)}
                />
              </View>
              <TextField
                label="Task Title"
                required
                value={taskTitle}
                onChangeText={(t) => {
                  setTaskTitle(t);
                  setTaskError(null);
                }}
                placeholder="e.g., Pack spare glasses in go-bag"
                errorText={taskError}
              />
              <TextField
                label="Notes"
                value={taskNotes}
                onChangeText={setTaskNotes}
                placeholder="Optional room location or instruction"
                multiline
              />
              <TextField
                label="Deadline (Optional)"
                value={taskDueOn}
                onChangeText={(t) => {
                  setTaskDueOn(t);
                  setTaskError(null);
                }}
                placeholder="YYYY-MM-DD"
              />
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Priority</Text>
              <FilterChips<Priority>
                scrollable={false}
                value={taskPriority}
                onChange={setTaskPriority}
                options={[
                  { id: 'critical', label: 'Critical' },
                  { id: 'high', label: 'High' },
                  { id: 'normal', label: 'Normal' },
                ]}
              />
              <Button label={editingTask ? 'Save Task' : 'Add Task'} onPress={saveTask} />
            </View>
          </View>
        </Modal>
      </>
    );
  }

  // ── Mode 2: Existing Incident Action Checklist (preserved intact) ────────
  const allActions = incidentActions
    .filter((a) => a.incidentId === contextId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const actions = allActions.filter((a) =>
    incidentFilter === 'remaining'
      ? a.state !== 'done'
      : incidentFilter === 'done'
        ? a.state === 'done'
        : true,
  );
  const doneCount = allActions.filter((a) => a.state === 'done').length;

  if (!incident) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Checklist not found"
          message="This checklist record is unavailable."
          retryLabel="Browse Checklists"
          onRetry={() => router.replace('/checklists')}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Card>
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          {incident.title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          {doneCount} of {allActions.length} steps complete · State: {incident.state.toUpperCase()}
        </Text>
        <ProgressBar
          value={doneCount}
          max={Math.max(allActions.length, 1)}
          accessibilityLabel="Incident checklist completion progress"
        />
        <Button
          label="Open Focus Incident Mode"
          variant="emergency"
          leftIcon="alertTriangle"
          onPress={() => router.push(`/incident/${incident.id}`)}
        />
      </Card>

      <InfoPanel
        tone="info"
        message="Incident checklists stay synchronized offline with Incident Mode."
      />

      <FilterChips
        scrollable={false}
        value={incidentFilter}
        onChange={setIncidentFilter}
        options={[
          { id: 'all', label: 'All' },
          { id: 'remaining', label: 'Remaining' },
          { id: 'done', label: 'Done' },
        ]}
      />

      {actions.length === 0 ? (
        <EmptyState
          icon="checkCircle"
          title={
            incidentFilter === 'remaining' ? 'Every step is complete' : 'No steps match this filter'
          }
          message="Switch filter to review the full action timeline."
          actionLabel="Show All Steps"
          onAction={() => setIncidentFilter('all')}
        />
      ) : (
        actions.map((action) => (
          <ActionListRow
            key={action.id}
            title={`${action.sortOrder}. ${action.title}`}
            subtitle={`Status: ${action.state.toUpperCase()}`}
            checked={action.state === 'done'}
            onToggleCheck={() =>
              updateActionState(action.id, action.state === 'done' ? 'pending' : 'done')
            }
            trailing={<PhaseBadge phase={action.phase} />}
          />
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
  taskTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE[2],
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: 2,
  },
  taskControls: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148,163,184,0.3)',
    paddingTop: 4,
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
});

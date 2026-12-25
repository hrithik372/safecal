import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterChips,
  PhaseBadge,
  ProgressBar,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TYPOGRAPHY } from '@/theme/tokens';

export default function ActionChecklistScreen() {
  const { palette } = useTheme();
  const { contextId } = useLocalSearchParams<{ contextId: string }>();
  const { incidents, incidentActions, updateActionState } = useSafecal();
  const [filter, setFilter] = useState<'all' | 'remaining' | 'done'>('all');

  const incident = incidents.find((i) => i.id === contextId);
  const allActions = useMemo(
    () =>
      incidentActions
        .filter((a) => a.incidentId === contextId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [incidentActions, contextId],
  );

  const actions = useMemo(
    () =>
      allActions.filter((a) =>
        filter === 'remaining' ? a.state !== 'done' : filter === 'done' ? a.state === 'done' : true,
      ),
    [allActions, filter],
  );

  const doneCount = allActions.filter((a) => a.state === 'done').length;

  if (!incident) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Checklist not found"
          message="This checklist record is unavailable."
          retryLabel="Go Back"
          onRetry={() => router.back()}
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
          accessibilityLabel="Checklist completion progress"
        />
        <Button
          label="Open Focus Incident Mode"
          variant="emergency"
          leftIcon="alertTriangle"
          onPress={() => router.push(`/incident/${incident.id}`)}
        />
      </Card>

      <FilterChips
        scrollable={false}
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All' },
          { id: 'remaining', label: 'Remaining' },
          { id: 'done', label: 'Done' },
        ]}
      />

      {actions.length === 0 ? (
        <EmptyState
          icon="checkCircle"
          title={filter === 'remaining' ? 'Every step is complete' : 'No steps match this filter'}
          message="Switch filter to review the full action timeline."
          actionLabel="Show All Steps"
          onAction={() => setFilter('all')}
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

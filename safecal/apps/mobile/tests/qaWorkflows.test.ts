import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildEmergencyBinderData,
  calculateReadinessScore,
  exportCalendarToICS,
  getGuidanceByPlaybookSlug,
  renderEmergencyBinderHtml,
  resolveRegionConfig,
} from '@safecal/core';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import {
  createSafecalBackup,
  restoreSafecalBackup,
  validateSafecalBackup,
} from '../src/db/backup';
import { auditDatabaseConsistency } from '../src/db/diagnostics';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  runMigrations,
} from '../src/db/migrations';
import { createSafecalRepository } from '../src/db/repository';
import { seedDatabaseIfNeeded } from '../src/db/seed';
import { aggregateDashboardSummary } from '../src/features/dashboard/dashboardData';
import { buildReminderPlan } from '../src/services/reminders';

function createDiskExecutor(filePath: string): SqliteExecutor {
  const raw = new DatabaseSync(filePath);
  let depth = 0;
  return {
    exec: (sql) => raw.exec(sql),
    run: (sql, params?: readonly SqlParam[]) => {
      const res = raw.prepare(sql).run(...(params ?? []));
      return { changes: Number(res.changes) };
    },
    getFirst: <T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) =>
      (raw.prepare(sql).get(...(params ?? [])) as T | undefined) ?? null,
    getAll: <T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) =>
      raw.prepare(sql).all(...(params ?? [])) as T[],
    transaction: <T,>(fn: () => T): T => {
      const root = depth === 0;
      const sp = `sp_${depth}`;
      depth += 1;
      try {
        raw.exec(root ? 'BEGIN IMMEDIATE;' : `SAVEPOINT ${sp};`);
        const res = fn();
        raw.exec(root ? 'COMMIT;' : `RELEASE SAVEPOINT ${sp};`);
        return res;
      } catch (e) {
        try {
          raw.exec(root ? 'ROLLBACK;' : `ROLLBACK TO SAVEPOINT ${sp}; RELEASE SAVEPOINT ${sp};`);
        } catch {
          // ignore
        }
        throw e;
      } finally {
        depth -= 1;
      }
    },
    close: () => raw.close(),
  };
}

describe('End-to-end offline QA workflow across all Safecal modules', () => {
  it('completes onboarding -> profile -> contacts -> calendar -> checklist -> incident -> notifications -> binder -> backup -> restore -> consistency audit', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-qa-e2e-'));
    const file = path.join(dir, 'qa.db');
    const now = Date.UTC(2026, 11, 29, 15, 0, 0);

    try {
      const db1 = createDiskExecutor(file);
      runMigrations(db1, SAFECAL_MIGRATIONS, now);
      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      // 1) Profile & localization preferences
      repo1.updateSettings({
        onboardingDone: true,
        displayName: 'Meera Krishnan',
        regionCode: 'IN',
        countryCode: 'IN',
        preferredLanguage: 'ta',
        preferredCategories: ['flood_rain', 'fire_safety'],
        preparednessGoal: 'comprehensive',
      });

      // 2) Household member + Emergency contact (no fake seed data)
      expect(repo1.listHouseholdMembers()).toHaveLength(0);
      expect(repo1.listEmergencyContacts()).toHaveLength(0);
      repo1.upsertHouseholdMember(
        {
          fullName: 'Karthik Krishnan',
          relationship: 'Spouse',
          phone: '+91 98400 12345',
          isDependent: false,
        },
        now,
      );
      repo1.upsertEmergencyContact(
        {
          fullName: 'Dr. Kavitha',
          phone: '+91 44 2811 2233',
          relationship: 'Doctor',
          category: 'medical',
          isFavorite: true,
        },
        now,
      );

      // 3) Calendar event + checklist + guidance bookmark
      repo1.upsertEvent({
        id: 'evt-qa-flood',
        circleId: 'personal',
        title: 'Inspect terrace storm drain',
        notes: 'Check before monsoon week',
        category: 'flood_rain',
        phase: 'prepare',
        priority: 'critical',
        startAtUtc: now + 86_400_000,
        endAtUtc: now + 88_200_000,
        timezoneIana: 'Asia/Kolkata',
        isAllDay: false,
        rrule: null,
        status: 'pending',
        completedAtUtc: null,
        sourceSupplyId: null,
        sourceIncidentId: null,
        reminderOffsetsMin: [1440, 60],
        checklist: [{ id: 'c1', text: 'Clear leaves from drain', done: false }],
        versionClock: 1,
        updatedAtUtc: now,
        deletedAtUtc: null,
      });
      const guidance = getGuidanceByPlaybookSlug('house-fire-evacuation');
      expect(guidance).toBeDefined();
      repo1.toggleGuidanceBookmark(guidance!.slug, now);

      const cl = repo1.listChecklists()[0]!;
      const task = repo1.addChecklistTask(
        {
          checklistId: cl.id,
          title: 'Verify spare phone power bank',
          priority: 'critical',
          dueOn: '2026-12-20', // intentionally overdue for dashboard alert check
        },
        now,
      );

      // 4) Start playbook incident linked to calendar event, complete step, resolve
      const pb = repo1.getPlaybookBySlug('house-fire-evacuation')!;
      const inc = repo1.createIncidentFromPlaybook({
        playbook: pb,
        mode: 'immediate',
        anchorTimeUtc: now,
        timezoneIana: 'Asia/Kolkata',
        sourceCalendarEventId: 'evt-qa-flood',
        notes: 'Drill run completed safely',
        nowUtc: now,
      });
      repo1.updateIncidentActionState(inc.actions[0]!.id, 'done', 'Cleared exit', now + 1000);
      repo1.transitionIncident(inc.incident.id, 'recovering', now + 2000);
      repo1.transitionIncident(inc.incident.id, 'resolved', now + 3000);

      // 5) Notification plan & dashboard aggregation
      const snap1 = repo1.loadSnapshot();
      const plan = buildReminderPlan({
        events: snap1.events,
        incidents: snap1.incidents,
        incidentActions: snap1.incidentActions,
        checklistTasks: snap1.checklistTasks,
        supplies: snap1.supplies,
        permissionStatus: 'granted',
        nowUtc: now,
      });
      expect(plan.status).toBe('ready');
      expect(plan.alarms.length).toBeGreaterThan(0);

      const dash = aggregateDashboardSummary({
        nowUtc: now,
        incidents: snap1.incidents,
        events: snap1.events,
        supplies: snap1.supplies,
        checklistTasks: snap1.checklistTasks,
        checklistTitlesById: new Map(snap1.checklists.map((c) => [c.id, c.title])),
        contactsCount: repo1.listEmergencyContacts().length,
        checklistsCount: snap1.checklists.length,
        scheduledAlarms: plan.alarms,
        preferredCategories: snap1.settings.preferredCategories,
      });
      expect(dash.alerts.some((a) => a.kind === 'overdue_task' && a.title.includes(task.title))).toBe(
        true,
      );

      // 6) Emergency Binder PDF HTML + .ics export (privacy default check)
      const binder = buildEmergencyBinderData({
        generatedAtUtc: now,
        user: {
          displayName: snap1.settings.displayName,
          email: snap1.settings.email,
          phone: snap1.settings.phone,
          householdType: snap1.settings.householdType,
          preferredLanguage: snap1.settings.preferredLanguage,
          preparednessGoal: snap1.settings.preparednessGoal,
          readinessScore: calculateReadinessScore({
            checksDueLast90d: 1,
            checksCompletedOnTime: 0,
            totalTrackedSupplies: snap1.supplies.length,
            nonExpiredSupplies: snap1.supplies.length,
            hasEmergencyContact: true,
            hasRallyPoint: true,
            hasUtilityShutoff: true,
          }).score,
        },
        region: resolveRegionConfig(snap1.settings.regionCode),
        householdMembers: snap1.householdMembers,
        contacts: repo1.listEmergencyContacts(),
        vaultEntries: snap1.vault,
        supplies: snap1.supplies,
        events: snap1.events,
        playbooks: snap1.playbooks,
        incidents: snap1.incidents,
        checklists: [],
      });
      expect(binder.medicalNotes).toHaveLength(0);
      expect(renderEmergencyBinderHtml(binder)).toContain('Meera Krishnan');

      const ics = exportCalendarToICS({
        calendarName: 'QA Export',
        events: snap1.events,
        generatedAtUtc: now,
        redactSensitiveTitles: false,
      });
      expect(ics).toContain('Inspect terrace storm drain');

      // 7) Full backup, wipe, restore, and consistency audit
      const backupJson = JSON.stringify(createSafecalBackup(repo1, LATEST_SCHEMA_VERSION, now));
      const validated = validateSafecalBackup(backupJson);
      expect(validated.ok).toBe(true);

      repo1.resetUserDataAndReseed(now + 4000);
      expect(repo1.listEmergencyContacts()).toHaveLength(0);

      if (validated.ok) {
        restoreSafecalBackup(db1, repo1, validated.payload, now + 5000);
      }

      db1.close();

      // Reopen DB (simulated app restart)
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 6000);
      const repo2 = createSafecalRepository(db2);
      const audit = auditDatabaseConsistency(db2, now + 6000);
      expect(audit.healthy).toBe(true);
      expect(repo2.getSettings().preferredLanguage).toBe('ta');
      expect(repo2.listEmergencyContacts()).toHaveLength(1);
      expect(repo2.listHouseholdMembers()).toHaveLength(1);
      expect(repo2.listRegionalResources('IN').length).toBeGreaterThanOrEqual(3);
      expect(repo2.listIncidents().some((i) => i.id === inc.incident.id && i.state === 'resolved')).toBe(
        true,
      );

      db2.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // ignore transient Windows lock
      }
    }
  });
});

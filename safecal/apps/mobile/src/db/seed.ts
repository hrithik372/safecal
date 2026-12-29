import {
  REGIONAL_RESOURCES,
  STARTER_CHECKLIST_TEMPLATES,
  STARTER_PLAYBOOKS,
} from '@safecal/core';
import type { SqliteExecutor } from './adapter';

export const DEFAULT_CIRCLE_ID = 'personal';
export const DEFAULT_SETTINGS_ID = 'singleton';

function getDeviceTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Idempotent initial database seeding.
 * Runs inside a single transaction so partial seeds can never happen.
 * - Always ensures `local_settings`, default `personal` circle, and all 8 starter
 *   playbooks + steps are persisted in SQLite.
 * - Seeds starter sample events/supplies/vault/notifications ONLY on a truly fresh
 *   household database (never overwrites or resurrects user-deleted data on restart).
 */
export function seedDatabaseIfNeeded(
  db: SqliteExecutor,
  options: { nowUtc?: number; timezoneIana?: string; seedStarterData?: boolean } = {},
): { seededPlaybooks: number; seededFreshUserData: boolean } {
  const now = options.nowUtc ?? Date.now();
  const tz = options.timezoneIana ?? getDeviceTz();
  const shouldSeedSamples = options.seedStarterData ?? true;
  const day = 86_400_000;

  return db.transaction(() => {
    // 1. Default singleton settings
    const existingSettings = db.getFirst<{ id: string }>(
      `SELECT id FROM local_settings WHERE id = ?`,
      [DEFAULT_SETTINGS_ID],
    );
    const isFreshInstall = existingSettings === null;

    if (isFreshInstall) {
      db.run(
        `INSERT INTO local_settings (
          id, theme_mode, incident_light_override, region_code, is_guest,
          biometric_vault_lock, onboarding_done, last_alarm_reconcile_utc,
          display_name, email, household_type, selected_hazards_json,
          notifications_enabled, wake_lock_enabled, digest_day_of_week,
          digest_hour_local, quiet_hours_start, quiet_hours_end,
          last_export_preview, updated_at_utc
        ) VALUES (?, 'system', 0, 'US', 1, 0, 0, NULL, ?, NULL, 'family', ?, 1, 1, 6, 10, NULL, NULL, NULL, ?)`,
        [
          DEFAULT_SETTINGS_ID,
          'Household Guest',
          JSON.stringify([
            'severe-storm-hurricane',
            'extended-power-outage',
            'house-fire-evacuation',
          ]),
          now,
        ],
      );
    }

    // 2. Default local personal circle
    db.run(
      `INSERT OR IGNORE INTO circles (id, name, type, region_code, created_at_utc, updated_at_utc, deleted_at_utc)
       VALUES (?, 'Household Safety Plan', 'personal', 'US', ?, ?, NULL)`,
      [DEFAULT_CIRCLE_ID, now, now],
    );

    // 3. Persist all 8 starter playbooks + steps (upsert only if missing slug+version)
    let seededPlaybooks = 0;
    for (const pb of STARTER_PLAYBOOKS) {
      const existingPb = db.getFirst<{ id: string }>(
        `SELECT id FROM playbooks WHERE slug = ? AND version = ?`,
        [pb.slug, pb.version],
      );
      if (existingPb) continue;

      const playbookId = `tpl:${pb.slug}:v${pb.version}`;
      db.run(
        `INSERT INTO playbooks (
          id, circle_id, slug, version, category, title, anchor_label,
          default_mode, disclaimer_level, review_date, is_system_template,
          updated_at_utc, deleted_at_utc
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, NULL)`,
        [
          playbookId,
          pb.slug,
          pb.version,
          pb.category,
          pb.title,
          pb.anchorLabel,
          pb.defaultMode,
          pb.disclaimerLevel,
          pb.reviewDate,
          now,
        ],
      );

      for (const step of pb.steps) {
        db.run(
          `INSERT INTO playbook_steps (
            id, playbook_id, sort_order, offset_minutes, phase, priority,
            role_tag, title, bullets_json, is_critical, escalation_after_min
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `${playbookId}:step:${step.order}`,
            playbookId,
            step.order,
            step.offsetMinutes,
            step.phase,
            step.priority,
            step.roleTag,
            step.title,
            JSON.stringify(step.bullets),
            step.isCritical ? 1 : 0,
            step.escalationAfterMin,
          ],
        );
      }
      seededPlaybooks += 1;
    }

    // 4. Seed helpful starter items only on first install
    let seededFreshUserData = false;
    if (isFreshInstall && shouldSeedSamples) {
      db.run(
        `INSERT INTO calendar_events (
          id, circle_id, title, notes, category, phase, priority, start_at_utc, end_at_utc,
          timezone_iana, is_all_day, rrule, status, completed_at_utc,
          source_supply_id, source_incident_id, reminder_offsets_json, checklist_json,
          version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NULL, ?, ?, 1, ?, NULL)`,
        [
          'evt-smoke',
          DEFAULT_CIRCLE_ID,
          'Test smoke & CO alarms',
          'Press test button on each floor and bedroom alarm.',
          'fire_safety',
          'prepare',
          'critical',
          now + day * 2,
          now + day * 2 + 1_800_000,
          tz,
          'FREQ=MONTHLY;INTERVAL=6',
          'pending',
          null,
          null,
          JSON.stringify([1440, 60]),
          JSON.stringify([
            { id: 'chk-smoke-1', text: 'Test hallway & bedroom alarms', done: false },
            { id: 'chk-smoke-2', text: 'Check backup battery expiration', done: false },
          ]),
          now,
        ],
      );
      db.run(
        `INSERT INTO calendar_events (
          id, circle_id, title, notes, category, phase, priority, start_at_utc, end_at_utc,
          timezone_iana, is_all_day, rrule, status, completed_at_utc,
          source_supply_id, source_incident_id, reminder_offsets_json, checklist_json,
          version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NULL, ?, ?, 1, ?, NULL)`,
        [
          'evt-water',
          DEFAULT_CIRCLE_ID,
          'Rotate stored drinking water',
          'Replace 6-month stored jugs in pantry closet.',
          'general',
          'expire',
          'high',
          now + day * 5,
          now + day * 5 + 1_800_000,
          tz,
          'FREQ=MONTHLY;INTERVAL=6',
          'pending',
          null,
          'sup-water',
          JSON.stringify([10080, 1440]),
          JSON.stringify([
            { id: 'chk-water-1', text: 'Check jug seals and clarity', done: false },
            { id: 'chk-water-2', text: 'Label refill date on containers', done: false },
          ]),
          now,
        ],
      );
      db.run(
        `INSERT INTO calendar_events (
          id, circle_id, title, notes, category, phase, priority, start_at_utc, end_at_utc,
          timezone_iana, is_all_day, rrule, status, completed_at_utc,
          source_supply_id, source_incident_id, reminder_offsets_json, checklist_json,
          version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, NULL, ?, ?, 1, ?, NULL)`,
        [
          'evt-rally',
          DEFAULT_CIRCLE_ID,
          'Review family evacuation rally point',
          'Walk both exits from bedrooms to mailbox corner.',
          'drills',
          'prepare',
          'high',
          now - day * 1,
          now - day * 1 + 1_200_000,
          tz,
          'FREQ=YEARLY',
          'done',
          now - day * 1 + 600_000,
          JSON.stringify([1440]),
          JSON.stringify([
            { id: 'chk-rally-1', text: 'Walk two exits from each bedroom', done: true },
          ]),
          now,
        ],
      );

      db.run(
        `INSERT INTO supply_items (
          id, circle_id, name, category, quantity, unit, expires_on,
          lead_time_days, location_note, renewal_event_id, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          'sup-water',
          DEFAULT_CIRCLE_ID,
          'Emergency Drinking Water (12 gal)',
          'Hydration',
          12,
          'gal',
          '2027-01-12',
          30,
          'Hallway pantry bottom shelf',
          'evt-water',
          now,
        ],
      );
      db.run(
        `INSERT INTO supply_items (
          id, circle_id, name, category, quantity, unit, expires_on,
          lead_time_days, location_note, renewal_event_id, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)`,
        [
          'sup-ext',
          DEFAULT_CIRCLE_ID,
          'ABC Fire Extinguisher',
          'Fire Safety',
          2,
          'unit',
          '2029-06-01',
          60,
          'Kitchen & garage door wall',
          now,
        ],
      );
      db.run(
        `INSERT INTO supply_items (
          id, circle_id, name, category, quantity, unit, expires_on,
          lead_time_days, location_note, renewal_event_id, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)`,
        [
          'sup-firstaid',
          DEFAULT_CIRCLE_ID,
          'Family First-Aid Kit',
          'Medical',
          1,
          'kit',
          '2027-08-20',
          30,
          'Upstairs linen closet',
          now,
        ],
      );

      const vaultSeeds = [
        {
          id: 'v-rally-1',
          kind: 'rally_point',
          title: 'Front Corner Streetlamp',
          subtitle: 'Primary Evacuation Rally Point',
          payload: {
            detail: 'Across driveway near oak tree — clear of fire truck access.',
          },
          isLocked: 0,
          sortOrder: 1,
        },
        {
          id: 'v-util-1',
          kind: 'utility',
          title: 'Main Water Shut-Off Valve',
          subtitle: 'Basement north wall',
          payload: {
            detail: 'Turn red lever clockwise 90° until perpendicular to pipe.',
          },
          isLocked: 0,
          sortOrder: 2,
        },
        {
          id: 'v-med-1',
          kind: 'medical',
          title: 'Household Allergy & Rx Summary',
          subtitle: 'Protected medical note',
          payload: {
            detail: 'Store exact allergies, dosages, and primary doctor number here.',
          },
          isLocked: 1,
          sortOrder: 3,
        },
      ];

      for (const v of vaultSeeds) {
        db.run(
          `INSERT INTO vault_entries (
            id, circle_id, kind, title, subtitle, payload_json,
            photo_local_uri, is_locked, sort_order, updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL)`,
          [
            v.id,
            DEFAULT_CIRCLE_ID,
            v.kind,
            v.title,
            v.subtitle,
            JSON.stringify(v.payload),
            v.isLocked,
            v.sortOrder,
            now,
          ],
        );
      }

      db.run(
        `INSERT INTO notifications (
          id, circle_id, title, body, category, created_at_utc, read, deep_link_uri, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
        [
          'n-1',
          DEFAULT_CIRCLE_ID,
          'Smoke & CO alarm check coming up',
          'Scheduled in 2 days. Takes about 5 minutes.',
          'digest',
          now - 3_600_000,
          'safecal://event/evt-smoke',
        ],
      );
      db.run(
        `INSERT INTO notifications (
          id, circle_id, title, body, category, created_at_utc, read, deep_link_uri, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
        [
          'n-2',
          DEFAULT_CIRCLE_ID,
          'Emergency drinking water nearing rotation',
          'Expires Jan 12, 2027 · Hallway pantry bottom shelf.',
          'expiring',
          now - 7_200_000,
          'safecal://event/evt-water',
        ],
      );

      seededFreshUserData = true;
    }

    // 5. Idempotently seed all 9 verified emergency action checklists if missing
    //    (never overwrites user edits or re-adds deleted tasks).
    const hasChecklistTable = db.getFirst<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'action_checklists'`,
    );
    if (hasChecklistTable) {
      for (const tpl of STARTER_CHECKLIST_TEMPLATES) {
        const existingChecklist = db.getFirst<{ id: string }>(
          `SELECT id FROM action_checklists WHERE circle_id = ? AND slug = ?`,
          [DEFAULT_CIRCLE_ID, tpl.slug],
        );
        if (existingChecklist) continue;

        const checklistId = `cl:${tpl.slug}`;
        db.run(
          `INSERT INTO action_checklists (
            id, circle_id, slug, category, title, description, phase,
            source_playbook_slug, source_guidance_slug, source_event_id,
            source_incident_id, source_reference, is_system_template,
            updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 1, ?, NULL)`,
          [
            checklistId,
            DEFAULT_CIRCLE_ID,
            tpl.slug,
            tpl.category,
            tpl.title,
            tpl.description,
            tpl.phase,
            tpl.linkedPlaybookSlug,
            tpl.linkedGuidanceSlug,
            tpl.sourceReference,
            now,
          ],
        );

        tpl.tasks.forEach((task, idx) => {
          db.run(
            `INSERT INTO checklist_tasks (
              id, checklist_id, title, notes, priority, phase, due_on,
              is_completed, completed_at_utc, sort_order, updated_at_utc, deleted_at_utc
            ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, ?, ?, NULL)`,
            [
              `${checklistId}:t:${idx + 1}`,
              checklistId,
              task.title,
              task.notes,
              task.priority,
              task.phase,
              idx + 1,
              now,
            ],
          );
        });
      }
    }

    // Cache verified regional emergency resources locally for offline access (v9)
    const hasResourcesTable = db.getFirst<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'regional_resources_cache'`,
    );
    if (hasResourcesTable) {
      const existingResCount = db.getFirst<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM regional_resources_cache`,
      );
      if (Number(existingResCount?.cnt ?? 0) === 0) {
        for (const res of REGIONAL_RESOURCES) {
          db.run(
            `INSERT OR IGNORE INTO regional_resources_cache (
              id, region_code, category, title, agency_name, phone,
              official_url, offline_summary, verified_at, status, cached_at_utc
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              res.id,
              res.regionCode,
              res.category,
              res.title,
              res.agencyName,
              res.phone,
              res.officialUrl,
              res.offlineSummary,
              res.verifiedAt,
              res.status,
              now,
            ],
          );
        }
      }
    }

    return { seededPlaybooks, seededFreshUserData };
  });
}

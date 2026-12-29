import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BINDER_INCLUDE_OPTIONS,
  buildEmergencyBinderData,
  escapeHtml,
  exportCalendarToICS,
  renderEmergencyBinderHtml,
  resolveRegionConfig,
  type BinderSourceInput,
} from '@safecal/core';

function makeSource(overrides: Partial<BinderSourceInput> = {}): BinderSourceInput {
  const now = Date.UTC(2026, 11, 29, 12, 0, 0);
  return {
    generatedAtUtc: now,
    user: {
      displayName: 'Maya <Patel>',
      email: 'maya@example.com',
      phone: '+1 555 010 2020',
      householdType: 'family',
      preferredLanguage: 'en',
      preparednessGoal: 'balanced',
      readinessScore: 72,
    },
    region: resolveRegionConfig('US'),
    householdMembers: [
      {
        id: 'hm-1',
        fullName: 'Arjun Patel',
        relationship: 'Child',
        phone: null,
        email: null,
        notes: 'Carries inhaler',
        isDependent: true,
        sortOrder: 1,
      },
    ],
    contacts: [
      {
        id: 'c-1',
        fullName: 'Dr. Rao',
        phone: '+1 555 019 9988',
        relationship: 'Physician',
        category: 'medical',
        isFavorite: true,
        priorityOrder: 1,
      },
    ],
    vaultEntries: [
      {
        id: 'v-rally',
        kind: 'rally_point',
        title: 'Oak Park Gate',
        subtitle: 'Primary Rally Point',
        detail: 'Meet near north benches',
        isLocked: false,
      },
      {
        id: 'v-med',
        kind: 'medical',
        title: 'Allergy Card',
        subtitle: 'Sensitive',
        detail: 'Penicillin allergy',
        isLocked: false,
      },
      {
        id: 'v-policy-locked',
        kind: 'policy',
        title: 'Home Insurance Policy',
        subtitle: 'Locked metadata',
        detail: 'Policy #99887766',
        isLocked: true,
      },
    ],
    supplies: [
      {
        id: 'sup-1',
        name: 'Drinking Water',
        category: 'Water',
        quantity: 12,
        unit: 'liters',
        expiresOn: '2027-08-01',
        leadTimeDays: 30,
        locationNote: 'Garage shelf',
      },
    ],
    events: [
      {
        id: 'evt-1',
        circleId: 'personal',
        title: 'Private medical refill check',
        notes: 'Check dosage & expiry',
        category: 'medical',
        phase: 'expire',
        priority: 'high',
        startAtUtc: now + 86_400_000,
        endAtUtc: now + 88_200_000,
        timezoneIana: 'UTC',
        isAllDay: false,
        rrule: null,
        status: 'pending',
        completedAtUtc: null,
        sourceSupplyId: null,
        sourceIncidentId: null,
        reminderOffsetsMin: [1440],
        checklist: [],
        versionClock: 1,
        updatedAtUtc: now,
        deletedAtUtc: null,
      },
    ],
    playbooks: [
      {
        slug: 'house-fire-evacuation',
        version: 1,
        category: 'home_safety',
        title: 'House Fire Evacuation',
        anchorLabel: 'Alarm triggered',
        defaultMode: 'immediate',
        reviewDate: '2026-12-01',
        disclaimerLevel: 'critical',
        steps: [
          {
            order: 1,
            offsetMinutes: 0,
            phase: 'respond',
            priority: 'critical',
            roleTag: 'any_adult',
            title: 'Evacuate immediately',
            bullets: ['Exit via stairs'],
            isCritical: true,
            escalationAfterMin: 5,
          },
        ],
      },
    ],
    incidents: [
      {
        id: 'inc-1',
        circleId: 'personal',
        sourcePlaybookId: null,
        playbookSlug: null,
        playbookVersion: null,
        title: 'Storm Check',
        category: 'severe_weather',
        severity: 'high',
        description: 'High winds',
        notes: 'Shutters closed',
        sourceCalendarEventId: null,
        state: 'resolved',
        anchorTimeUtc: now - 7_200_000,
        timezoneIana: 'UTC',
        startedAtUtc: now - 7_200_000,
        resolvedAtUtc: now - 3_600_000,
        versionClock: 1,
        updatedAtUtc: now - 3_600_000,
        deletedAtUtc: null,
      },
    ],
    checklists: [
      {
        id: 'cl-1',
        title: 'Fire Safety',
        phase: 'prepare',
        completedCount: 3,
        totalCount: 5,
        pendingCriticalTitles: ['Test hallway smoke alarm'],
      },
    ],
    ...overrides,
  };
}

describe('Emergency Binder builder & PDF HTML export', () => {
  it('excludes medical notes, document metadata, and locked Vault entries by default', () => {
    const binder = buildEmergencyBinderData(makeSource(), DEFAULT_BINDER_INCLUDE_OPTIONS);
    expect(binder.medicalNotes).toHaveLength(0);
    expect(binder.documentMetadata).toHaveLength(0);
    expect(binder.rallyPointsAndUtilities).toHaveLength(1);
    expect(binder.hasSensitiveData).toBe(true);
    expect(binder.sensitiveSectionsIncluded).toContain('Personal Emergency Contacts');
    expect(binder.sensitiveSectionsIncluded).not.toContain('Medical Notes');

    const html = renderEmergencyBinderHtml(binder);
    expect(html).not.toContain('Penicillin allergy');
    expect(html).not.toContain('Policy #99887766');
    // Verifies HTML escaping against injection
    expect(html).toContain('Maya &lt;Patel&gt;');
    expect(html).not.toContain('Maya <Patel>');
  });

  it('includes locked & medical entries only when explicitly opted in and warns clearly', () => {
    const binder = buildEmergencyBinderData(makeSource(), {
      medicalNotes: true,
      documentMetadata: true,
      includeLockedVaultItems: false,
    });
    expect(binder.medicalNotes).toHaveLength(1);
    expect(binder.documentMetadata).toHaveLength(0); // locked entry omitted
    expect(binder.omittedLockedCount).toBe(1);
    expect(binder.missingDataWarnings.some((w) => w.includes('locked Vault'))).toBe(true);

    const unlockedBinder = buildEmergencyBinderData(makeSource(), {
      medicalNotes: true,
      documentMetadata: true,
      includeLockedVaultItems: true,
    });
    expect(unlockedBinder.documentMetadata).toHaveLength(1);
    expect(unlockedBinder.sensitiveSectionsIncluded).toContain('Locked Vault Entries');
    const html = renderEmergencyBinderHtml(unlockedBinder);
    expect(html).toContain('Penicillin allergy');
    expect(html).toContain('Policy #99887766');
    expect(html).toContain('Privacy Notice');
  });

  it('handles empty/missing household data and unverified region honestly', () => {
    const binder = buildEmergencyBinderData(
      makeSource({
        region: resolveRegionConfig('ZZZ'),
        contacts: [],
        householdMembers: [],
        vaultEntries: [],
        supplies: [],
        events: [],
        incidents: [],
        checklists: [],
      }),
      { medicalNotes: true, documentMetadata: true },
    );
    expect(binder.officialDirectory?.verified).toBe(false);
    expect(binder.missingDataWarnings.length).toBeGreaterThanOrEqual(5);
    const html = renderEmergencyBinderHtml(binder);
    expect(html).toContain('Unverified');
    expect(html).toContain('No personal emergency contacts saved.');
  });

  it('redacts sensitive calendar event titles cleanly in both binder and .ics export', () => {
    const src = makeSource();
    const binder = buildEmergencyBinderData(src, { redactSensitiveCalendarTitles: true });
    expect(binder.upcomingEvents[0]?.title).toBe('Safecal EXPIRE Check');

    const ics = exportCalendarToICS({
      calendarName: 'Safecal Emergency Calendar',
      events: src.events,
      generatedAtUtc: src.generatedAtUtc,
      redactSensitiveTitles: true,
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:Safecal EXPIRE Check');
    expect(ics).not.toContain('Private medical refill check');
    expect(ics).not.toContain('Check dosage');
    expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  });
});

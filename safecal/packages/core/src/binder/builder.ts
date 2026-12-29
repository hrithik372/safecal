import type {
  CalendarEvent,
  HouseholdMember,
  Incident,
  PlaybookTemplate,
} from '../schemas/domain.js';
import type { EmergencyContact } from '../contacts/helpers.js';
import type { RegionConfig } from '../regions/registry.js';

export interface BinderVaultEntry {
  id: string;
  kind: 'contact' | 'rally_point' | 'utility' | 'medical' | 'policy';
  title: string;
  subtitle: string;
  detail: string;
  phone?: string;
  isLocked: boolean;
}

export interface BinderSupplyItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit?: string | null;
  expiresOn: string;
  leadTimeDays: number;
  locationNote: string;
}

export interface BinderChecklistSummary {
  id: string;
  title: string;
  phase: string;
  completedCount: number;
  totalCount: number;
  pendingCriticalTitles: string[];
}

export interface BinderIncludeOptions {
  householdProfile: boolean;
  householdMembers: boolean;
  emergencyContacts: boolean;
  officialDirectory: boolean;
  rallyPointsAndUtilities: boolean;
  medicalNotes: boolean;
  documentMetadata: boolean;
  emergencyPlansAndIncidents: boolean;
  suppliesInventory: boolean;
  checklistsSummary: boolean;
  calendarEvents: boolean;
  includeLockedVaultItems: boolean;
  redactSensitiveCalendarTitles: boolean;
}

export const DEFAULT_BINDER_INCLUDE_OPTIONS: BinderIncludeOptions = {
  householdProfile: true,
  householdMembers: true,
  emergencyContacts: true,
  officialDirectory: true,
  rallyPointsAndUtilities: true,
  medicalNotes: false, // opt-in for privacy
  documentMetadata: false, // opt-in for privacy
  emergencyPlansAndIncidents: true,
  suppliesInventory: true,
  checklistsSummary: true,
  calendarEvents: true,
  includeLockedVaultItems: false, // never exported silently
  redactSensitiveCalendarTitles: false,
};

export interface BinderSourceInput {
  generatedAtUtc: number;
  user: {
    displayName: string;
    email: string | null;
    phone: string | null;
    householdType: string;
    preferredLanguage: string;
    preparednessGoal: string;
    readinessScore: number;
  };
  region: RegionConfig;
  householdMembers: readonly HouseholdMember[];
  contacts: readonly EmergencyContact[];
  vaultEntries: readonly BinderVaultEntry[];
  supplies: readonly BinderSupplyItem[];
  events: readonly CalendarEvent[];
  playbooks: readonly PlaybookTemplate[];
  incidents: readonly Incident[];
  checklists: readonly BinderChecklistSummary[];
}

export interface EmergencyBinderData {
  generatedAtUtc: number;
  generatedAtIso: string;
  options: BinderIncludeOptions;
  sensitiveSectionsIncluded: string[];
  hasSensitiveData: boolean;
  missingDataWarnings: string[];
  householdProfile: BinderSourceInput['user'] | null;
  officialDirectory: {
    regionLabel: string;
    regionCode: string;
    verified: boolean;
    sourceName: string | null;
    sourceUrl: string | null;
    verificationNote: string;
    services: Array<{ label: string; number: string; notes?: string }>;
  } | null;
  householdMembers: HouseholdMember[];
  contacts: EmergencyContact[];
  rallyPointsAndUtilities: BinderVaultEntry[];
  medicalNotes: BinderVaultEntry[];
  documentMetadata: BinderVaultEntry[];
  omittedLockedCount: number;
  emergencyPlans: Array<{ title: string; stepCount: number; version: number }>;
  recentIncidents: Array<{
    title: string;
    state: string;
    category: string;
    severity: string;
    startedAtUtc: number | null;
    notes: string | null;
  }>;
  supplies: BinderSupplyItem[];
  checklists: BinderChecklistSummary[];
  upcomingEvents: Array<{
    title: string;
    phase: string;
    priority: string;
    startAtUtc: number;
    isAllDay: boolean;
  }>;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Assembles a privacy-aware, offline-ready Emergency Binder snapshot directly
 * from existing local Safecal records without duplicating storage.
 */
export function buildEmergencyBinderData(
  input: BinderSourceInput,
  options: Partial<BinderIncludeOptions> = {},
): EmergencyBinderData {
  const opts: BinderIncludeOptions = {
    ...DEFAULT_BINDER_INCLUDE_OPTIONS,
    ...options,
  };

  const sensitiveSectionsIncluded: string[] = [];
  const missingDataWarnings: string[] = [];

  // Vault filtering (never include locked items unless explicitly requested)
  let omittedLockedCount = 0;
  const allowEntry = (entry: BinderVaultEntry): boolean => {
    if (entry.isLocked && !opts.includeLockedVaultItems) {
      omittedLockedCount += 1;
      return false;
    }
    return true;
  };

  const rallyPointsAndUtilities = opts.rallyPointsAndUtilities
    ? input.vaultEntries.filter(
        (e) => (e.kind === 'rally_point' || e.kind === 'utility') && allowEntry(e),
      )
    : [];

  const medicalNotes = opts.medicalNotes
    ? input.vaultEntries.filter((e) => e.kind === 'medical' && allowEntry(e))
    : [];

  const documentMetadata = opts.documentMetadata
    ? input.vaultEntries.filter((e) => e.kind === 'policy' && allowEntry(e))
    : [];

  const householdMembers = opts.householdMembers ? [...input.householdMembers] : [];
  const contacts = opts.emergencyContacts ? [...input.contacts] : [];

  if (opts.medicalNotes && medicalNotes.length > 0) {
    sensitiveSectionsIncluded.push('Medical Notes');
  }
  if (opts.documentMetadata && documentMetadata.length > 0) {
    sensitiveSectionsIncluded.push('Important Document Metadata');
  }
  if (opts.householdMembers && householdMembers.length > 0) {
    sensitiveSectionsIncluded.push('Household Member Details');
  }
  if (opts.emergencyContacts && contacts.length > 0) {
    sensitiveSectionsIncluded.push('Personal Emergency Contacts');
  }
  if (opts.includeLockedVaultItems) {
    sensitiveSectionsIncluded.push('Locked Vault Entries');
  }

  // Graceful missing-information warnings
  if (opts.emergencyContacts && contacts.length === 0) {
    missingDataWarnings.push('No personal emergency contacts saved yet.');
  }
  if (opts.householdMembers && householdMembers.length === 0) {
    missingDataWarnings.push('No household members added in your profile yet.');
  }
  if (opts.rallyPointsAndUtilities && rallyPointsAndUtilities.length === 0) {
    missingDataWarnings.push('No rally points or utility shut-off instructions saved.');
  }
  if (opts.medicalNotes && medicalNotes.length === 0) {
    missingDataWarnings.push('No medical notes stored in your Vault.');
  }
  if (opts.documentMetadata && documentMetadata.length === 0) {
    missingDataWarnings.push('No policy/document metadata stored in your Vault.');
  }
  if (opts.officialDirectory && !input.region.verified) {
    missingDataWarnings.push(
      `Official emergency numbers for ${input.region.code} have not been verified.`,
    );
  }
  if (omittedLockedCount > 0) {
    missingDataWarnings.push(
      `${omittedLockedCount} locked Vault entry(ies) excluded for privacy.`,
    );
  }

  const upcomingEvents = opts.calendarEvents
    ? input.events
        .filter((e) => e.deletedAtUtc === null)
        .sort((a, b) => a.startAtUtc - b.startAtUtc)
        .slice(0, 20)
        .map((e) => ({
          title: opts.redactSensitiveCalendarTitles
            ? `Safecal ${e.phase.toUpperCase()} Check`
            : e.title,
          phase: e.phase,
          priority: e.priority,
          startAtUtc: e.startAtUtc,
          isAllDay: e.isAllDay,
        }))
    : [];

  const recentIncidents = opts.emergencyPlansAndIncidents
    ? [...input.incidents]
        .filter((i) => i.deletedAtUtc === null)
        .sort((a, b) => b.updatedAtUtc - a.updatedAtUtc)
        .slice(0, 10)
        .map((i) => ({
          title: i.title,
          state: i.state,
          category: i.category ?? 'general',
          severity: i.severity ?? 'high',
          startedAtUtc: i.startedAtUtc,
          notes: i.notes ?? null,
        }))
    : [];

  return {
    generatedAtUtc: input.generatedAtUtc,
    generatedAtIso: new Date(input.generatedAtUtc).toISOString(),
    options: opts,
    sensitiveSectionsIncluded,
    hasSensitiveData: sensitiveSectionsIncluded.length > 0,
    missingDataWarnings,
    householdProfile: opts.householdProfile ? input.user : null,
    officialDirectory: opts.officialDirectory
      ? {
          regionLabel: input.region.label,
          regionCode: input.region.code,
          verified: input.region.verified,
          sourceName: input.region.sourceName ?? null,
          sourceUrl: input.region.sourceUrl ?? null,
          verificationNote: input.region.verificationNote,
          services: input.region.services.map((s) => ({
            label: s.label,
            number: s.number,
            notes: s.description,
          })),
        }
      : null,
    householdMembers,
    contacts,
    rallyPointsAndUtilities,
    medicalNotes,
    documentMetadata,
    omittedLockedCount,
    emergencyPlans: opts.emergencyPlansAndIncidents
      ? input.playbooks.map((p) => ({
          title: p.title,
          stepCount: p.steps.length,
          version: p.version,
        }))
      : [],
    recentIncidents,
    supplies: opts.suppliesInventory ? [...input.supplies] : [],
    checklists: opts.checklistsSummary ? [...input.checklists] : [],
    upcomingEvents,
  };
}

function formatDateShort(utcMs: number | null): string {
  if (!utcMs) return '—';
  return new Date(utcMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

/**
 * Generates clean, print-ready HTML suitable for `expo-print` PDF export.
 * All user-supplied values are strictly HTML-escaped.
 */
export function renderEmergencyBinderHtml(binder: EmergencyBinderData): string {
  const parts: string[] = [];
  parts.push(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Safecal Emergency Binder</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0F172A; margin: 24px; line-height: 1.45; font-size: 12px; }
  header { border-bottom: 3px solid #0F766E; padding-bottom: 12px; margin-bottom: 18px; }
  h1 { margin: 0 0 4px 0; font-size: 22px; color: #0F172A; }
  h2 { font-size: 14px; color: #0F766E; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; margin: 18px 0 8px 0; text-transform: uppercase; letter-spacing: 0.4px; }
  .meta { color: #475569; font-size: 11px; }
  .notice { background: #FEF3C7; border-left: 4px solid #D97706; padding: 8px 12px; margin: 10px 0; font-size: 11px; }
  .card { border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px 10px; margin-bottom: 8px; page-break-inside: avoid; }
  .card strong { color: #0F172A; }
  .tag { display: inline-block; background: #E2E8F0; color: #334155; font-size: 10px; padding: 1px 6px; border-radius: 4px; margin-left: 6px; }
  .tag-official { background: #CCFBF1; color: #0F766E; }
  .tag-sensitive { background: #FEE2E2; color: #B91C1C; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
  th, td { border: 1px solid #CBD5E1; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #F1F5F9; font-weight: 600; }
  .empty { color: #64748B; font-style: italic; }
  footer { margin-top: 24px; border-top: 1px solid #CBD5E1; padding-top: 8px; font-size: 10px; color: #64748B; }
</style>
</head>
<body>
<header>
  <h1>Safecal Household Emergency Binder</h1>
  <div class="meta">Generated offline on ${escapeHtml(binder.generatedAtIso.slice(0, 19).replace('T', ' '))} UTC</div>
  <div class="meta">Contains user-entered household records. Always follow instructions from local emergency authorities during an active emergency.</div>
</header>`);

  if (binder.hasSensitiveData) {
    parts.push(
      `<div class="notice"><strong>Privacy Notice:</strong> This document includes sensitive information: ${escapeHtml(binder.sensitiveSectionsIncluded.join(', '))}. Store and share carefully.</div>`,
    );
  }

  if (binder.householdProfile) {
    const p = binder.householdProfile;
    parts.push(`<h2>Household Profile <span class="tag">User-Entered</span></h2>
<div class="card">
  <div><strong>Name:</strong> ${escapeHtml(p.displayName)}</div>
  <div><strong>Household Type:</strong> ${escapeHtml(p.householdType)} &nbsp;|&nbsp; <strong>Goal:</strong> ${escapeHtml(p.preparednessGoal)} &nbsp;|&nbsp; <strong>Language:</strong> ${escapeHtml(p.preferredLanguage.toUpperCase())}</div>
  <div><strong>Readiness Score:</strong> ${p.readinessScore}%</div>
  ${p.phone ? `<div><strong>Phone:</strong> ${escapeHtml(p.phone)}</div>` : ''}
  ${p.email ? `<div><strong>Email:</strong> ${escapeHtml(p.email)}</div>` : ''}
</div>`);
  }

  if (binder.officialDirectory) {
    const dir = binder.officialDirectory;
    parts.push(
      `<h2>Official Emergency Services (${escapeHtml(dir.regionCode)}) <span class="tag tag-official">${dir.verified ? 'Verified Source' : 'Unverified'}</span></h2>`,
    );
    if (dir.verified && dir.services.length > 0) {
      parts.push(`<table><thead><tr><th>Service</th><th>Number</th><th>Notes</th></tr></thead><tbody>`);
      for (const s of dir.services) {
        parts.push(
          `<tr><td><strong>${escapeHtml(s.label)}</strong></td><td>${escapeHtml(s.number)}</td><td>${escapeHtml(s.notes ?? '')}</td></tr>`,
        );
      }
      parts.push(
        `</tbody></table><div class="meta">Source: ${escapeHtml(dir.sourceName ?? 'Regional registry')} ${dir.sourceUrl ? `(${escapeHtml(dir.sourceUrl)})` : ''}</div>`,
      );
    } else {
      parts.push(`<div class="notice">${escapeHtml(dir.verificationNote)}</div>`);
    }
  }

  if (binder.options.emergencyContacts) {
    parts.push(`<h2>Personal Emergency Contacts <span class="tag">User-Entered</span></h2>`);
    if (binder.contacts.length === 0) {
      parts.push(`<p class="empty">No personal emergency contacts saved.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Name</th><th>Relationship</th><th>Phone</th><th>Category / Notes</th></tr></thead><tbody>`);
      for (const c of binder.contacts) {
        parts.push(
          `<tr><td><strong>${escapeHtml(c.fullName)}</strong>${c.isFavorite ? ' ★' : ''}</td><td>${escapeHtml(c.relationship)}</td><td>${escapeHtml(c.phone)}</td><td>${escapeHtml(c.category)}${c.notes ? ` — ${escapeHtml(c.notes)}` : ''}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  if (binder.options.householdMembers) {
    parts.push(`<h2>Household Members <span class="tag">User-Entered</span></h2>`);
    if (binder.householdMembers.length === 0) {
      parts.push(`<p class="empty">No household members listed.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Name</th><th>Relationship</th><th>Contact</th><th>Notes</th></tr></thead><tbody>`);
      for (const m of binder.householdMembers) {
        const contactStr = [m.phone, m.email].filter(Boolean).join(' · ') || '—';
        parts.push(
          `<tr><td><strong>${escapeHtml(m.fullName)}</strong>${m.isDependent ? ' (Dependent)' : ''}</td><td>${escapeHtml(m.relationship)}</td><td>${escapeHtml(contactStr)}</td><td>${escapeHtml(m.notes ?? '—')}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  if (binder.options.rallyPointsAndUtilities) {
    parts.push(`<h2>Rally Points &amp; Utility Shut-Offs <span class="tag">User-Entered</span></h2>`);
    if (binder.rallyPointsAndUtilities.length === 0) {
      parts.push(`<p class="empty">No rally points or utility shut-offs saved.</p>`);
    } else {
      for (const entry of binder.rallyPointsAndUtilities) {
        parts.push(
          `<div class="card"><strong>${escapeHtml(entry.title)}</strong> <span class="tag">${escapeHtml(entry.kind.replace('_', ' '))}</span><div class="meta">${escapeHtml(entry.subtitle)}</div><div>${escapeHtml(entry.detail)}</div>${entry.phone ? `<div>Phone: ${escapeHtml(entry.phone)}</div>` : ''}</div>`,
        );
      }
    }
  }

  if (binder.options.medicalNotes) {
    parts.push(`<h2>Medical Notes <span class="tag tag-sensitive">Sensitive · User-Entered</span></h2>`);
    if (binder.medicalNotes.length === 0) {
      parts.push(`<p class="empty">No medical notes included.</p>`);
    } else {
      for (const entry of binder.medicalNotes) {
        parts.push(
          `<div class="card"><strong>${escapeHtml(entry.title)}</strong><div class="meta">${escapeHtml(entry.subtitle)}</div><div>${escapeHtml(entry.detail)}</div></div>`,
        );
      }
    }
  }

  if (binder.options.documentMetadata) {
    parts.push(`<h2>Important Document &amp; Policy Metadata <span class="tag tag-sensitive">Sensitive · User-Entered</span></h2>`);
    if (binder.documentMetadata.length === 0) {
      parts.push(`<p class="empty">No document or policy metadata included.</p>`);
    } else {
      for (const entry of binder.documentMetadata) {
        parts.push(
          `<div class="card"><strong>${escapeHtml(entry.title)}</strong><div class="meta">${escapeHtml(entry.subtitle)}</div><div>${escapeHtml(entry.detail)}</div></div>`,
        );
      }
    }
  }

  if (binder.options.emergencyPlansAndIncidents) {
    parts.push(`<h2>Offline Emergency Plans &amp; Incident Summary</h2>`);
    if (binder.emergencyPlans.length > 0) {
      parts.push(`<div class="card"><strong>Bundled Playbooks (${binder.emergencyPlans.length}):</strong> ${escapeHtml(binder.emergencyPlans.map((p) => `${p.title} (${p.stepCount} steps)`).join(' · '))}</div>`);
    }
    if (binder.recentIncidents.length === 0) {
      parts.push(`<p class="empty">No recorded incidents.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Incident</th><th>Status</th><th>Severity</th><th>Started</th><th>Notes</th></tr></thead><tbody>`);
      for (const inc of binder.recentIncidents) {
        parts.push(
          `<tr><td><strong>${escapeHtml(inc.title)}</strong></td><td>${escapeHtml(inc.state.toUpperCase())}</td><td>${escapeHtml(inc.severity)}</td><td>${escapeHtml(formatDateShort(inc.startedAtUtc))}</td><td>${escapeHtml(inc.notes ?? '—')}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  if (binder.options.checklistsSummary) {
    parts.push(`<h2>Action Checklists Summary</h2>`);
    if (binder.checklists.length === 0) {
      parts.push(`<p class="empty">No checklists recorded.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Checklist</th><th>Phase</th><th>Progress</th><th>Urgent Pending</th></tr></thead><tbody>`);
      for (const c of binder.checklists) {
        parts.push(
          `<tr><td><strong>${escapeHtml(c.title)}</strong></td><td>${escapeHtml(c.phase)}</td><td>${c.completedCount}/${c.totalCount}</td><td>${escapeHtml(c.pendingCriticalTitles.slice(0, 3).join('; ') || 'None')}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  if (binder.options.suppliesInventory) {
    parts.push(`<h2>Emergency Supplies Inventory</h2>`);
    if (binder.supplies.length === 0) {
      parts.push(`<p class="empty">No supplies tracked.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Item</th><th>Qty</th><th>Expires</th><th>Location</th></tr></thead><tbody>`);
      for (const s of binder.supplies) {
        parts.push(
          `<tr><td><strong>${escapeHtml(s.name)}</strong> (${escapeHtml(s.category)})</td><td>${s.quantity}${s.unit ? ` ${escapeHtml(s.unit)}` : ''}</td><td>${escapeHtml(s.expiresOn)}</td><td>${escapeHtml(s.locationNote)}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  if (binder.options.calendarEvents) {
    parts.push(`<h2>Emergency Calendar Events</h2>`);
    if (binder.upcomingEvents.length === 0) {
      parts.push(`<p class="empty">No scheduled events.</p>`);
    } else {
      parts.push(`<table><thead><tr><th>Event</th><th>Phase</th><th>Priority</th><th>Date (UTC)</th></tr></thead><tbody>`);
      for (const e of binder.upcomingEvents) {
        parts.push(
          `<tr><td><strong>${escapeHtml(e.title)}</strong></td><td>${escapeHtml(e.phase)}</td><td>${escapeHtml(e.priority)}</td><td>${escapeHtml(formatDateShort(e.startAtUtc))}</td></tr>`,
        );
      }
      parts.push(`</tbody></table>`);
    }
  }

  parts.push(`<footer>Generated offline by Safecal. Verify critical emergency instructions and phone numbers against your local government emergency authority.</footer>
</body>
</html>`);

  return parts.join('\n');
}

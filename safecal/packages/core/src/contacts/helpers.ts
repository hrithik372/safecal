import { z } from 'zod';

export const ContactCategorySchema = z.enum([
  'family',
  'friends',
  'medical',
  'neighbours',
  'workplace',
  'emergency_services',
  'other',
]);
export type ContactCategory = z.infer<typeof ContactCategorySchema>;

export interface ContactCategoryMeta {
  id: ContactCategory;
  label: string;
  shortLabel: string;
}

export const CONTACT_CATEGORIES: readonly ContactCategoryMeta[] = [
  { id: 'family', label: 'Family', shortLabel: 'Family' },
  { id: 'friends', label: 'Friends', shortLabel: 'Friends' },
  { id: 'medical', label: 'Medical Professionals', shortLabel: 'Medical' },
  { id: 'neighbours', label: 'Neighbours', shortLabel: 'Neighbours' },
  { id: 'workplace', label: 'Workplace Contacts', shortLabel: 'Workplace' },
  { id: 'emergency_services', label: 'Emergency Services', shortLabel: 'Services' },
  { id: 'other', label: 'Other Important Contacts', shortLabel: 'Other' },
] as const;

export function getContactCategoryLabel(category: ContactCategory): string {
  return CONTACT_CATEGORIES.find((c) => c.id === category)?.label ?? 'Other';
}

/**
 * Normalizes a phone string to a comparable digit sequence (retaining leading + if present).
 */
export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

export function extractPhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

/**
 * Validates phone numbers safely:
 * - Allows short dispatch numbers (3–15 digits) for `emergency_services` category.
 * - Requires 6–15 digits for personal/medical/workplace contacts.
 * - Rejects alphabetic characters (beyond formatting punctuation) or empty input.
 */
export function isValidPhoneNumber(raw: string, category: ContactCategory = 'other'): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (!/^[+\d\s().-]+$/.test(trimmed)) return false;
  const digits = extractPhoneDigits(trimmed);
  const minDigits = category === 'emergency_services' ? 3 : 6;
  return digits.length >= minDigits && digits.length <= 15;
}

export function hasDuplicateContactPhone(
  existingPhones: readonly string[],
  candidatePhone: string,
): boolean {
  const candidateDigits = extractPhoneDigits(candidatePhone);
  if (!candidateDigits) return false;
  return existingPhones.some((p) => extractPhoneDigits(p) === candidateDigits);
}

export interface EmergencyContact {
  id: string;
  fullName: string;
  phone: string;
  relationship: string;
  category: ContactCategory;
  email?: string;
  notes?: string;
  isFavorite: boolean;
  priorityOrder: number;
}

export function filterAndSortContacts(
  contacts: readonly EmergencyContact[],
  opts: {
    query?: string;
    category?: ContactCategory | 'all';
    favoritesOnly?: boolean;
  } = {},
): EmergencyContact[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const category = opts.category ?? 'all';
  const favoritesOnly = opts.favoritesOnly ?? false;

  return contacts
    .filter((c) => {
      if (favoritesOnly && !c.isFavorite) return false;
      if (category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.relationship.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.notes ?? '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      if (a.priorityOrder !== b.priorityOrder) return a.priorityOrder - b.priorityOrder;
      return a.fullName.localeCompare(b.fullName);
    });
}

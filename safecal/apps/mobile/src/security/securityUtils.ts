/**
 * Pure security & privacy utilities for Safecal.
 * Zero React Native / Expo imports so they remain directly unit-testable.
 */

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
export const EXPORT_FILE_PREFIX = 'safecal-';

/**
 * Strictly sanitizes generated export filenames to prevent path traversal,
 * hidden dotfiles, unexpected extensions, and excessively long names.
 */
export function sanitizeExportFileName(
  rawName: string | undefined,
  fallbackBase: string,
  requiredExtension: '.pdf' | '.ics' | '.json',
): string {
  const input = (rawName ?? '').trim();
  const baseOnly = input.split(/[\\/]/).pop() ?? '';
  const withoutDots = baseOnly.replace(/\.+/g, (m) => (m.length > 1 ? '_' : '.'));
  let cleaned = withoutDots.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^[._-]+/, '');

  if (!cleaned) {
    cleaned = fallbackBase;
  }

  const lowerExt = requiredExtension.toLowerCase();
  if (cleaned.toLowerCase().endsWith(lowerExt)) {
    cleaned = cleaned.slice(0, -lowerExt.length);
  }
  cleaned = cleaned.replace(/[._-]+$/, '').slice(0, 64) || fallbackBase;

  if (!cleaned.toLowerCase().startsWith(EXPORT_FILE_PREFIX)) {
    cleaned = `${EXPORT_FILE_PREFIX}${cleaned}`.slice(0, 64);
  }

  return `${cleaned}${lowerExt}`;
}

/**
 * Allows only valid HTTPS external URLs before handing off to the OS browser.
 */
export function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Rejects JSON object trees containing prototype-pollution keys.
 */
export function containsDangerousJsonKeys(value: unknown, depth = 0): boolean {
  if (depth > 20 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsDangerousJsonKeys(item, depth + 1));
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (containsDangerousJsonKeys(obj[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Redacts phone numbers and email addresses before any diagnostic logging.
 */
export function redactSensitiveText(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/(?:\+?\d[\d\s\-()]{5,}\d)/g, '[redacted-phone]');
}

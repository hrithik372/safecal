import { describe, expect, it } from 'vitest';
import {
  MAX_BACKUP_BYTES,
  containsDangerousJsonKeys,
  isSafeExternalHttpsUrl,
  redactSensitiveText,
  sanitizeExportFileName,
} from '../src/security/securityUtils';
import { validateSafecalBackup } from '../src/db/backup';

describe('Security & privacy hardening utilities', () => {
  it('sanitizes export filenames against path traversal, hidden dotfiles, and wrong extensions', () => {
    expect(sanitizeExportFileName('../../etc/passwd', 'binder', '.pdf')).toBe(
      'safecal-passwd.pdf',
    );
    expect(sanitizeExportFileName('.hidden.json', 'local-backup', '.json')).toBe(
      'safecal-hidden.json',
    );
    expect(sanitizeExportFileName('my calendar!!.ics', 'emergency-calendar', '.ics')).toBe(
      'safecal-my_calendar.ics',
    );
    expect(sanitizeExportFileName('', 'local-backup', '.json')).toBe(
      'safecal-local-backup.json',
    );
  });

  it('allows only HTTPS external URLs with a valid hostname', () => {
    expect(isSafeExternalHttpsUrl('https://www.ready.gov/')).toBe(true);
    expect(isSafeExternalHttpsUrl('https://112.gov.in')).toBe(true);
    expect(isSafeExternalHttpsUrl('http://www.ready.gov/')).toBe(false);
    expect(isSafeExternalHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalHttpsUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeExternalHttpsUrl('not-a-url')).toBe(false);
  });

  it('detects prototype-pollution keys and rejects oversized or poisoned backup payloads', () => {
    const poisoned = JSON.parse('{"format":"safecal-local-backup","version":1,"__proto__":{"polluted":true}}');
    expect(containsDangerousJsonKeys(poisoned)).toBe(true);
    expect(containsDangerousJsonKeys({ nested: { constructor: {} } })).toBe(true);
    expect(containsDangerousJsonKeys({ safe: [{ id: '1', name: 'water' }] })).toBe(false);

    const poisonedCheck = validateSafecalBackup(
      '{"format":"safecal-local-backup","version":1,"data":{"__proto__":{"x":1}}}',
    );
    expect(poisonedCheck.ok).toBe(false);
    if (!poisonedCheck.ok) {
      expect(poisonedCheck.error).toContain('prototype');
    }

    const oversized = 'x'.repeat(MAX_BACKUP_BYTES + 10);
    const sizeCheck = validateSafecalBackup(oversized);
    expect(sizeCheck.ok).toBe(false);
    if (!sizeCheck.ok) {
      expect(sizeCheck.error).toContain('safety limit');
    }
  });

  it('redacts emails and phone numbers from diagnostic text safely', () => {
    const raw = 'Failed to update contact priya@example.com at +91 98201 11223.';
    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('priya@example.com');
    expect(redacted).not.toContain('98201');
    expect(redacted).toContain('[redacted-email]');
    expect(redacted).toContain('[redacted-phone]');
  });
});

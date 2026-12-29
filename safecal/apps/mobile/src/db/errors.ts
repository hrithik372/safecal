import type { SafecalErrorCode } from '@safecal/core';

export type DatabaseErrorDetailCode =
  | SafecalErrorCode
  | 'DB_INIT_FAILED'
  | 'DB_CORRUPTED'
  | 'DB_VALIDATION_FAILED'
  | 'DB_TX_FAILED'
  | 'DB_BUSY'
  | 'DB_NOT_FOUND';

/**
 * Structured database error that maps safely to user-facing messages
 * without ever exposing encryption keys, SQLCipher passphrases, or Vault PII.
 */
export class DatabaseError extends Error {
  public readonly code: DatabaseErrorDetailCode;
  public readonly coreCode: SafecalErrorCode;
  public readonly recoverable: boolean;
  public readonly cause?: unknown;

  constructor(params: {
    code: DatabaseErrorDetailCode;
    message: string;
    coreCode?: SafecalErrorCode;
    recoverable?: boolean;
    cause?: unknown;
  }) {
    super(params.message);
    this.name = 'DatabaseError';
    this.code = params.code;
    this.coreCode =
      params.coreCode ??
      (params.code === 'DB_KEY_UNAVAILABLE'
        ? 'DB_KEY_UNAVAILABLE'
        : 'DB_MIGRATION_FAILED');
    this.recoverable = params.recoverable ?? false;
    this.cause = params.cause;
  }
}

export function isCorruptionError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('sqlite_notadb') ||
    lower.includes('sqlite_corrupt') ||
    lower.includes('file is not a database') ||
    lower.includes('file is encrypted') ||
    lower.includes('database disk image is malformed') ||
    lower.includes('hmac check failed')
  );
}

export function isTransientBusyError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('sqlite_busy') ||
    lower.includes('sqlite_locked') ||
    lower.includes('database is locked') ||
    lower.includes('database table is locked')
  );
}

export function toSafeDatabaseErrorMessage(error: unknown): string {
  if (error instanceof DatabaseError) {
    switch (error.code) {
      case 'DB_KEY_UNAVAILABLE':
        return 'Your device security keychain could not unlock the encrypted Safecal database. Restart the device and try again.';
      case 'DB_CORRUPTED':
        return 'Your local Safecal database appears damaged or could not be decrypted with the current device key.';
      case 'DB_MIGRATION_FAILED':
        return 'Updating the local Safecal database failed. Your previous data was left untouched.';
      case 'DB_BUSY':
        return 'Local storage is temporarily busy. Please wait a moment and try again.';
      case 'DB_VALIDATION_FAILED':
        return error.message;
      case 'DB_NOT_FOUND':
        return error.message;
      default:
        return 'Safecal could not open local storage right now. Please try again.';
    }
  }
  if (isTransientBusyError(error)) {
    return 'Local storage is temporarily busy. Please wait a moment and try again.';
  }
  if (isCorruptionError(error)) {
    return 'Your local Safecal database appears damaged or could not be decrypted with the current device key.';
  }
  return 'An unexpected local database error occurred. Your data was not silently overwritten.';
}

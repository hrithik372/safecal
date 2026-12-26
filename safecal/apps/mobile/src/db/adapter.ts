/**
 * Minimal portable SQLite execution interface shared by:
 * - Production Expo/React Native (`op-sqlite` + SQLCipher)
 * - Automated Vitest tests (`node:sqlite` DatabaseSync)
 *
 * Keeps repository and migration logic 100% identical across device and test runs.
 */

export type SqlParam = string | number | bigint | Uint8Array | null;

export interface SqlRunResult {
  changes: number;
  lastInsertRowid?: number;
}

export interface SqliteExecutor {
  exec(sql: string): void;
  run(sql: string, params?: readonly SqlParam[]): SqlRunResult;
  getFirst<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[],
  ): T | null;
  getAll<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[],
  ): T[];
  transaction<T>(fn: () => T): T;
  close(): void;
}

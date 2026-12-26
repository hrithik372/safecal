import { open, isSQLCipher, type DB, type Scalar } from '@op-engineering/op-sqlite';
import { drizzle, type OPSQLiteDatabase } from 'drizzle-orm/op-sqlite';
import type { SqlParam, SqliteExecutor } from './adapter';
import { DatabaseError, isCorruptionError } from './errors';
import { deleteDatabaseKey, getOrCreateDatabaseKey } from './keyManager';
import { LATEST_SCHEMA_VERSION, runMigrations } from './migrations';
import { createSafecalRepository, type SafecalRepository } from './repository';
import { drizzleSchema } from './schema';
import { seedDatabaseIfNeeded } from './seed';

export const SAFECAL_DB_NAME = 'safecal.db';

function toOpSqliteParams(params?: readonly SqlParam[]): Scalar[] | undefined {
  if (!params || params.length === 0) return undefined;
  return params.map((p) => (typeof p === 'bigint' ? Number(p) : p));
}

function createOpSqliteExecutor(db: DB): SqliteExecutor {
  let txDepth = 0;

  return {
    exec(sql: string) {
      db.executeSync(sql);
    },
    run(sql: string, params?: readonly SqlParam[]) {
      const res = db.executeSync(sql, toOpSqliteParams(params));
      return {
        changes: res.rowsAffected ?? 0,
        lastInsertRowid: res.insertId,
      };
    },
    getFirst<T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) {
      const res = db.executeSync(sql, toOpSqliteParams(params));
      const first = res.rows[0];
      return (first as T | undefined) ?? null;
    },
    getAll<T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) {
      const res = db.executeSync(sql, toOpSqliteParams(params));
      return res.rows as T[];
    },
    transaction<T>(fn: () => T): T {
      const isRoot = txDepth === 0;
      const savepoint = `sp_${txDepth}`;
      txDepth += 1;
      try {
        db.executeSync(isRoot ? 'BEGIN IMMEDIATE;' : `SAVEPOINT ${savepoint};`);
        const result = fn();
        db.executeSync(isRoot ? 'COMMIT;' : `RELEASE SAVEPOINT ${savepoint};`);
        return result;
      } catch (error) {
        try {
          db.executeSync(
            isRoot
              ? 'ROLLBACK;'
              : `ROLLBACK TO SAVEPOINT ${savepoint}; RELEASE SAVEPOINT ${savepoint};`,
          );
        } catch {
          // Ignore rollback secondary errors so original cause surfaces.
        }
        throw error;
      } finally {
        txDepth -= 1;
      }
    },
    close() {
      db.close();
    },
  };
}

export interface SafecalDatabaseHandle {
  rawDb: DB;
  executor: SqliteExecutor;
  drizzleDb: OPSQLiteDatabase<typeof drizzleSchema>;
  repository: SafecalRepository;
  isEncrypted: boolean;
  schemaVersion: number;
}

let activeHandle: SafecalDatabaseHandle | null = null;
let initPromise: Promise<SafecalDatabaseHandle> | null = null;

function openEncryptedConnection(encryptionKey: string): {
  rawDb: DB;
  executor: SqliteExecutor;
  sqlCipherActive: boolean;
} {
  let rawDb: DB | null = null;
  try {
    const sqlCipherActive = (() => {
      try {
        return isSQLCipher();
      } catch {
        return false;
      }
    })();

    rawDb = open({
      name: SAFECAL_DB_NAME,
      ...(sqlCipherActive ? { encryptionKey } : {}),
    });

    const executor = createOpSqliteExecutor(rawDb);

    // Probe immediately to detect wrong key / corrupted header (SQLITE_NOTADB).
    executor.getFirst('SELECT count(*) AS cnt FROM sqlite_master;');
    executor.exec('PRAGMA foreign_keys = ON;');
    try {
      executor.exec('PRAGMA journal_mode = WAL;');
    } catch {
      // WAL mode may not be available in all embedded/web backends.
    }

    return { rawDb, executor, sqlCipherActive };
  } catch (error) {
    try {
      rawDb?.close();
    } catch {
      // ignore close failure
    }
    if (isCorruptionError(error)) {
      throw new DatabaseError({
        code: 'DB_CORRUPTED',
        coreCode: 'DB_KEY_UNAVAILABLE',
        recoverable: true,
        message: 'Local database could not be decrypted or is corrupted.',
        cause: error,
      });
    }
    throw new DatabaseError({
      code: 'DB_INIT_FAILED',
      coreCode: 'DB_MIGRATION_FAILED',
      recoverable: true,
      message: 'Failed to open local database.',
      cause: error,
    });
  }
}

/**
 * Initializes the singleton encrypted SQLCipher database, runs atomic migrations,
 * seeds starter data on first launch, and returns a typed Drizzle + Repository handle.
 */
export async function initializeSafecalDatabase(): Promise<SafecalDatabaseHandle> {
  if (activeHandle) return activeHandle;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const { keyHex } = await getOrCreateDatabaseKey();
    const { rawDb, executor, sqlCipherActive } = openEncryptedConnection(keyHex);

    try {
      const migrationResult = runMigrations(executor);
      seedDatabaseIfNeeded(executor);

      // drizzle-orm@0.45.x types `OPSQLiteConnection` from an earlier op-sqlite
      // major version; v15 `DB` is runtime-compatible for query execution.
      const drizzleDb = drizzle(
        rawDb as unknown as Parameters<typeof drizzle>[0],
        { schema: drizzleSchema },
      ) as OPSQLiteDatabase<typeof drizzleSchema>;

      const repository = createSafecalRepository(executor);
      const handle: SafecalDatabaseHandle = {
        rawDb,
        executor,
        drizzleDb,
        repository,
        isEncrypted: sqlCipherActive,
        schemaVersion: migrationResult.currentVersion || LATEST_SCHEMA_VERSION,
      };
      activeHandle = handle;
      return handle;
    } catch (error) {
      try {
        executor.close();
      } catch {
        // ignore close failure
      }
      throw error;
    }
  })().finally(() => {
    initPromise = null;
  });

  return initPromise;
}

export function getActiveDatabaseHandle(): SafecalDatabaseHandle | null {
  return activeHandle;
}

/**
 * Explicit user-triggered recovery reset ONLY for corrupted/undecryptable databases
 * or confirmed full local data wipes. Deletes the broken DB file, rotates the key,
 * and initializes a clean encrypted database.
 */
export async function resetCorruptedLocalDatabase(): Promise<SafecalDatabaseHandle> {
  if (activeHandle) {
    try {
      activeHandle.rawDb.close();
    } catch {
      // ignore
    }
    try {
      activeHandle.rawDb.delete();
    } catch {
      // ignore
    }
    activeHandle = null;
  } else {
    try {
      const tempDb = open({ name: SAFECAL_DB_NAME });
      tempDb.delete();
    } catch {
      // ignore if file does not exist or cannot be opened
    }
  }

  await deleteDatabaseKey();
  return initializeSafecalDatabase();
}

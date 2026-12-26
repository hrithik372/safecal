import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { DatabaseError } from './errors';

export const SAFECAL_DB_KEY_ALIAS = 'safecal.db.encryption_key.v1';
const KEY_BYTES = 32; // 256-bit AES key for SQLCipher
const HEX_KEY_REGEX = /^[0-9a-f]{64}$/i;

export interface KeyStoreAdapter {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
  generateRandomHex(byteLength: number): Promise<string>;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Default production adapter backed strictly by OS Keychain (iOS) / Keystore (Android).
 * Never falls back to AsyncStorage or hardcoded keys.
 */
export function createExpoSecureKeyStoreAdapter(): KeyStoreAdapter {
  const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    keychainService: 'app.safecal.mobile.db',
  };

  return {
    getItemAsync: (key) => SecureStore.getItemAsync(key, options),
    setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, options),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, options),
    generateRandomHex: async (byteLength) => {
      const bytes = await Crypto.getRandomBytesAsync(byteLength);
      return bytesToHex(bytes);
    },
  };
}

/**
 * Retrieves the existing 256-bit SQLCipher key from secure device storage,
 * or generates and persists a new CSPRNG key on first launch.
 *
 * Security invariants:
 * - Never returns a hardcoded or derived constant key.
 * - Never logs the key value.
 * - Throws DB_KEY_UNAVAILABLE if secure storage is unavailable or corrupted.
 */
export async function getOrCreateDatabaseKey(
  adapter: KeyStoreAdapter = createExpoSecureKeyStoreAdapter(),
  keyAlias: string = SAFECAL_DB_KEY_ALIAS,
): Promise<{ keyHex: string; created: boolean }> {
  try {
    const existing = await adapter.getItemAsync(keyAlias);
    if (existing !== null) {
      if (!HEX_KEY_REGEX.test(existing)) {
        throw new DatabaseError({
          code: 'DB_KEY_UNAVAILABLE',
          coreCode: 'DB_KEY_UNAVAILABLE',
          recoverable: false,
          message: 'Stored database encryption key failed format validation.',
        });
      }
      return { keyHex: existing, created: false };
    }

    const generated = await adapter.generateRandomHex(KEY_BYTES);
    if (!HEX_KEY_REGEX.test(generated)) {
      throw new DatabaseError({
        code: 'DB_KEY_UNAVAILABLE',
        coreCode: 'DB_KEY_UNAVAILABLE',
        recoverable: false,
        message: 'Generated database encryption key was invalid.',
      });
    }

    await adapter.setItemAsync(keyAlias, generated);

    // Read-back verification ensures the OS keychain actually persisted the key
    // before we encrypt any emergency data with it.
    const verified = await adapter.getItemAsync(keyAlias);
    if (verified !== generated) {
      throw new DatabaseError({
        code: 'DB_KEY_UNAVAILABLE',
        coreCode: 'DB_KEY_UNAVAILABLE',
        recoverable: false,
        message: 'Device secure storage failed to verify the new encryption key.',
      });
    }

    return { keyHex: generated, created: true };
  } catch (error) {
    if (error instanceof DatabaseError) throw error;
    throw new DatabaseError({
      code: 'DB_KEY_UNAVAILABLE',
      coreCode: 'DB_KEY_UNAVAILABLE',
      recoverable: false,
      message: 'Secure device key storage is unavailable.',
      cause: error,
    });
  }
}

/**
 * Deletes the stored SQLCipher key ONLY during an explicit user-confirmed
 * wipe/reset recovery workflow.
 */
export async function deleteDatabaseKey(
  adapter: KeyStoreAdapter = createExpoSecureKeyStoreAdapter(),
  keyAlias: string = SAFECAL_DB_KEY_ALIAS,
): Promise<void> {
  try {
    await adapter.deleteItemAsync(keyAlias);
  } catch (error) {
    throw new DatabaseError({
      code: 'DB_KEY_UNAVAILABLE',
      coreCode: 'DB_KEY_UNAVAILABLE',
      recoverable: false,
      message: 'Failed to remove database key from secure storage.',
      cause: error,
    });
  }
}

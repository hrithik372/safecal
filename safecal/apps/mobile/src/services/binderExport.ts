import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import {
  EXPORT_FILE_PREFIX,
  sanitizeExportFileName,
} from '@/security/securityUtils';

export interface ExportFileResult {
  ok: boolean;
  uri?: string;
  shared?: boolean;
  message: string;
}

/**
 * Checks whether the native share sheet is available on the current runtime.
 */
export async function canShareFiles(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await Sharing.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Generates a local offline PDF from print-ready HTML and optionally invokes
 * the native share sheet. Never uploads data anywhere.
 */
export async function generateAndShareBinderPdf(params: {
  html: string;
  share?: boolean;
  fileName?: string;
}): Promise<ExportFileResult> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      message:
        'PDF file generation and native sharing require an iOS or Android build. Use the on-screen preview below on web.',
    };
  }

  try {
    const { uri } = await Print.printToFileAsync({
      html: params.html,
      base64: false,
    });

    if (!uri) {
      return { ok: false, message: 'PDF generator did not return a file URI.' };
    }

    let finalUri = uri;
    if (FileSystem.cacheDirectory) {
      const safeName = sanitizeExportFileName(
        params.fileName,
        'emergency-binder',
        '.pdf',
      );
      const target = `${FileSystem.cacheDirectory}${safeName}`;
      try {
        await FileSystem.copyAsync({ from: uri, to: target });
        finalUri = target;
      } catch {
        finalUri = uri; // fall back to original print uri
      }
    }

    if (params.share !== false) {
      const shareAvailable = await canShareFiles();
      if (!shareAvailable) {
        return {
          ok: true,
          uri: finalUri,
          shared: false,
          message: 'PDF generated locally, but native sharing is unavailable on this device.',
        };
      }
      await Sharing.shareAsync(finalUri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Share Safecal Emergency Binder PDF',
        UTI: 'com.adobe.pdf',
      });
      return {
        ok: true,
        uri: finalUri,
        shared: true,
        message: 'Emergency Binder PDF generated offline and opened in share sheet.',
      };
    }

    return {
      ok: true,
      uri: finalUri,
      shared: false,
      message: 'Emergency Binder PDF generated offline.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `PDF export failed: ${err.message}`
          : 'Unable to generate Emergency Binder PDF.',
    };
  }
}

/**
 * Writes a readable JSON backup file to local cache storage and opens the
 * native share sheet. Operates completely offline.
 */
export async function exportAndShareJsonFile(params: {
  jsonContent: string;
  fileName?: string;
  share?: boolean;
}): Promise<ExportFileResult> {
  if (!params.jsonContent.trim()) {
    return { ok: false, message: 'Backup JSON payload is empty.' };
  }

  if (Platform.OS === 'web') {
    return {
      ok: false,
      message:
        'Native JSON file sharing requires an iOS or Android device. Copy the backup text preview below on web.',
    };
  }

  try {
    const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!dir) {
      return { ok: false, message: 'Local temporary directory is unavailable.' };
    }
    const safeName = sanitizeExportFileName(
      params.fileName,
      'local-backup',
      '.json',
    );
    const fileUri = `${dir}${safeName}`;
    await FileSystem.writeAsStringAsync(fileUri, params.jsonContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (params.share !== false) {
      const shareAvailable = await canShareFiles();
      if (!shareAvailable) {
        return {
          ok: true,
          uri: fileUri,
          shared: false,
          message: 'Backup file saved locally, but native sharing is unavailable on this device.',
        };
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'Share Safecal Local Backup (.json)',
        UTI: 'public.json',
      });
      return {
        ok: true,
        uri: fileUri,
        shared: true,
        message: 'Local backup (.json) created offline and opened in share sheet.',
      };
    }

    return {
      ok: true,
      uri: fileUri,
      shared: false,
      message: 'Local backup (.json) saved locally.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Backup export failed: ${err.message}`
          : 'Unable to export local backup file.',
    };
  }
}

/**
 * Writes an RFC 5545 `.ics` string to local cache storage and opens the native
 * share sheet. Operates completely offline.
 */
export async function exportAndShareIcsFile(params: {
  icsContent: string;
  fileName?: string;
  share?: boolean;
}): Promise<ExportFileResult> {
  if (!params.icsContent.includes('BEGIN:VCALENDAR')) {
    return { ok: false, message: 'Generated calendar payload is invalid.' };
  }

  if (Platform.OS === 'web') {
    return {
      ok: false,
      message:
        'Native .ics file sharing requires an iOS or Android device. Copy the RFC 5545 preview below on web.',
    };
  }

  try {
    const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!dir) {
      return { ok: false, message: 'Local temporary directory is unavailable.' };
    }
    const safeName = sanitizeExportFileName(
      params.fileName,
      'emergency-calendar',
      '.ics',
    );
    const fileUri = `${dir}${safeName}`;
    await FileSystem.writeAsStringAsync(fileUri, params.icsContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (params.share !== false) {
      const shareAvailable = await canShareFiles();
      if (!shareAvailable) {
        return {
          ok: true,
          uri: fileUri,
          shared: false,
          message: '.ics file saved locally, but native sharing is unavailable on this device.',
        };
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/calendar',
        dialogTitle: 'Share Safecal Emergency Calendar (.ics)',
        UTI: 'public.calendar-event',
      });
      return {
        ok: true,
        uri: fileUri,
        shared: true,
        message: 'Emergency calendar (.ics) exported offline and opened in share sheet.',
      };
    }

    return {
      ok: true,
      uri: fileUri,
      shared: false,
      message: 'Emergency calendar (.ics) saved locally.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Calendar export failed: ${err.message}`
          : 'Unable to export .ics calendar file.',
    };
  }
}

/**
 * Deletes cached Safecal export files (PDF, ICS, JSON) created during sharing
 * so sensitive temporary copies do not linger after a user data wipe.
 */
export async function purgeSafecalExportCache(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  let removed = 0;
  const dirs = [FileSystem.cacheDirectory, FileSystem.documentDirectory].filter(
    (d): d is string => Boolean(d),
  );
  for (const dir of dirs) {
    try {
      const entries = await FileSystem.readDirectoryAsync(dir);
      for (const name of entries) {
        const lower = name.toLowerCase();
        if (
          lower.startsWith(EXPORT_FILE_PREFIX) &&
          (lower.endsWith('.pdf') || lower.endsWith('.ics') || lower.endsWith('.json'))
        ) {
          await FileSystem.deleteAsync(`${dir}${name}`, { idempotent: true });
          removed += 1;
        }
      }
    } catch {
      // Ignore inaccessible directories on restricted runtimes
    }
  }
  return removed;
}

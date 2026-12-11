import { importProjectJsonText, type ProjectImportResult } from '../domain/projectImport';
import type { ProjectRoot } from '../domain/types';

export const ACTIVE_STORAGE_KEY = 'studiowire.io.project.current';
export interface StoredProjectRecovery {
  key: string;
  raw: string | null;
  message: string;
}

export interface BrowserStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StorageAccessResult = { ok: true; storage: BrowserStorageLike } | { ok: false; message: string };

export interface StorageRecoveryResult {
  project: ProjectRoot | null;
  key: string | null;
  errors: Array<{ key: string; message: string }>;
  removedViewLineCount: number;
  recovery?: StoredProjectRecovery;
}

export function getBrowserStorage(): StorageAccessResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, message: 'Local storage is unavailable.' };
    }

    return { ok: true, storage: window.localStorage };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Local storage is inaccessible.',
    };
  }
}

export function restoreStoredProject(storage: BrowserStorageLike): StorageRecoveryResult {
  const readResult = safeGetItem(storage, ACTIVE_STORAGE_KEY);
  if (!readResult.ok) {
    return rejectedRecovery(null, readResult.message);
  }
  if (readResult.value === null) {
    return { project: null, key: null, errors: [], removedViewLineCount: 0 };
  }
  const importResult = importProjectJsonText(readResult.value);
  if (!importResult.ok) {
    return rejectedRecovery(readResult.value, importResult.error);
  }
  return {
    project: importResult.project,
    key: ACTIVE_STORAGE_KEY,
    errors: [],
    removedViewLineCount: 0,
  };
}

function rejectedRecovery(raw: string | null, message: string): StorageRecoveryResult {
  return {
    project: null,
    key: null,
    errors: [{ key: ACTIVE_STORAGE_KEY, message }],
    removedViewLineCount: 0,
    recovery: { key: ACTIVE_STORAGE_KEY, raw, message },
  };
}

export function saveStoredProject(
  storage: BrowserStorageLike,
  project: ProjectRoot,
): { ok: true } | { ok: false; message: string } {
  return safeSetItem(storage, ACTIVE_STORAGE_KEY, JSON.stringify(project));
}

export function removeStoredProject(
  storage: BrowserStorageLike,
  key: string,
): { ok: true } | { ok: false; message: string } {
  return safeRemoveItem(storage, key);
}

export function isSuccessfulImport(
  result: ProjectImportResult,
): result is Extract<ProjectImportResult, { ok: true }> {
  return result.ok;
}

function safeGetItem(
  storage: BrowserStorageLike,
  key: string,
): { ok: true; value: string | null } | { ok: false; message: string } {
  try {
    return { ok: true, value: storage.getItem(key) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Storage read failed.' };
  }
}

function safeSetItem(
  storage: BrowserStorageLike,
  key: string,
  value: string,
): { ok: true } | { ok: false; message: string } {
  try {
    storage.setItem(key, value);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Storage write failed.' };
  }
}

function safeRemoveItem(
  storage: BrowserStorageLike,
  key: string,
): { ok: true } | { ok: false; message: string } {
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Storage cleanup failed.' };
  }
}

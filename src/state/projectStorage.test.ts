import { describe, expect, it } from 'vitest';
import { sampleProject } from '../domain/sampleProject';
import { STUDIOWIRE_CURRENT_VERSION } from '../domain/version';
import {
  ACTIVE_STORAGE_KEY,
  restoreStoredProject,
  saveStoredProject,
  type BrowserStorageLike,
} from './projectStorage';

class MemoryStorage implements BrowserStorageLike {
  values = new Map<string, string>();

  constructor(private readonly failures: Partial<Record<'getItem' | 'setItem' | 'removeItem', Error>> = {}) {}

  getItem(key: string): string | null {
    if (this.failures.getItem) {
      throw this.failures.getItem;
    }

    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failures.setItem) {
      throw this.failures.setItem;
    }

    this.values.set(key, value);
  }

  removeItem(key: string): void {
    if (this.failures.removeItem) {
      throw this.failures.removeItem;
    }

    this.values.delete(key);
  }
}

describe('projectStorage recovery', () => {
  it('restores the current active record without modifying it', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify(sampleProject);
    storage.values.set(ACTIVE_STORAGE_KEY, raw);
    const result = restoreStoredProject(storage);
    expect(result.project?.schemaVersion).toBe(STUDIOWIRE_CURRENT_VERSION);
    expect(result.key).toBe(ACTIVE_STORAGE_KEY);
    expect(result.recovery).toBeUndefined();
    expect(storage.values.get(ACTIVE_STORAGE_KEY)).toBe(raw);
  });

  it.each(['{', '', '  { "schemaVersion": "0.2.9.10" }  '])(
    'preserves rejected raw bytes exactly: %s',
    (raw) => {
      const storage = new MemoryStorage();
      storage.values.set(ACTIVE_STORAGE_KEY, raw);
      const result = restoreStoredProject(storage);
      expect(result.project).toBeNull();
      expect(result.recovery?.raw).toBe(raw);
      expect(storage.values.get(ACTIVE_STORAGE_KEY)).toBe(raw);
    },
  );

  it('does not restore or modify legacy storage keys', () => {
    const storage = new MemoryStorage();
    storage.values.set('studiowire.io.project.v0.2.7', JSON.stringify(sampleProject));
    const before = new Map(storage.values);
    expect(restoreStoredProject(storage).project).toBeNull();
    expect(storage.values).toEqual(before);
  });

  it('does not write or delete rejected data even when storage writes fail', () => {
    const storage = new MemoryStorage({ setItem: new Error('quota'), removeItem: new Error('blocked') });
    storage.values.set(ACTIVE_STORAGE_KEY, '{');
    expect(restoreStoredProject(storage).recovery?.raw).toBe('{');
    expect(storage.values.get(ACTIVE_STORAGE_KEY)).toBe('{');
  });

  it('reports read failure as a recovery condition with unavailable raw contents', () => {
    const storage = new MemoryStorage({ getItem: new Error('blocked') });
    const result = restoreStoredProject(storage);
    expect(result.project).toBeNull();
    expect(result.recovery).toEqual({ key: ACTIVE_STORAGE_KEY, raw: null, message: 'blocked' });
  });

  it('reports quota failures during autosave without mutating in-memory project data', () => {
    const storage = new MemoryStorage({ setItem: new Error('quota exceeded') });
    const project = structuredClone(sampleProject);

    const result = saveStoredProject(storage, project);

    expect(result.ok).toBe(false);
    expect(project.project.name).toBe(sampleProject.project.name);
  });
});

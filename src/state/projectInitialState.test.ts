import { describe, expect, it } from 'vitest';
import { sampleProject } from '../domain/sampleProject';
import { ACTIVE_STORAGE_KEY, type BrowserStorageLike } from './projectStorage';
import { loadInitialProjectState } from './projectInitialState';
import type { ProjectState } from './projectTypes';

class MemoryStorage implements BrowserStorageLike {
  values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function emptyState(): ProjectState {
  return {
    project: { ...structuredClone(sampleProject), project: { ...sampleProject.project, name: 'Empty' } },
    statusMessage: 'New project ready',
    importError: null,
    persistenceState: 'unsaved',
  };
}

describe('initial project state restore', () => {
  it('returns an empty state when storage is unavailable', () => {
    const state = loadInitialProjectState({
      getStorage: () => ({ ok: false, message: 'blocked' }),
      restoreProject: () => {
        throw new Error('should not restore');
      },
      createEmptyState: emptyState,
    });

    expect(state.project.project.name).toBe('Empty');
    expect(state.persistenceState).toBe('failed');
    expect(state.persistenceBlocked).toBe(true);
  });

  it('returns an empty state when no storage record is valid', () => {
    const state = loadInitialProjectState({
      getStorage: () => ({ ok: true, storage: new MemoryStorage() }),
      restoreProject: () => ({ project: null, key: null, errors: [], removedViewLineCount: 0 }),
      createEmptyState: emptyState,
    });

    expect(state.project.project.name).toBe('Empty');
  });

  it('restores a current record with the preserved status message', () => {
    const storage = new MemoryStorage();
    const project = structuredClone(sampleProject);
    storage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(project));
    const state = loadInitialProjectState({
      getStorage: () => ({ ok: true, storage }),
      restoreProject: () => ({ project, key: ACTIVE_STORAGE_KEY, errors: [], removedViewLineCount: 0 }),
      createEmptyState: emptyState,
    });

    expect(state.project).toBe(project);
    expect(state.statusMessage).toBe(`Project restored from ${ACTIVE_STORAGE_KEY}`);
    expect(state.persistenceState).toBe('saved');
  });

  it('preserves rejected raw contents in transient recovery state and blocks autosave', () => {
    const storage = new MemoryStorage();
    const raw = '  { "schemaVersion": "0.2.9.10" }  ';
    storage.setItem(ACTIVE_STORAGE_KEY, raw);
    const state = loadInitialProjectState({
      getStorage: () => ({ ok: true, storage }),
      restoreProject: () => ({
        project: null,
        key: null,
        errors: [{ key: ACTIVE_STORAGE_KEY, message: 'Unsupported version' }],
        removedViewLineCount: 0,
        recovery: { key: ACTIVE_STORAGE_KEY, raw, message: 'Unsupported version' },
      }),
      createEmptyState: emptyState,
    });
    expect(state.project.project.name).toBe('Empty');
    expect(state.persistenceBlocked).toBe(true);
    expect(state.storageRecovery?.raw).toBe(raw);
    expect(state.persistenceState).toBe('failed');
    expect(storage.getItem(ACTIVE_STORAGE_KEY)).toBe(raw);
  });
});

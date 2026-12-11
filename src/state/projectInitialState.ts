import { createInitialProjectState } from './projectReducer';
import {
  ACTIVE_STORAGE_KEY,
  getBrowserStorage,
  restoreStoredProject,
  type BrowserStorageLike,
} from './projectStorage';
import type { ProjectState } from './projectTypes';

export interface ProjectInitialStateDependencies {
  getStorage: typeof getBrowserStorage;
  restoreProject: typeof restoreStoredProject;
  createEmptyState: () => ProjectState;
}

export const defaultProjectInitialStateDependencies: ProjectInitialStateDependencies = {
  getStorage: getBrowserStorage,
  restoreProject: restoreStoredProject,
  createEmptyState: createInitialProjectState,
};

export function loadInitialProjectState(
  dependencies: ProjectInitialStateDependencies = defaultProjectInitialStateDependencies,
): ProjectState {
  const storageResult = dependencies.getStorage();

  if (!storageResult.ok) {
    return {
      ...dependencies.createEmptyState(),
      persistenceBlocked: true,
      persistenceState: 'failed',
      storageRecovery: { key: ACTIVE_STORAGE_KEY, raw: null, message: storageResult.message },
      statusMessage: 'Autosave paused: stored project could not be read',
    };
  }

  return restoreProjectState(storageResult.storage, dependencies);
}

export function restoreProjectState(
  storage: BrowserStorageLike,
  dependencies: Pick<
    ProjectInitialStateDependencies,
    'restoreProject' | 'createEmptyState'
  > = defaultProjectInitialStateDependencies,
): ProjectState {
  const result = dependencies.restoreProject(storage);

  if (result.recovery) {
    return {
      ...dependencies.createEmptyState(),
      persistenceBlocked: true,
      persistenceState: 'failed',
      storageRecovery: result.recovery,
      statusMessage: 'Autosave paused: recover or explicitly replace the stored project',
    };
  }

  if (result.project) {
    return {
      project: result.project,
      statusMessage: `Project restored from ${result.key}`,
      importError: null,
      persistenceState: 'saved',
      projectLifecycleRevision: 0,
    };
  }

  return dependencies.createEmptyState();
}

import { describe, expect, it } from 'vitest';
import { basicProject as sampleProject } from '../test/basicProject';
import { projectReducer } from './projectReducer';
import { ACTIVE_STORAGE_KEY } from './projectStorage';
import type { ProjectAction, ProjectState } from './projectTypes';

describe('stored project recovery guard', () => {
  it('survives ordinary edits and every lifecycle replacement until explicit authorization', () => {
    const recovery = { key: ACTIVE_STORAGE_KEY, raw: '{', message: 'Invalid JSON' };
    let state: ProjectState = {
      project: structuredClone(sampleProject),
      importError: null,
      statusMessage: '',
      persistenceBlocked: true,
      storageRecovery: recovery,
    };
    const actions: ProjectAction[] = [
      { type: 'UPDATE_PROJECT_INFO', payload: { name: 'Edited', customer: '', revision: '' } },
      { type: 'NEW_PROJECT' },
      { type: 'LOAD_SAMPLE_PROJECT' },
      {
        type: 'IMPORT_PROJECT_JSON',
        payload: { project: structuredClone(sampleProject), validationIssues: [], removedViewLineCount: 0 },
      },
      { type: 'SET_PERSISTENCE_STATE', payload: { persistenceState: 'saved' } },
    ];
    for (const action of actions) {
      state = projectReducer(state, action);
      expect(state.persistenceBlocked).toBe(true);
      expect(state.storageRecovery).toBe(recovery);
      expect(state.persistenceState).toBe('failed');
    }
    state = projectReducer(state, { type: 'RESUME_AUTOSAVE' });
    expect(state.persistenceBlocked).toBe(false);
    expect(state.storageRecovery).toBeUndefined();
    expect(state.persistenceState).toBe('unsaved');
    expect(JSON.stringify(state.project)).not.toContain('persistenceBlocked');
  });
});

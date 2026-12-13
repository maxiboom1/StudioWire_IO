import { describe, expect, it } from 'vitest';
import { projectReducer } from '../state/projectReducer';
import type { ProjectState } from '../state/projectTypes';
import { basicProject } from '../test/basicProject';
import { importProjectJsonText } from './projectImport';
import { changeProjectMode, trackUpgradeEdit, type ModeOperation } from './projectModes';
import type { ProjectRoot } from './types';
import { restoreProduction } from './upgradeBaseline';
import { compareUpgrade } from './upgradeReport';
import { validateProject } from './validators';

const now = '2026-12-13T12:00:00.000Z';
function change(project: ProjectRoot, operation: ModeOperation) {
  const result = changeProjectMode(project, operation, now);
  if (!result.ok) throw Error(result.error);
  return result.project;
}
function roundTrip(project: ProjectRoot) {
  const result = importProjectJsonText(JSON.stringify(project));
  if (!result.ok) throw Error(result.error);
  expect(result.validationIssues.filter((issue) => issue.severity === 'error')).toEqual([]);
  return result.project;
}
function transition(state: ProjectState, operation: ModeOperation, expected = state.project) {
  return projectReducer(state, { type: 'CHANGE_MODE', payload: { operation, expected } });
}

describe('Project modes', () => {
  it('protects against invalid and stale transitions and preserves existing allocations at freeze', () => {
    const state = { project: structuredClone(basicProject), statusMessage: '', importError: null };
    expect(state.project.project.mode).toBe('planning');
    expect(transition(state, 'startUpgrade').project).toBe(state.project);
    const frozen = transition(state, 'startProduction');
    expect(frozen.project.cables).toEqual(state.project.cables);
    expect(frozen.project.project.mode).toBe('production');
    expect(transition(frozen, 'startUpgrade', state.project).project).toBe(frozen.project);
    const duplicate = structuredClone(state.project);
    duplicate.ports[1].id = duplicate.ports[0].id;
    expect(changeProjectMode(duplicate, 'startProduction', now).ok).toBe(false);
  });

  it('closes one-time permissions on acceptance and restores them on Discard without mutating the input', () => {
    const withPermissions = structuredClone(basicProject);
    withPermissions.devices[1].initialPlacement = true;
    withPermissions.cables[0].initialSpecification = true;
    function expectClosed(project: ProjectRoot) {
      expect(project.devices[1].initialPlacement).toBeUndefined();
      expect(project.cables[0].initialSpecification).toBeUndefined();
    }
    expectClosed(change(withPermissions, 'startProduction'));
    const production = {
      ...withPermissions,
      project: { ...withPermissions.project, mode: 'production' as const },
    };
    const session = roundTrip(change(production, 'startUpgrade'));
    expect(session.devices[1].initialPlacement).toBe(true);
    expect(session.cables[0].initialSpecification).toBe(true);
    expectClosed(change(session, 'completeUpgrade'));
    expectClosed(change(production, 'resetPlanning'));
    expect(change(session, 'discardUpgrade')).toEqual(production);
    expect(production.devices[1].initialPlacement).toBe(true);
    expect(production.cables[0].initialSpecification).toBe(true);
  });

  it('tracks edits from multiple command families, restores exact Production across JSON and preserves recovery', () => {
    const frozen = transition(
      { project: basicProject, statusMessage: '', importError: null, persistenceBlocked: true },
      'startProduction',
    );
    let state = transition(frozen, 'startUpgrade');
    expect(state.project.upgrade?.collections).toEqual({});
    const device = state.project.devices[0];
    state = projectReducer(state, {
      type: 'UPDATE_PROJECT_INFO',
      payload: { name: 'Rebuild', revision: '2', customer: 'Test' },
    });
    state = projectReducer(state, {
      type: 'ADD_FRAME_TYPE',
      payload: { id: 'new-family', name: 'Family 2' },
    });
    state = projectReducer(state, {
      type: 'ADD_LOCATION',
      payload: { id: 'new-room', name: 'Room 2', description: '' },
    });
    state = projectReducer(state, { type: 'DELETE_DEVICE', payload: { id: device.id } });
    const saved = roundTrip(state.project);
    expect(saved.upgrade?.collections.devices?.originals).toEqual([device]);
    expect(saved.upgrade?.collections.views?.originals).toEqual([frozen.project.views[0]]);
    expect(saved.upgrade?.collections.racks).toBeUndefined();
    expect(saved.upgrade?.collections.locations?.added).toEqual(['new-room']);
    expect(saved.cables.every((c) => c.status === 'retired')).toBe(true);
    const restored = transition({ ...state, project: saved }, 'discardUpgrade');
    expect(restored.project).toEqual(frozen.project);
    expect(restored.persistenceBlocked).toBe(true);
    expect(restored.projectLifecycleRevision).toBe(1);
  });

  it('compares hardware by ID, ignores placement and drawings, and replaces the last report each cycle', () => {
    const frozen = change(basicProject, 'startProduction');
    const session = change(frozen, 'startUpgrade');
    const edited = structuredClone(session);
    edited.devices[0].model = 'SW-2';
    edited.devices[0].rackBottomRu = 4;
    edited.project.customer = 'Changed';
    edited.views.push({
      id: 'overview',
      name: 'Overview',
      description: '',
      orientation: 'landscape',
      pageSize: 'a3',
      placements: [],
      lines: [],
      annotations: [],
    });
    const tracked = roundTrip(trackUpgradeEdit(session, edited));
    expect(restoreProduction(tracked)).toEqual(frozen);
    const completed = roundTrip(change(tracked, 'completeUpgrade'));
    expect(completed.lastUpgradeReport?.changes).toMatchObject([
      { kind: 'Modified', objectType: 'device', before: 'Model XR-16', after: 'Model SW-2' },
    ]);
    const next = change(completed, 'startUpgrade');
    expect(change(next, 'discardUpgrade')).toEqual(completed);
    const reversed = structuredClone(next);
    reversed.devices[0].model = 'SW-3';
    const temp = trackUpgradeEdit(next, reversed);
    expect(change(trackUpgradeEdit(temp, next), 'completeUpgrade').lastUpgradeReport?.changes).toEqual([]);
    const replacement = structuredClone(tracked);
    replacement.devices[0].id = 'new-id';
    expect(compareUpgrade(frozen, replacement).map((row) => row.kind)).toEqual(['Removed', 'Added']);
    const reset = change(completed, 'resetPlanning');
    expect(reset.lastUpgradeReport).toBeNull();
    expect(reset.numberingLedgers[0].ranges.find((r) => r.status === 'reserved_gap')).toBeDefined();
  });

  it('reports relative interface order without counting shifts caused by additions and removals', () => {
    const first = basicProject.portGroups[0];
    const second = { ...first, id: 'aux', name: 'Aux' };
    const third = { ...first, id: 'spare', name: 'Spare' };
    const replacement = { ...first, id: 'new', name: 'New' };
    const before = { ...basicProject, portGroups: [first, second, third] };
    const inserted = { ...basicProject, portGroups: [replacement, first, third] };
    expect(compareUpgrade(before, inserted).map((row) => row.kind)).toEqual(['Removed', 'Added']);
    const swapped = { ...basicProject, portGroups: [replacement, third, first] };
    const rows = compareUpgrade(before, swapped).filter((row) => row.kind === 'Modified');
    expect(rows).toMatchObject([
      { objectId: first.id, before: 'Relative order 1', after: 'Relative order 2' },
      { objectId: third.id, before: 'Relative order 2', after: 'Relative order 1' },
    ]);
  });

  it('detects missing inverse records while tolerating reordered JSON properties', () => {
    const frozen = change(basicProject, 'startProduction');
    const active = change(frozen, 'startUpgrade');
    const adjusted = structuredClone(active);
    adjusted.devices[0].model = 'Replacement';
    const recorded = trackUpgradeEdit(active, adjusted);
    const { model, ...original } = recorded.upgrade!.collections.devices!.originals[0];
    recorded.upgrade!.collections.devices!.originals[0] = { model, ...original };
    expect(restoreProduction(recorded)).toEqual(frozen);
    const malformed = structuredClone(recorded);
    malformed.upgrade!.collections.devices!.order = [];
    expect(restoreProduction(malformed)).toBeNull();
    recorded.upgrade!.collections = {};
    expect(validateProject(recorded)).toContainEqual(
      expect.objectContaining({ code: 'upgrade-baseline-invalid' }),
    );
    expect(importProjectJsonText(JSON.stringify(recorded))).toMatchObject({
      ok: false,
      errors: [{ code: 'upgrade-baseline-invalid', path: '$.upgrade' }],
    });
    expect(changeProjectMode(recorded, 'discardUpgrade', now).ok).toBe(false);
    expect(changeProjectMode(recorded, 'completeUpgrade', now).ok).toBe(false);
  });

  it('blocks malformed history and protects original numbering', () => {
    const frozen = change(basicProject, 'startProduction');
    const active = change(frozen, 'startUpgrade');
    const badHistory = { ...active, upgrade: null };
    expect(importProjectJsonText(JSON.stringify(badHistory)).ok).toBe(false);
    const corrupt = structuredClone(active);
    corrupt.upgrade!.collections.devices = { added: ['absent'], originals: [], order: null };
    expect(changeProjectMode(corrupt, 'discardUpgrade', now).ok).toBe(false);
    const altered = structuredClone(active);
    altered.cables[0].number = 'V-100';
    const issues = validateProject(trackUpgradeEdit(active, altered));
    expect(issues.some((issue) => issue.code === 'upgrade-baseline-invalid')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { basicProject } from '../test/basicProject';
import { sampleProject } from '../domain/sampleProject';
import { importProjectJsonText } from '../domain/projectImport';
import type { ModeOperation } from '../domain/projectModes';
import { validateProject } from '../domain/validators';
import { projectReducer, type ProjectState } from './projectReducer';

const initial: ProjectState = { project: sampleProject, statusMessage: '', importError: null };
function transition(state: ProjectState, operation: ModeOperation) {
  const next = projectReducer(state, {
    type: 'CHANGE_MODE',
    payload: { operation, expected: state.project },
  });
  expect(next.project, next.statusMessage).not.toBe(state.project);
  expect(validateProject(next.project)).toEqual([]);
  return next;
}

function reload(state: ProjectState) {
  const loaded = importProjectJsonText(JSON.stringify(state.project));
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
  expect(loaded.validationIssues).toEqual([]);
  return { ...state, project: loaded.project };
}

function addSwitcher(state: ProjectState, id: string, first: number) {
  const next = projectReducer(state, {
    type: 'ADD_DEVICE',
    payload: {
      device: {
        id,
        name: 'ATEM',
        code: 'ATEM',
        categoryId: 'category-video',
        locationId: 'engineering-room',
        manufacturer: '',
        model: 'New model',
        role: '',
        labelPrefix: 'ATEM',
        mountType: 'non_rack',
        rackId: null,
        rackSizeRu: null,
        rackBottomRu: null,
        notes: '',
      },
      portGroups: [
        {
          name: 'IN',
          direction: 'input',
          categoryId: 'category-video',
          connectorTypeId: 'connector-bnc',
          count: 1,
          portLabelPattern: '{I/O NAME}-{000}',
          cablePrefix: 'V',
          firstCableNumber: first,
          createPlannedCables: true,
        },
      ],
    },
  });
  expect(next.project, next.statusMessage).not.toBe(state.project);
  return next;
}

const removeSwitcher = (state: ProjectState, id = 'demo-atem') =>
  projectReducer(state, { type: 'DELETE_DEVICE', payload: { id } });
const cable = (state: ProjectState, number: string) => state.project.cables.find((c) => c.number === number)!;

describe('installed switcher replacement', () => {
  it('retires the old switcher and the broken link, gives a surviving AUTO port priority and restores across reload', () => {
    const production = transition(initial, 'startProduction');
    const before = JSON.stringify(production.project);
    expect(removeSwitcher(production).project).toBe(production.project);
    const upgrade = transition(production, 'startUpgrade');
    const removed = removeSwitcher(upgrade);
    expect(removed.project.cables.filter((c) => c.status === 'retired')).toHaveLength(65);
    for (const n of ['V-021', 'V-059', 'V-122']) expect(cable(removed, n).status).toBe('retired');
    expect(cable(removed, 'V-041')).toEqual(cable(production, 'V-041'));
    const fromPortId = cable(production, 'V-021').sideAEndpoint.id!;
    expect(cable(removed, 'V-125')).toMatchObject({
      status: 'planned',
      replacement: true,
      sideAEndpoint: { id: fromPortId },
    });
    const added = addSwitcher(reload(removed), 'new-atem', 126);
    const toPortId = added.project.ports.find((p) => p.deviceId === 'new-atem')!.id;
    const wired = projectReducer(added, { type: 'CONNECT_PORTS', payload: { fromPortId, toPortId } });
    expect(cable(wired, 'V-125')).toMatchObject({ status: 'connected', sideBEndpoint: { id: toPortId } });
    expect(cable(wired, 'V-126').status).toBe('standby');
    const recovered = reload(wired);
    expect(JSON.stringify(transition(recovered, 'discardUpgrade').project)).toBe(before);
    const accepted = transition(recovered, 'completeUpgrade');
    expect(accepted.project.lastUpgradeReport?.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'Removed', objectId: 'demo-atem' }),
        expect.objectContaining({ kind: 'Added', objectId: 'new-atem' }),
        expect.objectContaining({ kind: 'Retired', cableNumber: 'V-021' }),
      ]),
    );
    const repeat = transition(reload(accepted), 'startUpgrade');
    expect(transition(removeSwitcher(repeat, 'new-atem'), 'discardUpgrade').project).toEqual(
      accepted.project,
    );
    const reset = transition(accepted, 'resetPlanning');
    expect(reset.project.lastUpgradeReport).toBeNull();
    expect(reset.project.cables.some((c) => c.status === 'retired')).toBe(false);
    expect(cable(reset, 'V-021').id).toBe(cable(accepted, 'V-125').id);
  });

  it('keeps a temporary allocation retired even when its device is absent from the net changes', () => {
    const upgrade = transition(transition(initial, 'startProduction'), 'startUpgrade');
    const removed = removeSwitcher(upgrade);
    const temporary = addSwitcher(removed, 'temporary', 126);
    const replaced = addSwitcher(removeSwitcher(temporary, 'temporary'), 'permanent', 127);
    const accepted = transition(reload(replaced), 'completeUpgrade');
    expect(cable(accepted, 'V-126').status).toBe('retired');
    expect(cable(accepted, 'V-127').status).toBe('planned');
    const changes = accepted.project.lastUpgradeReport!.changes;
    expect(changes.some((c) => c.objectId === 'temporary')).toBe(false);
    expect(changes).toContainEqual(expect.objectContaining({ kind: 'Retired', cableNumber: 'V-126' }));
  });

  it('protects used connector assignments and compatibility groups in every mode', () => {
    for (const state of [
      initial,
      transition(initial, 'startProduction'),
      transition(transition(initial, 'startProduction'), 'startUpgrade'),
    ]) {
      expect(
        projectReducer(state, {
          type: 'REMOVE_CATEGORY_CONNECTOR_ASSIGNMENT',
          payload: { categoryId: 'category-video', connectorTypeId: 'connector-bnc' },
        }).project,
      ).toBe(state.project);
      expect(
        projectReducer(state, {
          type: 'REMOVE_CONNECTOR_GROUP_MEMBER',
          payload: { groupId: 'group-video-sdi-coax', connectorTypeId: 'connector-micro-bnc' },
        }).project,
      ).toBe(state.project);
    }
  });

  it('uses the next free slots across a reserved gap when adding Production equipment', () => {
    const project = structuredClone(basicProject);
    const removed = removeSwitcher({ ...initial, project }, project.devices[0].id);
    const production = transition(removed, 'startProduction');
    const added = projectReducer(production, {
      type: 'ADD_DEVICE',
      payload: {
        device: {
          id: 'mixer',
          name: 'Mixer',
          code: 'MIX',
          categoryId: 'category-video',
          locationId: 'location-control-room',
          manufacturer: '',
          model: '',
          role: '',
          labelPrefix: 'MIX',
          mountType: 'non_rack',
          rackId: null,
          rackSizeRu: null,
          rackBottomRu: null,
          notes: '',
        },
        portGroups: [
          {
            name: 'IN',
            direction: 'input',
            categoryId: 'category-video',
            connectorTypeId: 'connector-bnc',
            count: 6,
            portLabelPattern: '{I/O NAME}-{000}',
            cablePrefix: 'V',
            firstCableNumber: 9,
            createPlannedCables: true,
          },
        ],
      },
    });
    expect(added.project.cables.map((c) => c.index)).toEqual([1, 2, 3, 4, 9, 10]);
    expect(added.project.portGroups.find((g) => g.deviceId === 'mixer')!.numberingRangeIds).toHaveLength(2);
    expect(reload(added).project).toEqual(added.project);
  });

  it('treats padding aliases as duplicate allocations and refuses to enter Production', () => {
    const project = structuredClone(initial.project);
    project.cables.find((c) => c.number === 'V-022')!.number = 'V-0021';
    expect(validateProject(project)).toContainEqual(
      expect.objectContaining({ code: 'duplicate-cable-number' }),
    );
    expect(
      projectReducer(
        { ...initial, project },
        { type: 'CHANGE_MODE', payload: { operation: 'startProduction', expected: project } },
      ).project,
    ).toBe(project);
  });
});

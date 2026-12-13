import { describe, expect, it } from 'vitest';
import { assignCableType, changeCableTypeCatalog, getGeneralCableTypeId } from './cableTypes';
import { connectPorts, disconnectPort } from './connections';
import { basicProject as sampleProject } from '../test/basicProject';
import { projectReducer, createProjectReducer } from '../state/projectReducer';
import { defaultProjectReducerDependencies } from '../state/projectReducerContext';
import { validateProject } from './validators';
import type { ProjectRoot } from './types';
import { buildCableTableRows } from '../components/cables/cableRows';

function reduce(project: ProjectRoot, action: Parameters<typeof projectReducer>[1]) {
  return projectReducer({ project, statusMessage: '', importError: null }, action).project;
}

function addType(project: ProjectRoot, id = 'type-vk7', name = 'Percon VK7', categoryId = 'category-video') {
  return reduce(project, { type: 'ADD_CABLE_TYPE', payload: { id, name, categoryId, isGeneral: false } });
}

describe('physical cable types', () => {
  it('keeps change IDs unique for repeated edits in the same millisecond', () => {
    const reducer = createProjectReducer({
      ...defaultProjectReducerDependencies,
      nowIso: () => '2026-12-11T09:00:00.000Z',
    });
    let state = {
      project: structuredClone(sampleProject),
      statusMessage: '',
      importError: null as string | null,
    };
    for (const id of ['rapid-type-one', 'rapid-type-two']) {
      state = reducer(state, {
        type: 'ADD_CABLE_TYPE',
        payload: { id, name: id, categoryId: 'category-video', isGeneral: false },
      });
    }
    expect(new Set(state.project.changeLog.map((entry) => entry.id)).size).toBe(
      state.project.changeLog.length,
    );
    expect(validateProject(state.project).filter((issue) => issue.severity === 'error')).toEqual([]);
  });
  it('creates General with new categories and protects it', () => {
    const project = reduce(structuredClone(sampleProject), {
      type: 'ADD_CATEGORY',
      payload: { id: 'category-custom', name: 'Custom', defaultCablePrefix: 'V', color: '#000000' },
    });
    const generalId = getGeneralCableTypeId(project, 'category-custom');
    expect(changeCableTypeCatalog(project, { operation: 'delete', id: generalId }).ok).toBe(false);
    expect(changeCableTypeCatalog(project, { operation: 'rename', id: generalId, name: 'Other' }).ok).toBe(
      false,
    );
  });

  it('validates category-local names, permits the same name in another category and never mutates its input', () => {
    const project = addType(structuredClone(sampleProject));
    const before = structuredClone(project);
    expect(
      changeCableTypeCatalog(project, {
        operation: 'add',
        type: { id: 'dup', name: ' percon vk7 ', categoryId: 'category-video', isGeneral: false },
      }).ok,
    ).toBe(false);
    expect(
      changeCableTypeCatalog(project, {
        operation: 'add',
        type: { id: 'audio-vk7', name: 'Percon VK7', categoryId: 'category-audio', isGeneral: false },
      }).ok,
    ).toBe(true);
    expect(project).toEqual(before);
  });

  it('assigns known types to planned cables, rejects wrong categories and preserves engineering identity', () => {
    const project = addType(
      addType(structuredClone(sampleProject)),
      'type-audio',
      'Audio pair',
      'category-audio',
    );
    const cable = project.cables[0];
    expect(assignCableType(project, cable.id, 'type-audio').ok).toBe(false);
    const changed = assignCableType(project, cable.id, 'type-vk7');
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(changed.project.cables[0]).toEqual({ ...cable, cableTypeId: 'type-vk7' });
    expect(changed.project.ports).toEqual(project.ports);
    expect(changed.project.numberingLedgers).toEqual(project.numberingLedgers);
    expect(changed.project.views).toEqual(project.views);
    expect(validateProject(changed.project).filter((item) => item.severity === 'error')).toEqual([]);
    expect(changeCableTypeCatalog(changed.project, { operation: 'delete', id: 'type-vk7' }).ok).toBe(false);
    const renamed = changeCableTypeCatalog(changed.project, {
      operation: 'rename',
      id: 'type-vk7',
      name: 'VK7',
    });
    if (!renamed.ok) throw new Error(renamed.error);
    expect(buildCableTableRows(renamed.project)[0].cableType).toBe('VK7');
  });

  it('keeps both type selections with their numbered records across connect and disconnect', () => {
    let project = addType(addType(structuredClone(sampleProject)), 'type-canare', 'Canare L 2.5');
    project = reduce(project, {
      type: 'ADD_DEVICE',
      payload: {
        device: {
          id: 'target-input',
          name: 'Target Input',
          code: 'TGT',
          manufacturer: '',
          model: '',
          categoryId: 'category-video',
          locationId: project.locations[0].id,
          role: '',
          labelPrefix: 'TGT',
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
            firstCableNumber: 20,
            createPlannedCables: true,
          },
        ],
      },
    });
    const output = project.ports.find((item) => item.direction === 'output')!;
    const input = project.ports.find((item) => item.deviceId === 'target-input')!;
    project = reduce(project, {
      type: 'ASSIGN_CABLE_TYPE',
      payload: { cableId: output.plannedCableId!, cableTypeId: 'type-vk7' },
    });
    project = reduce(project, {
      type: 'ASSIGN_CABLE_TYPE',
      payload: { cableId: input.plannedCableId!, cableTypeId: 'type-canare' },
    });
    const connected = connectPorts(project, { fromPortId: output.id, toPortId: input.id });
    if (!connected.ok) throw new Error(connected.error);
    expect(connected.project.cables.find((item) => item.id === output.plannedCableId)).toMatchObject({
      status: 'connected',
      cableTypeId: 'type-vk7',
    });
    expect(connected.project.cables.find((item) => item.id === input.plannedCableId)).toMatchObject({
      status: 'retired',
      cableTypeId: 'type-canare',
    });
    const disconnected = disconnectPort(connected.project, { portId: input.id });
    if (!disconnected.ok) throw new Error(disconnected.error);
    expect(disconnected.project.cables.find((item) => item.id === input.plannedCableId)?.cableTypeId).toBe(
      'type-canare',
    );
    expect(disconnected.project.cables.find((item) => item.id === output.plannedCableId)?.cableTypeId).toBe(
      'type-vk7',
    );
  });

  it('permits BNC–Micro BNC only with ordinary connector compatibility configured', () => {
    let project = addType(structuredClone(sampleProject));
    const output = project.ports.find((item) => item.direction === 'output')!;
    const input = project.ports.find((item) => item.direction === 'input')!;
    input.connectorTypeId = 'connector-micro-bnc';
    expect(connectPorts(project, { fromPortId: output.id, toPortId: input.id }).ok).toBe(false);
    project.settings.connectorCompatibilityGroupMembers.push(
      ...['connector-bnc', 'connector-micro-bnc'].map((connectorTypeId) => ({
        id: `test-${connectorTypeId}`,
        groupId: 'group-video-coax',
        connectorTypeId,
      })),
    );
    // Use the actual project Video group; the group is initially empty.
    const group = project.settings.connectorCompatibilityGroups.find(
      (item) => item.categoryId === 'category-video',
    )!;
    project.settings.connectorCompatibilityGroupMembers.slice(-2).forEach((item) => {
      item.groupId = group.id;
    });
    const connected = connectPorts(project, { fromPortId: output.id, toPortId: input.id });
    if (!connected.ok) throw new Error(connected.error);
    expect(assignCableType(connected.project, output.plannedCableId!, 'type-vk7').ok).toBe(true);
  });
});

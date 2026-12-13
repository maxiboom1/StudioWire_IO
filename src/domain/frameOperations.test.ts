import { describe, expect, it } from 'vitest';
import {
  assignFrameCard,
  getFrameDeviceError,
  getFramePlacementError,
  syncFrameCardLocations,
  unassignFrameCard,
} from './frameOperations';
import { deleteFrameFromProject } from './deviceDeletion';
import {
  createDevice,
  createEmptyProject,
  createLocation,
  createRack,
  createPortGroup,
  createPortsForGroup,
} from './projectFactory';
import { createDeviceInProject } from '../state/projectDeviceCommands';
import { createProjectView, createViewPlacement } from './viewOperations';
import { resolveViewLineEndpoint } from './viewLineEndpoints';
import { basicProject as sampleProject } from '../test/basicProject';
import { connectPorts } from './connections';
import { validateRackPlacement } from './rackPlacement';
import { projectReducer } from '../state/projectReducer';

function fixture() {
  const project = createEmptyProject({ name: 'Frames test' });
  project.locations = [
    createLocation({ id: 'room', name: 'Room' }),
    createLocation({ id: 'room2', name: 'Room 2' }),
  ];
  project.settings.frameTypes = [
    { id: 'og', name: 'openGear' },
    { id: 'generic', name: 'Generic' },
  ];
  const frame = createDevice({
    id: 'frame',
    name: 'Frame',
    code: 'FR',
    kind: 'frame',
    frameTypeId: 'og',
    slotCount: 4,
    categoryId: 'category-video',
    locationId: 'room',
    rackSizeRu: 2,
  });
  const card = createDevice({
    id: 'card',
    name: 'Card',
    code: 'C1',
    equipmentType: 'frame_card',
    frameTypeId: 'og',
    slotSpan: 2,
    categoryId: 'category-video',
    locationId: 'room',
  });
  project.devices = [frame, card];
  return { project, frame, card };
}

describe('frame card placement', () => {
  it('allows only first placement of new cards in Production and still validates installed cards', () => {
    const { project, card, frame } = fixture();
    const placement = { cardId: card.id, frameId: frame.id, startSlot: 1 };
    project.project.mode = 'production';
    expect(assignFrameCard(project, placement)).toMatchObject({
      ok: false,
      error: expect.stringContaining('Start Upgrade'),
    });
    card.initialPlacement = true;
    const installed = assignFrameCard(project, placement);
    if (!installed.ok) throw new Error(installed.error);
    const placed = installed.project.devices.find((candidate) => candidate.id === card.id)!;
    expect(placed.initialPlacement).toBeUndefined();
    expect(getFrameDeviceError(installed.project, placed)).toBeNull();
    expect(assignFrameCard(installed.project, { ...placement, startSlot: 3 }).ok).toBe(false);
    expect(unassignFrameCard(installed.project, card.id).ok).toBe(false);
    installed.project.project.mode = 'upgrade';
    expect(unassignFrameCard(installed.project, card.id).ok).toBe(true);
  });

  it('preserves connected wiring, numbering and existing View placements across card moves', () => {
    let project = structuredClone(sampleProject);
    const connection = connectPorts(project, {
      fromPortId: project.ports.find((port) => port.direction === 'output')!.id,
      toPortId: project.ports.find((port) => port.direction === 'input')!.id,
    });
    if (!connection.ok) throw new Error(connection.error);
    project = connection.project;
    const card = project.devices.find((device) => device.kind === 'device')!;
    const family = project.settings.frameTypes[0].id;
    Object.assign(card, {
      equipmentType: 'frame_card',
      frameTypeId: family,
      slotSpan: 1,
      rackId: null,
      rackSizeRu: null,
      rackBottomRu: null,
      mountType: 'non_rack',
    });
    const frame = createDevice({
      id: 'wired-frame',
      name: 'Wired Frame',
      code: 'WF',
      kind: 'frame',
      frameTypeId: family,
      slotCount: 4,
      categoryId: card.categoryId,
      locationId: card.locationId,
    });
    project.devices.push(frame);
    expect(project.cables.some((cable) => cable.status === 'connected')).toBe(true);
    const before = JSON.stringify({
      ports: project.ports,
      cables: project.cables,
      views: project.views,
      ledgers: project.numberingLedgers,
    });
    const installed = assignFrameCard(project, { cardId: card.id, frameId: frame.id, startSlot: 1 });
    if (!installed.ok) throw new Error(installed.error);
    const moved = assignFrameCard(installed.project, { cardId: card.id, frameId: frame.id, startSlot: 4 });
    if (!moved.ok) throw new Error(moved.error);
    const removed = unassignFrameCard(moved.project, card.id);
    if (!removed.ok) throw new Error(removed.error);
    expect(
      JSON.stringify({
        ports: removed.project.ports,
        cables: removed.project.cables,
        views: removed.project.views,
        ledgers: removed.project.numberingLedgers,
      }),
    ).toBe(before);
  });

  it('rejects nested frames and invalid card placement metadata', () => {
    const { project, frame, card } = fixture();
    expect(getFrameDeviceError(project, { ...frame, frameId: frame.id })).toContain('inside another frame');
    expect(getFrameDeviceError(project, { ...card, slotSpan: 0 })).toContain('positive integer');
    expect(getFrameDeviceError(project, { ...card, mountType: 'frame' })).toContain('Unassigned');
    expect(getFrameDeviceError(project, { ...card, mountType: 'virtual' })).toContain('non-rack');
    expect(getFrameDeviceError(project, { ...card, frameStartSlot: 1 })).toContain('together');
  });
  it('creates a frame without I/O and supports frame-owned drawing anchors when I/O is present', () => {
    const { project, frame } = fixture();
    const created = createDeviceInProject(project, {
      device: {
        ...frame,
        id: 'new-frame',
        name: 'Empty Frame',
        kind: 'frame',
        code: 'EMPTY',
        manufacturer: '',
        model: '',
        role: '',
      },
      portGroups: [],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error(created.error);
    expect(created.project.devices.find((item) => item.id === 'new-frame')?.kind).toBe('frame');
    expect(created.project.cables).toHaveLength(0);
    const group = createPortGroup({
      deviceId: frame.id,
      name: 'Ethernet',
      direction: 'bidirectional',
      categoryId: 'category-network',
      connectorTypeId: 'connector-rj45',
      count: 1,
      cablePrefix: 'N',
      createPlannedCables: false,
    });
    project.portGroups = [group];
    project.ports = createPortsForGroup(group);
    const view = createProjectView({ id: 'view', name: 'Frame drawing' });
    view.placements = [
      createViewPlacement({ id: 'placed-frame', sourceId: frame.id, sourceType: 'device', xMm: 10, yMm: 10 }),
    ];
    expect(
      resolveViewLineEndpoint(project, view, {
        kind: 'port',
        placementId: 'placed-frame',
        portId: project.ports[0].id,
      }),
    ).not.toBeNull();
  });

  it('protects referenced frame types and validates unique names', () => {
    const { project } = fixture();
    const state = { project, statusMessage: '', importError: null };
    const deleted = projectReducer(state, { type: 'DELETE_FRAME_TYPE', payload: { id: 'og' } });
    expect(deleted.project).toBe(project);
    const duplicate = projectReducer(state, {
      type: 'ADD_FRAME_TYPE',
      payload: { id: 'duplicate', name: ' OPENGEAR ' },
    });
    expect(duplicate.project).toBe(project);
    const added = projectReducer(state, {
      type: 'ADD_FRAME_TYPE',
      payload: { id: 'custom', name: 'Custom' },
    });
    expect(added.project.settings.frameTypes).toContainEqual({ id: 'custom', name: 'Custom' });
    const removed = projectReducer(added, { type: 'DELETE_FRAME_TYPE', payload: { id: 'custom' } });
    expect(removed.project.settings.frameTypes.some((type) => type.id === 'custom')).toBe(false);
  });
  it('installs compatible cards and preserves all topology when moved or unassigned', () => {
    const { project } = fixture();
    const result = assignFrameCard(project, { cardId: 'card', frameId: 'frame', startSlot: 1 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.devices[1]).toMatchObject({
      mountType: 'frame',
      frameId: 'frame',
      frameStartSlot: 1,
      rackId: null,
    });
    expect(result.project.ports).toBe(project.ports);
    expect(result.project.cables).toBe(project.cables);
    const moved = assignFrameCard(result.project, { cardId: 'card', frameId: 'frame', startSlot: 3 });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    const unassigned = unassignFrameCard(moved.project, 'card');
    expect(unassigned.ok).toBe(true);
    if (!unassigned.ok) return;
    expect(unassigned.project.devices[1]).toMatchObject({
      mountType: 'non_rack',
      frameId: null,
      frameStartSlot: null,
      slotSpan: 2,
    });
    expect(unassigned.project.cables).toBe(project.cables);
    expect(project.devices[1].frameId).toBeNull();
  });

  it('rejects mismatched families, overlap, overflow and fractional slot positions', () => {
    const { project, card } = fixture();
    project.devices.push({ ...card, id: 'other', frameTypeId: 'generic' });
    expect(getFramePlacementError(project, { cardId: 'other', frameId: 'frame', startSlot: 1 })).toContain(
      'types must match',
    );
    expect(getFramePlacementError(project, { cardId: 'card', frameId: 'frame', startSlot: 4 })).toContain(
      'does not fit',
    );
    expect(getFramePlacementError(project, { cardId: 'card', frameId: 'frame', startSlot: 1.5 })).toContain(
      'does not fit',
    );
    const assigned = assignFrameCard(project, { cardId: 'card', frameId: 'frame', startSlot: 2 });
    if (!assigned.ok) throw new Error(assigned.error);
    assigned.project.devices[2].frameTypeId = 'og';
    expect(
      getFramePlacementError(assigned.project, { cardId: 'other', frameId: 'frame', startSlot: 1 }),
    ).toContain('occupied');
  });

  it('guards occupied frame deletion, slot shrink, family changes and independent card rack placement', () => {
    const { project } = fixture();
    const assigned = assignFrameCard(project, { cardId: 'card', frameId: 'frame', startSlot: 3 });
    if (!assigned.ok) throw new Error(assigned.error);
    expect(deleteFrameFromProject(assigned.project, 'frame').ok).toBe(false);
    expect(getFrameDeviceError(assigned.project, { ...assigned.project.devices[0], slotCount: 3 })).toContain(
      'capacity',
    );
    expect(
      getFrameDeviceError(assigned.project, { ...assigned.project.devices[0], frameTypeId: 'generic' }),
    ).toContain('incompatible');
    project.racks = [createRack({ id: 'rack', name: 'Rack', locationId: 'room' })];
    expect(
      validateRackPlacement(project, { deviceId: 'card', targetRackId: 'rack', targetBottomRu: 1 }).ok,
    ).toBe(false);
    expect(deleteFrameFromProject(project, 'frame').ok).toBe(true);
  });

  it('moves a populated frame with its cards and refuses independent assigned-card hierarchy edits', () => {
    const { project } = fixture();
    project.racks = [createRack({ id: 'rack2', name: 'Rack 2', locationId: 'room2' })];
    const assigned = assignFrameCard(project, { cardId: 'card', frameId: 'frame', startSlot: 1 });
    if (!assigned.ok) throw new Error(assigned.error);
    const state = { project: assigned.project, statusMessage: '', importError: null };
    const moved = projectReducer(state, {
      type: 'MOVE_MOUNTED_DEVICE',
      payload: { deviceId: 'frame', targetRackId: 'rack2', targetBottomRu: 1 },
    });
    expect(moved.project.devices[1]).toMatchObject({ locationId: 'room2', rackId: null, frameId: 'frame' });
    const refused = projectReducer(moved, {
      type: 'MOVE_NAVIGATOR_ITEM_TO_FOLDER',
      payload: { itemType: 'device', itemId: 'card', targetLocationId: 'room', targetFolderId: null },
    });
    expect(refused.project).toBe(moved.project);
    expect(getFrameDeviceError(moved.project, { ...moved.project.devices[1], locationId: 'room' })).toContain(
      'follow its frame',
    );
    expect(syncFrameCardLocations(moved.project).devices[1].locationId).toBe('room2');
  });
});

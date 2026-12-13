import { describe, expect, it } from 'vitest';
import { basicProject as sampleProject } from '../../test/basicProject';
import { createEngineeringSampleProject } from '../../domain/engineeringSampleProject';
import type { Device, ProjectRoot } from '../../domain/types';
import {
  buildLeftTreeModel,
  getDeviceTreeMeta,
  getDeviceTreeTitle,
  getLocationKey,
  getFrameKey,
  getSubLocationKey,
} from './leftTreeModel';
import { isTreeKeyOpen, toggleCollapsedKey } from './useCollapsedTree';

function projectFixture(): ProjectRoot {
  const project = structuredClone(sampleProject);

  project.subLocations = [
    {
      id: 'sub-location-front-table',
      locationId: 'location-machine-room',
      name: 'Front Table',
      description: '',
    },
  ];

  project.devices = [
    ...project.devices,
    device({
      id: 'device-tb',
      name: 'TB 1',
      kind: 'terminal_block',
      equipmentType: 'standalone',
      frameTypeId: null,
      slotCount: null,
      slotSpan: 1,
      frameId: null,
      frameStartSlot: null,
      locationId: 'location-machine-room',
    }),
    device({
      id: 'device-virtual',
      name: 'Virtual Device',
      locationId: 'location-machine-room',
      rackSizeRu: null,
    }),
    device({
      id: 'device-front-table',
      name: 'Front Table Device',
      locationId: 'location-machine-room',
      subLocationId: 'sub-location-front-table',
    }),
    device({ id: 'device-unknown-location', name: 'Unknown Location Device', locationId: 'missing' }),
  ];
  project.racks = project.racks.map((rack) => ({ ...rack, subLocationId: 'sub-location-front-table' }));

  return project;
}

function device(overrides: Partial<Device>): Device {
  return {
    id: 'device-extra',
    name: 'Extra Device',
    kind: 'device',
    equipmentType: 'standalone',
    frameTypeId: null,
    slotCount: null,
    slotSpan: 1,
    frameId: null,
    frameStartSlot: null,
    code: 'EX',
    manufacturer: '',
    model: '',
    categoryId: 'category-video',
    locationId: 'location-machine-room',
    subLocationId: null,
    role: 'Role',
    labelPrefix: 'EX',
    mountType: 'rack',
    rackId: null,
    rackSizeRu: 1,
    rackBottomRu: null,
    status: 'planned',
    notes: '',
    createdAt: '2026-05-06T00:00:00.000Z',
    updatedAt: '2026-05-06T00:00:00.000Z',
    ...overrides,
  };
}

describe('leftTreeModel', () => {
  it('nests installed cards under their frame in slot order and counts every engineering item once', () => {
    const project = createEngineeringSampleProject();
    project.devices.reverse();
    const before = structuredClone(project);
    const location = buildLeftTreeModel(project).locations[0];
    const frame = location.items.find((item) => item.id === 'acceptance-frame');
    if (!frame || frame.type !== 'device') throw new Error('Expected frame branch');
    expect(frame.frameBranch?.key).toBe(getFrameKey(frame.id));
    expect(frame.frameBranch?.cards.map((item) => item.id)).toEqual([
      'acceptance-card',
      'acceptance-wide-card',
    ]);
    expect(
      location.items.some((item) => item.id === 'acceptance-card' || item.id === 'acceptance-wide-card'),
    ).toBe(false);
    expect(location.count).toBe(project.devices.length + project.racks.length);
    expect(project).toEqual(before);
  });

  it('places a frame and its children in the owning folder without duplicate or empty-branch counts', () => {
    const project = createEngineeringSampleProject();
    project.subLocations.push(
      { id: 'frame-folder', locationId: 'engineering-room', name: 'Frames', description: '' },
      { id: 'old-card-folder', locationId: 'engineering-room', name: 'Old card folder', description: '' },
    );
    project.devices.find((device) => device.id === 'acceptance-frame')!.subLocationId = 'frame-folder';
    project.devices.find((device) => device.id === 'acceptance-card')!.subLocationId = 'old-card-folder';
    const location = buildLeftTreeModel(project).locations[0];
    expect(location.subLocations[0].count).toBe(3);
    expect(location.subLocations[0].items.map((item) => item.id)).toEqual(['acceptance-frame']);
    expect(location.subLocations[1].count).toBe(0);
    expect(location.count).toBe(project.devices.length + project.racks.length);
    expect(location.items.some((item) => ['acceptance-card', 'acceptance-wide-card'].includes(item.id))).toBe(
      false,
    );
  });

  it('keeps unassigned cards and invalid missing/non-frame parent assignments discoverable flat', () => {
    const project = createEngineeringSampleProject();
    const card = project.devices.find((device) => device.id === 'acceptance-card')!;
    for (const parentId of [null, 'missing-frame', 'acceptance-destination']) {
      card.frameId = parentId;
      const location = buildLeftTreeModel(project).locations[0];
      expect(location.items.some((item) => item.id === card.id)).toBe(true);
      const frame = location.items.find((item) => item.id === 'acceptance-frame');
      expect(frame?.type === 'device' && frame.frameBranch?.cards.some((item) => item.id === card.id)).toBe(
        false,
      );
      expect(location.count).toBe(project.devices.length + project.racks.length);
    }
  });

  it('breaks equal-slot ordering ties by name then stable ID', () => {
    const project = createEngineeringSampleProject();
    const card = project.devices.find((device) => device.id === 'acceptance-card')!;
    project.devices.push({ ...card, id: 'card-z', name: 'Alpha' }, { ...card, id: 'card-a', name: 'Alpha' });
    const frame = buildLeftTreeModel(project).locations[0].items.find(
      (item) => item.id === 'acceptance-frame',
    );
    expect(frame?.type === 'device' && frame.frameBranch?.cards.slice(0, 3).map((item) => item.id)).toEqual([
      'card-a',
      'card-z',
      'acceptance-card',
    ]);
  });
  it('builds location branches in project order with flat folder/item grouping', () => {
    const model = buildLeftTreeModel(projectFixture());

    expect(model.locations.map((branch) => branch.location.name)).toEqual(['Control Room', 'Machine Room']);
    expect(model.locations[0]).toMatchObject({
      key: 'location:location-control-room',
      count: 1,
    });
    expect(model.locations[0].items.map((item) => item.label)).toEqual(['Multiviewer 1']);
    expect(model.locations[1].subLocations[0]).toMatchObject({
      key: 'location:location-machine-room:folder:sub-location-front-table',
      count: 2,
    });
    expect(model.locations[1].subLocations[0].items.map((item) => item.label)).toEqual([
      'MCR Rack A',
      'Front Table Device',
    ]);
    expect(model.locations[1].items.map((item) => item.label)).toEqual([
      'Router 1',
      'TB 1',
      'Virtual Device',
    ]);
  });

  it('builds a flat View section in project array order with page metadata', () => {
    const project = projectFixture();
    project.views = [
      {
        id: 'view-first',
        name: 'Signal Overview',
        description: '',
        pageSize: 'a3',
        orientation: 'portrait',
        placements: [],
        lines: [],
        annotations: [],
      },
      {
        id: 'view-second',
        name: 'Rack Detail',
        description: '',
        pageSize: 'a4',
        orientation: 'landscape',
        placements: [],
        lines: [],
        annotations: [],
      },
    ];

    expect(buildLeftTreeModel(project).views.map(({ label, meta }) => ({ label, meta }))).toEqual([
      { label: 'Signal Overview', meta: 'A3 · Portrait' },
      { label: 'Rack Detail', meta: 'A4 · Landscape' },
    ]);
  });

  it('detects empty navigator, creates stable keys, and formats device title/meta labels', () => {
    const emptyProject = {
      ...projectFixture(),
      locations: [],
      racks: [],
      devices: [],
    };

    expect(buildLeftTreeModel(emptyProject).isNavigatorEmpty).toBe(true);
    expect(getLocationKey('location-a')).toBe('location:location-a');
    expect(getSubLocationKey('location-a', 'sub-location-a')).toBe(
      'location:location-a:folder:sub-location-a',
    );
    expect(getDeviceTreeTitle(device({ rackSizeRu: 1 }))).toBe('Drag to a visible rack to assign or move');
    expect(getDeviceTreeTitle(device({ rackSizeRu: null }))).toBe('Set rack size before assigning to a rack');
    expect(getDeviceTreeMeta(device({ labelPrefix: 'CAM', role: 'Camera' }))).toBe('CAM');
    expect(getDeviceTreeMeta(device({ labelPrefix: '', role: 'Camera' }))).toBe('Camera');
    expect(getDeviceTreeMeta(device({ labelPrefix: '', role: '', kind: 'terminal_block' }))).toBe('TB');
  });

  it('toggles collapsed keys immutably and tolerates keys for removed objects', () => {
    const first = new Set<string>();
    const second = toggleCollapsedKey(first, 'location:missing');
    const third = toggleCollapsedKey(second, 'location:missing');

    expect(first.size).toBe(0);
    expect(second.has('location:missing')).toBe(true);
    expect(third.has('location:missing')).toBe(false);
    expect(isTreeKeyOpen(second, 'location:missing')).toBe(false);
    expect(isTreeKeyOpen(second, 'location:other')).toBe(true);
  });
});

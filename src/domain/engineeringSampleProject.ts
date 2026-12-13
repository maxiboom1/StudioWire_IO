import { createEmptyProject, createLocation, createRack } from './projectFactory';
import { createDeviceInProject, createTerminalBlockInProject } from '../state/projectDeviceCommands';
import { assignFrameCard } from './frameOperations';
import { connectPorts } from './connections';
import { assignCableType, changeCableTypeCatalog } from './cableTypes';
import { createProjectView, createViewPlacement } from './viewOperations';
import type { DeviceDraft, DevicePortGroupDraft } from '../state/projectTypes';
import type { ProjectRoot, PortDirection } from './types';

const SAMPLE_TIMESTAMP = '2026-12-11T10:00:00.000Z';

/** Bundled example generated through the same pure domain commands as the application. */
export function createEngineeringSampleProject(): ProjectRoot {
  let project = createEmptyProject({
    id: 'engineering-demo',
    name: 'StudioWire Engineering Demo',
    customer: 'Example Broadcast',
    revision: '1',
    createdAt: SAMPLE_TIMESTAMP,
    updatedAt: SAMPLE_TIMESTAMP,
    createdBy: 'StudioWire IO',
    updatedBy: 'StudioWire IO',
  });
  const location = createLocation({ id: 'engineering-room', name: 'Engineering Room' });
  const rack = createRack({
    id: 'engineering-rack',
    locationId: location.id,
    name: 'Engineering Rack',
    heightRu: 48,
  });
  project.locations.push(location);
  project.racks.push(rack);
  const familyId = project.settings.frameTypes[0].id;
  const draft = (id: string, name: string): DeviceDraft => ({
    id,
    name,
    code: id,
    manufacturer: '',
    model: '',
    categoryId: 'category-audio',
    locationId: location.id,
    subLocationId: null,
    role: '',
    labelPrefix: name,
    mountType: 'non_rack',
    rackId: null,
    rackSizeRu: null,
    rackBottomRu: null,
    notes: '',
  });
  const io = (
    name: string,
    categoryId: string,
    connectorTypeId: string,
    direction: PortDirection,
    count: number,
    prefix: string,
    first: number | null,
    connectorCount = count,
  ): DevicePortGroupDraft => ({
    name,
    categoryId,
    connectorTypeId,
    direction,
    count,
    connectorCount,
    portLabelPattern: '{I/O NAME}-{000}',
    cablePrefix: prefix,
    firstCableNumber: first,
    createPlannedCables: first !== null,
  });
  const add = (device: DeviceDraft, portGroups: DevicePortGroupDraft[]) => {
    const result = createDeviceInProject(project, { device, portGroups }, (port) => 'demo-cable-' + port.id);
    if (!result.ok) throw new Error(result.error);
    project = result.project;
  };
  add(
    {
      ...draft('acceptance-frame', 'Main Frame'),
      kind: 'frame',
      frameTypeId: familyId,
      slotCount: 10,
      mountType: 'rack',
      rackId: rack.id,
      rackBottomRu: 1,
      rackSizeRu: 2,
    },
    [
      io('ETH', 'category-network', 'connector-rj45', 'bidirectional', 1, 'N', 1),
      io('REF', 'category-reference', 'connector-bnc', 'input', 1, 'R', 1),
    ],
  );
  add(
    {
      ...draft('acceptance-card', 'Audio Card'),
      equipmentType: 'frame_card',
      frameTypeId: familyId,
      slotSpan: 2,
    },
    [io('AUDIO OUT', 'category-audio', 'connector-db25', 'output', 8, 'A', 1, 1)],
  );
  add(
    {
      ...draft('acceptance-wide-card', 'Wide Card'),
      equipmentType: 'frame_card',
      frameTypeId: familyId,
      slotSpan: 4,
    },
    [io('ETH', 'category-network', 'connector-rj45', 'bidirectional', 1, 'N', 2)],
  );
  // A fully numbered studio example. MTX Out 1 is already wired to the switcher.
  for (const [id, name, inputs, outputs, start] of [
    ['demo-mtx', 'MTX', 20, 20, 1],
    ['demo-multiviewer', 'Multiviewer', 16, 2, 41],
    ['demo-atem', 'ATEM', 40, 24, 59],
  ] as const) {
    add({ ...draft(id, name), categoryId: 'category-video', code: name, labelPrefix: name }, [
      io('IN', 'category-video', 'connector-bnc', 'input', inputs, 'V', start),
      io('OUT', 'category-video', 'connector-bnc', 'output', outputs, 'V', start + inputs),
    ]);
  }
  const demoWire = connectPorts(project, {
    fromPortId: project.ports.find((p) => p.deviceId === 'demo-mtx' && p.direction === 'output')!.id,
    toPortId: project.ports.find((p) => p.deviceId === 'demo-atem' && p.direction === 'input')!.id,
  });
  if (!demoWire.ok) throw new Error(demoWire.error);
  project = demoWire.project;
  const tb = createTerminalBlockInProject(project, {
    id: 'sample-tb',
    name: 'Video patch panel',
    categoryId: 'category-video',
    locationId: location.id,
    labelPrefix: 'TB',
    rackId: rack.id,
    rackBottomRu: 12,
    connectorTypeId: 'connector-bnc',
    count: 8,
    notes: '',
  });
  if (!tb.ok) throw new Error(tb.error);
  project = tb.project;
  add(
    {
      ...draft('sample-video-source', 'SDI Source'),
      categoryId: 'category-video',
      mountType: 'rack',
      rackId: rack.id,
      rackBottomRu: 20,
      rackSizeRu: 1,
    },
    [io('SDI OUT', 'category-video', 'connector-bnc', 'output', 2, 'V', 123)],
  );
  add({ ...draft('sample-video-monitor', 'SDI Monitor'), categoryId: 'category-video' }, [
    io('SDI IN', 'category-video', 'connector-micro-bnc', 'input', 2, 'V', null),
  ]);
  add(draft('acceptance-destination', 'Audio Destination'), [
    io('AUDIO IN', 'category-audio', 'connector-xlr', 'input', 8, 'A', null),
  ]);
  project.settings.connectorTypes.push({
    id: 'connector-d15-15',
    name: 'D15 — 15 channels',
    iconKey: 'generic',
    mode: 'multi',
    channelCount: 15,
  });
  project.settings.categoryConnectorAssignments.push({
    id: 'assignment-d15-control',
    connectorTypeId: 'connector-d15-15',
    categoryId: 'category-control',
  });
  add(draft('acceptance-gpio', 'GPIO Device'), [
    {
      ...io('GPIO', 'category-control', 'connector-d15-15', 'input', 15, 'C', 1, 1),
      direction: 'mixed',
      channelDirections: Array.from({ length: 15 }, (_, index) => (index < 8 ? 'input' : 'output')),
    },
  ]);
  const installed = assignFrameCard(project, {
    cardId: 'acceptance-card',
    frameId: 'acceptance-frame',
    startSlot: 1,
  });
  if (!installed.ok) throw new Error(installed.error);
  project = installed.project;
  const widePlacement = assignFrameCard(project, {
    cardId: 'acceptance-wide-card',
    frameId: 'acceptance-frame',
    startSlot: 5,
  });
  if (!widePlacement.ok) throw new Error(widePlacement.error);
  project = widePlacement.project;
  project.settings.connectorCompatibilityGroupMembers.push(
    { id: 'sample-video-bnc-group', groupId: 'group-video-sdi-coax', connectorTypeId: 'connector-bnc' },
    {
      id: 'sample-video-micro-bnc-group',
      groupId: 'group-video-sdi-coax',
      connectorTypeId: 'connector-micro-bnc',
    },
  );
  const videoSource = project.ports.find((port) => port.deviceId === 'sample-video-source')!;
  const videoMonitor = project.ports.find((port) => port.deviceId === 'sample-video-monitor')!;
  const videoConnected = connectPorts(project, { fromPortId: videoSource.id, toPortId: videoMonitor.id });
  if (!videoConnected.ok) throw new Error(videoConnected.error);
  project = videoConnected.project;
  const videoCatalog = changeCableTypeCatalog(project, {
    operation: 'add',
    type: { id: 'sample-video-cable', categoryId: 'category-video', name: 'Percon VK7', isGeneral: false },
  });
  if (!videoCatalog.ok) throw new Error(videoCatalog.error);
  const videoSpecified = assignCableType(
    videoCatalog.project,
    videoSource.plannedCableId!,
    'sample-video-cable',
  );
  if (!videoSpecified.ok) throw new Error(videoSpecified.error);
  project = videoSpecified.project;
  const sourcePorts = project.ports.filter((port) => port.deviceId === 'acceptance-card');
  const destinationPorts = project.ports.filter((port) => port.deviceId === 'acceptance-destination');
  for (let index = 0; index < 2; index++) {
    const connected = connectPorts(project, {
      fromPortId: sourcePorts[index].id,
      toPortId: destinationPorts[index].id,
    });
    if (!connected.ok) throw new Error(connected.error);
    project = connected.project;
  }
  const catalog = changeCableTypeCatalog(project, {
    operation: 'add',
    type: {
      id: 'acceptance-audio-cable',
      name: 'Shielded audio pair',
      categoryId: 'category-audio',
      isGeneral: false,
    },
  });
  if (!catalog.ok) throw new Error(catalog.error);
  const specified = assignCableType(
    catalog.project,
    sourcePorts[0].plannedCableId!,
    'acceptance-audio-cable',
  );
  if (!specified.ok) throw new Error(specified.error);
  project = specified.project;
  const view = createProjectView({
    id: 'acceptance-view',
    name: 'Audio breakout drawing',
    pageSize: 'a3',
    orientation: 'landscape',
  });
  view.placements.push(
    createViewPlacement({
      id: 'frame-placement',
      sourceType: 'device',
      sourceId: 'acceptance-frame',
      xMm: 15,
      yMm: 15,
    }),
    createViewPlacement({
      id: 'card-placement',
      sourceType: 'device',
      sourceId: 'acceptance-card',
      xMm: 15,
      yMm: 60,
    }),
    createViewPlacement({
      id: 'destination-placement',
      sourceType: 'device',
      sourceId: 'acceptance-destination',
      xMm: 205,
      yMm: 60,
    }),
  );
  view.lines.push({
    id: 'sample-audio-line',
    from: { kind: 'port', placementId: 'card-placement', portId: sourcePorts[0].id },
    to: { kind: 'port', placementId: 'destination-placement', portId: destinationPorts[0].id },
    label: 'Audio channel 1',
    waypoints: [],
    color: 'red',
    width: 'medium',
    labelOrientation: 'horizontal',
    labelPosition: 0.5,
  });
  const gpioView = createProjectView({
    id: 'sample-gpio-view',
    name: 'GPIO and video drawing',
    pageSize: 'a3',
    orientation: 'landscape',
  });
  gpioView.placements.push(
    createViewPlacement({
      id: 'gpio-placement',
      sourceType: 'device',
      sourceId: 'acceptance-gpio',
      xMm: 15,
      yMm: 25,
    }),
    createViewPlacement({
      id: 'video-source-placement',
      sourceType: 'device',
      sourceId: 'sample-video-source',
      xMm: 15,
      yMm: 120,
    }),
    createViewPlacement({
      id: 'video-monitor-placement',
      sourceType: 'device',
      sourceId: 'sample-video-monitor',
      xMm: 205,
      yMm: 120,
    }),
  );
  gpioView.lines.push({
    id: 'sample-video-line',
    from: { kind: 'port', placementId: 'video-source-placement', portId: videoSource.id },
    to: { kind: 'port', placementId: 'video-monitor-placement', portId: videoMonitor.id },
    label: 'SDI / Percon VK7',
    waypoints: [],
    color: 'blue',
    width: 'medium',
    labelOrientation: 'horizontal',
    labelPosition: 0.5,
  });
  project.views.push(view, gpioView);
  // Generation uses normal allocation commands; only fixed example metadata is stamped here.
  project.devices = project.devices.map((device) => ({
    ...device,
    createdAt: SAMPLE_TIMESTAMP,
    updatedAt: SAMPLE_TIMESTAMP,
  }));
  project.numberingLedgers = project.numberingLedgers.map((ledger) => ({
    ...ledger,
    ranges: ledger.ranges.map((range) => ({ ...range, createdAt: SAMPLE_TIMESTAMP })),
  }));
  project.changeLog = project.changeLog.map((entry) => ({ ...entry, timestamp: SAMPLE_TIMESTAMP }));
  return project;
}

import { createEmptyProject, createLocation, createRack } from '../domain/projectFactory';
import { createDeviceInProject } from '../state/projectDeviceCommands';
import { assignFrameCard } from '../domain/frameOperations';
import { connectPorts } from '../domain/connections';
import { assignCableType, changeCableTypeCatalog } from '../domain/cableTypes';
import { createProjectView, createViewPlacement } from '../domain/viewOperations';
import type { DeviceDraft, DevicePortGroupDraft } from '../state/projectTypes';
import type { ProjectRoot, PortDirection } from '../domain/types';

/** Representative engineering project built through the same domain commands as the UI. */
export function createEngineeringAcceptanceProject(): ProjectRoot {
  let project = createEmptyProject({ id: 'engineering-acceptance', name: 'Engineering acceptance' });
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
    const result = createDeviceInProject(project, { device, portGroups });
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
    startSlot: 3,
  });
  if (!installed.ok) throw new Error(installed.error);
  project = installed.project;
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
    name: 'Engineering drawing',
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
  project.views.push(view);
  return project;
}

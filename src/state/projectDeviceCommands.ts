import { finalizeDeviceAllocations } from '../domain/numberingPolicy';
import { getGeneralCableTypeError, getGeneralCableTypeId } from '../domain/cableTypes';
import { allocateCableRange } from '../domain/cableNumbers';
import { getFrameDeviceError } from '../domain/frameOperations';
import { makeId, makeUniqueId, nowIso } from '../domain/id';
import { createDevicePorts, resolveConnectorTopology } from '../domain/connectorTopology';
import { createLinkedPlannedCablesForPorts } from '../domain/plannedCables';
import { findProjectItemNameConflict, formatProjectItemNameConflict } from '../domain/projectItemNames';
import { validateRackPlacement } from '../domain/rackPlacement';
import { normalizeSubLocationForLocation } from '../domain/subLocations';
import type { Cable, Device, Port, PortGroup, ProjectRoot } from '../domain/types';
import type { DeviceDraft, DevicePortGroupDraft, TerminalBlockDraft } from './projectTypes';

export function createDeviceInProject(
  project: ProjectRoot,
  payload: { device: DeviceDraft; portGroups: DevicePortGroupDraft[] },
  cableIdForPort?: (port: Port) => string,
): { ok: true; project: ProjectRoot } | { ok: false; error: string } {
  for (const group of payload.portGroups.filter((item) => item.createPlannedCables)) {
    const error = getGeneralCableTypeError(project, group.categoryId);
    if (error) return { ok: false, error: `Device creation blocked: ${error}` };
  }
  const timestamp = nowIso();
  const nameConflict = findProjectItemNameConflict(project, payload.device.name);

  if (nameConflict) {
    return {
      ok: false,
      error: `Device creation blocked: ${formatProjectItemNameConflict(nameConflict)}`,
    };
  }

  const locationExists = project.locations.some((location) => location.id === payload.device.locationId);

  if (!locationExists) {
    return { ok: false, error: 'Device creation blocked: select a valid location.' };
  }

  const subLocationId = normalizeSubLocationForLocation(
    project,
    payload.device.subLocationId,
    payload.device.locationId,
  );

  const deviceId = payload.device.id ?? makeUniqueId('device', payload.device.code || payload.device.name);
  const labelPrefix = payload.device.labelPrefix || payload.device.code || payload.device.name;
  const device: Device = {
    id: deviceId,
    ...(project.project.mode === 'production' && !payload.device.rackId ? { initialPlacement: true } : {}),
    name: payload.device.name,
    kind: payload.device.kind ?? 'device',
    equipmentType: payload.device.equipmentType ?? 'standalone',
    frameTypeId: payload.device.frameTypeId ?? null,
    slotCount: payload.device.slotCount ?? null,
    slotSpan: payload.device.slotSpan ?? 1,
    frameId: null,
    frameStartSlot: null,
    code: payload.device.code,
    manufacturer: payload.device.manufacturer,
    model: payload.device.model,
    categoryId: payload.device.categoryId,
    locationId: payload.device.locationId,
    subLocationId,
    role: payload.device.role,
    labelPrefix,
    mountType: payload.device.mountType,
    rackId: payload.device.mountType === 'rack' ? payload.device.rackId : null,
    rackSizeRu: payload.device.rackSizeRu,
    rackBottomRu: payload.device.mountType === 'rack' ? payload.device.rackBottomRu : null,
    status: 'planned',
    notes: payload.device.notes,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const frameError = getFrameDeviceError(project, device);
  if (frameError) return { ok: false, error: frameError };
  let nextProject: ProjectRoot = {
    ...project,
    devices: [...project.devices, device],
  };
  const newPortGroups: PortGroup[] = [];
  const newPorts: Port[] = [];
  const newCables: Cable[] = [];

  for (let groupIndex = 0; groupIndex < payload.portGroups.length; groupIndex += 1) {
    const draft = payload.portGroups[groupIndex];
    const topology = resolveConnectorTopology(project.settings, draft);
    if (
      topology.errors.length ||
      topology.directions.some((direction) => direction === 'rear' || direction === 'front')
    ) {
      return {
        ok: false,
        error: `Device creation blocked: ${draft.name}: ${topology.errors[0] ?? 'Invalid channel direction.'}`,
      };
    }
    const portGroupId = makeId('port-group', `${deviceId}-${draft.name}-${groupIndex + 1}`);
    const createPlannedCables = draft.createPlannedCables;
    const firstCableNumber = createPlannedCables ? draft.firstCableNumber : null;
    const lastCableNumber =
      createPlannedCables && firstCableNumber !== null && draft.count > 0
        ? firstCableNumber + draft.count - 1
        : null;
    let numberingRangeId: string | null = null;

    if (createPlannedCables && firstCableNumber === null) {
      return {
        ok: false,
        error: `Device creation blocked: missing first cable number for ${draft.name}.`,
      };
    }

    if (createPlannedCables && firstCableNumber !== null) {
      const allocation = allocateCableRange(nextProject, {
        prefix: draft.cablePrefix,
        firstCableNumber,
        count: draft.count,
        ownerType: 'portGroup',
        ownerId: portGroupId,
        reason: `Planned cables for ${device.name} ${draft.name}`,
      });

      if (allocation.preview.errors.length > 0 || !allocation.allocatedRange) {
        return {
          ok: false,
          error: `Device creation blocked: cable allocation failed for ${draft.name}.`,
        };
      }

      nextProject = allocation.project;
      numberingRangeId = allocation.allocatedRange.id;
    }

    const groupPorts = createDevicePorts(project.settings, device, portGroupId, draft);

    if (createPlannedCables && firstCableNumber !== null) {
      if (!numberingRangeId) {
        return {
          ok: false,
          error: `Device creation blocked: no allocated cable range for ${draft.name}.`,
        };
      }
      const linked = createLinkedPlannedCablesForPorts(
        groupPorts,
        draft.cablePrefix,
        firstCableNumber,
        undefined,
        (categoryId) => getGeneralCableTypeId(project, categoryId),
        cableIdForPort,
      );

      if (linked.cables.length !== groupPorts.length || linked.ports.some((port) => !port.plannedCableId)) {
        return {
          ok: false,
          error: `Device creation blocked: planned cable creation failed for ${draft.name}.`,
        };
      }

      groupPorts.splice(0, groupPorts.length, ...linked.ports);
      newCables.push(
        ...linked.cables.map((c) =>
          project.project.mode === 'production' ? { ...c, initialSpecification: true } : c,
        ),
      );
    }

    newPortGroups.push({
      id: portGroupId,
      deviceId,
      name: draft.name,
      direction: topology.direction,
      categoryId: draft.categoryId,
      connectorTypeId: draft.connectorTypeId,
      count: draft.count,
      connectorCount: topology.connectorCount,
      portLabelPattern: draft.portLabelPattern,
      devicePortLabelPattern: draft.devicePortLabelPattern ?? null,
      devicePortLabelMode: draft.devicePortLabels ? 'manual' : 'pattern',
      cablePrefix: draft.cablePrefix,
      firstCableNumber,
      lastCableNumber,
      numberingRangeIds: numberingRangeId ? [numberingRangeId] : [],
      createPlannedCables,
      locked: true,
      colorOverride: draft.colorOverride ?? null,
    });
    newPorts.push(...groupPorts);
  }

  const added: ProjectRoot = {
    ...nextProject,
    portGroups: [...nextProject.portGroups, ...newPortGroups],
    ports: [...nextProject.ports, ...newPorts],
    cables: [...nextProject.cables, ...newCables],
  };
  return { ok: true, project: finalizeDeviceAllocations(project, added, newCables) };
}

export function createTerminalBlockInProject(
  project: ProjectRoot,
  draft: TerminalBlockDraft,
): { ok: true; project: ProjectRoot } | { ok: false; error: string } {
  if (
    project.settings.connectorTypes.find((connector) => connector.id === draft.connectorTypeId)?.mode ===
    'multi'
  ) {
    return { ok: false, error: 'Terminal blocks currently support single-channel connectors only.' };
  }
  const timestamp = nowIso();
  const nameConflict = findProjectItemNameConflict(project, draft.name);

  if (nameConflict) {
    return {
      ok: false,
      error: `Terminal block creation blocked: ${formatProjectItemNameConflict(nameConflict)}`,
    };
  }

  const rack = project.racks.find((candidate) => candidate.id === draft.rackId);

  if (!rack) {
    return { ok: false, error: 'Terminal block creation blocked: select a valid rack.' };
  }

  const placementProbe: Device = {
    id: draft.id ?? makeUniqueId('terminal-block', draft.labelPrefix || draft.name),
    name: draft.name.trim(),
    kind: 'terminal_block',
    equipmentType: 'standalone',
    frameTypeId: null,
    slotCount: null,
    slotSpan: 1,
    frameId: null,
    frameStartSlot: null,
    categoryId: draft.categoryId,
    locationId: rack.locationId,
    subLocationId: draft.subLocationId ?? null,
    labelPrefix: draft.labelPrefix || draft.name,
    mountType: 'rack',
    rackId: rack.id,
    rackSizeRu: 1,
    rackBottomRu: draft.rackBottomRu,
    status: 'planned',
    notes: draft.notes,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const placementProject = { ...project, devices: [...project.devices, placementProbe] };
  const placement = validateRackPlacement(placementProject, {
    deviceId: placementProbe.id,
    targetRackId: rack.id,
    targetBottomRu: draft.rackBottomRu,
  });

  if (!placement.ok) {
    return { ok: false, error: `Terminal block creation blocked: ${placement.message}` };
  }

  if (!Number.isSafeInteger(draft.count) || draft.count <= 0) {
    return { ok: false, error: 'Terminal block creation blocked: connector count must be positive.' };
  }

  const deviceId = placementProbe.id;
  const rearGroupId = makeId('port-group', `${deviceId}-rear`);
  const frontGroupId = makeId('port-group', `${deviceId}-front`);
  const cablePrefix =
    project.settings.categories.find((category) => category.id === draft.categoryId)?.defaultCablePrefix ??
    project.settings.cablePrefixes[0]?.prefix ??
    'V';
  const rearDraft: DevicePortGroupDraft = {
    name: 'REAR',
    direction: 'rear',
    categoryId: draft.categoryId,
    connectorTypeId: draft.connectorTypeId,
    count: draft.count,
    portLabelPattern: '{DEVICE} (R)-{00}',
    devicePortLabelPattern: null,
    cablePrefix,
    firstCableNumber: null,
    createPlannedCables: false,
  };
  const frontDraft: DevicePortGroupDraft = {
    name: 'FRONT',
    direction: 'front',
    categoryId: draft.categoryId,
    connectorTypeId: draft.connectorTypeId,
    count: draft.count,
    portLabelPattern: '{DEVICE} (F)-{00}',
    devicePortLabelPattern: null,
    cablePrefix,
    firstCableNumber: null,
    createPlannedCables: false,
  };
  const nextProject: ProjectRoot = {
    ...project,
    devices: [...project.devices, placementProbe],
  };

  const rearPorts = createDevicePorts(project.settings, placementProbe, rearGroupId, rearDraft);
  const frontPorts = createDevicePorts(project.settings, placementProbe, frontGroupId, frontDraft);

  const rearGroup: PortGroup = {
    id: rearGroupId,
    deviceId,
    ...rearDraft,
    connectorCount: draft.count,
    devicePortLabelPattern: rearDraft.devicePortLabelPattern ?? null,
    lastCableNumber: null,
    numberingRangeIds: [],
    devicePortLabelMode: 'pattern',
    locked: true,
    colorOverride: null,
  };
  const frontGroup: PortGroup = {
    id: frontGroupId,
    deviceId,
    ...frontDraft,
    connectorCount: draft.count,
    devicePortLabelPattern: frontDraft.devicePortLabelPattern ?? null,
    lastCableNumber: null,
    numberingRangeIds: [],
    devicePortLabelMode: 'pattern',
    locked: true,
    colorOverride: null,
  };

  return {
    ok: true,
    project: {
      ...nextProject,
      portGroups: [...nextProject.portGroups, rearGroup, frontGroup],
      ports: [...nextProject.ports, ...rearPorts, ...frontPorts],
    },
  };
}

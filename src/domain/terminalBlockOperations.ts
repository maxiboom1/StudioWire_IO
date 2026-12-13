import { PRODUCTION_LOCK } from './modePolicy';
import { isConnectorAssignedToCategory } from './connectorCompatibility';
import { makeUniqueId } from './id';
import { reconcileTopology } from './numberingPolicy';
import { relabelCableEndpoints } from './cableEndpointLabels';
import { formatPortLabel } from './portLabels';
import { findProjectItemNameConflict, formatProjectItemNameConflict } from './projectItemNames';
import { validateRackPlacement } from './rackPlacement';
import type { Device, Port, PortGroup, ProjectRoot } from './types';
import type { TerminalBlockEditInput } from '../state/projectTypes';

export type EditTerminalBlockResult = { ok: true; project: ProjectRoot } | { ok: false; error: string };

export function editTerminalBlockInProject(
  project: ProjectRoot,
  input: TerminalBlockEditInput,
  timestamp: string,
): EditTerminalBlockResult {
  if (project.project.mode === 'production') return { ok: false, error: PRODUCTION_LOCK };
  if (input.expectedProject && project !== input.expectedProject)
    return { ok: false, error: 'The project changed. Reopen Edit TB before saving.' };
  if (
    project.settings.connectorTypes.find((connector) => connector.id === input.connectorTypeId)?.mode ===
    'multi'
  ) {
    return { ok: false, error: 'Terminal blocks currently support single-channel connectors only.' };
  }
  const device = project.devices.find((candidate) => candidate.id === input.deviceId);

  if (!device || device.kind !== 'terminal_block') {
    return { ok: false, error: 'TB edit blocked: selected terminal block no longer exists.' };
  }

  if (!input.name.trim()) {
    return { ok: false, error: 'TB edit blocked: name is required.' };
  }

  const nameConflict = findProjectItemNameConflict(project, input.name, {
    id: device.id,
    type: 'terminal block',
  });

  if (nameConflict) {
    return { ok: false, error: `TB edit blocked: ${formatProjectItemNameConflict(nameConflict)}` };
  }

  if (!Number.isSafeInteger(input.count) || input.count <= 0) {
    return { ok: false, error: 'TB edit blocked: connector count must be positive.' };
  }

  const category = project.settings.categories.find((candidate) => candidate.id === input.categoryId);

  if (!category) {
    return { ok: false, error: 'TB edit blocked: select a valid category.' };
  }

  if (
    !project.settings.connectorTypes.some((candidate) => candidate.id === input.connectorTypeId) ||
    !isConnectorAssignedToCategory(project.settings, input.categoryId, input.connectorTypeId)
  ) {
    return { ok: false, error: 'TB edit blocked: select a connector assigned to the category.' };
  }

  const rack = project.racks.find((candidate) => candidate.id === input.rackId);

  if (!rack) {
    return { ok: false, error: 'TB edit blocked: select a valid rack.' };
  }

  const nextDevice: Device = {
    ...device,
    name: input.name.trim(),
    categoryId: input.categoryId,
    locationId: rack.locationId,
    subLocationId: device.locationId === rack.locationId ? device.subLocationId : null,
    labelPrefix: normalizeTerminalBlockPrefix(input.labelPrefix || input.name),
    rackId: rack.id,
    rackSizeRu: 1,
    rackBottomRu: input.rackBottomRu,
    notes: input.notes.trim(),
    updatedAt: timestamp,
  };
  const placementProject = {
    ...project,
    devices: project.devices.map((candidate) => (candidate.id === device.id ? nextDevice : candidate)),
  };
  const placement = validateRackPlacement(placementProject, {
    deviceId: device.id,
    targetRackId: rack.id,
    targetBottomRu: input.rackBottomRu,
  });

  if (!placement.ok) {
    return { ok: false, error: `TB edit blocked: ${placement.message}` };
  }

  const deviceGroups = project.portGroups.filter((group) => group.deviceId === device.id);
  const rearGroup = deviceGroups.find((group) => group.direction === 'rear');
  const frontGroup = deviceGroups.find((group) => group.direction === 'front');

  if (!rearGroup || !frontGroup) {
    return { ok: false, error: 'TB edit blocked: rear or front interface is missing.' };
  }

  const cablePrefix = category.defaultCablePrefix;
  const nextGroups = project.portGroups.map((group) => {
    if (group.id !== rearGroup.id && group.id !== frontGroup.id) {
      return group;
    }

    return {
      ...group,
      categoryId: input.categoryId,
      connectorTypeId: input.connectorTypeId,
      count: input.count,
      connectorCount: input.count,
      cablePrefix,
      firstCableNumber: null,
      lastCableNumber: null,
      numberingRangeIds: [],
      createPlannedCables: false,
      locked: true,
    };
  });
  const nextGroupsById = new Map(nextGroups.map((group) => [group.id, group] as const));
  const keptPorts = project.ports
    .filter((port) => port.deviceId !== device.id || port.index <= input.count)
    .map((port) => {
      if (port.deviceId !== device.id) {
        return port;
      }

      const group = nextGroupsById.get(port.portGroupId);

      return group ? updateTerminalBlockPort(port, group, nextDevice) : port;
    });
  const existingPortKeys = new Set(
    keptPorts
      .filter((port) => port.deviceId === device.id)
      .map((port) => `${port.portGroupId}:${port.index}`),
  );
  const appendedPorts = [rearGroup.id, frontGroup.id].flatMap((groupId) => {
    const group = nextGroupsById.get(groupId);

    if (!group) {
      return [];
    }

    return Array.from({ length: input.count }, (_, offset) => offset + 1)
      .filter((index) => !existingPortKeys.has(`${group.id}:${index}`))
      .map((index) => createTerminalBlockPort(group, nextDevice, index));
  });
  const nextPorts = [...keptPorts, ...appendedPorts];

  const edited = { ...placementProject, portGroups: nextGroups, ports: nextPorts };
  if (
    rearGroup.count !== input.count ||
    rearGroup.connectorTypeId !== input.connectorTypeId ||
    rearGroup.categoryId !== input.categoryId
  ) {
    try {
      return { ok: true, project: reconcileTopology(project, edited) };
    } catch (error) {
      return {
        ok: false,
        error: `TB edit blocked: ${error instanceof Error ? error.message : 'Invalid I/O configuration.'}`,
      };
    }
  }
  const labels = new Map(nextPorts.filter((port) => port.deviceId === device.id).map((p) => [p.id, p.label]));
  return {
    ok: true,
    project: { ...edited, cables: project.cables.map((cable) => relabelCableEndpoints(cable, labels)) },
  };
}

function updateTerminalBlockPort(port: Port, group: PortGroup, device: Device): Port {
  return {
    ...port,
    name: `${group.name} ${port.index}`,
    label: formatPortLabel(group.portLabelPattern, device.labelPrefix, port.index, group.name),
    direction: group.direction === 'front' ? 'front' : 'rear',
    categoryId: group.categoryId,
    connectorTypeId: group.connectorTypeId,
    plannedCableId: null,
  };
}

function createTerminalBlockPort(group: PortGroup, device: Device, index: number): Port {
  return updateTerminalBlockPort(
    {
      id: makeUniqueId('port', group.id),
      deviceId: device.id,
      portGroupId: group.id,
      index,
      connectorIndex: index,
      channelIndex: 1,
      name: '',
      label: '',
      devicePortLabelOverride: null,
      direction: group.direction === 'front' ? 'front' : 'rear',
      categoryId: group.categoryId,
      connectorTypeId: group.connectorTypeId,
      plannedCableId: null,
      notes: '',
    },
    group,
    device,
  );
}

export function normalizeTerminalBlockPrefix(value: string): string {
  return (
    value
      .trim()
      .toUpperCase()
      .replace(/[\s_]+/g, '-')
      .replace(/[^A-Z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'TB'
  );
}

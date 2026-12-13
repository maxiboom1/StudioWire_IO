import type { Device, PortGroup, ProjectRoot } from '../../domain/types';
import type {
  EditDeviceInput,
  DeviceDraft,
  EditDevicePortGroupOrderItem,
  DevicePortGroupDraft,
} from '../../state/projectTypes';
import { normalizeDeviceToken, type DevicePortGroupForm } from './addDeviceDraft';

export interface ExistingPortGroupForm extends DevicePortGroupForm {
  id: string;
  existingDevicePortLabels: Array<{ portId: string; label: string }> | null;
}

export function createEditDeviceDraft(device: Device): DeviceDraft {
  return {
    id: device.id,
    name: device.name,
    code: device.kind === 'terminal_block' ? '' : (device.code ?? ''),
    manufacturer: device.kind === 'terminal_block' ? '' : (device.manufacturer ?? ''),
    model: device.kind === 'terminal_block' ? '' : (device.model ?? ''),
    kind: device.kind === 'frame' ? 'frame' : 'device',
    equipmentType: device.equipmentType,
    frameTypeId: device.frameTypeId,
    slotCount: device.slotCount,
    slotSpan: device.slotSpan,
    categoryId: device.categoryId,
    locationId: device.locationId,
    subLocationId: device.subLocationId,
    role: device.kind === 'terminal_block' ? '' : (device.role ?? ''),
    labelPrefix: device.labelPrefix,
    mountType: device.mountType,
    rackId: device.rackId,
    rackSizeRu: device.rackSizeRu,
    rackBottomRu: device.rackBottomRu,
    notes: device.notes,
  };
}

export function createExistingPortGroupForms(
  project: ProjectRoot,
  deviceId: string,
): ExistingPortGroupForm[] {
  return project.portGroups
    .filter((group) => group.deviceId === deviceId)
    .map((group) => ({
      ...groupToForm(project, group),
      id: group.id,
      localId: group.id,
    }));
}

export function createEditDeviceCommandInput(
  device: DeviceDraft,
  existingGroups: ExistingPortGroupForm[],
  newGroups: DevicePortGroupForm[],
  portGroupOrder?: EditDevicePortGroupOrderItem[],
  original?: ProjectRoot,
): EditDeviceInput {
  const source = original?.devices.find((item) => item.id === device.id);
  const codeChanged = device.code !== source?.code;
  const code = codeChanged ? normalizeDeviceToken(device.code || device.name) : device.code;
  const kept = new Set(existingGroups.map((group) => group.id));
  const originalGroups = original?.portGroups.filter((group) => group.deviceId === device.id) ?? [];
  const toDraft = (group: DevicePortGroupForm): DevicePortGroupDraft => ({
    name: group.name.trim(),
    direction: group.direction,
    categoryId: group.categoryId,
    connectorTypeId: group.connectorTypeId,
    connectorCount: group.connectorCount,
    count: Number(group.count),
    channelDirections: group.channelDirections,
    portLabelPattern: group.portLabelPattern,
    devicePortLabelPattern: group.devicePortLabelPattern?.trim() || null,
    cablePrefix: group.cablePrefix,
    createPlannedCables: group.createPlannedCables,
    firstCableNumber: null,
    colorOverride: group.colorOverride,
  });

  return {
    deviceId: device.id ?? '',
    expectedProject: original,
    deviceUpdates: {
      name: device.name.trim(),
      code,
      manufacturer: device.manufacturer,
      model: device.model,
      equipmentType: device.equipmentType,
      frameTypeId: device.frameTypeId,
      slotCount: device.slotCount,
      slotSpan: device.slotSpan,
      categoryId: device.categoryId,
      locationId: device.locationId,
      subLocationId: device.subLocationId,
      role: device.role,
      labelPrefix: codeChanged ? code : device.labelPrefix,
      notes: device.notes,
      rackSizeRu: device.rackSizeRu,
    },
    existingPortGroups: existingGroups.map((group) => ({
      id: group.id,
      name: group.name.trim(),
      portLabelPattern: group.portLabelPattern,
      devicePortLabelPattern: group.devicePortLabelPattern?.trim() || null,
      devicePortLabels: group.existingDevicePortLabels,
      colorOverride: group.colorOverride,
      ...(original?.project.mode === 'production' ? {} : { topology: toDraft(group) }),
    })),
    removedPortGroupIds: originalGroups.filter((group) => !kept.has(group.id)).map((group) => group.id),
    newPortGroups: newGroups.map((group) => ({ ...toDraft(group), localId: group.localId })),
    portGroupOrder,
  };
}

function groupToForm(project: ProjectRoot, group: PortGroup): Omit<ExistingPortGroupForm, 'id' | 'localId'> {
  return {
    name: group.name,
    direction: group.direction,
    categoryId: group.categoryId,
    connectorTypeId: group.connectorTypeId,
    count: group.count,
    connectorCount: group.connectorCount,
    channelDirections: project.ports
      .filter((port) => port.portGroupId === group.id)
      .sort((a, b) => a.index - b.index)
      .map((port) => port.direction),
    portLabelPattern: group.portLabelPattern,
    devicePortLabelPattern: group.devicePortLabelPattern,
    devicePortLabels: null,
    existingDevicePortLabels:
      group.devicePortLabelMode === 'manual'
        ? project.ports
            .filter((port) => port.portGroupId === group.id)
            .sort((left, right) => left.index - right.index)
            .map((port) => ({ portId: port.id, label: port.devicePortLabelOverride ?? port.label }))
        : null,
    cablePrefix: group.cablePrefix,
    firstCableNumber: group.firstCableNumber,
    createPlannedCables: group.createPlannedCables,
    colorOverride: group.colorOverride,
  };
}

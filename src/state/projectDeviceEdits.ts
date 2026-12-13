import { relabelCableEndpoints } from '../domain/cableEndpointLabels';
import { getFrameDeviceError, syncFrameCardLocations } from '../domain/frameOperations';
import { makeUniqueId } from '../domain/id';
import { cleanEditedDeviceViews, editInterface } from '../domain/deviceTopology';
import { reconcileTopology } from '../domain/numberingPolicy';
import { validateRackPlacement } from '../domain/rackPlacement';
import { findProjectItemNameConflict, formatProjectItemNameConflict } from '../domain/projectItemNames';
import { normalizeSubLocationForLocation } from '../domain/subLocations';
import { PRODUCTION_LOCK } from '../domain/modePolicy';
import type { Device, ProjectRoot } from '../domain/types';
import type { EditDeviceInput } from './projectTypes';

export function editDeviceInProject(
  project: ProjectRoot,
  input: EditDeviceInput,
  timestamp: string,
): { ok: true; project: ProjectRoot } | { ok: false; error: string } {
  const device = project.devices.find((candidate) => candidate.id === input.deviceId);

  if (!device) {
    return { ok: false, error: 'Device edit blocked: selected device no longer exists.' };
  }

  if (device.kind === 'terminal_block') {
    return { ok: false, error: 'Device edit blocked: terminal blocks use the TB workflow.' };
  }

  const nameConflict = findProjectItemNameConflict(project, input.deviceUpdates.name, {
    id: device.id,
    type: 'device',
  });

  if (nameConflict) {
    return {
      ok: false,
      error: `Device edit blocked: ${formatProjectItemNameConflict(nameConflict)}`,
    };
  }

  const locationExists = project.locations.some((location) => location.id === input.deviceUpdates.locationId);

  if (!locationExists) {
    return { ok: false, error: 'Device edit blocked: select a valid location.' };
  }

  if (input.expectedProject && input.expectedProject !== project)
    return { ok: false, error: 'The project changed. Reopen Edit Device before saving.' };
  if (
    !input.deviceUpdates.name.trim() ||
    !input.deviceUpdates.code.trim() ||
    !project.settings.categories.some((item) => item.id === input.deviceUpdates.categoryId)
  )
    return { ok: false, error: 'Enter a Device Name, sub-name and valid category.' };

  const assignedRack = device.rackId ? project.racks.find((rack) => rack.id === device.rackId) : null;
  const labelPrefix =
    input.deviceUpdates.labelPrefix.trim() ||
    input.deviceUpdates.code.trim() ||
    input.deviceUpdates.name.trim();
  const locationId =
    device.mountType === 'rack'
      ? (assignedRack?.locationId ?? device.locationId)
      : input.deviceUpdates.locationId;
  const nextDevice: Device = {
    ...device,
    equipmentType: input.deviceUpdates.equipmentType ?? device.equipmentType,
    mountType:
      (input.deviceUpdates.equipmentType ?? device.equipmentType) === 'frame_card' && !device.frameId
        ? 'non_rack'
        : device.mountType,
    frameTypeId:
      input.deviceUpdates.frameTypeId === undefined ? device.frameTypeId : input.deviceUpdates.frameTypeId,
    slotCount: input.deviceUpdates.slotCount === undefined ? device.slotCount : input.deviceUpdates.slotCount,
    slotSpan: input.deviceUpdates.slotSpan ?? device.slotSpan,
    name: input.deviceUpdates.name.trim(),
    code: input.deviceUpdates.code.trim(),
    manufacturer: input.deviceUpdates.manufacturer ?? '',
    model: input.deviceUpdates.model ?? '',
    categoryId: input.deviceUpdates.categoryId,
    locationId,
    subLocationId: normalizeSubLocationForLocation(project, input.deviceUpdates.subLocationId, locationId),
    role: input.deviceUpdates.role ?? '',
    labelPrefix,
    notes: input.deviceUpdates.notes,
    rackSizeRu: input.deviceUpdates.rackSizeRu,
    updatedAt: timestamp,
  };
  const frameError = getFrameDeviceError(project, nextDevice);
  if (frameError) return { ok: false, error: frameError };

  const updated = { ...project, devices: project.devices.map((d) => (d.id === device.id ? nextDevice : d)) };
  if (nextDevice.mountType === 'rack' && nextDevice.rackId && nextDevice.rackSizeRu !== device.rackSizeRu) {
    const placement = validateRackPlacement(updated, {
      deviceId: device.id,
      targetRackId: nextDevice.rackId,
      targetBottomRu: nextDevice.rackBottomRu ?? 0,
    });
    if (!placement.ok) return { ok: false, error: placement.message };
  }
  try {
    return { ok: true, project: editInterfaces(project, syncFrameCardLocations(updated), nextDevice, input) };
  } catch (error) {
    return {
      ok: false,
      error: `Device edit blocked: ${error instanceof Error ? error.message : 'Invalid I/O configuration.'}`,
    };
  }
}

function editInterfaces(
  before: ProjectRoot,
  updated: ProjectRoot,
  device: Device,
  input: EditDeviceInput,
): ProjectRoot {
  const existing = before.portGroups.filter((group) => group.deviceId === device.id);
  const byId = new Map(existing.map((group) => [group.id, group]));
  const allIds = [...input.existingPortGroups.map(({ id }) => id), ...(input.removedPortGroupIds ?? [])];
  if (
    allIds.length !== existing.length ||
    new Set(allIds).size !== existing.length ||
    allIds.some((id) => !byId.has(id))
  ) {
    throw new Error('The interface list changed. Reopen Edit Device.');
  }
  const kept = new Map(
    input.existingPortGroups.map((edit) => [edit.id, editInterface(before, device, edit, byId.get(edit.id))]),
  );
  const added = new Map(
    input.newPortGroups.map((draft) => [
      draft.localId,
      editInterface(before, device, {
        id: makeUniqueId('port-group', device.id),
        name: draft.name,
        portLabelPattern: draft.portLabelPattern,
        colorOverride: draft.colorOverride,
        devicePortLabelPattern: draft.devicePortLabelPattern,
        topology: draft,
      }),
    ]),
  );
  const ordered = input.portGroupOrder?.map((item) => {
    const entry = item.kind === 'existing' ? kept.get(item.id) : added.get(item.localId);
    if (!entry) throw new Error('Invalid interface order.');
    return entry;
  }) ?? [...kept.values(), ...added.values()];
  if (ordered.length !== kept.size + input.newPortGroups.length || new Set(ordered).size !== ordered.length) {
    throw new Error('Each interface must appear exactly once.');
  }

  const production = before.project.mode === 'production';
  const originalDevice = before.devices.find((d) => d.id === device.id)!;
  const originalPorts = new Map(
    before.ports.filter((port) => port.deviceId === device.id).map((port) => [port.id, port]),
  );
  if (
    production &&
    (differentFields({ ...device, updatedAt: originalDevice.updatedAt }, originalDevice) ||
      existing.some(
        (group, i) =>
          ordered[i]?.group.id !== group.id || ordered[i].changed || differentFields(ordered[i].group, group),
      ) ||
      [...kept.values()].some(({ ports }) =>
        ports.some((port) => {
          const prior = originalPorts.get(port.id);
          return (
            prior?.devicePortLabelOverride !== port.devicePortLabelOverride || prior.label !== port.label
          );
        }),
      ))
  )
    throw new Error(PRODUCTION_LOCK);

  const changed =
    ordered.length !== existing.length ||
    ordered.some((row, i) => row.changed || row.group.id !== existing[i]?.id);
  const index = before.portGroups.findIndex((group) => group.deviceId === device.id);
  const portGroups = before.portGroups.filter((group) => group.deviceId !== device.id);
  portGroups.splice(index < 0 ? portGroups.length : index, 0, ...ordered.map(({ group }) => group));

  // Preserve the stored order of surviving ports. Display order comes from the interface and channel indices.
  const byPort = new Map(ordered.flatMap(({ ports }) => ports.map((p) => [p.id, p] as const)));
  const ports = before.ports.flatMap((port) => {
    if (port.deviceId !== device.id) return [port];
    const keptPort = byPort.get(port.id);
    byPort.delete(port.id);
    return keptPort ? [keptPort] : [];
  });
  ports.push(...byPort.values());
  const after = { ...updated, portGroups, ports };
  if (changed) {
    return reconcileTopology(before, { ...after, views: cleanEditedDeviceViews(before, after, device.id) });
  }
  const portLabels = new Map(ports.filter((port) => port.deviceId === device.id).map((p) => [p.id, p.label]));
  return { ...after, cables: before.cables.map((cable) => relabelCableEndpoints(cable, portLabels)) };
}

// Records here contain only scalar metadata or references to unchanged range lists.
// JSON imports may have any property order.
function differentFields<T extends object>(proposed: T, original: T): boolean {
  return (Object.keys(proposed) as (keyof T)[]).some((key) => proposed[key] !== original[key]);
}

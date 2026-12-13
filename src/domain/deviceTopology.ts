import { getGeneralCableTypeError } from './cableTypes';
import { isHexColor } from './colors';
import { isConnectorAssignedToCategory } from './connectorCompatibility';
import { createDevicePorts, resolveConnectorTopology } from './connectorTopology';
import { makeUniqueId } from './id';
import { formatPortLabel } from './portLabels';
import { resolveViewPortRange } from './viewPortRanges';
import type { Device, Port, PortGroup, ProjectRoot, ViewLineEndpoint } from './types';
import type { DevicePortGroupDraft, ExistingDevicePortGroupEdit } from '../state/projectTypes';

type EditedInterface = { group: PortGroup; ports: Port[]; changed: boolean };

function validateDraft(project: ProjectRoot, draft: DevicePortGroupDraft, adding: boolean) {
  if (!Number.isSafeInteger(draft.count) || draft.count < 1) throw new Error('Enter a positive port count.');
  if (
    !project.settings.categories.some((category) => category.id === draft.categoryId) ||
    !isConnectorAssignedToCategory(project.settings, draft.categoryId, draft.connectorTypeId)
  )
    throw new Error('Select a connector assigned to the interface category.');
  if (!project.settings.cablePrefixes.some((prefix) => prefix.prefix === draft.cablePrefix))
    throw new Error('Select a category with a valid cable prefix.');
  if (draft.createPlannedCables) {
    const error = getGeneralCableTypeError(project, draft.categoryId);
    if (error) throw new Error(error);
    const first = draft.firstCableNumber;
    if (
      adding &&
      first !== null &&
      project.numberingLedgers
        .find(({ prefix }) => prefix === draft.cablePrefix)
        ?.ranges.some(
          (range) =>
            range.status === 'reserved_gap' && range.from <= first + draft.count - 1 && range.to >= first,
        )
    )
      throw new Error('cable allocation failed because the requested numbers are reserved.');
  }
  if (
    draft.devicePortLabels &&
    (draft.devicePortLabels.length !== draft.count || draft.devicePortLabels.some((label) => !label.trim()))
  )
    throw new Error('Manual labels must include one non-empty label per port.');
  const topology = resolveConnectorTopology(project.settings, draft);
  if (topology.errors.length) throw new Error(topology.errors[0]);
  if (topology.directions.some((direction) => direction === 'rear' || direction === 'front'))
    throw new Error('Invalid channel direction.');
  return topology;
}

export function editInterface(
  project: ProjectRoot,
  device: Device,
  edit: ExistingDevicePortGroupEdit,
  previous?: PortGroup,
): EditedInterface {
  const draft = edit.topology;
  const previousPorts = previous
    ? project.ports.filter((p) => p.portGroupId === previous.id).sort((a, b) => a.index - b.index)
    : [];
  if (!edit.name.trim()) throw new Error('I/O Name is required.');
  if (!edit.portLabelPattern.trim()) throw new Error('Cable Label Pattern is required.');
  if (edit.colorOverride != null && !isHexColor(edit.colorOverride))
    throw new Error('Invalid interface color.');
  const groupBase = {
    id: edit.id,
    deviceId: device.id,
    name: edit.name.trim(),
    portLabelPattern: edit.portLabelPattern,
    devicePortLabelPattern:
      edit.devicePortLabelPattern === undefined
        ? (previous?.devicePortLabelPattern ?? null)
        : edit.devicePortLabelPattern?.trim() || null,
    devicePortLabelMode:
      edit.devicePortLabels === undefined
        ? (previous?.devicePortLabelMode ?? (draft?.devicePortLabels ? 'manual' : 'pattern'))
        : edit.devicePortLabels
          ? ('manual' as const)
          : ('pattern' as const),
    colorOverride: edit.colorOverride === undefined ? (previous?.colorOverride ?? null) : edit.colorOverride,
  };
  const labels = new Map(edit.devicePortLabels?.map((item) => [item.portId, item.label.trim()]));
  if (
    edit.devicePortLabels &&
    (edit.devicePortLabels.length !== previousPorts.length || previousPorts.some((p) => !labels.get(p.id)))
  )
    throw new Error('Manual labels must cover every original channel exactly once.');

  let group: PortGroup;
  let ports = previousPorts;
  let changed = !previous;
  if (draft) {
    const topology = validateDraft(project, draft, !previous);
    group = {
      ...groupBase,
      categoryId: draft.categoryId,
      direction: topology.direction,
      connectorTypeId: draft.connectorTypeId,
      connectorCount: topology.connectorCount,
      count: topology.count,
      cablePrefix: draft.cablePrefix,
      createPlannedCables: draft.createPlannedCables,
      locked: previous?.locked ?? true,
      firstCableNumber: previous?.firstCableNumber ?? null,
      lastCableNumber: previous?.lastCableNumber ?? null,
      numberingRangeIds: previous?.numberingRangeIds ?? [],
    };
    changed =
      !previous ||
      previous.categoryId !== group.categoryId ||
      previous.connectorTypeId !== group.connectorTypeId ||
      previous.connectorCount !== group.connectorCount ||
      previous.count !== group.count ||
      previous.createPlannedCables !== group.createPlannedCables ||
      previous.cablePrefix !== group.cablePrefix ||
      previousPorts.some((p, i) => p.direction !== topology.directions[i]);
    if (changed) {
      // A connector's channel survives even when a change of capacity shifts its row index.
      const byChannel = new Map(previousPorts.map((p) => [channel(p), p]));
      ports = createDevicePorts(project.settings, device, group.id, draft).map((p) => {
        const existing = byChannel.get(channel(p));
        return existing
          ? {
              ...p,
              id: existing.id,
              notes: existing.notes,
              plannedCableId: existing.plannedCableId,
              devicePortLabelOverride: existing.devicePortLabelOverride,
            }
          : { ...p, id: makeUniqueId('port', group.id) };
      });
    }
  } else if (previous) {
    group = { ...previous, ...groupBase };
  } else {
    throw new Error('Interface definition is missing.');
  }

  const nextPorts = ports.map((p) => ({
    ...p,
    name: `${group.name} ${p.index}`,
    label: formatPortLabel(group.portLabelPattern, device.labelPrefix, p.index, group.name),
    devicePortLabelOverride:
      group.devicePortLabelMode === 'pattern'
        ? null
        : (labels.get(p.id) ??
          p.devicePortLabelOverride ??
          formatPortLabel(
            group.devicePortLabelPattern ?? group.portLabelPattern,
            device.labelPrefix,
            p.index,
            group.name,
          )),
  }));
  return { group, ports: nextPorts, changed };
}

function channel(port: Port) {
  return `${port.connectorIndex}/${port.channelIndex}`;
}

export function cleanEditedDeviceViews(before: ProjectRoot, after: ProjectRoot, deviceId: string) {
  const kept = new Set(after.ports.filter((p) => p.deviceId === deviceId).map((p) => p.id));
  const removed = new Set(
    before.ports.filter((p) => p.deviceId === deviceId && !kept.has(p.id)).map((p) => p.id),
  );
  return after.views.map((view) => {
    const placement = view.placements.find((p) => p.sourceType === 'device' && p.sourceId === deviceId);
    if (!placement) return view;
    const removedRanges = new Set<string>();
    const covered = new Set<string>();
    const annotations = view.annotations.filter((a) => {
      if (a.kind !== 'port_range' || a.placementId !== placement.id) return true;
      const rows = resolveViewPortRange(after, view, a);
      const ports = rows?.ports.slice(rows.startIndex, rows.endIndex + 1);
      if (!ports || ports.some((p) => covered.has(p.id))) {
        removedRanges.add(a.id);
        return false;
      }
      for (const p of ports) covered.add(p.id);
      return true;
    });
    const invalid = (end: ViewLineEndpoint) =>
      end.placementId === placement.id &&
      (end.kind === 'port' ? removed.has(end.portId) : removedRanges.has(end.annotationId));
    const lines = view.lines.filter((line) => !invalid(line.from) && !invalid(line.to));
    return removedRanges.size || lines.length !== view.lines.length ? { ...view, lines, annotations } : view;
  });
}

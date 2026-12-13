import type { Cable, Device, Endpoint, Port, PortGroup, ProjectRoot } from './types';

export const changeKinds = [
  'Added',
  'Removed',
  'Modified',
  'Connected',
  'Rerouted',
  'Retired',
  'Disconnected',
] as const;
type Kind = (typeof changeKinds)[number];
export interface UpgradeChange {
  kind: Kind;
  objectType: 'device' | 'portGroup' | 'port' | 'cable';
  objectId: string;
  label: string;
  before: string;
  after: string;
  deviceIds: string[];
  devices: string[];
  cableNumber: string | null;
}
export interface UpgradeReport {
  startedAt: string;
  completedAt: string;
  changes: UpgradeChange[];
}

type Value = string | number | boolean | null | undefined;
interface Row {
  id: string;
  label: string;
  deviceIds: string[];
  cable?: Cable;
  fields: Record<string, Value>;
}

function byId<T extends { id: string }>(items: T[]) {
  return new Map(items.map((item) => [item.id, item]));
}

// Rank only interfaces present on the same device in both snapshots. Inserting or removing
// a sibling must not make every subsequent interface appear to be reordered.
function interfaceOrder(groups: PortGroup[], other: PortGroup[]) {
  const peers = byId(other);
  const counts = new Map<string, number>();
  const order = new Map<string, number>();
  for (const group of groups) {
    if (peers.get(group.id)?.deviceId !== group.deviceId) continue;
    const position = (counts.get(group.deviceId) ?? 0) + 1;
    counts.set(group.deviceId, position);
    order.set(group.id, position);
  }
  return order;
}

function describe(project: ProjectRoot, other: ProjectRoot) {
  const { settings } = project;
  const devices = byId(project.devices);
  const ports = byId(project.ports);
  const order = interfaceOrder(project.portGroups, other.portGroups);
  const names = byId([
    ...settings.categories,
    ...settings.connectorTypes,
    ...settings.frameTypes,
    ...settings.cableTypes,
  ]);
  const deviceName = (id: string) => devices.get(id)?.name ?? id;
  function endpointLabel(endpoint: Endpoint) {
    const port = ports.get(endpoint.id ?? '');
    return port ? `${deviceName(port.deviceId)} · ${port.label}` : endpoint.label;
  }
  function device(item: Device): Row {
    const kind =
      item.kind === 'terminal_block'
        ? 'Terminal block'
        : item.kind === 'frame'
          ? 'Frame'
          : item.equipmentType === 'frame_card'
            ? 'Card'
            : 'Device';
    return {
      id: item.id,
      label: item.name,
      deviceIds: [item.id],
      fields: {
        Hardware: kind,
        Name: item.name,
        'Sub-name': item.code,
        Manufacturer: item.manufacturer,
        Model: item.model,
        Category: item.categoryId,
        'Frame family': item.frameTypeId,
        Slots: item.slotCount,
        Span: item.equipmentType === 'frame_card' ? item.slotSpan : null,
        RU: item.rackSizeRu,
        'Label prefix': item.labelPrefix,
      },
    };
  }
  function group(item: PortGroup): Row {
    return {
      id: item.id,
      label: `${deviceName(item.deviceId)} · ${item.name}`,
      deviceIds: [item.deviceId],
      fields: {
        'I/O Name': item.name,
        'Relative order': order.get(item.id),
        Connector: item.connectorTypeId,
        Category: item.categoryId,
        Quantity: item.connectorCount,
        Channels: item.count,
        Direction: item.direction,
        'Cable label': item.portLabelPattern,
        'Device label': item.devicePortLabelPattern,
        'Device label mode': item.devicePortLabelMode,
        AUTO: item.createPlannedCables,
        Prefix: item.cablePrefix,
      },
    };
  }
  function port(item: Port): Row {
    return {
      id: item.id,
      label: `${deviceName(item.deviceId)} · ${item.label}`,
      deviceIds: [item.deviceId],
      fields: {
        Port: item.label,
        'Device label': item.devicePortLabelOverride,
        Direction: item.direction,
        Connector: item.connectorTypeId,
        'Connector index': item.connectorIndex,
        Channel: item.channelIndex,
        Category: item.categoryId,
      },
    };
  }
  function cable(item: Cable): Row {
    const ends = [item.sideAEndpoint, item.sideBEndpoint];
    const deviceIds = ends.flatMap((end) => {
      const port = ports.get(end.id ?? '');
      return port ? [port.deviceId] : [];
    });
    const route = ends
      .filter((end) => end.type !== 'unknown')
      .map(endpointLabel)
      .join(' ↔ ');
    return {
      id: item.id,
      label: item.number,
      deviceIds,
      cable: item,
      fields: {
        Status: item.status,
        Route: route,
        Type: item.cableTypeId,
        Notes: item.notes,
      },
    };
  }
  function display(row: Row | undefined, keys: string[]) {
    if (!row) return '';
    return (
      keys
        .map((key) => {
          const value = row.fields[key];
          if (value == null || value === '') return '';
          const named = ['Category', 'Connector', 'Type', 'Frame family'].includes(key);
          const label = named && typeof value === 'string' ? (names.get(value)?.name ?? value) : value;
          if (key === 'Status' || key === 'Route') return String(label);
          return `${key} ${typeof label === 'boolean' ? (label ? 'on' : 'off') : label}`;
        })
        .filter(Boolean)
        .join(' · ') || 'Unset'
    );
  }
  return { deviceName, display, device, group, port, cable };
}

function sameRoute(left: Cable, right: Cable) {
  // Physical ends are neutral, so opening a crosspoint from its opposite end is not a reroute.
  const a = left.sideAEndpoint.id;
  const b = left.sideBEndpoint.id;
  const x = right.sideAEndpoint.id;
  const y = right.sideBEndpoint.id;
  return (a === x && b === y) || (a === y && b === x);
}

function changeKind(before: Row | undefined, after: Row | undefined): Kind {
  if (!after) return 'Removed';
  if (after.cable?.status === 'retired') return 'Retired';
  if (!before) return 'Added';
  if (before.cable && after.cable) {
    if (after.cable.status === 'connected') {
      if (before.cable.status !== 'connected') return 'Connected';
      if (!sameRoute(before.cable, after.cable)) return 'Rerouted';
    } else if (before.cable.status === 'connected') return 'Disconnected';
  }
  return 'Modified';
}

export function compareUpgrade(production: ProjectRoot, upgrade: ProjectRoot): UpgradeChange[] {
  const old = describe(production, upgrade);
  const next = describe(upgrade, production);
  const changes: UpgradeChange[] = [];
  function compare<T extends { id: string }>(
    objectType: UpgradeChange['objectType'],
    original: T[],
    current: T[],
    describeOld: (item: T) => Row,
    describeNew: (item: T) => Row,
  ) {
    const originals = byId(original);
    const active = byId(current);
    const ids = new Set([...originals.keys(), ...active.keys()]);
    for (const objectId of ids) {
      const first = originals.get(objectId);
      const last = active.get(objectId);
      if (first === last && objectType !== 'portGroup') continue;
      const a = first && describeOld(first);
      const b = last && describeNew(last);
      const row = b ?? a;
      if (!row) continue;
      const keys = Object.keys(row.fields);
      const changed = keys.filter((key) => {
        if (!a || !b) return true;
        if (key === 'Route' && a.cable && b.cable) return !sameRoute(a.cable, b.cable);
        return a.fields[key] !== b.fields[key];
      });
      if (changed.length === 0) continue;
      const displayKeys = row.cable ? keys : changed;
      const devices = [
        ...new Set([
          ...(a?.deviceIds ?? []).map(old.deviceName),
          ...(b?.deviceIds ?? []).map(next.deviceName),
        ]),
      ];
      changes.push({
        objectType,
        objectId,
        kind: changeKind(a, b),
        label: row.label,
        before: old.display(a, displayKeys),
        after: next.display(b, displayKeys),
        devices,
        deviceIds: [...new Set([...(b?.deviceIds ?? []), ...(a?.deviceIds ?? [])])],
        cableNumber: row.cable?.number ?? null,
      });
    }
  }
  compare('device', production.devices, upgrade.devices, old.device, next.device);
  compare('portGroup', production.portGroups, upgrade.portGroups, old.group, next.group);
  compare('port', production.ports, upgrade.ports, old.port, next.port);
  compare('cable', production.cables, upgrade.cables, old.cable, next.cable);
  return changes;
}

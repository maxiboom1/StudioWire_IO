import { getCablePortIds } from './connectionLifecycle';
import type { Device, Port, ProjectRoot } from './types';

export interface ConnectionPaths {
  portsById: ReadonlyMap<string, Port>;
  devicesById: ReadonlyMap<string, Device>;
  connectedTo: ReadonlyMap<string, string>;
  terminalSibling: ReadonlyMap<string, string>;
}

export function areChainDirectionsCompatible(a: Port, b: Port, paths: ConnectionPaths) {
  const replacing = new Set([a.id, b.id]);
  const left = traceEquipment(a, replacing, paths);
  const right = traceEquipment(b, replacing, paths);
  return !left || !right || areStandardDirectionsCompatible(left, right);
}

// Walk through the rack side of a TB, ignoring both links the proposal would replace.
function traceEquipment(start: Port, replacing: ReadonlySet<string>, lookup: ConnectionPaths): Port | null {
  let current: Port | undefined = start;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    if (lookup.devicesById.get(current.deviceId)?.kind !== 'terminal_block') return current;
    seen.add(current.id);
    const sibling = lookup.terminalSibling.get(current.id);
    if (!sibling || replacing.has(sibling)) return null;
    const other = lookup.connectedTo.get(sibling);
    if (!other || replacing.has(other)) return null;
    current = lookup.portsById.get(other);
  }
  return null;
}

export function createConnectionPaths(project: ProjectRoot, omitted?: ReadonlySet<string>) {
  const connectedTo = new Map<string, string>();
  for (const cable of project.cables) {
    if (cable.status !== 'connected' || omitted?.has(cable.id)) continue;
    const [a, b] = getCablePortIds(cable);
    if (a && b) {
      connectedTo.set(a, b);
      connectedTo.set(b, a);
    }
  }
  const terminalSibling = new Map<string, string>();
  const terminalPorts = new Map<string, string>();
  for (const port of project.ports) {
    if (port.direction !== 'front' && port.direction !== 'rear') continue;
    const key = `${port.deviceId}:${port.index}`;
    const mate = terminalPorts.get(key);
    if (mate) {
      terminalSibling.set(mate, port.id);
      terminalSibling.set(port.id, mate);
    } else terminalPorts.set(key, port.id);
  }
  return {
    connectedTo,
    terminalSibling,
    portsById: new Map(project.ports.map((port) => [port.id, port])),
    devicesById: new Map(project.devices.map((device) => [device.id, device])),
  };
}

export function areStandardDirectionsCompatible(left: Port, right: Port): boolean {
  const directions = new Set([left.direction, right.direction]);

  if (directions.has('rear') || directions.has('front')) {
    return true;
  }

  if (directions.has('bidirectional')) {
    return true;
  }

  if (directions.has('input') && directions.has('output')) {
    return true;
  }

  return false;
}

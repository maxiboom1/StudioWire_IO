import { getGeneralCableTypeError, getGeneralCableTypeId } from './cableTypes';
import {
  arePortConnectorsCompatible,
  createConnectorCompatibilityLookup,
  type ConnectorCompatibilityLookup,
} from './connectorCompatibility';
import { allocateCableRange, formatCableNumber, getNextSuggestedForPrefix } from './cableNumbers';
import { makeUniqueId } from './id';
import { activeLinks, breakLinks, getCablePortIds, slotCable } from './connectionLifecycle';
import { rebuildAllocations, replenishSlots } from './numberingPolicy';
import type { Cable, Endpoint, Port, ProjectRoot } from './types';
import {
  areChainDirectionsCompatible,
  areStandardDirectionsCompatible,
  createConnectionPaths,
  type ConnectionPaths,
} from './connectionPaths';

export { areStandardDirectionsCompatible } from './connectionPaths';

export { getCablePortIds } from './connectionLifecycle';

export interface ConnectPortsInput {
  fromPortId: string;
  toPortId: string;
  reroute?: { expectedCableIds: string[]; keepCableId: string | null; expectedProject: ProjectRoot };
}

export interface DisconnectPortInput {
  expectedProject?: ProjectRoot;
  portId: string;
}

export interface ConnectionTargetLookup extends ConnectionPaths {
  cablesById: ReadonlyMap<string, Cable>;
  connectorCompatibility: ConnectorCompatibilityLookup;
}

export interface PortConnectionSummary {
  cable: Cable | null;
  isConnected: boolean;
  chainLabel: string;
  chainParts: PortConnectionChainPart[];
}

export type PortConnectionChainPart =
  | {
      type: 'terminal_block';
      label: string;
      marker: string;
      orientation: 'rear-to-front' | 'front-to-rear' | 'front-to-front' | 'rear' | 'front';
      entryPortId: string;
      exitPortId: string | null;
      continuationCable: Cable | null;
    }
  | {
      type: 'port';
      label: string;
      portId: string;
    };

export type ConnectionResult =
  | { ok: true; project: ProjectRoot; message: string }
  | { ok: false; error: string };

function connectedCable(project: ProjectRoot, cable: Cable, from: Port, to: Port): Cable {
  const connected: Cable = {
    ...cable,
    status: 'connected',
    sideAEndpoint: createPortEndpoint(project, from),
    sideBEndpoint: createPortEndpoint(project, to),
    labelTop: from.label,
    labelMiddle: cable.number,
    labelBottom: to.label,
  };
  delete connected.replacement;
  return connected;
}

export function connectPorts(
  project: ProjectRoot,
  input: ConnectPortsInput,
  makeCableId = () => makeUniqueId('cable', 'connection'),
): ConnectionResult {
  const targetStatus = getConnectionTargetStatus(project, input);
  if (!targetStatus.ok) return { ok: false, error: targetStatus.reason };
  const links = activeLinks(project, input.fromPortId, input.toPortId);
  const linkIds = new Set(links.map((cable) => cable.id));
  const upgrading = project.project.mode === 'upgrade' && links.length > 0;
  const choice = input.reroute;
  if (
    (upgrading || choice) &&
    (!upgrading ||
      !choice ||
      choice.expectedProject !== project ||
      choice.expectedCableIds.length !== links.length ||
      links.some((link) => !choice.expectedCableIds.includes(link.id)) ||
      (choice.keepCableId !== null && !linkIds.has(choice.keepCableId)))
  ) {
    return { ok: false, error: 'Review the current connections and choose which cable to use.' };
  }

  try {
    const retainedId = choice?.keepCableId ?? undefined;
    let next = breakLinks(project, linkIds, retainedId);
    if (upgrading) {
      // A physical cable can outlive its original owner. Once the owner leaves
      // the pair, the retained cable belongs to the connection itself.
      if (retainedId) {
        const source = project.ports.find((port) => port.id === input.fromPortId)!;
        const target = project.ports.find((port) => port.id === input.toPortId)!;
        next = {
          ...next,
          cables: next.cables.map((cable) =>
            cable.id === retainedId ? connectedCable(project, cable, source, target) : cable,
          ),
          ports: next.ports.map((port) =>
            port.plannedCableId === retainedId && port.id !== input.fromPortId && port.id !== input.toPortId
              ? { ...port, plannedCableId: null }
              : port,
          ),
        };
      }
      next = replenishSlots(next);
    } else if (links.length) {
      next = rebuildAllocations(next);
    }

    const from = next.ports.find((port) => port.id === input.fromPortId)!;
    const to = next.ports.find((port) => port.id === input.toPortId)!;
    const slots = new Map<string, Port>();
    for (const port of [from, to]) if (port.plannedCableId) slots.set(port.plannedCableId, port);
    const candidates = next.cables.filter((cable) => slots.has(cable.id));
    if (candidates.some((cable) => cable.status === 'retired' || cable.categoryId !== from.categoryId)) {
      return { ok: false, error: 'The selected port has an invalid cable allocation.' };
    }
    const originalIds = upgrading ? new Set(project.cables.map((cable) => cable.id)) : null;
    // "Use new cable" must never silently select a pre-existing spare on the other end.
    let winner = retainedId
      ? links.find((link) => link.id === retainedId)
      : candidates.filter((cable) => !originalIds?.has(cable.id)).sort(compareCableNumbers)[0];

    if (!winner && !retainedId && (upgrading || isTerminalBlockFrontPair(next, from, to))) {
      const category = next.settings.categories.find((item) => item.id === from.categoryId);
      if (!category) return { ok: false, error: 'Connection blocked: port category is missing.' };
      const generalError = getGeneralCableTypeError(next, category.id);
      if (generalError) return { ok: false, error: `Connection blocked: ${generalError}` };
      const prefix = category.defaultCablePrefix;
      const index = getNextSuggestedForPrefix(next, prefix);
      const number = formatCableNumber(prefix, index);
      const id = makeCableId();
      const allocation = allocateCableRange(next, {
        prefix,
        firstCableNumber: index,
        count: 1,
        ownerType: 'connection',
        ownerId: id,
        reason: `Connection ${from.label} to ${to.label}`,
      });
      if (!allocation.allocatedRange) return { ok: false, error: 'Connection allocation failed.' };
      winner = {
        id,
        prefix,
        index,
        number,
        categoryId: category.id,
        cableTypeId: getGeneralCableTypeId(next, category.id),
        status: 'connected',
        sideAEndpoint: createPortEndpoint(next, from),
        sideBEndpoint: createPortEndpoint(next, to),
        labelTop: from.label,
        labelMiddle: number,
        labelBottom: to.label,
        notes: '',
        ...(project.project.mode === 'production' ? { initialSpecification: true } : {}),
      };
      next = { ...allocation.project, cables: [...allocation.project.cables, winner] };
    }

    if (
      !winner ||
      winner.categoryId !== from.categoryId ||
      !next.settings.cableTypes.some(
        (type) => type.id === winner.cableTypeId && type.categoryId === from.categoryId,
      )
    ) {
      return { ok: false, error: 'No compatible cable is available for this connection.' };
    }
    const connected = connectedCable(next, winner, from, to);
    const cables = next.cables.map((cable) => {
      if (cable.id === connected.id) return connected;
      const owner = slots.get(cable.id);
      return owner ? slotCable(cable, owner, 'standby') : cable;
    });
    return {
      ok: true,
      project: { ...next, cables },
      message: `${connected.number} connected ${from.label} to ${to.label}`,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Cable allocation failed.' };
  }
}

export function disconnectPort(project: ProjectRoot, input: DisconnectPortInput): ConnectionResult {
  if (project.project.mode === 'production') {
    return { ok: false, error: 'Start Upgrade to disconnect installed wiring.' };
  }
  if ((project.project.mode === 'upgrade' || input.expectedProject) && input.expectedProject !== project) {
    return { ok: false, error: 'Review the current cable before clearing this connection.' };
  }
  const origin = project.ports.find((port) => port.id === input.portId);
  if (!origin) return { ok: false, error: 'Disconnect blocked: selected port no longer exists.' };
  const links = activeLinks(project, input.portId);
  if (!links.length) return { ok: false, error: 'No active connection to clear.' };

  try {
    const detached = breakLinks(project, new Set(links.map((cable) => cable.id)));
    return {
      ok: true,
      project: project.project.mode === 'upgrade' ? replenishSlots(detached) : rebuildAllocations(detached),
      message: `Connection cleared for ${origin.label}`,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Cable allocation failed.' };
  }
}

export function getConnectionTargetStatus(
  project: ProjectRoot,
  input: ConnectPortsInput,
  lookup?: ConnectionTargetLookup,
): { ok: true } | { ok: false; reason: string } {
  if (input.fromPortId === input.toPortId) {
    return { ok: false, reason: 'Cannot connect a port to itself.' };
  }

  const effectiveLookup = lookup ?? createConnectionTargetLookup(project);
  const fromPort = effectiveLookup.portsById.get(input.fromPortId);
  const toPort = effectiveLookup.portsById.get(input.toPortId);

  if (!fromPort || !toPort) {
    return { ok: false, reason: 'Port is missing.' };
  }

  const { connectedTo } = effectiveLookup;
  if (project.project.mode === 'production' && (connectedTo.has(fromPort.id) || connectedTo.has(toPort.id))) {
    return { ok: false, reason: 'Start Upgrade to change installed wiring.' };
  }
  if (connectedTo.get(fromPort.id) === toPort.id) {
    return { ok: false, reason: 'These ports are already connected.' };
  }

  const connectorStatus = arePortConnectorsCompatible(
    project,
    fromPort,
    toPort,
    effectiveLookup.connectorCompatibility,
  );

  if (!connectorStatus.ok) {
    return connectorStatus;
  }

  const segmentStatus = getSegmentCompatibility(project, fromPort, toPort, effectiveLookup);

  if (!segmentStatus.ok) {
    return segmentStatus;
  }

  if (!areChainDirectionsCompatible(fromPort, toPort, effectiveLookup)) {
    return { ok: false, reason: 'The resulting terminal-block chain would have incompatible directions.' };
  }

  const hasCableSlot = Boolean(
    (fromPort.plannedCableId && effectiveLookup.cablesById.has(fromPort.plannedCableId)) ||
      (toPort.plannedCableId && effectiveLookup.cablesById.has(toPort.plannedCableId)),
  );

  if (!hasCableSlot && !isTerminalBlockFrontPair(project, fromPort, toPort, effectiveLookup)) {
    return { ok: false, reason: 'No planned cable number is available for this pair.' };
  }

  return { ok: true };
}

export function getSegmentCompatibility(
  project: ProjectRoot,
  fromPort: Port,
  toPort: Port,
  lookup?: Pick<ConnectionTargetLookup, 'devicesById'>,
): { ok: true } | { ok: false; reason: string } {
  const fromIsTb = isTerminalBlockPort(project, fromPort, lookup);
  const toIsTb = isTerminalBlockPort(project, toPort, lookup);

  if (!fromIsTb && !toIsTb) {
    return areStandardDirectionsCompatible(fromPort, toPort)
      ? { ok: true }
      : { ok: false, reason: 'Standard device directions are not compatible.' };
  }

  if (fromIsTb && toIsTb) {
    if (fromPort.direction === 'front' && toPort.direction === 'front') {
      return { ok: true };
    }

    return { ok: false, reason: 'TB-to-TB connections are only allowed between front ports.' };
  }

  const tbPort = fromIsTb ? fromPort : toPort;

  if (tbPort.direction === 'rear' || tbPort.direction === 'front') {
    return { ok: true };
  }

  return { ok: false, reason: 'Invalid terminal block port direction.' };
}

export function describePortConnection(project: ProjectRoot, portId: string): PortConnectionSummary {
  const connectedCable = project.cables.find(
    (cable) => cable.status === 'connected' && cableReferencesPort(cable, portId),
  );
  const port = project.ports.find((candidate) => candidate.id === portId) ?? null;
  const slotCable = port?.plannedCableId
    ? (project.cables.find((candidate) => candidate.id === port.plannedCableId) ?? null)
    : null;

  const chainParts = connectedCable ? buildChainParts(project, portId) : [];

  return {
    cable: connectedCable ?? slotCable,
    isConnected: Boolean(connectedCable),
    chainLabel: chainParts
      .map((part) => (part.type === 'terminal_block' ? part.marker : part.label))
      .join(' '),
    chainParts,
  };
}

export function cableReferencesPort(cable: Cable, portId: string): boolean {
  return (
    endpointReferencesPort(cable.sideAEndpoint, portId) || endpointReferencesPort(cable.sideBEndpoint, portId)
  );
}

export function endpointReferencesPort(endpoint: Endpoint, portId: string): boolean {
  return (endpoint.type === 'device_port' || endpoint.type === 'tb_port') && endpoint.id === portId;
}

export function createPortEndpoint(project: ProjectRoot, port: Port): Endpoint {
  return {
    type: isTerminalBlockPort(project, port) ? 'tb_port' : 'device_port',
    id: port.id,
    label: port.label,
  };
}

export function isTerminalBlockPort(
  project: ProjectRoot,
  port: Port,
  lookup?: Pick<ConnectionTargetLookup, 'devicesById'>,
): boolean {
  return (
    (lookup?.devicesById.get(port.deviceId) ?? project.devices.find((device) => device.id === port.deviceId))
      ?.kind === 'terminal_block'
  );
}

function isTerminalBlockFrontPair(
  project: ProjectRoot,
  fromPort: Port,
  toPort: Port,
  lookup?: Pick<ConnectionTargetLookup, 'devicesById'>,
): boolean {
  return (
    fromPort.direction === 'front' &&
    toPort.direction === 'front' &&
    fromPort.categoryId === toPort.categoryId &&
    isTerminalBlockPort(project, fromPort, lookup) &&
    isTerminalBlockPort(project, toPort, lookup)
  );
}

export function createConnectionTargetLookup(project: ProjectRoot): ConnectionTargetLookup {
  return {
    ...createConnectionPaths(project),
    cablesById: new Map(project.cables.map((cable) => [cable.id, cable])),
    connectorCompatibility: createConnectorCompatibilityLookup(project.settings),
  };
}

export function getTbInlineLabel(project: ProjectRoot, port: Port): string {
  const device = project.devices.find((candidate) => candidate.id === port.deviceId);
  const prefix = device?.labelPrefix || device?.name || 'TB';

  return `${prefix}-${String(port.index).padStart(2, '0')}`;
}

function compareCableNumbers(left: Cable, right: Cable): number {
  if (Boolean(left.replacement) !== Boolean(right.replacement)) return left.replacement ? -1 : 1;
  if (left.prefix === right.prefix) {
    return left.index - right.index;
  }

  return left.number.localeCompare(right.number, undefined, { numeric: true });
}

function buildChainParts(project: ProjectRoot, originPortId: string): PortConnectionChainPart[] {
  const path = findDisplayPath(project, originPortId);

  if (path.length <= 1) {
    return [];
  }

  const parts: PortConnectionChainPart[] = [];
  let previousTbKey: string | null = null;

  for (let index = 1; index < path.length; index += 1) {
    const portId = path[index];
    const port = project.ports.find((candidate) => candidate.id === portId);

    if (!port) {
      continue;
    }

    if (isTerminalBlockPort(project, port)) {
      const tbKey = `${port.deviceId}:${port.index}`;

      if (tbKey !== previousTbKey) {
        const nextPort = path[index + 1]
          ? (project.ports.find((candidate) => candidate.id === path[index + 1]) ?? null)
          : null;
        const followingPortId = path[index + 2] ?? null;
        const orientation = getTbMarkerOrientation(project, port, nextPort);
        const label = getTbInlineLabel(project, port);
        const exitPort = isMatchingTbSibling(project, port, nextPort) ? nextPort : null;

        parts.push({
          type: 'terminal_block',
          label,
          marker: formatTbMarker(label, orientation),
          orientation,
          entryPortId: port.id,
          exitPortId: exitPort?.id ?? null,
          continuationCable:
            exitPort && followingPortId
              ? findConnectedCableBetween(project, exitPort.id, followingPortId)
              : null,
        });
      }

      previousTbKey = tbKey;
      continue;
    }

    previousTbKey = null;
    parts.push({ type: 'port', label: port.label, portId: port.id });
  }

  return parts;
}

function getTbMarkerOrientation(
  project: ProjectRoot,
  port: Port,
  nextPort: Port | null,
): Extract<PortConnectionChainPart, { type: 'terminal_block' }>['orientation'] {
  if (isMatchingTbSibling(project, port, nextPort)) {
    if (port.direction === 'rear' && nextPort.direction === 'front') {
      return 'rear-to-front';
    }

    if (port.direction === 'front' && nextPort.direction === 'rear') {
      return 'front-to-rear';
    }

    if (port.direction === 'front' && nextPort.direction === 'front') {
      return 'front-to-front';
    }
  }

  if (port.direction === 'rear') {
    return 'rear';
  }

  return 'front';
}

function formatTbMarker(
  label: string,
  orientation: Extract<PortConnectionChainPart, { type: 'terminal_block' }>['orientation'],
): string {
  if (orientation === 'front-to-rear' || orientation === 'front') {
    return `< ${label} |`;
  }

  if (orientation === 'front-to-front') {
    return `< ${label} >`;
  }

  return `| ${label} >`;
}

function isMatchingTbSibling(project: ProjectRoot, port: Port, nextPort: Port | null): nextPort is Port {
  return Boolean(
    nextPort &&
      isTerminalBlockPort(project, nextPort) &&
      nextPort.deviceId === port.deviceId &&
      nextPort.index === port.index,
  );
}

function findConnectedCableBetween(
  project: ProjectRoot,
  leftPortId: string,
  rightPortId: string,
): Cable | null {
  return (
    project.cables.find(
      (cable) =>
        cable.status === 'connected' &&
        cableReferencesPort(cable, leftPortId) &&
        cableReferencesPort(cable, rightPortId),
    ) ?? null
  );
}

function findDisplayPath(project: ProjectRoot, originPortId: string): string[] {
  const neighbors = buildConnectionNeighbors(project);
  const queue: string[][] = [[originPortId]];
  const visited = new Set([originPortId]);
  let firstNonOriginPath: string[] = [originPortId];

  while (queue.length > 0) {
    const path = queue.shift() ?? [];
    const current = path[path.length - 1];

    if (current !== originPortId && firstNonOriginPath.length === 1) {
      firstNonOriginPath = path;
    }

    const currentPort = project.ports.find((port) => port.id === current);

    if (current !== originPortId && currentPort && isTerminalBlockPort(project, currentPort)) {
      firstNonOriginPath = path;
    }

    if (current !== originPortId && currentPort && !isTerminalBlockPort(project, currentPort)) {
      return path;
    }

    for (const next of neighbors.get(current) ?? []) {
      if (!visited.has(next) && path.length < 12) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }

  return firstNonOriginPath;
}

function buildConnectionNeighbors(project: ProjectRoot): Map<string, Set<string>> {
  const neighbors = new Map<string, Set<string>>();

  function addEdge(left: string, right: string) {
    if (!neighbors.has(left)) {
      neighbors.set(left, new Set());
    }
    if (!neighbors.has(right)) {
      neighbors.set(right, new Set());
    }
    neighbors.get(left)?.add(right);
    neighbors.get(right)?.add(left);
  }

  for (const cable of project.cables) {
    if (cable.status !== 'connected') {
      continue;
    }

    const [left, right] = getCablePortIds(cable);

    if (left && right) {
      addEdge(left, right);
    }
  }

  const terminalBlocks = project.devices.filter((device) => device.kind === 'terminal_block');

  for (const terminalBlock of terminalBlocks) {
    const rearPorts = project.ports.filter(
      (port) => port.deviceId === terminalBlock.id && port.direction === 'rear',
    );
    const frontPorts = project.ports.filter(
      (port) => port.deviceId === terminalBlock.id && port.direction === 'front',
    );

    for (const rearPort of rearPorts) {
      const frontPort = frontPorts.find((candidate) => candidate.index === rearPort.index);

      if (frontPort) {
        addEdge(rearPort.id, frontPort.id);
      }
    }
  }

  return neighbors;
}

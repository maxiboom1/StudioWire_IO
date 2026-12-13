import { formatCableNumber, normalizeNumberingLedgers } from './cableNumbers';
import { makeId } from './id';
import type { Cable, NumberingRange, Port, PortGroup, ProjectRoot } from './types';

export function channelOrder(project: ProjectRoot) {
  const byGroup = new Map<string, Port[]>();
  for (const port of project.ports) {
    const list = byGroup.get(port.portGroupId) ?? [];
    list.push(port);
    byGroup.set(port.portGroupId, list);
  }
  const rank = new Map(project.devices.map((device, i) => [device.id, i]));
  const groups = [...project.portGroups].sort(
    (a, b) => (rank.get(a.deviceId) ?? 0) - (rank.get(b.deviceId) ?? 0),
  );
  return groups.map((group) => ({
    group,
    ports: (byGroup.get(group.id) ?? []).sort((a, b) => a.index - b.index),
  }));
}

function runs(cables: Cable[]) {
  const result: { prefix: string; from: number; to: number }[] = [];
  for (const cable of cables) {
    const last = result[result.length - 1];
    if (last && last.prefix === cable.prefix && last.to + 1 === cable.index) last.to = cable.index;
    else result.push({ prefix: cable.prefix, from: cable.index, to: cable.index });
  }
  return result;
}

function groupSlots(ports: Port[], byId: ReadonlyMap<string, Cable>) {
  return ports.flatMap((port) => (port.plannedCableId ? (byId.get(port.plannedCableId) ?? []) : []));
}

function formatSlots(slots: Cable[]) {
  return runs(slots)
    .map(({ prefix, from, to }) =>
      from === to
        ? formatCableNumber(prefix, from)
        : formatCableNumber(prefix, from) + ' – ' + formatCableNumber(prefix, to),
    )
    .join(', ');
}

export function formatGroupAllocation(project: ProjectRoot, group: PortGroup) {
  const byId = new Map(project.cables.map((c) => [c.id, c]));
  const ports = project.ports.filter((p) => p.portGroupId === group.id).sort((a, b) => a.index - b.index);
  return formatSlots(groupSlots(ports, byId));
}

// A topology preview can move every interface. Index the channels and cables just once.
export function formatGroupAllocations(project: ProjectRoot) {
  const byId = new Map(project.cables.map((c) => [c.id, c]));
  const result = new Map<string, string>();
  for (const { group, ports } of channelOrder(project)) {
    if (group.createPlannedCables) result.set(group.id, formatSlots(groupSlots(ports, byId)));
  }
  return result;
}

// Port ownership determines ledger runs. Never infer it from the direction of an active link.
export function rebuildAllocations(project: ProjectRoot): ProjectRoot {
  const oldRanges = new Map<string, NumberingRange>();
  const key = (owner: string, id: string, prefix: string, from: number, to: number) =>
    JSON.stringify([owner, id, prefix, from, to]);
  const ranges = new Map<string, NumberingRange[]>();
  for (const ledger of project.numberingLedgers) {
    ranges.set(
      ledger.prefix,
      ledger.ranges.filter((r) => r.status === 'reserved_gap'),
    );
    for (const r of ledger.ranges)
      if (r.status === 'allocated') oldRanges.set(key(r.ownerType, r.ownerId, r.prefix, r.from, r.to), r);
  }
  const allocate = (
    ownerType: string,
    ownerId: string,
    run: { prefix: string; from: number; to: number },
  ) => {
    const { prefix, from, to } = run;
    const existing = oldRanges.get(key(ownerType, ownerId, prefix, from, to));
    const range: NumberingRange = existing ?? {
      ...run,
      id: makeId('range', [prefix, from, to, ownerType, ownerId].join('-')),
      ownerType,
      ownerId,
      status: 'allocated',
      reason:
        ownerType === 'retiredCable'
          ? 'Permanently retired cable'
          : ownerType === 'connection'
            ? 'Connection cable'
            : 'Interface allocation',
      createdAt: project.project.updatedAt,
    };
    const list = ranges.get(prefix) ?? [];
    list.push(range);
    ranges.set(prefix, list);
    return range.id;
  };
  const byId = new Map(project.cables.map((c) => [c.id, c]));
  const owned = new Set<string>();
  const updates = new Map<string, PortGroup>();
  for (const { group, ports } of channelOrder(project)) {
    const slots = groupSlots(ports, byId);
    for (const slot of slots) owned.add(slot.id);
    const ids = runs(slots).map((run) => allocate('portGroup', group.id, run));
    const first = slots[0]?.index ?? null;
    const last = slots[slots.length - 1]?.index ?? null;
    if (
      group.firstCableNumber !== first ||
      group.lastCableNumber !== last ||
      ids.length !== group.numberingRangeIds.length ||
      ids.some((id, i) => id !== group.numberingRangeIds[i])
    ) {
      updates.set(group.id, {
        ...group,
        firstCableNumber: first,
        lastCableNumber: last,
        numberingRangeIds: ids,
      });
    }
  }
  for (const cable of project.cables) {
    if (!owned.has(cable.id))
      allocate(cable.status === 'retired' ? 'retiredCable' : 'connection', cable.id, {
        prefix: cable.prefix,
        from: cable.index,
        to: cable.index,
      });
  }
  return normalizeNumberingLedgers({
    ...project,
    portGroups: project.portGroups.map((g) => updates.get(g.id) ?? g),
    numberingLedgers: [...ranges].map(([prefix, ranges]) => ({ prefix, nextSuggested: 1, ranges })),
  });
}

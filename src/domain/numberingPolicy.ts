import { channelOrder, rebuildAllocations } from './allocationRuns';
import { formatCableNumber } from './cableNumbers';
import { getGeneralCableTypeId } from './cableTypes';
import { createPlannedCableForPort } from './plannedCables';
import { breakLinks, getCablePortIds, retireCable, slotCable } from './connectionLifecycle';
import {
  areChainDirectionsCompatible,
  areStandardDirectionsCompatible,
  createConnectionPaths,
} from './connectionPaths';
import { arePortConnectorsCompatible, createConnectorCompatibilityLookup } from './connectorCompatibility';
import type { Cable, Port, ProjectRoot } from './types';
export { formatGroupAllocation, rebuildAllocations } from './allocationRuns';

// Each prefix advances once. Gaps are hard reservations even when a live run straddles them.
function cursor(project: ProjectRoot, repack: ReadonlySet<string>) {
  const next = new Map<string, number>();
  const occupied = new Map<string, Set<number>>();
  for (const c of project.cables) {
    if (repack.has(c.prefix)) continue;
    const set = occupied.get(c.prefix) ?? new Set<number>();
    set.add(c.index);
    occupied.set(c.prefix, set);
  }
  const gaps = new Map(
    project.numberingLedgers.map((l) => [
      l.prefix,
      l.ranges.filter((r) => r.status === 'reserved_gap').sort((a, b) => b.from - a.from),
    ]),
  );
  return (prefix: string) => {
    let index = next.get(prefix) ?? 1;
    const pending = gaps.get(prefix);
    for (;;) {
      const gap = pending?.[pending.length - 1];
      if (gap && gap.from <= index) {
        index = Math.max(index, gap.to + 1);
        pending?.pop();
      } else if (occupied.get(prefix)?.has(index)) index++;
      else break;
    }
    next.set(prefix, index + 1);
    return index;
  };
}

function allocateChannels(
  project: ProjectRoot,
  repack: ReadonlySet<string>,
  replacement: ReadonlySet<string>,
): ProjectRoot {
  const take = cursor(project, repack);
  const byId = new Map(project.cables.map((c) => [c.id, c]));
  const updatedPorts = new Map<string, Port>();
  const owned = new Set<string>();
  const active = new Set(project.cables.filter((c) => c.status === 'connected').flatMap(getCablePortIds));
  const move = (c: Cable, prefix: string) => {
    if (!repack.has(prefix)) return;
    const index = take(prefix);
    if (c.prefix === prefix && c.index === index) return;
    const number = formatCableNumber(prefix, index);
    byId.set(c.id, { ...c, prefix, index, number, labelMiddle: number });
  };
  for (const { group, ports } of channelOrder(project)) {
    if (!group.createPlannedCables) continue;
    for (const port of ports) {
      const current = port.plannedCableId ? byId.get(port.plannedCableId) : null;
      if (current) {
        if (current.status === 'retired') throw new Error('A retired number cannot be reactivated.');
        owned.add(current.id);
        move(current, group.cablePrefix);
        continue;
      }
      const created = createPlannedCableForPort(
        port,
        group.cablePrefix,
        take(group.cablePrefix),
        active.has(port.id) ? 'standby' : 'planned',
        getGeneralCableTypeId(project, port.categoryId),
      );
      if (replacement.has(port.id)) created.replacement = true;
      if (project.project.mode === 'production') created.initialSpecification = true;
      byId.set(created.id, created);
      owned.add(created.id);
      updatedPorts.set(port.id, { ...port, plannedCableId: created.id });
    }
  }
  // Patch cables and retained links with no slot follow numbered interfaces.
  for (const cable of project.cables) if (!owned.has(cable.id)) move(cable, cable.prefix);
  return rebuildAllocations({
    ...project,
    ports: project.ports.map((p) => updatedPorts.get(p.id) ?? p),
    cables: [...byId.values()],
  });
}

export function replenishSlots(project: ProjectRoot): ProjectRoot {
  return allocateChannels(
    project,
    new Set(),
    new Set(project.ports.filter((p) => !p.plannedCableId).map((p) => p.id)),
  );
}

export function repackPlanning(project: ProjectRoot, prefixes: ReadonlySet<string>) {
  if (project.project.mode !== 'planning')
    throw new Error('Automatic renumbering is only available in Planning.');
  return allocateChannels(project, prefixes, new Set());
}

// Creation validates each provisional block first. A confirmed gap may split the available
// numbers into smaller runs. Resolve the new slots in draft order before publishing them.
export function finalizeDeviceAllocations(before: ProjectRoot, added: ProjectRoot, fresh: Cable[]) {
  if (!fresh.length) return added;
  const prefixes = new Set(fresh.map((c) => c.prefix));
  if (added.project.mode === 'planning') return repackPlanning(added, prefixes);
  if (
    !added.numberingLedgers.some(
      (l) => prefixes.has(l.prefix) && l.ranges.some((r) => r.status === 'reserved_gap'),
    )
  )
    return added;
  const take = cursor({ ...added, cables: before.cables }, new Set());
  const slots = fresh.map((cable) => {
    const index = take(cable.prefix);
    if (index === cable.index) return cable;
    const number = formatCableNumber(cable.prefix, index);
    return { ...cable, index, number, labelMiddle: number };
  });
  return rebuildAllocations({ ...added, cables: [...before.cables, ...slots] });
}

export function resetPlanningNumbers(project: ProjectRoot): ProjectRoot {
  const cables = project.cables
    .filter((c) => c.status !== 'retired')
    .map((c) => {
      const next = { ...c };
      delete next.replacement;
      delete next.initialSpecification;
      return next;
    });
  return repackPlanning({ ...project, cables }, new Set(cables.map((c) => c.prefix)));
}

export function reconcileTopology(before: ProjectRoot, edited: ProjectRoot) {
  const { ports, cables, replacements, prefixes } = detachChangedChannels(before, edited);
  const candidate = { ...edited, ports, cables };
  return allocateChannels(candidate, before.project.mode === 'planning' ? prefixes : new Set(), replacements);
}

function orderedChannels(project: ProjectRoot) {
  const byPrefix = new Map<string, string[]>();
  for (const { group, ports } of channelOrder(project)) {
    if (!group.createPlannedCables) continue;
    const sequence = byPrefix.get(group.cablePrefix) ?? [];
    sequence.push(group.id);
    for (const port of ports) sequence.push(port.id);
    byPrefix.set(group.cablePrefix, sequence);
  }
  return byPrefix;
}

function changedPrefixes(before: ProjectRoot, edited: ProjectRoot) {
  const previous = orderedChannels(before);
  const next = orderedChannels(edited);
  const changed = new Set<string>();
  for (const prefix of new Set([...previous.keys(), ...next.keys()])) {
    const a = previous.get(prefix) ?? [];
    const b = next.get(prefix) ?? [];
    if (a.length !== b.length || a.some((id, i) => b[i] !== id)) changed.add(prefix);
  }
  return changed;
}

function detachChangedChannels(before: ProjectRoot, edited: ProjectRoot) {
  const oldGroups = new Map(before.portGroups.map((g) => [g.id, g]));
  const newGroups = new Map(edited.portGroups.map((g) => [g.id, g]));
  const newPorts = new Map(edited.ports.map((p) => [p.id, p]));
  const replaced = new Set<string>();
  const dropSlots = new Set<string>();
  const planning = before.project.mode === 'planning';
  const upgrading = before.project.mode === 'upgrade';
  const prefixes = planning ? changedPrefixes(before, edited) : new Set<string>();
  const directionChanges = new Set<string>();
  for (const p of before.ports) {
    const next = newPorts.get(p.id);
    const group = newGroups.get(p.portGroupId);
    const old = oldGroups.get(p.portGroupId);
    if (planning && next && p.direction !== next.direction) directionChanges.add(p.id);
    const physicalChange =
      !next ||
      next.categoryId !== p.categoryId ||
      (upgrading &&
        (p.direction !== next.direction ||
          p.connectorTypeId !== next.connectorTypeId ||
          old?.cablePrefix !== group?.cablePrefix));
    if (physicalChange || (old?.createPlannedCables && !group?.createPlannedCables)) {
      // In Planning, switching AUTO off may release only an unused standby slot.
      if (physicalChange || !planning) replaced.add(p.id);
      if (p.plannedCableId) dropSlots.add(p.plannedCableId);
    }
  }
  const broken = new Set<string>();
  const compatibility = createConnectorCompatibilityLookup(edited.settings);
  const checkPaths: { cable: Cable; a: Port; b: Port }[] = [];
  for (const cable of before.cables) {
    if (cable.status !== 'connected') continue;
    const [a, b] = getCablePortIds(cable).map((id) => newPorts.get(id));
    if (
      !a ||
      !b ||
      replaced.has(a.id) ||
      replaced.has(b.id) ||
      dropSlots.has(cable.id) ||
      !arePortConnectorsCompatible(edited, a, b, compatibility).ok ||
      !areStandardDirectionsCompatible(a, b)
    ) {
      broken.add(cable.id);
      if (planning) prefixes.add(cable.prefix);
    } else if (directionChanges.has(a.id) || directionChanges.has(b.id)) {
      checkPaths.push({ cable, a, b });
    }
  }
  if (checkPaths.length) {
    // Trace only surviving paths. Release the changed end, preserving the patch and the far end.
    const paths = createConnectionPaths({ ...edited, cables: before.cables }, broken);
    for (const { cable, a, b } of checkPaths) {
      if (areChainDirectionsCompatible(a, b, paths)) continue;
      broken.add(cable.id);
      prefixes.add(cable.prefix);
      paths.connectedTo.delete(a.id);
      paths.connectedTo.delete(b.id);
    }
  }
  if (before.project.mode === 'production' && (broken.size || dropSlots.size))
    throw new Error('Existing wiring is protected. Start Upgrade to make this change.');
  const detached = breakLinks(before, broken);
  const original = new Map(detached.ports.map((p) => [p.id, p]));
  const replacements = new Set<string>();
  const owners = new Map<string, Port>();
  const ports = edited.ports.map((port) => {
    const old = original.get(port.id);
    const id = old?.plannedCableId;
    const plannedCableId = id && !dropSlots.has(id) ? id : null;
    if (upgrading && old && !plannedCableId && oldGroups.get(old.portGroupId)?.createPlannedCables)
      replacements.add(port.id);
    if (plannedCableId) owners.set(plannedCableId, port);
    return { ...port, plannedCableId };
  });
  const cables = detached.cables.flatMap((c) => {
    if (dropSlots.has(c.id)) return upgrading ? [retireCable(c)] : [];
    const owner = owners.get(c.id);
    if (owner && (c.status === 'planned' || c.status === 'standby')) return [slotCable(c, owner, c.status)];
    if (c.status !== 'connected') return [c];
    const [a, b] = getCablePortIds(c).map((id) => newPorts.get(id));
    if (!a || !b) throw new Error('A cable endpoint no longer exists.');
    return [
      {
        ...c,
        sideAEndpoint: { ...c.sideAEndpoint, label: a.label },
        sideBEndpoint: { ...c.sideBEndpoint, label: b.label },
        labelTop: a.label,
        labelBottom: b.label,
      },
    ];
  });
  return { ports, cables, replacements, prefixes };
}

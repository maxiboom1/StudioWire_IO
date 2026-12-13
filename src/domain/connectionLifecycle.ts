import type { Cable, Endpoint, Port, ProjectRoot } from './types';

const UNKNOWN: Endpoint = { type: 'unknown', id: null, label: 'Unknown' };

export function getCablePortIds(cable: Cable): string[] {
  return [cable.sideAEndpoint, cable.sideBEndpoint]
    .map((end) => (end.type === 'device_port' || end.type === 'tb_port' ? end.id : null))
    .filter((id): id is string => Boolean(id));
}

export function activeLinks(project: ProjectRoot, ...ports: string[]): Cable[] {
  return project.cables.filter(
    (cable) => cable.status === 'connected' && getCablePortIds(cable).some((id) => ports.includes(id)),
  );
}

export function slotCable(cable: Cable, port: Port, status: 'planned' | 'standby'): Cable {
  const endpoint: Endpoint = { type: 'device_port', id: port.id, label: port.label };
  const input = port.direction === 'input';
  return {
    ...cable,
    status,
    sideAEndpoint: input ? UNKNOWN : endpoint,
    sideBEndpoint: input ? endpoint : UNKNOWN,
    labelTop: input ? '' : port.label,
    labelMiddle: cable.number,
    labelBottom: input ? port.label : '',
  };
}

export function retireCable(cable: Cable): Cable {
  const retired: Cable = {
    ...cable,
    status: 'retired',
    sideAEndpoint: UNKNOWN,
    sideBEndpoint: UNKNOWN,
    labelTop: '',
    labelMiddle: cable.number,
    labelBottom: '',
  };
  delete retired.replacement;
  delete retired.initialSpecification;
  return retired;
}

/**
 * Detach complete physical links before editing either endpoint. The caller supplies
 * the surviving topology and replenishes its vacated AUTO slots in the same command.
 */
export function breakLinks(
  project: ProjectRoot,
  cableIds: ReadonlySet<string>,
  keepId?: string,
): ProjectRoot {
  if (!cableIds.size || project.project.mode === 'production') return project;
  const links = project.cables.filter((cable) => cable.status === 'connected' && cableIds.has(cable.id));
  const affected = new Set(links.flatMap(getCablePortIds));
  const retire = project.project.mode === 'upgrade';
  const owners = new Map<string, Port>();
  const ports = project.ports.map((port) => {
    if (!port.plannedCableId || !affected.has(port.id)) return port;
    owners.set(port.plannedCableId, port);
    return retire && port.plannedCableId !== keepId ? { ...port, plannedCableId: null } : port;
  });
  const linkIds = new Set(links.map((link) => link.id));
  const cables = project.cables.flatMap((cable) => {
    const owner = owners.get(cable.id);
    if ((!linkIds.has(cable.id) && !owner) || cable.id === keepId) return [cable];
    if (retire) return [retireCable(cable)];
    // Connection-owned allocations (such as a TB patch) have no Planning slot to restore.
    return owner ? [slotCable(cable, owner, 'planned')] : [];
  });
  return { ...project, ports, cables };
}

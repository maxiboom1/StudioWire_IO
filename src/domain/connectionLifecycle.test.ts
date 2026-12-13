import { describe, expect, it } from 'vitest';
import { basicProject } from '../test/basicProject';
import { createTerminalBlockInProject } from '../state/projectDeviceCommands';
import { activeLinks } from './connectionLifecycle';
import { connectPorts, disconnectPort, type ConnectionResult } from './connections';
import { changeProjectMode, trackUpgradeEdit } from './projectModes';
import { replenishSlots } from './numberingPolicy';
import type { ProjectRoot } from './types';
import { validateProject } from './validators';

const out = basicProject.ports.filter((port) => port.direction === 'output').map((port) => port.id);
const inputs = basicProject.ports.filter((port) => port.direction === 'input').map((port) => port.id);
function ok(result: ConnectionResult | ReturnType<typeof changeProjectMode>): ProjectRoot {
  if (!result.ok) throw new Error(result.error);
  return result.project;
}
function enter(project: ProjectRoot, mode: 'startUpgrade' | 'startProduction') {
  return ok(changeProjectMode(project, mode, '2026-12-11T11:12:13.000Z'));
}
function connect(project: ProjectRoot, fromPortId: string, toPortId: string) {
  return ok(connectPorts(project, { fromPortId, toPortId }));
}
function apply(project: ProjectRoot, result: ConnectionResult) {
  const changed = trackUpgradeEdit(project, ok(result));
  expect(validateProject(changed).filter((item) => item.severity === 'error')).toEqual([]);
  return changed;
}

function busyPair() {
  const planning = structuredClone(basicProject);
  planning.cables[1].notes = 'Retain hand termination';
  const first = connect(planning, out[0], inputs[0]);
  return enter(connect(first, out[1], inputs[1]), 'startProduction');
}

function change(project: ProjectRoot, keepCableId: string | null) {
  return {
    fromPortId: out[0],
    toPortId: inputs[1],
    reroute: {
      expectedProject: project,
      keepCableId,
      expectedCableIds: activeLinks(project, out[0], inputs[1]).map((item) => item.id),
    },
  };
}
function slot(project: ProjectRoot, id: string) {
  const owner = project.ports.find((port) => port.id === id);
  return project.cables.find((cable) => cable.id === owner?.plannedCableId);
}

describe('protected connection lifecycle', () => {
  it('reserves Production for additions and protects either occupied end', () => {
    const project = busyPair();
    expect(connectPorts(project, { fromPortId: out[0], toPortId: inputs[2] }).ok).toBe(false);
    expect(connectPorts(project, { fromPortId: out[2], toPortId: inputs[0] }).ok).toBe(false);
    expect(disconnectPort(project, { portId: inputs[0], expectedProject: project }).ok).toBe(false);
    expect(connect(project, out[2], inputs[2]).cables[2].status).toBe('connected');
  });

  it('blocks unreviewed and stale changes, including a cable outside the affected pair', () => {
    const project = enter(busyPair(), 'startUpgrade');
    const before = structuredClone(project);
    expect(connectPorts(project, { fromPortId: out[0], toPortId: inputs[1] }).ok).toBe(false);
    expect(connectPorts(project, change(project, project.cables[2].id)).ok).toBe(false);
    expect(connectPorts(project, change(before, null)).ok).toBe(false);
    expect(disconnectPort(project, { portId: out[1], expectedProject: before }).ok).toBe(false);
    expect(project).toEqual(before);
  });

  it('moves the chosen cable to connection ownership, retires the other, and replenishes all freed AUTO ports', () => {
    const project = enter(busyPair(), 'startUpgrade');
    const kept = project.cables[1];
    const next = apply(project, connectPorts(project, change(project, kept.id)));
    expect(activeLinks(next, inputs[1])).toEqual([
      expect.objectContaining({
        id: kept.id,
        notes: kept.notes,
        cableTypeId: kept.cableTypeId,
        number: kept.number,
        sideAEndpoint: expect.objectContaining({ id: out[0] }),
      }),
    ]);
    expect(next.cables[0].status).toBe('retired');
    expect(next.numberingLedgers[0].ranges).toContainEqual(
      expect.objectContaining({ ownerType: 'connection', ownerId: kept.id }),
    );
    expect(slot(next, out[0])?.status).toBe('standby');
    expect(slot(next, out[1])?.status).toBe('planned');
    expect(activeLinks(next, out[1], inputs[0])).toEqual([]);
    expect(project.cables[0].status).toBe('connected');
    const cleared = apply(next, disconnectPort(next, { portId: inputs[1], expectedProject: next }));
    expect(cleared.cables[1].status).toBe('retired');
    expect(slot(cleared, out[0])).toMatchObject({ status: 'planned', replacement: true });
  });

  it('can keep the first cable or use only a new number when changing a pair', () => {
    const project = enter(busyPair(), 'startUpgrade');
    const kept = apply(project, connectPorts(project, change(project, project.cables[0].id)));
    expect(slot(kept, out[0])).toMatchObject({ number: 'V-001', status: 'connected' });
    expect(kept.cables[1].status).toBe('retired');
    const fresh = apply(project, connectPorts(project, change(project, null)));
    expect(fresh.cables.slice(0, 2).map((c) => c.status)).toEqual(['retired', 'retired']);
    expect(activeLinks(fresh, out[0])[0].number).toBe('V-009');
    expect(activeLinks(fresh, out[0])[0].replacement).toBeUndefined();
    expect(slot(fresh, out[1])?.number).toBe('V-010');
  });

  it('retires both the active and standby number, giving replacement priority over an older unused number', () => {
    const numbered = structuredClone(basicProject);
    numbered.portGroups[1].createPlannedCables = true;
    const connected = connect(replenishSlots(numbered), out[0], inputs[0]);
    const project = enter(enter(connected, 'startProduction'), 'startUpgrade');
    const cleared = apply(project, disconnectPort(project, { portId: inputs[0], expectedProject: project }));
    expect(cleared.cables.filter((c) => c.status === 'retired').map((c) => c.number)).toEqual([
      'V-001',
      'V-009',
    ]);
    const newNumber = slot(cleared, inputs[0])?.number;
    const reconnected = apply(cleared, connectPorts(cleared, { fromPortId: out[1], toPortId: inputs[0] }));
    expect(activeLinks(reconnected, out[1])[0].number).toBe(newNumber);
    expect(slot(reconnected, out[1])?.status).toBe('standby');
  });

  it('releases a Planning TB patch but permanently retires an Upgrade patch and checks direction through the TB', () => {
    let project = structuredClone(basicProject);
    for (const id of ['first', 'second']) {
      const created = createTerminalBlockInProject(project, {
        id,
        name: id,
        labelPrefix: id,
        categoryId: 'category-video',
        locationId: project.racks[0].locationId,
        rackId: project.racks[0].id,
        rackBottomRu: id === 'first' ? 1 : 2,
        connectorTypeId: 'connector-bnc',
        count: 1,
        notes: '',
      });
      if (!created.ok) throw new Error(created.error);
      project = created.project;
    }
    const [a, b] = project.ports.filter((p) => p.direction === 'front');
    const [rear] = project.ports.filter((p) => p.direction === 'rear');
    project = connect(project, out[0], rear.id);
    expect(connectPorts(project, { fromPortId: out[1], toPortId: a.id }).ok).toBe(false);
    const patched = connect(project, a.id, b.id);
    expect(ok(disconnectPort(patched, { portId: a.id })).numberingLedgers[0].nextSuggested).toBe(9);
    const upgraded = enter(enter(patched, 'startProduction'), 'startUpgrade');
    const cleared = apply(upgraded, disconnectPort(upgraded, { portId: a.id, expectedProject: upgraded }));
    expect(cleared.numberingLedgers[0].nextSuggested).toBe(10);
    expect(cleared.cables.find((c) => c.number === 'V-009')?.status).toBe('retired');
  });
});

import { describe, expect, it } from 'vitest';
import { createEngineeringSampleProject } from './engineeringSampleProject';
import { activeLinks } from './connectionLifecycle';
import { connectPorts } from './connections';
import { reconcileTopology } from './numberingPolicy';
import type { Port, ProjectRoot } from './types';
import { validateProject } from './validators';

function edit(project: ProjectRoot, change: (draft: ProjectRoot) => void) {
  const draft = structuredClone(project);
  change(draft);
  const next = reconcileTopology(project, draft);
  expect(validateProject(next).filter((issue) => issue.severity === 'error')).toEqual([]);
  return next;
}

function connect(project: ProjectRoot, a: Port, b: Port) {
  const result = connectPorts(project, { fromPortId: a.id, toPortId: b.id });
  if (!result.ok) throw new Error(result.error);
  return result.project;
}

describe('Planning interface changes', () => {
  it('traces directions through a TB patch, dropping only the newly incompatible end', () => {
    const sample = createEngineeringSampleProject();
    const [frontA, frontB] = sample.ports.filter((p) => p.direction === 'front');
    const [rearA, rearB] = sample.ports.filter((p) => p.direction === 'rear');
    const source = sample.ports.find((p) => p.deviceId === 'demo-multiviewer' && p.direction === 'output')!;
    const target = sample.ports.find(
      (p) => p.deviceId === 'demo-atem' && p.direction === 'input' && p.index === 2,
    )!;
    const wired = connect(connect(connect(sample, source, rearA), frontA, frontB), rearB, target);
    function setDirection(project: ProjectRoot, direction: 'bidirectional' | 'input') {
      return edit(project, (draft) => {
        draft.portGroups.find((group) => group.id === source.portGroupId)!.direction = direction;
        for (const port of draft.ports) {
          if (port.portGroupId === source.portGroupId) port.direction = direction;
        }
      });
    }
    const compatible = setDirection(wired, 'bidirectional');
    expect(activeLinks(compatible, source.id)).toEqual(activeLinks(wired, source.id));
    const changed = setDirection(compatible, 'input');
    expect(activeLinks(changed, source.id, rearA.id)).toEqual([]);
    expect(changed.cables.find((c) => c.id === source.plannedCableId)).toMatchObject({
      status: 'planned',
      sideBEndpoint: { id: source.id },
    });
    expect(changed.cables.filter((c) => c.status === 'connected')).toEqual(
      wired.cables.filter((c) => c.status === 'connected' && c.id !== source.plannedCableId),
    );
  });

  it('keeps the active cable when the opposite port gives up its standby slot', () => {
    const sample = createEngineeringSampleProject();
    const input = sample.ports.find((p) => p.deviceId === 'demo-atem' && p.direction === 'input')!;
    const next = edit(sample, (draft) => {
      draft.portGroups.find((group) => group.id === input.portGroupId)!.createPlannedCables = false;
    });
    expect(next.cables.some((c) => c.id === input.plannedCableId)).toBe(false);
    expect(next.ports.find((p) => p.id === input.id)?.plannedCableId).toBeNull();
    expect(activeLinks(next, input.id)).toEqual(activeLinks(sample, input.id));
  });

  it('repacks a same-size interface if the surviving channel IDs change position', () => {
    const sample = createEngineeringSampleProject();
    const [first, second] = sample.ports.filter((p) => p.deviceId === 'demo-mtx' && p.direction === 'input');
    const next = edit(sample, (draft) => {
      const a = draft.ports.find((p) => p.id === first.id)!;
      const b = draft.ports.find((p) => p.id === second.id)!;
      [a.id, b.id] = [b.id, a.id];
    });
    expect(next.cables.find((c) => c.id === second.plannedCableId)?.number).toBe('V-001');
    expect(next.cables.find((c) => c.id === first.plannedCableId)?.number).toBe('V-002');
  });
});

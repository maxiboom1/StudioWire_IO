import { describe, expect, it } from 'vitest';
import { deviceEditImpact } from '../../domain/deviceEditImpact';
import { createEngineeringSampleProject } from '../../domain/engineeringSampleProject';
import { changeProjectMode, trackUpgradeEdit } from '../../domain/projectModes';
import type { ProjectRoot } from '../../domain/types';
import { validateProject } from '../../domain/validators';
import { editDeviceInProject } from '../../state/projectDeviceEdits';
import { basicProject } from '../../test/basicProject';
import { patchPortGroupDraft, type DevicePortGroupForm } from './addDeviceDraft';
import {
  createEditDeviceCommandInput,
  createEditDeviceDraft,
  createExistingPortGroupForms,
} from './editDeviceDraft';

const timestamp = '2026-12-13T10:00:00.000Z';

function edit(project: ProjectRoot, id: string, patch: Partial<DevicePortGroupForm>) {
  const device = project.devices.find((d) => d.id === id)!;
  const groups = createExistingPortGroupForms(project, id);
  groups[0] = patchPortGroupDraft(project, groups[0], patch);
  const input = createEditDeviceCommandInput(createEditDeviceDraft(device), groups, [], undefined, project);
  const result = editDeviceInProject(project, input, timestamp);
  if (!result.ok) throw new Error(result.error);
  const next = trackUpgradeEdit(project, result.project);
  expect(validateProject(next).filter((issue) => issue.severity === 'error')).toEqual([]);
  return next;
}

describe('Edit Device topology', () => {
  it('splits a growing Planning interface around a reserved gap and validates ordered coverage', () => {
    const grown = edit(structuredClone(basicProject), basicProject.devices[0].id, {
      count: 6,
      connectorCount: 6,
    });
    const group = grown.portGroups[0];
    expect(group.numberingRangeIds).toHaveLength(2);
    expect(grown.cables.map((c) => c.index)).toEqual([1, 2, 3, 4, 9, 10]);
    expect(grown.numberingLedgers[0].ranges.find((r) => r.status === 'reserved_gap')).toEqual(
      basicProject.numberingLedgers[0].ranges[1],
    );
    group.numberingRangeIds.reverse();
    expect(validateProject(grown)).toContainEqual(
      expect.objectContaining({ code: 'port-group-allocation-invalid' }),
    );
  });

  it('matches by connector and channel through expansion and a capacity change during Upgrade', () => {
    const original = createEngineeringSampleProject();
    const id = 'acceptance-card';
    const channels = (p: ProjectRoot) =>
      p.ports.filter((port) => port.deviceId === id).sort((a, b) => a.index - b.index);
    const old = channels(original);
    original.portGroups.find((g) => g.deviceId === id)!.devicePortLabelMode = 'manual';
    for (const port of old) port.devicePortLabelOverride = 'Channel ' + port.index;
    old[0].notes = 'Stage left';
    const production = changeProjectMode(original, 'startProduction', timestamp);
    if (!production.ok) throw new Error(production.error);
    const upgrade = changeProjectMode(production.project, 'startUpgrade', timestamp);
    if (!upgrade.ok) throw new Error(upgrade.error);
    const grown = edit(upgrade.project, id, { count: 16, connectorCount: 2 });
    const ports = channels(grown);
    expect(ports.slice(0, 8)).toEqual(old);
    expect(ports).toHaveLength(16);
    expect(grown.cables.find((c) => c.id === ports[0].plannedCableId)?.status).toBe('connected');
    const changed = edit(grown, id, { connectorTypeId: 'connector-xlr' });
    const survivors = channels(changed);
    expect(survivors.map((p) => p.id)).toEqual([ports[0].id, ports[8].id]);
    expect(survivors[0]).toMatchObject({ devicePortLabelOverride: 'Channel 1', notes: 'Stage left' });
    expect(changed.cables.filter((c) => c.prefix === 'A' && c.status === 'retired')).toHaveLength(16);
    expect(survivors.map((port) => changed.cables.find((c) => c.id === port.plannedCableId)?.number)).toEqual(
      ['A-017', 'A-018'],
    );
    const discarded = changeProjectMode(changed, 'discardUpgrade', timestamp);
    expect(discarded).toEqual(production);
  });

  it('removes just the invalid range and its attached line while keeping surviving View anchors', () => {
    const project = structuredClone(basicProject);
    const view = project.views[0];
    const placementId = view.placements[0].id;
    view.annotations.push({
      id: 'range',
      kind: 'port_range',
      placementId,
      side: 'right',
      startPortId: project.ports[2].id,
      endPortId: project.ports[3].id,
      label: 'Spare',
    });
    view.lines.push({
      ...view.lines[0],
      id: 'spare-line',
      from: { kind: 'port_range', placementId, annotationId: 'range' },
    });
    const reduced = edit(project, project.devices[0].id, { count: 3, connectorCount: 3 });
    expect(deviceEditImpact(project, reduced).confirmation?.message).toContain(
      'Remove 1 View line(s) and 1 I/O Range(s)',
    );
    expect(reduced.views).toEqual(basicProject.views);
    expect(view.lines).toHaveLength(2);
  });

  it('releases Planning AUTO allocations when disabled and restores them without replacing the ports', () => {
    const project = structuredClone(basicProject);
    const id = project.devices[0].id;
    const released = edit(project, id, { createPlannedCables: false });
    expect(released.cables).toEqual([]);
    expect(released.portGroups[0].numberingRangeIds).toEqual([]);
    expect(released.numberingLedgers[0].ranges).toEqual(project.numberingLedgers[0].ranges.slice(1));
    const restored = edit(released, id, { createPlannedCables: true });
    expect(restored.ports.map((p) => p.id)).toEqual(project.ports.map((p) => p.id));
    expect(restored.cables.map((c) => c.number)).toEqual(project.cables.map((c) => c.number));
  });
});

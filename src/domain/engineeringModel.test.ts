import { describe, expect, it } from 'vitest';
import { createEngineeringAcceptanceProject } from '../test/engineeringProject';
import { validateProject } from './validators';
import { importProjectJsonText } from './projectImport';
import { assignFrameCard, unassignFrameCard } from './frameOperations';
import { getOrderedDevicePortColumns } from './devicePortLayout';
import { resolveViewLineEndpoint } from './viewLineEndpoints';

describe('combined engineering model acceptance', () => {
  it('preserves frame, mixed connector, numbered channel and material data through exact JSON round trip', () => {
    const project = createEngineeringAcceptanceProject();
    expect(validateProject(project).filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(project.ports.filter((port) => port.deviceId === 'acceptance-card')).toHaveLength(8);
    expect(project.cables.filter((cable) => cable.categoryId === 'category-audio')).toHaveLength(8);
    expect(project.cables.find((cable) => cable.number === 'A-001')).toMatchObject({
      status: 'connected',
      cableTypeId: 'acceptance-audio-cable',
    });
    const gpio = project.devices.find((device) => device.id === 'acceptance-gpio')!;
    const columns = getOrderedDevicePortColumns(project, gpio);
    expect(columns.left).toHaveLength(8);
    expect(columns.right).toHaveLength(7);
    const imported = importProjectJsonText(JSON.stringify(project));
    if (!imported.ok) throw new Error(imported.error);
    expect(imported.project).toEqual(project);
  });

  it('keeps frame-owned drawing anchors and card wiring when moving or unassigning a multi-slot card', () => {
    const project = createEngineeringAcceptanceProject();
    const framePort = project.ports.find((port) => port.deviceId === 'acceptance-frame')!;
    const view = project.views[0];
    expect(
      resolveViewLineEndpoint(project, view, {
        kind: 'port',
        placementId: 'frame-placement',
        portId: framePort.id,
      }),
    ).not.toBeNull();
    const moved = assignFrameCard(project, {
      cardId: 'acceptance-card',
      frameId: 'acceptance-frame',
      startSlot: 1,
    });
    if (!moved.ok) throw new Error(moved.error);
    const unassigned = unassignFrameCard(moved.project, 'acceptance-card');
    if (!unassigned.ok) throw new Error(unassigned.error);
    expect(unassigned.project.cables).toEqual(project.cables);
    expect(unassigned.project.ports).toEqual(project.ports);
    expect(unassigned.project.views).toEqual(project.views);
    expect(unassigned.project.numberingLedgers).toEqual(project.numberingLedgers);
  });
});

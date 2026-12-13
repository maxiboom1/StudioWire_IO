import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sampleProject } from './sampleProject';
import { createEngineeringSampleProject } from './engineeringSampleProject';
import { importProjectJsonText } from './projectImport';
import { validateProject } from './validators';
import { createInitialProjectState, projectReducer } from '../state/projectReducer';

describe('bundled Load Sample engineering demo', () => {
  it('loads representative engineering equipment through the real default action and round-trips without issues', () => {
    const state = projectReducer(createInitialProjectState(), { type: 'LOAD_SAMPLE_PROJECT' });
    const project = state.project;
    expect(project.project.name).toBe('StudioWire Engineering Demo');
    expect(project.devices.find((device) => device.id === 'acceptance-frame')).toMatchObject({
      kind: 'frame',
      slotCount: 10,
    });
    expect(project.devices.find((device) => device.id === 'acceptance-card')).toMatchObject({
      frameId: 'acceptance-frame',
      frameStartSlot: 1,
      slotSpan: 2,
    });
    expect(project.devices.find((device) => device.id === 'acceptance-wide-card')).toMatchObject({
      frameStartSlot: 5,
      slotSpan: 4,
    });
    expect(project.ports.filter((port) => port.deviceId === 'acceptance-card')).toHaveLength(8);
    expect(
      project.ports.filter((port) => port.deviceId === 'acceptance-gpio' && port.direction === 'input'),
    ).toHaveLength(8);
    expect(
      project.ports.filter((port) => port.deviceId === 'acceptance-gpio' && port.direction === 'output'),
    ).toHaveLength(7);
    expect(project.cables.find((cable) => cable.number === 'A-001')).toMatchObject({
      status: 'connected',
      cableTypeId: 'acceptance-audio-cable',
    });
    expect(project.cables.find((cable) => cable.number === 'V-123')).toMatchObject({
      status: 'connected',
      cableTypeId: 'sample-video-cable',
    });
    expect(project.cables.find((cable) => cable.number === 'N-002')).toBeDefined();
    expect(project.project.mode).toBe('planning');
    expect(project.cables.find((c) => c.number === 'V-021')?.status).toBe('connected');
    expect(project.views).toHaveLength(2);
    expect(validateProject(project)).toEqual([]);
    const imported = importProjectJsonText(JSON.stringify(project));
    if (!imported.ok) throw new Error(imported.error);
    expect(imported.validationIssues).toEqual([]);
    expect(imported.project).toEqual(project);
    expect(project).not.toBe(sampleProject);
  });

  it('builds deterministic independent examples and keeps the checked JSON equal to the bundled data', () => {
    const first = createEngineeringSampleProject();
    const second = createEngineeringSampleProject();
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    const checked = JSON.parse(readFileSync('docs/samples/sample-project.studiowire.json', 'utf8'));
    expect(checked).toEqual(sampleProject);
  });
});

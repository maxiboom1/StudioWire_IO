import { describe, expect, it } from 'vitest';
import { createDeviceInProject } from '../state/projectDeviceCommands';
import { createInitialDeviceDraft, updatePortGroupDrafts } from '../components/devices/addDeviceDraft';
import { createClonedAddDeviceDraft } from '../components/devices/addDeviceCloneDraft';
import { basicProject as sampleProject } from '../test/basicProject';
import { getNextSuggestedForPrefix } from './cableNumbers';
import { getOrderedDevicePortColumns } from './devicePortLayout';
import { connectPorts, disconnectPort } from './connections';
import { validateProject } from './validators';
import { exportDeviceTemplate } from './deviceTemplates/templateExport';
import { checkDeviceTemplateCompatibility } from './deviceTemplates/compatibility';
import { mapDeviceTemplateToFormDraft } from './deviceTemplates/templateMapping';
import type { DevicePortGroupDraft } from '../state/projectTypes';
import { importProjectValue } from './projectImport';

function createBreakout() {
  const project = structuredClone(sampleProject);
  const draft: DevicePortGroupDraft = {
    name: 'AUDIO',
    direction: 'mixed',
    categoryId: 'category-audio',
    connectorTypeId: 'connector-db25',
    connectorCount: 2,
    count: 16,
    channelDirections: [
      ...Array(4).fill('input'),
      ...Array(4).fill('output'),
      ...Array(8).fill('bidirectional'),
    ],
    portLabelPattern: 'AUD-{000}',
    cablePrefix: 'A',
    firstCableNumber: getNextSuggestedForPrefix(project, 'A', 16),
    createPlannedCables: true,
  };
  const result = createDeviceInProject(project, {
    device: {
      ...createInitialDeviceDraft(project, null),
      id: 'breakout-test',
      name: 'Breakout test',
      code: 'BO',
      manufacturer: 'Example',
      model: 'BO-2',
      categoryId: 'category-audio',
    },
    portGroups: [draft],
  });
  if (!result.ok) throw new Error(result.error);
  return {
    project: result.project,
    device: result.project.devices.find((item) => item.id === 'breakout-test')!,
    draft,
  };
}

describe('multi-channel physical connectors', () => {
  it('creates sixteen distinct numbered channels across two connectors with independent directions', () => {
    const { project, device } = createBreakout();
    const ports = project.ports.filter((port) => port.deviceId === device.id);
    expect(ports).toHaveLength(16);
    expect(ports.map((port) => [port.connectorIndex, port.channelIndex])).toEqual(
      Array.from({ length: 16 }, (_, i) => [Math.floor(i / 8) + 1, (i % 8) + 1]),
    );
    expect(new Set(ports.map((port) => port.plannedCableId)).size).toBe(16);
    const columns = getOrderedDevicePortColumns(project, device);
    expect(columns.left.map((port) => port.index)).toEqual([1, 2, 3, 4]);
    expect(columns.right.map((port) => port.index)).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(project.cables.find((cable) => cable.id === ports[0].plannedCableId)?.sideBEndpoint.id).toBe(
      ports[0].id,
    );
    expect(project.cables.find((cable) => cable.id === ports[4].plannedCableId)?.sideAEndpoint.id).toBe(
      ports[4].id,
    );
    expect(validateProject(project).filter((issue) => issue.severity === 'error')).toEqual([]);
    const restored = importProjectValue(JSON.parse(JSON.stringify(project)));
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.project.ports).toEqual(project.ports);
  });

  it('routes a child to a different same-category connector and disconnects without changing siblings', () => {
    const breakout = createBreakout();
    const result = createDeviceInProject(breakout.project, {
      device: {
        ...createInitialDeviceDraft(breakout.project, null),
        id: 'xlr-target',
        name: 'XLR target',
        code: 'XLRT',
        categoryId: 'category-audio',
      },
      portGroups: [
        {
          ...breakout.draft,
          direction: 'input',
          connectorTypeId: 'connector-xlr',
          connectorCount: 1,
          count: 1,
          channelDirections: ['input'],
          firstCableNumber: getNextSuggestedForPrefix(breakout.project, 'A'),
        },
      ],
    });
    if (!result.ok) throw new Error(result.error);
    const project = result.project;
    const ports = project.ports.filter((port) => port.deviceId === breakout.device.id);
    const destination = project.ports.find((port) => port.deviceId === 'xlr-target');
    expect(destination).toBeDefined();
    const siblings = ports
      .filter((port) => port.id !== ports[4].id)
      .map((port) => project.cables.find((cable) => cable.id === port.plannedCableId));
    const connected = connectPorts(project, { fromPortId: ports[4].id, toPortId: destination!.id });
    expect(connected.ok).toBe(true);
    if (!connected.ok) return;
    const disconnected = disconnectPort(connected.project, { portId: ports[4].id });
    expect(disconnected.ok).toBe(true);
    if (!disconnected.ok) return;
    expect(
      ports
        .filter((port) => port.id !== ports[4].id)
        .map((port) => disconnected.project.cables.find((cable) => cable.id === port.plannedCableId)),
    ).toEqual(siblings);
  });

  it('preserves physical quantities and direction arrays through clone and semantic template round-trip', () => {
    const { project, device, draft } = createBreakout();
    const clone = createClonedAddDeviceDraft(project, device, () => 'clone-io');
    expect(clone.portGroups[0]).toMatchObject({
      count: 16,
      connectorCount: 2,
      channelDirections: draft.channelDirections,
    });
    const exported = exportDeviceTemplate(project, device);
    expect(exported.issues).toEqual([]);
    const compatible = checkDeviceTemplateCompatibility(project, exported.template!);
    expect(compatible.compatible).toBe(true);
    const mapped = mapDeviceTemplateToFormDraft(project, exported.template!, compatible, () => 'loaded-io');
    expect(mapped?.portGroups[0]).toMatchObject({
      count: 16,
      connectorCount: 2,
      channelDirections: draft.channelDirections,
    });
    project.settings.connectorTypes.find((item) => item.id === 'connector-db25')!.channelCount = 4;
    expect(
      checkDeviceTemplateCompatibility(project, exported.template!).issues.some(
        (issue) => issue.code === 'device-template-connector-topology-mismatch',
      ),
    ).toBe(true);
  });

  it('recalculates total channels and ranges when selecting a multi-channel connector in the draft', () => {
    const { project, draft } = createBreakout();
    const changed = updatePortGroupDrafts(
      project,
      [
        {
          ...draft,
          localId: 'io',
          connectorTypeId: 'connector-xlr',
          connectorCount: 2,
          count: 2,
          direction: 'input',
          channelDirections: undefined,
        },
      ],
      'io',
      { connectorTypeId: 'connector-db25' },
    );
    expect(changed[0]).toMatchObject({ count: 16, connectorCount: 2, direction: 'input' });
    expect(changed[0].channelDirections).toHaveLength(16);
  });

  it('resets manual labels when a cloned draft changes channel count', () => {
    const { project, draft } = createBreakout();
    const labels = Array.from({ length: 16 }, (_, index) => `Custom ${index + 1}`);
    const group = { ...draft, localId: 'manual-io', devicePortLabels: labels };
    const renamed = updatePortGroupDrafts(project, [group], group.localId, { name: 'RENAMED' });
    expect(renamed[0].devicePortLabels).toEqual(labels);
    const blank = updatePortGroupDrafts(project, [group], group.localId, { count: '' });
    const restored = updatePortGroupDrafts(project, blank, group.localId, { count: 16 });
    expect(restored[0].devicePortLabels).toEqual(labels);
    const resized = updatePortGroupDrafts(project, [group], group.localId, { connectorCount: 1, count: 8 });
    expect(resized[0].devicePortLabels).toBeNull();
    expect(resized[0].channelDirections).toHaveLength(8);
  });
});

import { describe, expect, it } from 'vitest';
import { basicProject as sampleProject } from '../../test/basicProject';
import { buildDeviceTemplateCatalog } from './catalog';
import { checkDeviceTemplateCompatibility } from './compatibility';
import { exportDeviceTemplate, serializeDeviceTemplate } from './templateExport';
import { mapDeviceTemplateToFormDraft } from './templateMapping';
import type { DeviceTemplate } from './types';
import { validateDeviceTemplateSource } from './templateValidation';

const template: DeviceTemplate = {
  templateSchemaVersion: '0.4.0',
  templateType: 'device',
  device: {
    name: 'Library Router',
    subName: 'LIB-RTR',
    manufacturer: 'Example Systems',
    model: 'XR-16',
    categoryName: 'video',
    rackSizeRu: 2,
    equipmentType: 'standalone',
    frameTypeName: null,
    slotSpan: 1,
  },
  ioInterfaces: [
    {
      name: 'IN',
      direction: 'input',
      categoryName: ' VIDEO ',
      connectorName: 'bnc',
      count: 2,
      connectorCount: 2,
      connectorMode: 'single',
      channelsPerConnector: 1,
      channelDirections: ['input', 'input'],
      portLabelPattern: '{I/O NAME}-{000}',
      devicePortLabelPattern: null,
      devicePortLabels: null,
      color: '#112233',
    },
    {
      name: 'CTRL',
      direction: 'bidirectional',
      categoryName: 'Network',
      connectorName: 'RJ45',
      count: 1,
      connectorCount: 1,
      connectorMode: 'single',
      channelsPerConnector: 1,
      channelDirections: ['bidirectional'],
      portLabelPattern: 'CTRL-{000}',
      devicePortLabelPattern: null,
      devicePortLabels: null,
      color: '#445566',
    },
  ],
};

describe('device template collection domain', () => {
  it('validates paths, rejects cable allocation properties, and detects duplicate models', () => {
    const path = 'collections/devices/Example Systems/Video/XR-16/xr-16.studiowire-device.json';
    const invalid = structuredClone(template) as unknown as Record<string, unknown>;
    (invalid.ioInterfaces as Array<Record<string, unknown>>)[0].cablePrefix = 'V';

    const catalog = buildDeviceTemplateCatalog([
      { path, value: template },
      { path: path.replace('xr-16.', 'duplicate.'), value: template },
      { path: path.replace('xr-16.', 'invalid.'), value: invalid },
    ]);

    expect(
      catalog.filter((entry) =>
        entry.issues.some((issue) => issue.code === 'device-template-duplicate-model'),
      ),
    ).toHaveLength(2);
    expect(catalog.find((entry) => entry.sourcePath.includes('invalid'))?.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'device-template-schema-additionalProperties',
          message: 'Property "cablePrefix" is not allowed in a device template.',
        }),
      ]),
    );
  });

  it('matches category and connector names case-insensitively and reports all mismatches', () => {
    const project = structuredClone(sampleProject);
    const compatible = checkDeviceTemplateCompatibility(project, template);

    expect(compatible.compatible).toBe(true);
    expect(compatible.resolved?.ioInterfaces.map((item) => item.cablePrefix)).toEqual(['V', 'N']);

    const incompatibleTemplate = structuredClone(template);
    incompatibleTemplate.ioInterfaces[0].categoryName = 'Missing Category';
    incompatibleTemplate.ioInterfaces[0].connectorName = 'Missing Connector';
    incompatibleTemplate.ioInterfaces[1].connectorName = 'XLR';
    const incompatible = checkDeviceTemplateCompatibility(project, incompatibleTemplate);

    expect(incompatible.compatible).toBe(false);
    expect(incompatible.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['device-template-reference-missing', 'device-template-connector-unassigned']),
    );
    expect(incompatible.issues.length).toBeGreaterThanOrEqual(3);
  });

  it('maps a compatible template into a fresh first-location Add Device draft', () => {
    const project = structuredClone(sampleProject);
    const compatibility = checkDeviceTemplateCompatibility(project, template);
    let nextId = 0;
    const draft = mapDeviceTemplateToFormDraft(project, template, compatibility, () => `local-${++nextId}`);

    expect(draft?.device).toMatchObject({
      name: 'Library Router',
      code: 'LIB-RTR',
      locationId: project.locations[0].id,
      subLocationId: null,
      rackId: null,
      rackBottomRu: null,
    });
    expect(
      draft?.portGroups.map((group) => ({
        id: group.localId,
        name: group.name,
        prefix: group.cablePrefix,
        color: group.colorOverride,
        first: group.firstCableNumber,
      })),
    ).toEqual([
      { id: 'local-1', name: 'IN', prefix: 'V', color: '#112233', first: expect.any(Number) },
      { id: 'local-2', name: 'CTRL', prefix: 'N', color: '#445566', first: expect.any(Number) },
    ]);
  });

  it('exports semantic hardware data without project IDs, placement, or cable allocations', () => {
    const project = structuredClone(sampleProject);
    const device = project.devices.find((candidate) => candidate.kind === 'device')!;
    const group = project.portGroups.find((candidate) => candidate.deviceId === device.id)!;
    group.devicePortLabelPattern = '{0}';
    group.devicePortLabelMode = 'manual';
    project.ports
      .filter((port) => port.portGroupId === group.id)
      .forEach((port) => (port.devicePortLabelOverride = `Body ${port.index}`));
    const result = exportDeviceTemplate(project, device);

    expect(result.issues).toEqual([]);
    expect(result.collectionPath).toContain('collections/devices/');
    const json = serializeDeviceTemplate(result.template!);
    const forbiddenKeys = [
      'deviceId',
      'categoryId',
      'connectorTypeId',
      'locationId',
      'rackId',
      'cablePrefix',
      'firstCableNumber',
      'lastCableNumber',
      'numberingRangeId',
    ];

    for (const key of forbiddenKeys) {
      expect(json).not.toContain(`"${key}"`);
    }
    expect(result.template?.templateSchemaVersion).toBe('0.4.0');
    expect(result.template?.ioInterfaces[0]).toMatchObject({
      devicePortLabelPattern: '{0}',
      devicePortLabels: ['Body 1', 'Body 2', 'Body 3', 'Body 4'],
    });
  });

  it('rejects unsupported legacy template formats without rewriting the caller', () => {
    const legacy = { ...structuredClone(template), templateSchemaVersion: '0.1.0' };
    const before = JSON.stringify(legacy);
    const result = validateDeviceTemplateSource({
      path: 'collections/devices/Example Systems/Video/XR-16/xr-16.studiowire-device.json',
      value: legacy,
    });
    expect(result.template).toBeNull();
    expect(result.issues.length).toBeGreaterThan(0);
    expect(JSON.stringify(legacy)).toBe(before);
  });
});

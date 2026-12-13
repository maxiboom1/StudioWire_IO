import { describe, expect, it } from 'vitest';
import { createDeviceInProject, createTerminalBlockInProject } from '../state/projectDeviceCommands';
import { editDeviceInProject } from '../state/projectDeviceEdits';
import { createInitialDeviceDraft } from '../components/devices/addDeviceDraft';
import {
  createEditDeviceDraft,
  createExistingPortGroupForms,
  createEditDeviceCommandInput,
} from '../components/devices/editDeviceDraft';
import { basicProject as sampleProject } from '../test/basicProject';
import { importProjectValue } from './projectImport';
import { connectPorts } from './connections';
import { getNextSuggestedForPrefix } from './cableNumbers';
import type { DevicePortGroupDraft } from '../state/projectTypes';

describe('commands on structurally valid projects with invalid General catalogs', () => {
  it.each(['missing', 'ambiguous'] as const)(
    'rejects %s General definitions without throwing or changing the imported project',
    (mode) => {
      let project = structuredClone(sampleProject);
      project.racks[0].heightRu += 2;
      for (let index = 0; index < 2; index++) {
        const added = createTerminalBlockInProject(project, {
          id: `general-test-tb-${index}`,
          name: `General test TB ${index}`,
          labelPrefix: `TB-${index}`,
          categoryId: 'category-video',
          locationId: project.racks[0].locationId,
          rackId: project.racks[0].id,
          rackBottomRu: project.racks[0].heightRu - index,
          connectorTypeId: 'connector-bnc',
          count: 1,
          notes: '',
        });
        if (!added.ok) throw new Error(added.error);
        project = added.project;
      }
      const general = project.settings.cableTypes.find(
        (type) => type.categoryId === 'category-video' && type.isGeneral,
      )!;
      if (mode === 'missing')
        project.settings.cableTypes = project.settings.cableTypes.filter((type) => type.id !== general.id);
      else project.settings.cableTypes.push({ ...general, id: 'ambiguous-general' });
      const imported = importProjectValue(JSON.parse(JSON.stringify(project)));
      expect(imported.ok).toBe(true);
      if (!imported.ok) return;
      project = imported.project;
      const before = structuredClone(project);
      const group: DevicePortGroupDraft = {
        name: 'ADDED',
        direction: 'input',
        categoryId: 'category-video',
        connectorTypeId: 'connector-bnc',
        count: 1,
        portLabelPattern: 'ADDED-{0}',
        cablePrefix: 'V',
        firstCableNumber: getNextSuggestedForPrefix(project, 'V'),
        createPlannedCables: true,
      };
      const created = createDeviceInProject(project, {
        device: { ...createInitialDeviceDraft(project, null), name: 'Controlled failure', code: 'CF' },
        portGroups: [group],
      });
      const device = project.devices.find((item) => item.id === 'device-router-1')!;
      const edit = createEditDeviceCommandInput(
        createEditDeviceDraft(device),
        createExistingPortGroupForms(project, device.id),
        [{ ...group, localId: 'appended' }],
      );
      const edited = editDeviceInProject(project, edit, '2026-12-11T10:00:00.000Z');
      const fronts = project.ports.filter(
        (port) => port.deviceId.startsWith('general-test-tb-') && port.direction === 'front',
      );
      const connected = connectPorts(project, { fromPortId: fronts[0].id, toPortId: fronts[1].id });
      for (const result of [created, edited, connected]) {
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error).toContain('exactly one General cable type');
      }
      expect(project).toEqual(before);
    },
  );

  it('rejects rear/front directions on single-channel standard device creation', () => {
    const project = structuredClone(sampleProject);
    const before = structuredClone(project);
    for (const direction of ['rear', 'front'] as const) {
      const result = createDeviceInProject(project, {
        device: { ...createInitialDeviceDraft(project, null), name: 'Wrong direction', code: 'WD' },
        portGroups: [
          {
            name: 'INVALID',
            direction,
            categoryId: 'category-video',
            connectorTypeId: 'connector-bnc',
            count: 1,
            portLabelPattern: 'INVALID-{0}',
            cablePrefix: 'V',
            firstCableNumber: null,
            createPlannedCables: false,
          },
        ],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('Invalid channel direction');
    }
    expect(project).toEqual(before);
  });
});

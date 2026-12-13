import { useMemo, useRef, useState } from 'react';
import { getDefaultConnectorForCategory } from '../../domain/connectorCompatibility';
import { deviceEditImpact } from '../../domain/deviceEditImpact';
import type { ConfirmationCopy } from '../../domain/prompts';
import { normalizeSubLocationForLocation } from '../../domain/subLocations';
import type { Device, ProjectRoot } from '../../domain/types';
import { editDeviceInProject } from '../../state/projectDeviceEdits';
import type { EditDeviceInput, DeviceDraft } from '../../state/projectTypes';
import { createRuntimeAddDeviceLocalIdFactory } from './addDeviceLocalIds';
import {
  addPortGroupDraft,
  getDefaultPrefixForCategory,
  patchPortGroupDraft,
  type DevicePortGroupForm,
} from './addDeviceDraft';
import {
  createEditDeviceCommandInput,
  createEditDeviceDraft,
  createExistingPortGroupForms,
  type ExistingPortGroupForm,
} from './editDeviceDraft';
import { reorderById } from './portGroupOrdering';

type Row = ExistingPortGroupForm | DevicePortGroupForm;
const existing = (group: Row): group is ExistingPortGroupForm => 'id' in group;

export function useEditDeviceForm({
  device: initialDevice,
  editDevice,
  onSaved,
  project,
}: {
  device: Device;
  editDevice: (input: EditDeviceInput) => void;
  onSaved: (id: string) => void;
  project: ProjectRoot;
}) {
  const original = useRef(project).current;
  const latest = useRef(project);
  latest.current = project;
  const production = project.project.mode === 'production';
  const makeId = useRef(createRuntimeAddDeviceLocalIdFactory()).current;
  const [device, setDeviceState] = useState(() => createEditDeviceDraft(initialDevice));
  const [groups, setGroups] = useState<Row[]>(() => createExistingPortGroupForms(project, initialDevice.id));

  const command = useMemo(
    () =>
      createEditDeviceCommandInput(
        device,
        groups.filter(existing),
        groups.filter((g) => !existing(g)),
        groups.map((group) =>
          existing(group) ? { kind: 'existing', id: group.id } : { kind: 'new', localId: group.localId },
        ),
        original,
      ),
    [device, groups, original],
  );
  const preview = useMemo(
    () => editDeviceInProject(project, command, initialDevice.updatedAt),
    [project, command, initialDevice.updatedAt],
  );
  const impact = useMemo(
    () => (preview.ok ? deviceEditImpact(project, preview.project) : null),
    [preview, project],
  );
  const allocationGroups = preview.ok
    ? preview.project.portGroups.filter((group) => group.deviceId === initialDevice.id)
    : [];
  const interfaceItems = groups.map((group, index) => {
    const allocation = allocationGroups[index];
    const locked = existing(group) && production;
    const range =
      preview.ok && allocation && allocation.createPlannedCables
        ? (impact?.ranges.get(allocation.id) ?? null)
        : null;
    return { locked, group, range, allocation };
  });

  function setDevice(updates: Partial<DeviceDraft>) {
    if (production) return;
    setDeviceState((current) => {
      const locationId = updates.locationId ?? current.locationId;
      const requestedSubLocationId =
        updates.subLocationId !== undefined ? updates.subLocationId : current.subLocationId;
      return {
        ...current,
        ...updates,
        subLocationId: normalizeSubLocationForLocation(project, requestedSubLocationId, locationId),
      };
    });
  }

  function update(localId: string, updates: Partial<DevicePortGroupForm>) {
    setGroups((current) =>
      current.map((group) =>
        group.localId === localId && !(production && existing(group))
          ? patchPortGroupDraft(project, group, updates)
          : group,
      ),
    );
  }

  function updateCategory(localId: string, categoryId: string) {
    update(localId, {
      categoryId,
      connectorTypeId: getDefaultConnectorForCategory(project.settings, categoryId)?.id ?? '',
      cablePrefix: getDefaultPrefixForCategory(project, categoryId),
    });
  }

  function addPortGroup() {
    const [draft] = addPortGroupDraft(project, [], device, makeId);
    setGroups((current) => [...current, draft]);
  }

  function remove(localId: string) {
    setGroups((current) =>
      current.filter((group) => group.localId !== localId || (production && existing(group))),
    );
  }

  function moveInterface(localId: string, targetLocalId: string) {
    if (
      production &&
      groups.some(
        (group) => existing(group) && (group.localId === localId || group.localId === targetLocalId),
      )
    )
      return;
    setGroups((current) => reorderById(current, localId, targetLocalId, (group) => group.localId));
  }

  async function submit(confirmWarnings: (request: ConfirmationCopy) => Promise<boolean>): Promise<boolean> {
    if (!preview.ok) return false;
    if (impact?.confirmation && !(await confirmWarnings(impact.confirmation))) return false;
    if (latest.current !== original) return false;
    editDevice(command);
    onSaved(initialDevice.id);
    return true;
  }

  return {
    device,
    production,
    interfaceItems,
    impact,
    errors: preview.ok ? [] : [preview.error],
    addPortGroup,
    remove,
    moveInterface,
    setDevice,
    submit,
    update,
    updateCategory,
  };
}

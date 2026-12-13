import { useMemo, useRef, useState } from 'react';
import { deviceEditImpact } from '../../domain/deviceEditImpact';
import { createDeviceInProject } from '../../state/projectDeviceCommands';
import { buildCableReservationConfirmation, type ConfirmationCopy } from '../../domain/prompts';
import type { DeviceTemplate, DeviceTemplateCompatibility } from '../../domain/deviceTemplates/types';
import { mapDeviceTemplateToFormDraft } from '../../domain/deviceTemplates/templateMapping';
import { normalizeSubLocationForLocation } from '../../domain/subLocations';
import type { Device, ProjectRoot } from '../../domain/types';
import type { AddDeviceInput } from '../../state/projectContextTypes';
import type { DeviceDraft } from '../../state/projectTypes';
import {
  addPortGroupDraft,
  createAddDeviceCommandInput,
  createInitialDeviceDraft,
  createInitialPortGroups,
  getAddDeviceValidation,
  normalizeDeviceToken,
  removePortGroupDraft,
  rebalancePlannedCableRanges,
  togglePortGroupPlannedCables,
  updatePortGroupCategory,
  updatePortGroupDrafts,
  type DevicePortGroupForm,
} from './addDeviceDraft';
import { createClonedAddDeviceDraft, type ClonedAddDeviceDraft } from './addDeviceCloneDraft';
import { createRuntimeAddDeviceLocalIdFactory, type AddDeviceLocalIdFactory } from './addDeviceLocalIds';
import { moveByOffset, reorderById } from './portGroupOrdering';
import { getEquipmentDraftError } from './DeviceEquipmentFields';

export interface AddDeviceFormController {
  device: DeviceDraft;
  effectiveLabelPrefix: string;
  hasUnsavedChanges: boolean;
  portGroups: DevicePortGroupForm[];
  preview: {
    changes: ReturnType<typeof deviceEditImpact>['allocations'];
    groups: { firstCableNumber: number | null; lastCableNumber: number | null; range?: string }[];
  } | null;
  validation: ReturnType<typeof getAddDeviceValidation>;
  addPortGroup: () => void;
  removePortGroup: (localId: string) => void;
  movePortGroup: (localId: string, targetLocalId: string) => void;
  movePortGroupByOffset: (localId: string, offset: -1 | 1) => void;
  loadTemplate: (template: DeviceTemplate, compatibility: DeviceTemplateCompatibility) => boolean;
  setDevice: (updates: Partial<DeviceDraft>) => void;
  submit: (confirmWarnings: (request: ConfirmationCopy) => Promise<boolean>) => Promise<boolean>;
  updatePortGroup: (localId: string, updates: Partial<DevicePortGroupForm>) => void;
  updatePortGroupCategory: (localId: string, categoryId: string) => void;
  updateDeviceCategory: (categoryId: string) => void;
  togglePlannedCables: (localId: string, checked: boolean) => void;
}

export function useAddDeviceForm({
  addDevice,
  initialLocationId,
  makeLocalId,
  onCreated,
  project,
  sourceDevice,
  kind = 'device',
}: {
  addDevice: (input: AddDeviceInput) => string;
  initialLocationId: string | null;
  makeLocalId?: AddDeviceLocalIdFactory;
  onCreated: (id: string) => void;
  project: ProjectRoot;
  sourceDevice?: Device | null;
  kind?: 'device' | 'frame';
}): AddDeviceFormController {
  const localIdFactory = useRef<AddDeviceLocalIdFactory>(
    makeLocalId ?? createRuntimeAddDeviceLocalIdFactory(),
  );
  const initialDraft = useRef<ClonedAddDeviceDraft | null>(null);

  if (initialDraft.current === null) {
    initialDraft.current =
      sourceDevice?.kind === 'device'
        ? createClonedAddDeviceDraft(project, sourceDevice, localIdFactory.current)
        : {
            device: createInitialDeviceDraft(project, initialLocationId),
            portGroups: createInitialPortGroups(
              project,
              project.settings.categories[0]?.id ?? '',
              localIdFactory.current,
            ),
          };
  }

  if (kind === 'frame' && initialDraft.current.device.kind !== 'frame') {
    initialDraft.current.device = {
      ...initialDraft.current.device,
      kind: 'frame',
      frameTypeId: project.settings.frameTypes[0]?.id ?? null,
      slotCount: 16,
      slotSpan: 1,
      equipmentType: 'standalone',
    };
    initialDraft.current.portGroups = [];
  }

  const [device, setDeviceState] = useState<DeviceDraft>(() => initialDraft.current!.device);
  const [portGroups, setPortGroups] = useState<DevicePortGroupForm[]>(() => initialDraft.current!.portGroups);
  const baselineFingerprint = useRef<string | null>(null);
  const currentFingerprint = createFormFingerprint(device, portGroups);

  if (baselineFingerprint.current === null) {
    baselineFingerprint.current = currentFingerprint;
  }

  const hasUnsavedChanges = baselineFingerprint.current !== currentFingerprint;
  const latest = useRef(project);
  latest.current = project;
  const { validation, preview } = useMemo(() => {
    const result = getAddDeviceValidation(project, device, portGroups);
    const error = getEquipmentDraftError(project, device);
    if (error) result.errors.push(error);
    if (
      result.errors.length ||
      (project.project.mode !== 'planning' &&
        !project.numberingLedgers.some((l) => l.ranges.some((r) => r.status === 'reserved_gap'))) ||
      !portGroups.some((g) => g.createPlannedCables)
    )
      return { validation: result, preview: null };
    const created = createDeviceInProject(project, createAddDeviceCommandInput(device, portGroups));
    if (!created.ok) return { validation: { ...result, errors: [created.error] }, preview: null };
    const next = created.project;
    const { ranges, allocations } = deviceEditImpact(project, next);
    return {
      validation: result,
      preview: {
        groups: next.portGroups.slice(project.portGroups.length).map((g, i) => {
          const group = portGroups[i];
          const sameRange =
            g.numberingRangeIds.length === 1 &&
            group.firstCableNumber === g.firstCableNumber &&
            g.firstCableNumber !== null &&
            g.lastCableNumber === g.firstCableNumber + g.count - 1;
          return {
            firstCableNumber: g.firstCableNumber,
            lastCableNumber: g.lastCableNumber,
            range: sameRange ? undefined : ranges.get(g.id),
          };
        }),
        changes: allocations.filter((item) => item.from !== '—'),
      },
    };
  }, [device, portGroups, project]);
  const effectiveLabelPrefix = normalizeDeviceToken(device.code || device.name);

  function setDevice(updates: Partial<DeviceDraft>) {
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

  function updateDeviceCategory(categoryId: string) {
    setDeviceState((current) => ({ ...current, categoryId }));
    setPortGroups(createInitialPortGroups(project, categoryId, localIdFactory.current));
  }

  function updatePortGroup(localId: string, updates: Partial<DevicePortGroupForm>) {
    setPortGroups((current) => updatePortGroupDrafts(project, current, localId, updates));
  }

  function handlePortGroupCategoryChange(localId: string, categoryId: string) {
    setPortGroups((current) => updatePortGroupCategory(project, current, localId, categoryId));
  }

  function togglePlannedCables(localId: string, checked: boolean) {
    setPortGroups((current) => togglePortGroupPlannedCables(project, current, localId, checked));
  }

  function addPortGroup() {
    setPortGroups((current) => addPortGroupDraft(project, current, device, localIdFactory.current));
  }

  function removePortGroup(localId: string) {
    setPortGroups((current) => removePortGroupDraft(project, current, localId));
  }

  function movePortGroup(localId: string, targetLocalId: string) {
    setPortGroups((current) =>
      rebalancePlannedCableRanges(
        project,
        reorderById(current, localId, targetLocalId, (group) => group.localId),
      ),
    );
  }

  function movePortGroupByOffset(localId: string, offset: -1 | 1) {
    setPortGroups((current) =>
      rebalancePlannedCableRanges(
        project,
        moveByOffset(current, localId, offset, (group) => group.localId),
      ),
    );
  }

  function loadTemplate(template: DeviceTemplate, compatibility: DeviceTemplateCompatibility): boolean {
    const draft = mapDeviceTemplateToFormDraft(project, template, compatibility, localIdFactory.current);

    if (!draft) {
      return false;
    }

    setDeviceState(draft.device);
    setPortGroups(draft.portGroups);
    baselineFingerprint.current = createFormFingerprint(draft.device, draft.portGroups);
    return true;
  }

  async function submit(confirmWarnings: (request: ConfirmationCopy) => Promise<boolean>): Promise<boolean> {
    if (validation.errors.length > 0) {
      return false;
    }

    if (validation.warnings.length > 0) {
      const confirmed = await confirmWarnings(buildCableReservationConfirmation(validation.warnings));

      if (!confirmed) {
        return false;
      }
    }

    if (latest.current !== project) return false;
    const id = addDevice(createAddDeviceCommandInput(device, portGroups));
    if (!id) return false;
    onCreated(id);

    return true;
  }

  return {
    device,
    effectiveLabelPrefix,
    hasUnsavedChanges,
    portGroups,
    preview,
    validation,
    addPortGroup,
    removePortGroup,
    movePortGroup,
    movePortGroupByOffset,
    loadTemplate,
    setDevice,
    submit,
    updateDeviceCategory,
    updatePortGroup,
    updatePortGroupCategory: handlePortGroupCategoryChange,
    togglePlannedCables,
  };
}

function createFormFingerprint(device: DeviceDraft, portGroups: DevicePortGroupForm[]): string {
  return JSON.stringify({ device, portGroups });
}

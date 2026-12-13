import {
  allocateCableRange,
  formatCableNumber,
  getNextSuggestedForPrefix,
  previewCableRange,
} from '../../domain/cableNumbers';
import {
  getConnectorsForCategory,
  getDefaultConnectorForCategory,
  isConnectorAssignedToCategory,
} from '../../domain/connectorCompatibility';
import { isHexColor } from '../../domain/colors';
import { resolveConnectorTopology, summarizeChannelDirections } from '../../domain/connectorTopology';
import { DEFAULT_IO_PORT_LABEL_PATTERN } from '../../domain/portLabels';
import { findProjectItemNameConflict, formatProjectItemNameConflict } from '../../domain/projectItemNames';
import type { PortDirection, ProjectRoot } from '../../domain/types';
import type { DeviceDraft, DevicePortGroupDraft } from '../../state/projectTypes';
import type { AddDeviceInput } from '../../state/projectContextTypes';
import type { AddDeviceLocalIdFactory } from './addDeviceLocalIds';

export type PortGroupCountFormValue = number | '';

export interface DevicePortGroupForm extends Omit<DevicePortGroupDraft, 'count'> {
  localId: string;
  count: PortGroupCountFormValue;
}

export interface AddDeviceValidation {
  errors: string[];
  warnings: string[];
}

export function createInitialDeviceDraft(
  project: ProjectRoot,
  initialLocationId: string | null,
): DeviceDraft {
  const firstCategory = project.settings.categories[0];

  return {
    name: '',
    code: '',
    manufacturer: '',
    model: '',
    kind: 'device',
    equipmentType: 'standalone',
    frameTypeId: null,
    slotCount: null,
    slotSpan: 1,
    categoryId: firstCategory?.id ?? '',
    locationId: initialLocationId ?? project.locations[0]?.id ?? '',
    subLocationId: null,
    role: '',
    labelPrefix: '',
    mountType: 'virtual',
    rackId: null,
    rackSizeRu: null,
    rackBottomRu: null,
    notes: '',
  };
}

export function createInitialPortGroups(
  project: ProjectRoot,
  categoryId: string,
  makeLocalId: AddDeviceLocalIdFactory,
): DevicePortGroupForm[] {
  return createQuickPortGroups(project, categoryId, makeLocalId);
}

export function createQuickPortGroups(
  project: ProjectRoot,
  categoryId: string,
  makeLocalId: AddDeviceLocalIdFactory,
): DevicePortGroupForm[] {
  const category = project.settings.categories.find((item) => item.id === categoryId);
  const categoryName = category?.name.toLowerCase() ?? '';
  const defaultPrefix = getDefaultPrefixForCategory(project, categoryId);

  function makeGroup(input: {
    name: string;
    direction: DevicePortGroupDraft['direction'];
    connectorName: string;
    pattern: string;
    count?: number;
  }): DevicePortGroupForm {
    return {
      localId: makeLocalId(),
      name: input.name,
      direction: input.direction,
      categoryId,
      connectorTypeId: findConnectorTypeId(project, categoryId, input.connectorName),
      count: input.count ?? 4,
      portLabelPattern: input.pattern,
      devicePortLabelPattern: null,
      devicePortLabels: null,
      cablePrefix: defaultPrefix,
      firstCableNumber: null,
      createPlannedCables: true,
      colorOverride: null,
    };
  }

  if (categoryName === 'video') {
    return rebalancePlannedCableRanges(project, [
      makeGroup({
        name: 'SDI IN',
        direction: 'input',
        connectorName: 'BNC',
        pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      }),
      makeGroup({
        name: 'SDI OUT',
        direction: 'output',
        connectorName: 'BNC',
        pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      }),
    ]);
  }

  if (categoryName === 'audio') {
    return rebalancePlannedCableRanges(project, [
      makeGroup({
        name: 'AUDIO IN',
        direction: 'input',
        connectorName: 'XLR',
        pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      }),
      makeGroup({
        name: 'AUDIO OUT',
        direction: 'output',
        connectorName: 'XLR',
        pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      }),
    ]);
  }

  if (categoryName === 'network') {
    return rebalancePlannedCableRanges(project, [
      makeGroup({
        name: 'NETWORK',
        direction: 'bidirectional',
        connectorName: 'RJ45',
        pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      }),
    ]);
  }

  return rebalancePlannedCableRanges(project, [
    makeGroup({
      name: 'PORTS',
      direction: 'bidirectional',
      connectorName: project.settings.connectorTypes[0]?.name ?? 'Other',
      pattern: DEFAULT_IO_PORT_LABEL_PATTERN,
    }),
  ]);
}

export function patchPortGroupDraft<T extends DevicePortGroupForm>(
  project: ProjectRoot,
  group: T,
  updates: Partial<DevicePortGroupForm>,
): T {
  const next = { ...group, ...updates };
  const previousConnector = project.settings.connectorTypes.find((item) => item.id === group.connectorTypeId);
  const connector = project.settings.connectorTypes.find((item) => item.id === next.connectorTypeId);
  const previousChannels = previousConnector?.mode === 'multi' ? previousConnector.channelCount : 1;
  const channels = connector?.mode === 'multi' ? connector.channelCount : 1;
  if (updates.connectorTypeId !== undefined && updates.connectorTypeId !== group.connectorTypeId) {
    next.connectorCount = group.connectorCount ?? Number(group.count) / previousChannels;
    next.count = next.connectorCount * channels;
  }
  if (next.count !== '' && next.devicePortLabels && next.devicePortLabels.length !== Number(next.count)) {
    next.devicePortLabels = null;
  }
  if (
    (connector?.mode === 'multi' || group.channelDirections) &&
    next.count !== '' &&
    Number(next.count) > 0
  ) {
    const defaultDirection: PortDirection = next.direction === 'mixed' ? 'bidirectional' : next.direction;
    next.channelDirections = Array.from({ length: Number(next.count) }, (_, index) => {
      if (updates.direction && updates.direction !== 'mixed') return defaultDirection;
      const channel = index % channels;
      const previousIndex = Math.floor(index / channels) * previousChannels + channel;
      return channel >= previousChannels
        ? defaultDirection
        : (next.channelDirections?.[previousIndex] ?? defaultDirection);
    });
    next.direction = summarizeChannelDirections(next.channelDirections);
  }
  return next;
}

export function updatePortGroupDrafts(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
  localId: string,
  updates: Partial<DevicePortGroupForm>,
): DevicePortGroupForm[] {
  return rebalancePlannedCableRanges(
    project,
    groups.map((group) => (group.localId === localId ? patchPortGroupDraft(project, group, updates) : group)),
  );
}

export function updatePortGroupCategory(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
  localId: string,
  categoryId: string,
): DevicePortGroupForm[] {
  return updatePortGroupDrafts(project, groups, localId, {
    categoryId,
    connectorTypeId: getDefaultConnectorForCategory(project.settings, categoryId)?.id ?? '',
    cablePrefix: getDefaultPrefixForCategory(project, categoryId),
  });
}

export function togglePortGroupPlannedCables(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
  localId: string,
  checked: boolean,
): DevicePortGroupForm[] {
  return rebalancePlannedCableRanges(
    project,
    groups.map((group) =>
      group.localId === localId
        ? {
            ...group,
            createPlannedCables: checked,
            firstCableNumber:
              group.firstCableNumber ??
              project.numberingLedgers.find((ledger) => ledger.prefix === group.cablePrefix)?.nextSuggested ??
              1,
          }
        : group,
    ),
  );
}

export function addPortGroupDraft(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
  device: DeviceDraft,
  makeLocalId: AddDeviceLocalIdFactory,
  localId?: string,
): DevicePortGroupForm[] {
  const prefix = getDefaultPrefixForCategory(project, device.categoryId);

  return rebalancePlannedCableRanges(project, [
    ...groups,
    {
      localId: localId ?? makeLocalId(),
      name: 'PORTS',
      direction: 'bidirectional',
      categoryId: device.categoryId,
      connectorTypeId: getDefaultConnectorForCategory(project.settings, device.categoryId)?.id ?? '',
      count: 1,
      portLabelPattern: DEFAULT_IO_PORT_LABEL_PATTERN,
      devicePortLabelPattern: null,
      devicePortLabels: null,
      cablePrefix: prefix,
      firstCableNumber: null,
      createPlannedCables: true,
      colorOverride: null,
    },
  ]);
}

export function removePortGroupDraft(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
  localId: string,
): DevicePortGroupForm[] {
  return rebalancePlannedCableRanges(
    project,
    groups.filter((group) => group.localId !== localId),
  );
}

export function rebalancePlannedCableRanges(
  project: ProjectRoot,
  groups: DevicePortGroupForm[],
): DevicePortGroupForm[] {
  let previewProject = project;

  return groups.map((group) => {
    const count = Number(group.count);
    const hasValidCount = Number.isSafeInteger(count) && count > 0;

    if (!group.createPlannedCables) {
      return {
        ...group,
        count: group.count === '' ? '' : count,
        firstCableNumber:
          hasValidCount && group.firstCableNumber === null
            ? getNextSuggestedForPrefix(previewProject, group.cablePrefix)
            : group.firstCableNumber,
      };
    }

    if (!hasValidCount) {
      return {
        ...group,
        count: group.count === '' ? '' : count,
        firstCableNumber: null,
      };
    }

    const nextCableNumber = getNextSuggestedForPrefix(previewProject, group.cablePrefix, count);

    const allocation = allocateCableRange(previewProject, {
      prefix: group.cablePrefix,
      firstCableNumber: nextCableNumber,
      count,
      ownerType: 'preview',
      ownerId: group.localId,
      reason: 'Preview device allocation',
    });

    if (allocation.preview.errors.length === 0) {
      previewProject = allocation.project;
    }

    return {
      ...group,
      count,
      firstCableNumber: nextCableNumber,
    };
  });
}

export function findConnectorTypeId(project: ProjectRoot, categoryId: string, name: string): string {
  return (
    getConnectorsForCategory(project.settings, categoryId).find(
      (connectorType) => connectorType.name.toLowerCase() === name.toLowerCase(),
    )?.id ??
    getDefaultConnectorForCategory(project.settings, categoryId)?.id ??
    ''
  );
}

export function getDefaultPrefixForCategory(project: ProjectRoot, categoryId: string): string {
  return (
    project.settings.categories.find((category) => category.id === categoryId)?.defaultCablePrefix ??
    project.settings.cablePrefixes[0]?.prefix ??
    'V'
  );
}

export function normalizeDeviceToken(value: string): string {
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return normalized || 'DEVICE';
}

export function formatPortGroupRange(group: DevicePortGroupForm): string {
  const count = Number(group.count);

  if (!group.firstCableNumber || !Number.isSafeInteger(count) || count <= 0) {
    return group.createPlannedCables ? 'Set count' : 'Set first cable number';
  }

  return `${formatCableNumber(group.cablePrefix, group.firstCableNumber)} -> ${formatCableNumber(
    group.cablePrefix,
    group.firstCableNumber + count - 1,
  )}`;
}

export function formatPortGroupLastCableNumber(group: DevicePortGroupForm): string {
  const count = Number(group.count);

  if (!group.firstCableNumber || !Number.isSafeInteger(count) || count <= 0) {
    return '';
  }

  return formatCableNumber(group.cablePrefix, group.firstCableNumber + count - 1);
}

export function getAddDeviceValidation(
  project: ProjectRoot,
  device: DeviceDraft,
  portGroups: DevicePortGroupForm[],
): AddDeviceValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  let previewProject = project;

  if (!device.name.trim()) {
    errors.push('Device name is required.');
  }

  const nameConflict = findProjectItemNameConflict(project, device.name);

  if (nameConflict) {
    errors.push(formatProjectItemNameConflict(nameConflict));
  }

  if (!device.categoryId) {
    errors.push('Device category is required.');
  }

  if (!project.locations.some((location) => location.id === device.locationId)) {
    errors.push('Device location is required.');
  }

  if (portGroups.length === 0 && device.kind !== 'frame') {
    errors.push('At least one I/O interface is required.');
  }

  for (const group of portGroups) {
    const count = Number(group.count);
    const topology = resolveConnectorTopology(project.settings, { ...group, count });
    errors.push(...topology.errors.map((error) => `${group.name}: ${error}`));
    const hasValidCount = Number.isSafeInteger(count) && count > 0;

    if (!group.name.trim()) {
      errors.push('I/O Name is required.');
    }

    if (!hasValidCount) {
      errors.push(`${group.name || 'I/O interface'} count must be positive.`);
    }

    if (group.devicePortLabels) {
      if (!hasValidCount || group.devicePortLabels.length !== count) {
        errors.push(`${group.name || 'I/O interface'} manual device labels must match its I/O count.`);
      } else if (group.devicePortLabels.some((label) => !label.trim())) {
        errors.push(`${group.name || 'I/O interface'} manual device labels cannot be empty.`);
      }
    }

    if (!project.settings.cablePrefixes.some((prefix) => prefix.prefix === group.cablePrefix)) {
      errors.push(`${group.name || 'I/O interface'} uses an unknown cable prefix.`);
    }

    if (!project.settings.connectorTypes.some((connector) => connector.id === group.connectorTypeId)) {
      errors.push(`${group.name || 'I/O interface'} uses an unknown connector.`);
    } else if (!isConnectorAssignedToCategory(project.settings, group.categoryId, group.connectorTypeId)) {
      errors.push(`${group.name || 'I/O interface'} connector must be assigned to the selected category.`);
    }

    if (
      group.colorOverride !== null &&
      group.colorOverride !== undefined &&
      !isHexColor(group.colorOverride)
    ) {
      errors.push(`${group.name || 'I/O interface'} color override must use #RRGGBB.`);
    }

    if (group.createPlannedCables) {
      if (!group.firstCableNumber || group.firstCableNumber < 1) {
        errors.push(`${group.name || 'I/O interface'} needs a positive first cable number.`);
        continue;
      }

      if (!hasValidCount) {
        continue;
      }

      const preview = previewCableRange(previewProject, group.cablePrefix, group.firstCableNumber, count);

      for (const error of preview.errors) {
        errors.push(`${group.name}: ${error.message}`);
      }

      if (preview.reservedGap) {
        warnings.push(
          `Numbers ${formatCableNumber(preview.reservedGap.prefix, preview.reservedGap.from)} to ${formatCableNumber(
            preview.reservedGap.prefix,
            preview.reservedGap.to,
          )} will be reserved and cannot be used later.`,
        );
      }

      if (preview.errors.length === 0) {
        previewProject = allocateCableRange(previewProject, {
          prefix: group.cablePrefix,
          firstCableNumber: group.firstCableNumber,
          count,
          ownerType: 'preview',
          ownerId: group.localId,
          reason: 'Preview device allocation',
        }).project;
      }
    }
  }

  return {
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings)),
  };
}

export function createAddDeviceCommandInput(
  device: DeviceDraft,
  portGroups: DevicePortGroupForm[],
): AddDeviceInput {
  const deviceSubLabel = normalizeDeviceToken(device.code || device.name);
  const effectiveLabelPrefix = normalizeDeviceToken(device.code || device.name);

  return {
    device: {
      ...device,
      name: device.name.trim(),
      code: deviceSubLabel,
      role: '',
      labelPrefix: effectiveLabelPrefix,
      mountType: device.equipmentType === 'frame_card' ? 'non_rack' : 'virtual',
      rackId: null,
      rackSizeRu: device.rackSizeRu,
      rackBottomRu: null,
      notes: '',
    },
    portGroups: portGroups.map(({ localId: _localId, ...group }) => ({
      ...group,
      devicePortLabelPattern: group.devicePortLabelPattern?.trim() || null,
      devicePortLabels: group.devicePortLabels?.map((label) => label.trim()) ?? null,
      count: Number(group.count),
      firstCableNumber: group.createPlannedCables ? group.firstCableNumber : null,
    })),
  };
}

import { makeIndexedId } from './id';
import { formatPortLabel } from './portLabels';
import type { Device, Port, PortDirection, PortGroupDirection, Settings } from './types';

export interface ConnectorTopologyDraft {
  name: string;
  direction: PortGroupDirection;
  connectorTypeId: string;
  count: number;
  connectorCount?: number;
  channelDirections?: PortDirection[];
}

export function summarizeChannelDirections(directions: PortDirection[]): PortGroupDirection {
  return directions.every((direction) => direction === directions[0])
    ? (directions[0] ?? 'bidirectional')
    : 'mixed';
}

export function resolveConnectorTopology(settings: Settings, draft: ConnectorTopologyDraft) {
  const connector = settings.connectorTypes.find((item) => item.id === draft.connectorTypeId);
  const channelCount = connector?.mode === 'multi' ? connector.channelCount : 1;
  const connectorCount = draft.connectorCount ?? draft.count / channelCount;
  const count = connectorCount * channelCount;
  const directions =
    draft.channelDirections ??
    Array.from({ length: Math.max(0, count) }, () =>
      draft.direction === 'mixed' ? 'bidirectional' : draft.direction,
    );
  const errors: string[] = [];
  if (!connector) errors.push('Select a valid connector.');
  if (
    !Number.isSafeInteger(connectorCount) ||
    connectorCount < 1 ||
    !Number.isSafeInteger(channelCount) ||
    channelCount < 1
  ) {
    errors.push('Connector quantity and channel count must be positive integers.');
  }
  if (draft.count !== count)
    errors.push('Total channel count must equal connector quantity × channels per connector.');
  if (
    directions.length !== count ||
    directions.some((direction) => !['input', 'output', 'bidirectional', 'rear', 'front'].includes(direction))
  ) {
    errors.push('Specify one valid direction for every channel.');
  }
  if (draft.direction === 'mixed' && !draft.channelDirections)
    errors.push('Mixed interfaces require channel directions.');
  return {
    connectorCount,
    channelCount,
    count,
    directions,
    direction: summarizeChannelDirections(directions),
    errors,
  };
}

export function createDevicePorts(
  settings: Settings,
  device: Device,
  portGroupId: string,
  draft: ConnectorTopologyDraft & {
    categoryId: string;
    portLabelPattern: string;
    devicePortLabels?: string[] | null;
  },
): Port[] {
  const topology = resolveConnectorTopology(settings, draft);
  return Array.from({ length: topology.count }, (_, offset) => {
    const index = offset + 1;
    return {
      id: makeIndexedId(`${portGroupId}-port`, index),
      deviceId: device.id,
      portGroupId,
      index,
      connectorIndex: Math.floor(offset / topology.channelCount) + 1,
      channelIndex: (offset % topology.channelCount) + 1,
      name: `${draft.name.trim()} ${index}`,
      label: formatPortLabel(draft.portLabelPattern, device.labelPrefix, index, draft.name.trim()),
      devicePortLabelOverride: draft.devicePortLabels?.[offset]?.trim() || null,
      direction: topology.directions[offset],
      categoryId: draft.categoryId,
      connectorTypeId: draft.connectorTypeId,
      plannedCableId: null,
      notes: '',
    };
  });
}

export function describePhysicalConnector(settings: Settings, port: Port): string {
  const connector = settings.connectorTypes.find((item) => item.id === port.connectorTypeId);
  return connector?.mode === 'multi'
    ? `${connector.name} #${port.connectorIndex} / Ch ${port.channelIndex}`
    : (connector?.name ?? 'Unknown');
}

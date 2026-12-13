import type { DevicePortPresentation, DevicePortRowSlot } from './devicePresentationModel';

export interface GroupedConnectorPresentation {
  key: string;
  label: string;
  rangeLabel: string;
  centerRow: number;
  rows: Array<{ index: number; row: DevicePortPresentation }>;
}

function formatChannelIndices(indices: number[]): string {
  const ordered = [...new Set(indices)].sort((a, b) => a - b);
  const ranges: string[] = [];
  for (let index = 0; index < ordered.length; index++) {
    const start = ordered[index];
    let end = start;
    while (ordered[index + 1] === end + 1) end = ordered[++index];
    ranges.push(start === end ? `${start}` : `${start}–${end}`);
  }
  return ranges.join(', ');
}

export function buildGroupedConnectorPresentations(
  rows: DevicePortRowSlot[],
  side: 'left' | 'right',
): GroupedConnectorPresentation[] {
  const groups = new Map<string, GroupedConnectorPresentation>();
  rows.forEach((slot, index) => {
    const row = slot[side];
    if (!row?.physicalConnector) return;
    const group = groups.get(row.physicalConnector.key) ?? {
      key: row.physicalConnector.key,
      label: row.physicalConnector.label,
      rangeLabel: '',
      centerRow: index + 0.5,
      rows: [],
    };
    group.rows.push({ index, row });
    groups.set(group.key, group);
  });
  return [...groups.values()].map((group) => ({
    ...group,
    centerRow: (group.rows[0].index + group.rows[group.rows.length - 1].index + 1) / 2,
    rangeLabel: `${group.rows[0].row.physicalConnector!.ioName} ${formatChannelIndices(group.rows.map(({ row }) => row.port.channelIndex))}`,
  }));
}

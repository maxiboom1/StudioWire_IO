import type { DevicePortPresentation, DevicePortRowSlot } from './devicePresentationModel';
import {
  DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX,
  DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX,
  DEVICE_DIAGRAM_FANOUT_WIDTH_PX,
} from '../../domain/viewGeometry';

export function GroupedConnectorFanout({
  rows,
  side,
}: {
  rows: DevicePortRowSlot[];
  side: 'left' | 'right';
}) {
  const groups = new Map<
    string,
    { label: string; rows: Array<{ index: number; row: DevicePortPresentation }> }
  >();
  rows.forEach((slot, index) => {
    const row = slot[side];
    if (!row?.physicalConnector) return;
    const group = groups.get(row.physicalConnector.key) ?? { label: row.physicalConnector.label, rows: [] };
    group.rows.push({ index, row });
    groups.set(row.physicalConnector.key, group);
  });
  if (!groups.size) return null;
  const height = DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX + rows.length * DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX;
  const yAt = (index: number) =>
    DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX + (index + 0.5) * DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX;
  const edge = side === 'left' ? 310 : 0;
  const sign = side === 'left' ? -1 : 1;
  const branchEnd = edge + sign * DEVICE_DIAGRAM_FANOUT_WIDTH_PX;
  return (
    <svg
      className="grouped-connector-fanout"
      width="310"
      height={height}
      viewBox={`0 0 310 ${height}`}
      aria-label={`${side} grouped physical connectors`}
    >
      {[...groups.entries()].map(([key, group]) => {
        const center = (yAt(group.rows[0].index) + yAt(group.rows[group.rows.length - 1].index)) / 2;
        const color = group.rows[0].row.accentColor;
        return (
          <g key={key} data-physical-connector={key}>
            <title>{`${group.label} · shared physical connector`}</title>
            <path
              d={`M ${edge} ${center} H ${edge + sign * 28}`}
              stroke={color}
              strokeWidth="5"
              fill="none"
            />
            {group.rows.map(({ index, row }) => (
              <path
                key={row.port.id}
                d={`M ${edge + sign * 28} ${center} C ${edge + sign * 60} ${center}, ${edge + sign * 72} ${yAt(index)}, ${branchEnd} ${yAt(index)}`}
                stroke={color}
                strokeWidth="3"
                fill="none"
              />
            ))}
            <rect
              x={edge - 10}
              y={center - 11}
              width="20"
              height="22"
              rx="4"
              fill="white"
              stroke={color}
              strokeWidth="2"
            />
            <text
              x={edge + sign * 16}
              y={center - 16}
              textAnchor={side === 'left' ? 'end' : 'start'}
              fill="#17212b"
              fontSize="12"
            >
              {group.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

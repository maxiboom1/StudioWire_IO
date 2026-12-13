import type { GroupedConnectorPresentation } from './groupedConnectorPresentation';
import { ConnectorIcon } from '../common/ConnectorIcon';
import {
  DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX,
  DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX,
  DEVICE_DIAGRAM_FANOUT_WIDTH_PX,
} from '../../domain/viewGeometry';

export function GroupedConnectorFanout({
  groups,
  rowCount,
  side,
}: {
  groups: GroupedConnectorPresentation[];
  rowCount: number;
  side: 'left' | 'right';
}) {
  if (!groups.length) return null;
  const height = DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX + rowCount * DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX;
  const yAt = (row: number) =>
    DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX + row * DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX;
  const edge = side === 'left' ? 310 : 0;
  const sign = side === 'left' ? -1 : 1;
  const branchEnd = edge + sign * DEVICE_DIAGRAM_FANOUT_WIDTH_PX;
  return (
    <>
      <svg
        className="grouped-connector-fanout"
        width="310"
        height={height}
        viewBox={`0 0 310 ${height}`}
        aria-label={`${side} grouped physical connectors`}
      >
        {groups.map((group) => {
          const center = yAt(group.centerRow);
          const color = group.rows[0].row.accentColor;
          return (
            <g key={group.key} data-physical-connector={group.key}>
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
                  d={`M ${edge + sign * 28} ${center} C ${edge + sign * 60} ${center}, ${edge + sign * 72} ${yAt(index + 0.5)}, ${branchEnd} ${yAt(index + 0.5)}`}
                  stroke={color}
                  strokeWidth="3"
                  fill="none"
                />
              ))}
            </g>
          );
        })}
      </svg>
      {groups.map((group) => (
        <span
          key={group.key}
          className="grouped-connector-icon"
          style={{ left: edge, top: yAt(group.centerRow) }}
        >
          <ConnectorIcon
            iconKey={group.rows[0].row.iconKey}
            color={group.rows[0].row.accentColor}
            label={`${group.label} shared physical connector`}
          />
        </span>
      ))}
    </>
  );
}

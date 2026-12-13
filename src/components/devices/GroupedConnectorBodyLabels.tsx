import type { GroupedConnectorPresentation } from './groupedConnectorPresentation';
import {
  DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX,
  DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX,
} from '../../domain/viewGeometry';

export function GroupedConnectorBodyLabels({
  groups,
  side,
}: {
  groups: GroupedConnectorPresentation[];
  side: 'left' | 'right';
}) {
  return groups.map((group) => (
    <span
      className={`grouped-device-body-label grouped-device-body-label-${side}`}
      key={group.key}
      data-physical-connector-label={group.key}
      title={`${group.label}: ${group.rangeLabel}`}
      style={{
        top:
          DEVICE_DIAGRAM_SOURCE_HEADER_HEIGHT_PX + group.centerRow * DEVICE_DIAGRAM_SOURCE_ROW_HEIGHT_PX - 4,
      }}
    >
      {group.rangeLabel}
    </span>
  ));
}

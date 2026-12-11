import type { PortDirection } from '../../domain/types';
import type { DevicePortGroupForm } from './addDeviceDraft';

export function ChannelDirectionsEditor({
  group,
  channelsPerConnector,
  locked,
  onChange,
}: {
  group: DevicePortGroupForm;
  channelsPerConnector: number;
  locked: boolean;
  onChange: (directions: PortDirection[]) => void;
}) {
  const count = Number(group.count);
  const directions = Array.from(
    { length: Math.max(0, count) },
    (_, index) =>
      group.channelDirections?.[index] ?? (group.direction === 'mixed' ? 'bidirectional' : group.direction),
  );
  return (
    <details className="channel-directions-editor">
      <summary>
        {count} channels · {group.createPlannedCables ? count : 0} planned cables · Channel directions
      </summary>
      <div className="channel-directions-grid">
        {directions.map((direction, index) => {
          const connectorIndex = Math.floor(index / channelsPerConnector) + 1;
          const channelIndex = (index % channelsPerConnector) + 1;
          return (
            <label key={index}>
              <span>
                Connector {connectorIndex} / Channel {channelIndex}
              </span>
              <select
                aria-label={`${group.name} connector ${connectorIndex} channel ${channelIndex} direction`}
                disabled={locked}
                value={direction}
                onChange={(event) =>
                  onChange(
                    directions.map((item, offset) =>
                      offset === index ? (event.target.value as PortDirection) : item,
                    ),
                  )
                }
              >
                <option value="input">Input</option>
                <option value="output">Output</option>
                <option value="bidirectional">Bidirectional</option>
              </select>
            </label>
          );
        })}
      </div>
    </details>
  );
}

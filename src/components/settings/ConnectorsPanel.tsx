import { useState, type FormEvent } from 'react';
import type { ConnectorIconKey, ConnectorType } from '../../domain/types';
import type { ConnectorTypeInput, ConnectorTypeUpdates } from '../../state/projectContextTypes';
import { ConnectorIcon } from '../common/ConnectorIcon';
import { CONNECTOR_ICON_OPTIONS } from '../common/connectorVisuals';

export function ConnectorsPanel({
  protectedMode = false,
  connectorTypes,
  usedConnectorIds,
  onAddConnectorType,
  onUpdateConnectorType,
}: {
  protectedMode?: boolean;
  connectorTypes: ConnectorType[];
  usedConnectorIds?: ReadonlySet<string>;
  onAddConnectorType: (input: ConnectorTypeInput) => string;
  onUpdateConnectorType: (id: string, updates: ConnectorTypeUpdates) => void;
}) {
  const [newConnectorName, setNewConnectorName] = useState('');
  const [newMode, setNewMode] = useState<ConnectorType['mode']>('single');
  const [newChannelCount, setNewChannelCount] = useState(2);

  function handleAddConnector(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newConnectorName.trim()) {
      return;
    }

    onAddConnectorType({
      name: newConnectorName.trim(),
      mode: newMode,
      channelCount: newMode === 'multi' ? newChannelCount : 1,
    });
    setNewConnectorName('');
  }

  return (
    <section className="settings-section settings-tab-panel">
      <div className="section-heading">
        <h2>Connector Catalog</h2>
        <span>{connectorTypes.length}</span>
      </div>
      <div className="settings-table">
        <div className="settings-table-row settings-table-head connector-catalog-row">
          <span>Connector</span>
          <span>Icon</span>
          <span>Mode</span>
          <span>Channels</span>
        </div>
        {connectorTypes.map((connectorType) => (
          <div className="settings-table-row connector-catalog-row" key={connectorType.id}>
            <input
              disabled={protectedMode}
              aria-label={`${connectorType.name} connector name`}
              defaultValue={connectorType.name}
              onBlur={(event) => {
                const name = event.target.value.trim();

                if (name && name !== connectorType.name) {
                  onUpdateConnectorType(connectorType.id, { name });
                }
              }}
            />
            <div className="connector-icon-select">
              <ConnectorIcon iconKey={connectorType.iconKey} label={`${connectorType.name} icon`} />
              <select
                disabled={protectedMode}
                aria-label={`${connectorType.name} connector icon`}
                value={connectorType.iconKey}
                onChange={(event) =>
                  onUpdateConnectorType(connectorType.id, {
                    iconKey: event.target.value as ConnectorIconKey,
                  })
                }
              >
                {CONNECTOR_ICON_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <select
              aria-label={`${connectorType.name} connector mode`}
              value={connectorType.mode}
              disabled={protectedMode || usedConnectorIds?.has(connectorType.id)}
              onChange={(event) =>
                onUpdateConnectorType(connectorType.id, {
                  mode: event.target.value as ConnectorType['mode'],
                  channelCount: event.target.value === 'single' ? 1 : 2,
                })
              }
            >
              <option value="single">Single-channel</option>
              <option value="multi">Multi-channel</option>
            </select>
            <input
              aria-label={`${connectorType.name} channel count`}
              type="number"
              min={connectorType.mode === 'multi' ? 2 : 1}
              key={`${connectorType.id}-${connectorType.channelCount}`}
              defaultValue={connectorType.channelCount}
              disabled={
                protectedMode || connectorType.mode === 'single' || usedConnectorIds?.has(connectorType.id)
              }
              title={
                usedConnectorIds?.has(connectorType.id)
                  ? 'Channel settings are locked while used by device I/O.'
                  : undefined
              }
              onBlur={(event) =>
                onUpdateConnectorType(connectorType.id, { channelCount: Number(event.target.value) })
              }
            />
          </div>
        ))}
      </div>
      <form className="inline-form" onSubmit={handleAddConnector}>
        <input
          placeholder="New connector"
          value={newConnectorName}
          onChange={(event) => setNewConnectorName(event.target.value)}
        />
        <select
          aria-label="New connector mode"
          value={newMode}
          onChange={(event) => setNewMode(event.target.value as ConnectorType['mode'])}
        >
          <option value="single">Single-channel</option>
          <option value="multi">Multi-channel</option>
        </select>
        {newMode === 'multi' ? (
          <input
            aria-label="New connector channel count"
            type="number"
            min="2"
            value={newChannelCount}
            onChange={(event) => setNewChannelCount(Number(event.target.value))}
          />
        ) : null}
        <button type="submit">Add Connector</button>
      </form>
    </section>
  );
}

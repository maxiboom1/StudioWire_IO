import { formatCableNumber } from '../../domain/cableNumbers';
import { ChevronDown, GripVertical, X } from 'lucide-react';
import { normalizeHexColor } from '../../domain/colors';
import { summarizeChannelDirections } from '../../domain/connectorTopology';
import { getConnectorsForCategory } from '../../domain/connectorCompatibility';
import { DEFAULT_IO_PORT_LABEL_PATTERN } from '../../domain/portLabels';
import type { Category, Settings } from '../../domain/types';
import type { PortDirection } from '../../domain/types';
import { ChannelDirectionsEditor } from './ChannelDirectionsEditor';
import type { DevicePortGroupDraft } from '../../state/projectTypes';
import { ConnectorIcon } from '../common/ConnectorIcon';
import { resolveConnectorIconKey } from '../common/connectorVisuals';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import {
  formatPortGroupLastCableNumber,
  formatPortGroupRange,
  type DevicePortGroupForm,
} from './addDeviceDraft';

export function PortGroupEditor({
  categories,
  group,
  lockedFields = false,
  range,
  allocatedLast,
  settings,
  isCollapsed = false,
  onCategoryChange,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onPlannedCablesToggle,
  onRemove,
  onToggleCollapsed,
  onUpdate,
}: {
  categories: Category[];
  group: DevicePortGroupForm;
  lockedFields?: boolean;
  range?: string | null;
  allocatedLast?: number | null;
  settings: Settings;
  isCollapsed?: boolean;
  onCategoryChange: (localId: string, categoryId: string) => void;
  onDragEnd?: () => void;
  onDragOver?: (localId: string) => void;
  onDragStart?: (localId: string) => void;
  onDrop?: (localId: string) => void;
  onPlannedCablesToggle: (localId: string, checked: boolean) => void;
  onRemove?: (localId: string) => void;
  onToggleCollapsed?: (localId: string) => void;
  onUpdate: (localId: string, updates: Partial<DevicePortGroupForm>) => void;
}) {
  const allocation = !group.createPlannedCables
    ? 'No planned cables'
    : range === undefined
      ? formatPortGroupRange(group)
      : range || 'Check I/O';
  const connectorTypes = getConnectorsForCategory(settings, group.categoryId);
  const currentConnectorType = settings.connectorTypes.find(
    (connector) => connector.id === group.connectorTypeId,
  );
  const inheritedColor = categories.find((category) => category.id === group.categoryId)?.color ?? '#64748B';
  const displayColor = normalizeHexColor(group.colorOverride ?? '') ?? inheritedColor;
  const iconKey = resolveConnectorIconKey(currentConnectorType?.iconKey);

  return (
    <Card
      className={`port-group-editor${isCollapsed ? ' is-collapsed' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        onDragOver?.(group.localId);
      }}
      onDrop={(event) => {
        event.preventDefault();
        onDrop?.(group.localId);
      }}
    >
      <CardHeader className="port-group-editor-heading">
        <div className="interface-card-title">
          {!lockedFields ? (
            <span
              aria-label={`Drag ${group.name || 'I/O interface'}`}
              className="interface-drag-handle"
              data-ui="interface-drag-handle"
              draggable
              role="button"
              tabIndex={0}
              onDragEnd={onDragEnd}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', group.localId);
                onDragStart?.(group.localId);
              }}
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : null}
          <ConnectorIcon
            color={displayColor}
            iconKey={iconKey}
            label={`${currentConnectorType?.name ?? 'Generic'} connector`}
          />
          <div>
            <CardTitle>{group.name || 'I/O Interface'}</CardTitle>
            <p>
              {group.direction} / {group.count || 'set count'} ports
            </p>
          </div>
        </div>
        <div className="interface-card-actions">
          <span
            aria-label={`Interface color ${displayColor}`}
            className="interface-color-dot"
            role="img"
            style={{ backgroundColor: displayColor }}
          />
          <Badge className="max-w-[32vw] whitespace-normal break-words" title={allocation}>
            {allocation}
          </Badge>
          <Button
            aria-expanded={!isCollapsed}
            aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${group.name || 'I/O interface'}`}
            size="icon"
            type="button"
            variant="ghost"
            onClick={() => onToggleCollapsed?.(group.localId)}
          >
            <ChevronDown className={`h-4 w-4 interface-collapse-icon${isCollapsed ? '' : ' open'}`} />
          </Button>
          {onRemove ? (
            <Button
              aria-label={`Remove ${group.name || 'interface'}`}
              size="icon"
              type="button"
              variant="ghost"
              onClick={() => onRemove(group.localId)}
            >
              <X className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </CardHeader>
      {isCollapsed ? null : (
        <>
          <CardContent className="port-group-editor-content">
            <div className="port-group-row port-group-row-primary">
              <div className="form-field">
                <Label htmlFor={`port-group-name-${group.localId}`}>I/O Name</Label>
                <Input
                  readOnly={lockedFields}
                  id={`port-group-name-${group.localId}`}
                  value={group.name}
                  onChange={(event) => onUpdate(group.localId, { name: event.target.value })}
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-category-${group.localId}`}>Category</Label>
                <Select
                  disabled={lockedFields}
                  value={group.categoryId}
                  onValueChange={(value) => onCategoryChange(group.localId, value)}
                >
                  <SelectTrigger id={`port-group-category-${group.localId}`}>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-direction-${group.localId}`}>Direction</Label>
                <Select
                  disabled={lockedFields}
                  value={group.direction}
                  onValueChange={(value) =>
                    onUpdate(group.localId, {
                      direction: value as DevicePortGroupDraft['direction'],
                    })
                  }
                >
                  <SelectTrigger id={`port-group-direction-${group.localId}`}>
                    <SelectValue placeholder="Select direction" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="input">Input</SelectItem>
                    <SelectItem value="output">Output</SelectItem>
                    <SelectItem value="bidirectional">Bidirectional</SelectItem>
                    {group.direction === 'mixed' ? <SelectItem value="mixed">Mixed</SelectItem> : null}
                  </SelectContent>
                </Select>
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-connector-${group.localId}`}>Connector</Label>
                <Select
                  disabled={lockedFields}
                  value={group.connectorTypeId}
                  onValueChange={(value) => onUpdate(group.localId, { connectorTypeId: value })}
                >
                  <SelectTrigger id={`port-group-connector-${group.localId}`}>
                    <SelectValue placeholder="Select connector" />
                  </SelectTrigger>
                  <SelectContent>
                    {connectorTypes.map((connectorType) => (
                      <SelectItem key={connectorType.id} value={connectorType.id}>
                        {connectorType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-count-${group.localId}`}>
                  {currentConnectorType?.mode === 'multi' ? 'Connector quantity' : 'Count'}
                </Label>
                <Input
                  readOnly={lockedFields}
                  id={`port-group-count-${group.localId}`}
                  min="1"
                  type="number"
                  value={
                    currentConnectorType?.mode === 'multi'
                      ? (group.connectorCount ?? Number(group.count) / currentConnectorType.channelCount)
                      : group.count
                  }
                  onChange={(event) =>
                    onUpdate(group.localId, {
                      count:
                        event.target.value === ''
                          ? ''
                          : Number(event.target.value) *
                            (currentConnectorType?.mode === 'multi' ? currentConnectorType.channelCount : 1),
                      connectorCount: event.target.value === '' ? undefined : Number(event.target.value),
                    })
                  }
                />
              </div>
            </div>
            {currentConnectorType?.mode === 'multi' ? (
              <ChannelDirectionsEditor
                group={group}
                channelsPerConnector={currentConnectorType.channelCount}
                locked={lockedFields}
                onChange={(channelDirections: PortDirection[]) =>
                  onUpdate(group.localId, {
                    channelDirections,
                    direction: summarizeChannelDirections(channelDirections),
                  })
                }
              />
            ) : null}
            <div className="port-group-row port-group-row-secondary">
              <div className="form-field">
                <Label>Mode</Label>
                <Button
                  aria-pressed={group.createPlannedCables}
                  className="interface-auto-toggle"
                  disabled={lockedFields}
                  type="button"
                  variant={group.createPlannedCables ? 'default' : 'outline'}
                  onClick={() => onPlannedCablesToggle(group.localId, !group.createPlannedCables)}
                >
                  AUTO
                </Button>
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-pattern-${group.localId}`}>Cable Label Pattern</Label>
                <Input
                  readOnly={lockedFields}
                  id={`port-group-pattern-${group.localId}`}
                  placeholder={DEFAULT_IO_PORT_LABEL_PATTERN}
                  value={group.portLabelPattern}
                  onChange={(event) => onUpdate(group.localId, { portLabelPattern: event.target.value })}
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-device-pattern-${group.localId}`}>
                  Device Port Label Pattern
                </Label>
                <Input
                  readOnly={lockedFields}
                  id={`port-group-device-pattern-${group.localId}`}
                  placeholder="Same as cable label"
                  value={group.devicePortLabelPattern ?? ''}
                  onChange={(event) =>
                    onUpdate(group.localId, { devicePortLabelPattern: event.target.value || null })
                  }
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-first-cable-${group.localId}`}>First Cable Number</Label>
                <Input
                  id={`port-group-first-cable-${group.localId}`}
                  min="1"
                  readOnly
                  type="number"
                  value={group.createPlannedCables ? (group.firstCableNumber ?? '') : ''}
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-last-cable-${group.localId}`}>Last Cable Number</Label>
                <Input
                  id={`port-group-last-cable-${group.localId}`}
                  readOnly
                  value={
                    !group.createPlannedCables
                      ? ''
                      : allocatedLast === undefined
                        ? formatPortGroupLastCableNumber(group)
                        : allocatedLast === null
                          ? ''
                          : formatCableNumber(group.cablePrefix, allocatedLast)
                  }
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`port-group-color-picker-${group.localId}`}>Color</Label>
                <input
                  disabled={lockedFields}
                  id={`port-group-color-picker-${group.localId}`}
                  type="color"
                  value={displayColor}
                  onChange={(event) =>
                    onUpdate(group.localId, { colorOverride: normalizeHexColor(event.target.value) })
                  }
                />
              </div>
              <div className="form-field">
                <Label>Default</Label>
                <Button
                  disabled={lockedFields || !group.colorOverride}
                  type="button"
                  variant="outline"
                  onClick={() => onUpdate(group.localId, { colorOverride: null })}
                >
                  Clear override
                </Button>
              </div>
            </div>
          </CardContent>
        </>
      )}
    </Card>
  );
}

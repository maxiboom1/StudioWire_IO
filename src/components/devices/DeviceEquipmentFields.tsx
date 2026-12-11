import type { DeviceDraft } from '../../state/projectTypes';
import type { ProjectRoot } from '../../domain/types';
import { FieldLabel } from '../common/FieldLabel';
import { Input } from '../ui/input';
import { getFrameDeviceError } from '../../domain/frameOperations';

export function DeviceEquipmentFields({
  device,
  project,
  onChange,
  isFrame = false,
  installed = false,
}: {
  device: DeviceDraft;
  project: ProjectRoot;
  onChange: (updates: Partial<DeviceDraft>) => void;
  isFrame?: boolean;
  installed?: boolean;
}) {
  return (
    <>
      {!isFrame ? (
        <div className="form-field">
          <FieldLabel htmlFor="equipment-type">Equipment type</FieldLabel>
          <select
            id="equipment-type"
            value={device.equipmentType ?? 'standalone'}
            disabled={installed || device.mountType === 'rack'}
            title={
              device.mountType === 'rack'
                ? 'Unassign from the rack before changing equipment type'
                : undefined
            }
            onChange={(event) =>
              onChange({
                equipmentType: event.target.value as 'standalone' | 'frame_card',
                frameTypeId:
                  event.target.value === 'frame_card' ? (project.settings.frameTypes[0]?.id ?? null) : null,
                slotSpan: 1,
                slotCount: null,
                rackId: null,
                rackBottomRu: null,
                rackSizeRu: null,
                mountType: 'non_rack',
              })
            }
          >
            <option value="standalone">Standalone</option>
            <option value="frame_card">Frame Card</option>
          </select>
        </div>
      ) : null}
      {isFrame || device.equipmentType === 'frame_card' ? (
        <>
          <div className="form-field">
            <FieldLabel htmlFor="frame-type">Frame type</FieldLabel>
            <select
              id="frame-type"
              value={device.frameTypeId ?? ''}
              required
              onChange={(event) => onChange({ frameTypeId: event.target.value })}
            >
              <option value="" disabled>
                Select frame type
              </option>
              {project.settings.frameTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <FieldLabel htmlFor="frame-slot-count">{isFrame ? 'Frame slots' : 'Slots required'}</FieldLabel>
            <Input
              id="frame-slot-count"
              type="number"
              min={1}
              step={1}
              required
              value={isFrame ? (device.slotCount ?? '') : (device.slotSpan ?? 1)}
              onChange={(event) =>
                onChange(
                  isFrame
                    ? { slotCount: Number(event.target.value) }
                    : { slotSpan: Number(event.target.value) },
                )
              }
            />
          </div>
        </>
      ) : null}
    </>
  );
}

export function getEquipmentDraftError(project: ProjectRoot, draft: DeviceDraft): string | null {
  if (draft.kind === 'frame' || draft.equipmentType === 'frame_card') {
    if (!project.settings.frameTypes.some((type) => type.id === draft.frameTypeId))
      return 'Select a frame type.';
    const count = draft.kind === 'frame' ? draft.slotCount : draft.slotSpan;
    if (!Number.isSafeInteger(count) || (count ?? 0) < 1)
      return 'Frame slots and card slot span must be positive integers.';
  }
  const existing = project.devices.find((device) => device.id === draft.id);
  if (existing)
    return getFrameDeviceError(project, {
      ...existing,
      equipmentType: draft.equipmentType ?? existing.equipmentType,
      frameTypeId: draft.frameTypeId ?? null,
      slotCount: draft.slotCount ?? null,
      slotSpan: draft.slotSpan ?? 1,
      rackSizeRu: draft.rackSizeRu,
      mountType: draft.equipmentType === 'frame_card' && !existing.frameId ? 'non_rack' : draft.mountType,
      locationId: draft.locationId,
      subLocationId: draft.subLocationId ?? null,
    });
  return null;
}

import { useEffect, useState } from 'react';
import { getFramePlacementError } from '../../domain/frameOperations';
import type { Device } from '../../domain/types';
import { useProject } from '../../state/ProjectContext';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export function FrameCardPlacement({ device, disabled }: { device: Device; disabled: boolean }) {
  const { project, assignFrameCard, unassignFrameCard } = useProject();
  const [frameId, setFrameId] = useState(device.frameId ?? '');
  const [startSlot, setStartSlot] = useState(device.frameStartSlot ?? 1);
  useEffect(() => {
    setFrameId(device.frameId ?? '');
    setStartSlot(device.frameStartSlot ?? 1);
  }, [device.id, device.frameId, device.frameStartSlot]);
  const frames = project.devices.filter(
    (frame) => frame.kind === 'frame' && frame.frameTypeId === device.frameTypeId,
  );
  const error = frameId
    ? getFramePlacementError(project, { cardId: device.id, frameId, startSlot })
    : 'Select a compatible frame.';
  const unchanged = frameId === device.frameId && startSlot === device.frameStartSlot;
  return (
    <section className="grid gap-3" aria-label="Card frame placement">
      <div className="form-field">
        <Label htmlFor="card-frame">Frame</Label>
        <select
          id="card-frame"
          value={frameId}
          disabled={disabled}
          onChange={(event) => setFrameId(event.target.value)}
        >
          <option value="">Select a compatible frame</option>
          {frames.map((frame) => (
            <option key={frame.id} value={frame.id}>
              {frame.name}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <Label htmlFor="card-start-slot">Start slot</Label>
        <Input
          id="card-start-slot"
          type="number"
          min={1}
          step={1}
          value={startSlot}
          disabled={disabled}
          onChange={(event) => setStartSlot(Number(event.target.value))}
        />
      </div>
      <p>{device.slotSpan} slot(s) required.</p>
      {disabled ? (
        <p>Save or discard device edits before changing frame placement.</p>
      ) : error && frameId ? (
        <p role="alert" className="inspector-form-error">
          {error}
        </p>
      ) : null}
      {frames.length === 0 ? <p>No compatible frames are available.</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={disabled || Boolean(error) || unchanged}
          onClick={() => assignFrameCard({ cardId: device.id, frameId, startSlot })}
        >
          {device.frameId ? 'Move Card' : 'Assign Card'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !device.frameId}
          onClick={() => unassignFrameCard(device.id)}
        >
          Unassign Card
        </Button>
      </div>
    </section>
  );
}

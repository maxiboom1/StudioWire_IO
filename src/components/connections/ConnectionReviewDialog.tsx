import { useMemo, useState } from 'react';
import { activeLinks, getCablePortIds } from '../../domain/connectionLifecycle';
import { connectPorts, disconnectPort } from '../../domain/connections';
import type { ProjectRoot } from '../../domain/types';
import { useProject } from '../../state/ProjectContext';
import { ModalFrame } from '../common/ModalFrame';
import { StandardModalFooter } from '../common/StandardModalFooter';
import { Button } from '../ui/button';
import './connectionReview.css';

export interface ConnectionReview {
  project: ProjectRoot;
  fromPortId: string;
  toPortId?: string;
}

function reviewChange(review: ConnectionReview, keepCableId: string | null | undefined) {
  const { project, fromPortId, toPortId } = review;
  const links = activeLinks(project, fromPortId, ...(toPortId ? [toPortId] : []));
  const input =
    toPortId && keepCableId !== undefined
      ? {
          fromPortId,
          toPortId,
          reroute: {
            keepCableId,
            expectedProject: project,
            expectedCableIds: links.map((link) => link.id),
          },
        }
      : null;
  const clear = { portId: fromPortId, expectedProject: project };
  // Preview and execution use the same policy. No tentative record enters the project.
  const result = input ? connectPorts(project, input) : toPortId ? null : disconnectPort(project, clear);
  const released = links
    .flatMap(getCablePortIds)
    .filter((id) => id !== toPortId && (!toPortId || id !== fromPortId));
  const live = new Set(project.cables.filter((cable) => cable.status !== 'retired').map((cable) => cable.id));
  const retired = result?.ok
    ? result.project.cables.filter((cable) => live.has(cable.id) && cable.status === 'retired')
    : [];
  const assigned = result?.ok && toPortId ? activeLinks(result.project, fromPortId)[0] : null;
  const free = released.map((portId) => {
    const slot = result?.ok ? result.project.ports.find((port) => port.id === portId)?.plannedCableId : null;
    const replacement =
      result?.ok && slot ? result.project.cables.find((cable) => cable.id === slot)?.number : null;
    return { portId, replacement };
  });
  return { links, input, clear, result, retired, assigned, free };
}

function portLabel(project: ProjectRoot, id: string) {
  const port = project.ports.find((item) => item.id === id);
  const device = project.devices.find((item) => item.id === port?.deviceId);
  return port && device ? `${device.name} · ${port.label}` : 'Missing port';
}

export function ConnectionReviewDialog({
  review,
  onClose,
}: {
  review: ConnectionReview;
  onClose: () => void;
}) {
  const commands = useProject();
  const { project, fromPortId, toPortId } = review;
  const [keep, setKeep] = useState<string | null | undefined>(undefined);
  const { links, free, assigned, input, clear, result, retired } = useMemo(
    () => reviewChange(review, keep),
    [review, keep],
  );
  const stale = commands.project !== project;
  const error = stale
    ? 'The project changed. Close this dialog and review the current connections.'
    : result && !result.ok
      ? result.error
      : null;

  function confirm() {
    if (!result?.ok || stale) return;
    if (input) commands.connectPorts(input);
    else commands.disconnectPort(clear);
    onClose();
  }

  return (
    <ModalFrame
      className="connection-review"
      title={toPortId ? 'Change connection' : 'Clear connection'}
      description={
        toPortId
          ? 'Choose the physical cable for the new connection.'
          : 'Clearing this connection permanently retires its cable and any standby numbers.'
      }
      onClose={onClose}
    >
      <div className="standard-modal-content space-y-4 break-words text-sm">
        <div className="space-y-2">
          <strong>Current wiring</strong>
          {links.map((link) => (
            <div key={link.id} className="grid grid-cols-[auto_1fr] items-baseline gap-3">
              <span className="rounded bg-slate-100 px-2 py-1 font-mono font-semibold">{link.number}</span>
              <span>
                {getCablePortIds(link)
                  .map((id) => portLabel(project, id))
                  .join(' → ')}
              </span>
            </div>
          ))}
        </div>
        {toPortId && (
          <>
            <div className="space-y-1 rounded-md border border-teal-200 bg-teal-50 p-3 text-teal-950">
              <strong>New connection{assigned && ` · ${assigned.number}`}</strong>
              <div>
                {portLabel(project, fromPortId)} → {portLabel(project, toPortId)}
              </div>
            </div>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Cable choice</legend>
              {[
                ...links.map((link) => ({ id: link.id, label: `Keep ${link.number}` })),
                { id: null, label: 'Use new cable' },
              ].map(({ id, label }) => (
                <label
                  key={id ?? 'new'}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-studio-border px-3 py-2 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50"
                >
                  <input
                    data-ui="cable-choice"
                    type="radio"
                    name="cable"
                    value={id ?? 'new'}
                    checked={keep === id}
                    onChange={() => setKeep(id)}
                    className="h-4 w-4 accent-teal-800"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </>
        )}
        <div className="space-y-1" aria-live="polite">
          {free.length > 0 && <strong>Ports left disconnected</strong>}
          {free.map(({ portId, replacement }) => (
            <div key={portId}>
              {portLabel(project, portId)}
              {replacement && ` · New planned cable ${replacement}`}
            </div>
          ))}
          {retired.length > 0 && (
            <div className="pt-2 font-medium text-red-800">
              Permanently retire {retired.map((cable) => cable.number).join(', ')}
            </div>
          )}
          {error && (
            <div role="alert" className="pt-2 text-red-800">
              {error}
            </div>
          )}
        </div>
      </div>
      <StandardModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant={retired.length ? 'destructive' : 'default'}
          disabled={stale || !result?.ok}
          onClick={confirm}
        >
          {toPortId ? 'Apply change' : 'Disconnect'}
        </Button>
      </StandardModalFooter>
    </ModalFrame>
  );
}

import { canPlaceDevice } from '../../domain/modePolicy';
import { deleteFrameFromProject, deleteNormalDeviceFromProject } from '../../domain/deviceDeletion';
import { explainDeletion } from '../../domain/deviceEditImpact';
import { formatGroupAllocations } from '../../domain/allocationRuns';
import { editDeviceInProject } from '../../state/projectDeviceEdits';
import { ProductionNotice } from './ProductionNotice';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_IO_PORT_LABEL_PATTERN } from '../../domain/portLabels';
import { buildDeleteDeviceConfirmation, buildRackUnassignConfirmation } from '../../domain/prompts';
import type { Device } from '../../domain/types';
import { getEffectiveRackId } from '../../domain/frameOperations';
import { getViewSourceImpact } from '../../domain/viewOperations';
import { useProject } from '../../state/ProjectContext';
import { useConfirmation } from '../common/ConfirmationDialog';
import { InspectorAccordion, InspectorShell, InspectorSubCollapsible } from '../common/InspectorShell';
import type { InspectorDirtyGuard } from '../common/inspectorDirtyGuard';
import { getPortGroupColor } from '../common/connectorVisuals';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { FrameCardPlacement } from '../frames/FrameCardPlacement';
import { normalizeDeviceToken } from './addDeviceDraft';
import {
  createDeviceInspectorForm,
  createInspectorEditInput,
  getDeviceInspectorError,
  resolveInspectorDevicePortLabels,
} from './deviceInspectorForm';

export function StandardDeviceInspector({
  device,
  onDirtyGuardChange,
}: {
  device: Device;
  onDirtyGuardChange?: (guard: InspectorDirtyGuard | null) => void;
}) {
  const { project, editDevice, deleteDevice, deleteFrame, unassignDeviceFromRack } = useProject();
  const confirm = useConfirmation();
  const production = project.project.mode === 'production';
  const ranges = useMemo(() => formatGroupAllocations(project), [project]);
  const portGroups = useMemo(
    () => project.portGroups.filter((group) => group.deviceId === device.id),
    [device.id, project.portGroups],
  );
  const ports = useMemo(
    () => project.ports.filter((port) => port.deviceId === device.id),
    [device.id, project.ports],
  );
  const baseline = useMemo(
    () => createDeviceInspectorForm(device, portGroups, ports),
    [device, portGroups, ports],
  );
  const [form, setForm] = useState(baseline);
  const [activeSection, setActiveSection] = useState<string | null>('edit');
  const [openIoGroups, setOpenIoGroups] = useState<Set<string>>(new Set());
  const effectiveRackId = getEffectiveRackId(project, device);
  const assignedRack = effectiveRackId
    ? project.racks.find((candidate) => candidate.id === effectiveRackId)
    : null;
  const placementLocation = assignedRack
    ? project.locations.find((candidate) => candidate.id === assignedRack.locationId)
    : project.locations.find((candidate) => candidate.id === device.locationId);
  const canEditLocation = device.mountType !== 'rack' && !device.frameId;
  const effectiveLocationId = canEditLocation
    ? form.locationId
    : (placementLocation?.id ?? device.locationId);
  const category = project.settings.categories.find((candidate) => candidate.id === device.categoryId);

  const isDirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const input = useMemo(
    () => createInspectorEditInput(project, device, form, portGroups, effectiveLocationId),
    [device, effectiveLocationId, form, portGroups, project],
  );
  const error = useMemo(() => {
    if (!isDirty || production) return null;
    const issue = getDeviceInspectorError(project, device, form);
    if (issue) return issue;
    const preview = editDeviceInProject(project, input, device.updatedAt);
    return preview.ok ? null : preview.error;
  }, [isDirty, production, device, form, input, project]);

  useEffect(() => {
    setForm(baseline);
    setActiveSection('edit');
    setOpenIoGroups(new Set());
  }, [baseline, device.id]);

  const discard = useCallback(() => setForm(baseline), [baseline]);
  const save = useCallback(() => {
    if (error || production) return false;
    editDevice(input);
    return true;
  }, [input, editDevice, error, production]);

  useEffect(() => {
    onDirtyGuardChange?.({ isDirty, save, discard });
    return () => onDirtyGuardChange?.(null);
  }, [discard, isDirty, onDirtyGuardChange, save]);

  function updateIoGroup(id: string, updates: Partial<(typeof form.ioGroups)[number]>) {
    setForm((current) => ({
      ...current,
      ioGroups: current.ioGroups.map((group) => {
        if (group.id !== id) return group;
        const next = { ...group, ...updates };
        return next.devicePortLabelMode === 'pattern'
          ? {
              ...next,
              devicePortLabels: resolveInspectorDevicePortLabels(
                next,
                normalizeDeviceToken(current.code || current.name),
              ),
            }
          : next;
      }),
    }));
  }

  function updateDevicePortLabel(groupId: string, portId: string, label: string) {
    setForm((current) => ({
      ...current,
      ioGroups: current.ioGroups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              devicePortLabelMode: 'manual',
              devicePortLabels: group.devicePortLabels.map((item) =>
                item.portId === portId ? { ...item, label } : item,
              ),
            }
          : group,
      ),
    }));
  }

  function resetDevicePortLabels(groupId: string) {
    setForm((current) => ({
      ...current,
      ioGroups: current.ioGroups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              devicePortLabelMode: 'pattern',
              devicePortLabels: resolveInspectorDevicePortLabels(
                group,
                normalizeDeviceToken(current.code || current.name),
              ),
            }
          : group,
      ),
    }));
  }

  function toggleIoGroup(id: string) {
    setOpenIoGroups((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function handleDelete() {
    if (
      await confirm(
        explainDeletion(
          buildDeleteDeviceConfirmation(device, getViewSourceImpact(project, 'device', device.id)),
          project,
          (device.kind === 'frame' ? deleteFrameFromProject : deleteNormalDeviceFromProject)(
            project,
            device.id,
          ),
        ),
      )
    ) {
      if (device.kind === 'frame') deleteFrame(device.id);
      else deleteDevice(device.id);
    }
  }

  async function handleUnassign() {
    if (await confirm(buildRackUnassignConfirmation(device, assignedRack))) {
      unassignDeviceFromRack(device.id);
    }
  }

  const editContent = (
    <fieldset disabled={production} className="editor-form inspector-form">
      <Field label="Device Name" id="inspector-device-name">
        <Input
          id="inspector-device-name"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </Field>
      <Field label="Device sub-name" id="inspector-device-code">
        <Input
          id="inspector-device-code"
          value={form.code}
          onChange={(event) => setForm({ ...form, code: event.target.value })}
        />
      </Field>
      <Field label="Device model" id="inspector-device-model">
        <Input
          id="inspector-device-model"
          value={form.model}
          onChange={(event) => setForm({ ...form, model: event.target.value })}
        />
      </Field>
      {canEditLocation ? (
        <Field label="Location" id="inspector-device-location">
          <Select
            disabled={production}
            value={form.locationId}
            onValueChange={(value) => setForm({ ...form, locationId: value })}
          >
            <SelectTrigger id="inspector-device-location">
              <SelectValue placeholder="Select location" />
            </SelectTrigger>
            <SelectContent>
              {project.locations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      <Field label="Mount height (RU)" id="inspector-device-rack-size">
        <Input
          id="inspector-device-rack-size"
          min="1"
          type="number"
          disabled={device.equipmentType === 'frame_card'}
          value={form.rackSizeRu}
          onChange={(event) => setForm({ ...form, rackSizeRu: event.target.value })}
        />
      </Field>
      <Field label="Notes" id="inspector-device-notes">
        <Textarea
          id="inspector-device-notes"
          value={form.notes}
          onChange={(event) => setForm({ ...form, notes: event.target.value })}
        />
      </Field>
      {error ? <p className="inspector-form-error">{error}</p> : null}
    </fieldset>
  );
  const detailsContent = (
    <>
      <dl>
        <Detail label="Category" value={category?.name ?? 'Unknown category'} />
        <Detail label="Status" value={<Badge>{device.status}</Badge>} />
        <Detail label="Location" value={placementLocation?.name ?? 'Not assigned'} />
        <Detail label="Rack" value={assignedRack?.name ?? 'Not assigned'} />
        <Detail label="Mount" value={device.mountType} />
        {device.frameId ? (
          <Detail
            label="Frame"
            value={`${project.devices.find((item) => item.id === device.frameId)?.name ?? 'Unknown'} · Slot ${device.frameStartSlot}`}
          />
        ) : null}
        <Detail
          label="Ports"
          value={`${portGroups.length} group(s), ${project.ports.filter((port) => port.deviceId === device.id).length} port(s)`}
        />
      </dl>
      {device.equipmentType === 'frame_card' && canPlaceDevice(project, device) ? (
        <FrameCardPlacement device={device} disabled={isDirty} />
      ) : null}
      {!production && device.mountType === 'rack' ? (
        <Button variant="outline" type="button" onClick={() => void handleUnassign()}>
          Unassign From Rack
        </Button>
      ) : null}
    </>
  );
  const ioContent = (
    <div className="inspector-sub-list">
      {form.ioGroups.map((group) => {
        const sourceGroup = portGroups.find((candidate) => candidate.id === group.id);
        const inheritedColor = sourceGroup ? getPortGroupColor(project, sourceGroup) : '#64748B';

        return (
          <InspectorSubCollapsible
            isOpen={openIoGroups.has(group.id)}
            key={group.id}
            title={group.name || 'I/O Interface'}
            onToggle={() => toggleIoGroup(group.id)}
          >
            {sourceGroup?.createPlannedCables && (
              <span className="text-xs font-medium text-slate-600">{ranges.get(sourceGroup.id)}</span>
            )}
            <fieldset className="contents" disabled={production}>
              <Field label="I/O Name" id={`inspector-io-name-${group.id}`}>
                <Input
                  id={`inspector-io-name-${group.id}`}
                  value={group.name}
                  onChange={(event) => updateIoGroup(group.id, { name: event.target.value })}
                />
              </Field>
              <Field label="Cable Label Pattern" id={`inspector-io-pattern-${group.id}`}>
                <Input
                  id={`inspector-io-pattern-${group.id}`}
                  placeholder={DEFAULT_IO_PORT_LABEL_PATTERN}
                  value={group.portLabelPattern}
                  onChange={(event) =>
                    updateIoGroup(group.id, {
                      portLabelPattern: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Device Port Label Pattern" id={`inspector-device-io-pattern-${group.id}`}>
                <Input
                  id={`inspector-device-io-pattern-${group.id}`}
                  placeholder="Same as cable label"
                  value={group.devicePortLabelPattern}
                  onChange={(event) =>
                    updateIoGroup(group.id, {
                      devicePortLabelPattern: event.target.value,
                    })
                  }
                />
              </Field>
              <div className="device-port-label-editor-header">
                <span>Device labels · {group.devicePortLabelMode === 'manual' ? 'Manual' : 'Pattern'}</span>
                <Button
                  disabled={group.devicePortLabelMode === 'pattern'}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => resetDevicePortLabels(group.id)}
                >
                  Reset to Pattern
                </Button>
              </div>
              <div className="device-port-label-editor-list">
                {group.devicePortLabels.map((item) => (
                  <Field
                    key={item.portId}
                    label={`Port ${item.index}`}
                    id={`inspector-device-port-label-${item.portId}`}
                  >
                    <Input
                      id={`inspector-device-port-label-${item.portId}`}
                      value={item.label}
                      onChange={(event) => updateDevicePortLabel(group.id, item.portId, event.target.value)}
                    />
                  </Field>
                ))}
              </div>
              <div className="device-inspector-color-row">
                <Field label="Color" id={`inspector-io-color-${group.id}`}>
                  <input
                    id={`inspector-io-color-${group.id}`}
                    type="color"
                    value={group.colorOverride ?? inheritedColor}
                    onChange={(event) => updateIoGroup(group.id, { colorOverride: event.target.value })}
                  />
                </Field>
                <Button
                  disabled={!group.colorOverride}
                  type="button"
                  variant="outline"
                  onClick={() => updateIoGroup(group.id, { colorOverride: null })}
                >
                  Clear
                </Button>
              </div>
            </fieldset>
          </InspectorSubCollapsible>
        );
      })}
    </div>
  );

  return (
    <InspectorShell
      title={device.kind === 'frame' ? 'Frame Inspector' : 'Device Inspector'}
      actions={
        production ? (
          <ProductionNotice />
        ) : (
          <>
            <Button disabled={!isDirty || Boolean(error)} type="button" onClick={save}>
              {device.kind === 'frame' ? 'Save Frame' : 'Save Device'}
            </Button>
            <Button
              variant="destructive"
              type="button"
              onClick={() => void handleDelete()}
              disabled={device.kind === 'frame' && project.devices.some((card) => card.frameId === device.id)}
              title={
                device.kind === 'frame' ? 'Unassign installed cards before deleting the frame' : undefined
              }
            >
              {device.kind === 'frame' ? 'Delete Frame' : 'Delete Device'}
            </Button>
          </>
        )
      }
    >
      <InspectorAccordion
        activeSectionId={activeSection}
        onActiveSectionChange={setActiveSection}
        sections={[
          { id: 'edit', title: 'Edit Device', content: editContent },
          { id: 'details', title: 'Device Details', content: detailsContent },
          { id: 'io', title: 'I/O', content: ioContent },
        ]}
      />
    </InspectorShell>
  );
}

function Field({ children, id, label }: { children: React.ReactNode; id: string; label: string }) {
  return (
    <div className="form-field">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

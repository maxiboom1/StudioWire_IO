/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDevice, createEmptyProject, createLocation } from '../../domain/projectFactory';
import type { ProjectRoot } from '../../domain/types';
import { FrameWorkspace } from './FrameWorkspace';
import { StartUpgradeContext } from '../layout/useStartUpgrade';

const harness = vi.hoisted(() => ({
  project: null as ProjectRoot | null,
  assign: vi.fn(),
  unassign: vi.fn(),
}));
vi.mock('../../state/ProjectContext', () => ({
  useProject: () => ({
    project: harness.project,
    assignFrameCard: harness.assign,
    unassignFrameCard: harness.unassign,
  }),
}));
vi.mock('../devices/DeviceDiagram', () => ({ DeviceDiagram: () => <div>Frame I/O diagram</div> }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup(installed = false) {
  const project = createEmptyProject({ name: 'Frame UI' });
  project.locations = [createLocation({ id: 'room', name: 'Room' })];
  const family = project.settings.frameTypes[0].id;
  const frame = createDevice({
    id: 'frame',
    name: 'Audio Frame',
    code: 'FR',
    kind: 'frame',
    frameTypeId: family,
    slotCount: 4,
    categoryId: project.settings.categories[0].id,
    locationId: 'room',
  });
  const card = createDevice({
    id: 'card',
    name: 'Audio Card',
    code: 'CARD',
    equipmentType: 'frame_card',
    frameTypeId: family,
    slotSpan: 2,
    categoryId: frame.categoryId,
    locationId: 'room',
  });
  if (installed) {
    card.frameId = frame.id;
    card.frameStartSlot = 1;
    card.mountType = 'frame';
  }
  project.devices = [
    frame,
    card,
    {
      ...card,
      id: 'wrong-card',
      name: 'Wrong family card',
      frameTypeId: project.settings.frameTypes[1].id,
      frameId: null,
      frameStartSlot: null,
    },
  ];
  harness.project = project;
  return frame;
}

describe('Frame workspace', () => {
  it('protects existing cards in Production and keeps new card placement and Upgrade available', () => {
    const frame = setup(true);
    const project = harness.project!;
    project.project.mode = 'production';
    const free = {
      ...project.devices[1],
      frameId: null,
      frameStartSlot: null,
      mountType: 'non_rack' as const,
    };
    project.devices.push(
      { ...free, id: 'old', name: 'Old card' },
      { ...free, id: 'new', name: 'New card', initialPlacement: true },
    );
    const start = vi.fn();
    render(
      <StartUpgradeContext.Provider value={start}>
        <FrameWorkspace frame={frame} onOpenDevice={vi.fn()} />
      </StartUpgradeContext.Provider>,
    );
    expect(screen.getByRole('button', { name: 'Slots 1–2: Audio Card' }).draggable).toBe(false);
    expect(screen.queryByRole('button', { name: 'Unassign Card' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Slot 3: Empty' }));
    expect(screen.queryByRole('option', { name: /Old card/ })).toBeNull();
    fireEvent.change(screen.getByLabelText('Compatible card'), { target: { value: 'new' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign Card' }));
    expect(harness.assign).toHaveBeenCalledWith({ cardId: 'new', frameId: 'frame', startSlot: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Start Upgrade' }));
    expect(start).toHaveBeenCalledOnce();
  });

  it('offers compatible cards, validates fit and assigns selected slot', () => {
    const frame = setup();
    render(<FrameWorkspace frame={frame} onOpenDevice={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('[openGear] Audio Frame');
    expect(screen.getByLabelText('Frame slots').contains(screen.getByRole('heading', { level: 1 }))).toBe(
      true,
    );
    expect(screen.getAllByRole('button', { name: /^Slot \d:/ })).toHaveLength(4);
    expect(screen.queryByRole('option', { name: /Wrong family/ })).toBeNull();
    fireEvent.change(screen.getByLabelText('Compatible card'), { target: { value: 'card' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign Card' }));
    expect(harness.assign).toHaveBeenCalledWith({ cardId: 'card', frameId: 'frame', startSlot: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Slot 4: Empty' }));
    fireEvent.change(screen.getByLabelText('Compatible card'), { target: { value: 'card' } });
    expect(screen.getByRole('alert').textContent).toContain('does not fit');
    expect((screen.getByRole('button', { name: 'Assign Card' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('opens and unassigns existing cards while keeping frame I/O separate', () => {
    const frame = setup(true);
    const open = vi.fn();
    render(<FrameWorkspace frame={frame} onOpenDevice={open} />);
    expect(screen.getByRole('button', { name: 'Slots 1–2: Audio Card' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Device' }));
    expect(open).toHaveBeenCalledWith('card');
    fireEvent.click(screen.getByRole('button', { name: 'Unassign Card' }));
    expect(harness.unassign).toHaveBeenCalledWith('card');
    fireEvent.click(screen.getByRole('button', { name: 'Slot 4: Empty' }));
    expect(screen.queryByRole('option', { name: /Audio Card/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'I/O' }));
    expect(screen.getByText('Frame I/O diagram')).toBeTruthy();
    expect(screen.queryByLabelText('Frame slots')).toBeNull();
  });
});

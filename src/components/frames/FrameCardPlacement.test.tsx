/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDevice, createEmptyProject } from '../../domain/projectFactory';
import type { ProjectRoot } from '../../domain/types';
import { FrameCardPlacement } from './FrameCardPlacement';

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
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup() {
  const project = createEmptyProject({ name: 'Card placement' });
  const family = project.settings.frameTypes[0].id;
  const frame = createDevice({
    id: 'frame1',
    name: 'Frame One',
    code: 'F1',
    kind: 'frame',
    frameTypeId: family,
    slotCount: 4,
    categoryId: 'category-audio',
    locationId: 'room',
  });
  const frame2 = { ...frame, id: 'frame2', name: 'Frame Two' };
  const card = createDevice({
    id: 'card',
    name: 'Card',
    code: 'CARD',
    equipmentType: 'frame_card',
    frameTypeId: family,
    slotSpan: 2,
    categoryId: frame.categoryId,
    locationId: 'room',
  });
  Object.assign(card, { mountType: 'frame', frameId: frame.id, frameStartSlot: 1 });
  const occupied = { ...card, id: 'occupied', name: 'Occupied', frameId: frame2.id, slotSpan: 1 };
  project.devices = [
    frame,
    frame2,
    card,
    occupied,
    { ...frame, id: 'wrong', name: 'Wrong Family', frameTypeId: project.settings.frameTypes[1].id },
  ];
  harness.project = project;
  return card;
}

describe('Card placement controls', () => {
  it('moves an installed card directly and validates occupancy and slot span', () => {
    const card = setup();
    render(<FrameCardPlacement device={card} disabled={false} />);
    expect(screen.queryByRole('option', { name: 'Wrong Family' })).toBeNull();
    expect((screen.getByRole('button', { name: 'Move Card' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Frame'), { target: { value: 'frame2' } });
    expect(screen.getByRole('alert').textContent).toContain('occupied');
    fireEvent.change(screen.getByLabelText('Start slot'), { target: { value: '4' } });
    expect(screen.getByRole('alert').textContent).toContain('does not fit');
    fireEvent.change(screen.getByLabelText('Start slot'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move Card' }));
    expect(harness.assign).toHaveBeenCalledWith({ cardId: 'card', frameId: 'frame2', startSlot: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Unassign Card' }));
    expect(harness.unassign).toHaveBeenCalledWith('card');
  });

  it('locks all placement mutations while metadata edits are dirty', () => {
    const card = setup();
    render(<FrameCardPlacement device={card} disabled />);
    expect((screen.getByLabelText('Frame') as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText('Start slot') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Unassign Card' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Unassign Card' }));
    expect(harness.unassign).not.toHaveBeenCalled();
    expect(screen.getByText(/Save or discard device edits/)).toBeTruthy();
  });
});

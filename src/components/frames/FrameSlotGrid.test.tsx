/** @vitest-environment jsdom */
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDevice, createEmptyProject } from '../../domain/projectFactory';
import type { ProjectRoot } from '../../domain/types';
import { FrameSlotGrid } from './FrameSlotGrid';
import { FRAME_CARD_DRAG_MIME } from './frameSlotDrag';

const harness = vi.hoisted(() => ({
  project: null as ProjectRoot | null,
  revision: 0,
  assign: vi.fn(),
  swap: vi.fn(),
}));
vi.mock('../../state/ProjectContext', () => ({
  useProject: () => ({
    project: harness.project,
    projectLifecycleRevision: harness.revision,
    assignFrameCard: harness.assign,
    swapFrameCards: harness.swap,
  }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function transfer() {
  const values = new Map<string, string>();
  return {
    get types() {
      return [...values.keys()];
    },
    effectAllowed: '',
    dropEffect: '',
    setData: (type: string, value: string) => values.set(type, value),
    getData: (type: string) => values.get(type) ?? '',
  };
}

function drag(
  element: HTMLElement,
  name: 'dragStart' | 'dragOver' | 'drop' | 'dragEnd',
  data: ReturnType<typeof transfer>,
  clientX: number,
) {
  const event = createEvent[name](element, { dataTransfer: data, bubbles: true });
  Object.defineProperty(event, 'clientX', { value: clientX });
  fireEvent(element, event);
}

function fixture() {
  const project = createEmptyProject({ name: 'Frame drag UI' });
  const family = project.settings.frameTypes[0].id;
  const frame = createDevice({
    id: 'frame',
    name: 'Main Frame',
    kind: 'frame',
    frameTypeId: family,
    slotCount: 10,
    categoryId: 'category-audio',
    locationId: 'room',
  });
  const wide = createDevice({
    id: 'wide',
    name: 'Wide Card',
    equipmentType: 'frame_card',
    frameTypeId: family,
    slotSpan: 4,
    categoryId: frame.categoryId,
    locationId: frame.locationId,
  });
  Object.assign(wide, { frameId: frame.id, frameStartSlot: 1, mountType: 'frame' });
  const small = { ...wide, id: 'small', name: 'Small Card', slotSpan: 2, frameStartSlot: 7 };
  project.devices = [frame, wide, small];
  harness.project = project;
  harness.revision = 0;
  return { frame, cards: [wide, small] };
}

function rectangles(container: HTMLElement, wide: HTMLElement) {
  const grid = container.querySelector<HTMLElement>('[data-frame-slot-grid]')!;
  grid.getBoundingClientRect = () => ({ left: 100, width: 792 }) as DOMRect;
  wide.getBoundingClientRect = () => ({ left: 100, width: 312 }) as DOMRect;
  return grid;
}

describe('Frame slot drag interactions', () => {
  it('previews both unequal spans and swaps original starting slots when hovering another card', () => {
    const { frame, cards } = fixture();
    const { container } = render(
      <FrameSlotGrid frame={frame} cards={cards} selectedSlot={1} onSelectSlot={vi.fn()} />,
    );
    const wide = screen.getByRole('button', { name: 'Slots 1–4: Wide Card' });
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 260); // Grab the third slot; swaps ignore this offset.
    drag(grid, 'dragOver', data, 590); // Hover the two-slot card at slot 7.
    expect(screen.getByRole('status').textContent).toContain('Swap:');
    expect(container.querySelector('[data-frame-drop-preview="valid"]')).toBeTruthy();
    expect(container.querySelector('[data-frame-swap-preview]')).toBeTruthy();
    drag(grid, 'drop', data, 590);
    expect(harness.swap).toHaveBeenCalledExactlyOnceWith({
      frameId: 'frame',
      sourceCardId: 'wide',
      targetCardId: 'small',
    });
    expect(harness.assign).not.toHaveBeenCalled();
  });

  it('rejects an impossible swap and a target changed after the preview', () => {
    const { frame, cards } = fixture();
    cards[0].frameStartSlot = 6;
    cards[1].frameStartSlot = 3;
    const { container } = render(
      <FrameSlotGrid frame={frame} cards={cards} selectedSlot={6} onSelectSlot={vi.fn()} />,
    );
    const wide = screen.getByRole('button', { name: 'Slots 6–9: Wide Card' });
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 110);
    drag(grid, 'dragOver', data, 270);
    expect(container.querySelector('[data-frame-drop-preview="invalid"]')).toBeTruthy();
    drag(grid, 'drop', data, 270);
    expect(screen.getByRole('alert').textContent).toContain('Swap rejected');
    expect(harness.swap).not.toHaveBeenCalled();
    cards[0].frameStartSlot = 1;
    cards[1].frameStartSlot = 7;
    drag(wide, 'dragStart', data, 110);
    drag(grid, 'dragOver', data, 590);
    cards[1].frameStartSlot = 8;
    drag(grid, 'dragOver', data, 590); // A later dragover must not replace the old target snapshot.
    drag(grid, 'drop', data, 590);
    expect(screen.getByRole('alert').textContent).toContain('target card changed');
    expect(harness.swap).not.toHaveBeenCalled();
    expect(harness.assign).not.toHaveBeenCalled();
  });
  it('renders one wide card and commits a valid self-overlapping move using grab offset', () => {
    const { frame, cards } = fixture();
    const select = vi.fn();
    const { container } = render(
      <FrameSlotGrid frame={frame} cards={cards} selectedSlot={1} onSelectSlot={select} />,
    );
    const wide = screen.getByRole('button', { name: 'Slots 1–4: Wide Card' });
    expect(wide.style.gridColumn).toBe('1 / span 4');
    expect(container.querySelectorAll('[data-frame-card-id="wide"]')).toHaveLength(1);
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 180); // Grab its second slot.
    drag(grid, 'dragOver', data, 260); // Hover frame slot 3 => start slot 2.
    expect(container.querySelector('[data-frame-drop-preview="valid"]')).toBeTruthy();
    expect(harness.assign).not.toHaveBeenCalled();
    drag(grid, 'drop', data, 260);
    expect(harness.assign).toHaveBeenCalledExactlyOnceWith({
      cardId: 'wide',
      frameId: 'frame',
      startSlot: 2,
    });
    expect(select).toHaveBeenCalledWith(2);
  });

  it('rejects any overlap with the other two-slot card and an out-of-bounds four-slot target', () => {
    const { frame, cards } = fixture();
    const { container } = render(
      <FrameSlotGrid frame={frame} cards={cards} selectedSlot={1} onSelectSlot={vi.fn()} />,
    );
    const wide = screen.getByRole('button', { name: 'Slots 1–4: Wide Card' });
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 110);
    drag(grid, 'dragOver', data, 420);
    expect(container.querySelector('[data-frame-drop-preview="invalid"]')).toBeTruthy();
    expect(data.dropEffect).toBe('move'); // Preserve the native drop event for a controlled rejection.
    expect(screen.getByRole('status').textContent).toContain('occupied');
    drag(grid, 'drop', data, 420);
    expect(screen.getByRole('alert').textContent).toContain('occupied');
    drag(wide, 'dragStart', data, 110);
    drag(grid, 'drop', data, 830);
    expect(screen.getByRole('alert').textContent).toContain('does not fit');
    expect(harness.assign).not.toHaveBeenCalled();
  });

  it('rejects foreign payloads and canceled drags without a placement mutation', () => {
    const { frame, cards } = fixture();
    const { container } = render(
      <FrameSlotGrid frame={frame} cards={cards} selectedSlot={1} onSelectSlot={vi.fn()} />,
    );
    const wide = screen.getByRole('button', { name: 'Slots 1–4: Wide Card' });
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 110);
    drag(grid, 'dragOver', data, 590);
    expect(container.querySelector('[data-frame-swap-preview]')).toBeTruthy();
    drag(wide, 'dragEnd', data, 590);
    expect(container.querySelector('[data-frame-drop-preview]')).toBeNull();
    drag(grid, 'drop', data, 590);
    expect(harness.assign).not.toHaveBeenCalled();
    expect(harness.swap).not.toHaveBeenCalled();
    drag(wide, 'dragStart', data, 110);
    data.setData(FRAME_CARD_DRAG_MIME, 'foreign-card-token');
    drag(grid, 'drop', data, 180);
    expect(harness.assign).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('from this frame');
  });

  it('cancels when project lifecycle changes and rejects a moved source card at drop time', () => {
    const { frame, cards } = fixture();
    const props = { frame, cards, selectedSlot: 1, onSelectSlot: vi.fn() };
    const { container, rerender } = render(<FrameSlotGrid {...props} />);
    const wide = screen.getByRole('button', { name: 'Slots 1–4: Wide Card' });
    const grid = rectangles(container, wide);
    const data = transfer();
    drag(wide, 'dragStart', data, 110);
    harness.revision = 1;
    rerender(<FrameSlotGrid {...props} />);
    drag(grid, 'drop', data, 180);
    expect(harness.assign).not.toHaveBeenCalled();
    drag(wide, 'dragStart', data, 110);
    cards[0].frameStartSlot = 2;
    drag(grid, 'drop', data, 180);
    expect(screen.getByRole('alert').textContent).toContain('source card changed');
    expect(harness.assign).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from 'vitest';
import { createDevice, createEmptyProject } from '../../domain/projectFactory';
import {
  buildFrameSlotItems,
  getFrameCardGrabOffset,
  getFrameDragSourceError,
  getFrameDropPreview,
  getFrameSlotAtX,
  type FrameCardDragSession,
} from './frameSlotDrag';

function fixture() {
  const project = createEmptyProject({ name: 'Frame drag' });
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
  const small = { ...wide, id: 'small', name: 'Two-slot Card', slotSpan: 2, frameStartSlot: 7 };
  project.devices = [frame, wide, small];
  const session: FrameCardDragSession = {
    token: 'drag',
    projectId: project.project.id,
    lifecycleRevision: 2,
    frameId: frame.id,
    frameTypeId: family,
    slotCount: 10,
    cardId: wide.id,
    startSlot: 1,
    slotSpan: 4,
    grabOffset: 0,
  };
  return { project, frame, wide, small, session };
}

describe('frame slot drag model', () => {
  it('represents each installed card once with its span and retains empty slots', () => {
    const { frame, wide, small } = fixture();
    expect(
      buildFrameSlotItems(frame, [wide, small]).map((item) => [
        item.startSlot,
        item.slotSpan,
        item.card?.id ?? null,
      ]),
    ).toEqual([
      [1, 4, 'wide'],
      [5, 1, null],
      [6, 1, null],
      [7, 2, 'small'],
      [9, 1, null],
      [10, 1, null],
    ]);
  });

  it('validates the entire four-slot target against a two-slot card, self-overlap and bounds', () => {
    const { project, frame, session } = fixture();
    expect(getFrameDropPreview(project, frame, 2, session, 5).error).toContain('occupied');
    expect(getFrameDropPreview(project, frame, 2, session, 2)).toEqual({
      kind: 'move',
      startSlot: 2,
      slotSpan: 4,
      error: null,
    });
    expect(getFrameDropPreview(project, frame, 2, session, 10).error).toContain('does not fit');
    expect(getFrameDropPreview(project, frame, 2, { ...session, grabOffset: 2 }, 1).error).toContain(
      'does not fit',
    );
  });

  it('preserves the grabbed column offset and maps pointer coordinates with grid gaps', () => {
    const { project, frame, session } = fixture();
    expect(getFrameCardGrabOffset(180, 100, 312, 4)).toBe(1);
    expect(getFrameSlotAtX(420, 100, 792, 10)).toBe(5);
    expect(getFrameDropPreview(project, frame, 2, { ...session, grabOffset: 1 }, 3).startSlot).toBe(2);
    expect(getFrameCardGrabOffset(-1, 100, 312, 4)).toBe(0);
    expect(getFrameCardGrabOffset(999, 100, 312, 4)).toBe(3);
  });

  it('rejects stale source cards, deleted cards, changed frames and project lifecycle replacement', () => {
    const { project, frame, session, wide } = fixture();
    expect(getFrameDragSourceError(project, frame, 3, session)).toContain('project changed');
    expect(getFrameDragSourceError(project, { ...frame, id: 'foreign' }, 2, session)).toContain(
      'frame or project changed',
    );
    expect(getFrameDragSourceError(project, { ...frame, slotCount: 9 }, 2, session)).toContain(
      'frame or project changed',
    );
    wide.frameStartSlot = 2;
    expect(getFrameDragSourceError(project, frame, 2, session)).toContain('source card changed');
    project.devices = project.devices.filter((item) => item.id !== wide.id);
    expect(getFrameDragSourceError(project, frame, 2, session)).toContain('source card changed');
  });
});

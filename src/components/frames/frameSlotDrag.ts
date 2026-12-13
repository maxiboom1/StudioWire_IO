import { getFramePlacementError } from '../../domain/frameOperations';
import { getFrameSwapError } from '../../domain/frameCardSwap';
import type { Device, ProjectRoot } from '../../domain/types';

export const FRAME_CARD_DRAG_MIME = 'application/x-studiowire-frame-card';
export const FRAME_SLOT_GAP_PX = 8;

export interface FrameCardDragSession {
  token: string;
  projectId: string;
  lifecycleRevision: number;
  frameId: string;
  frameTypeId: string | null;
  slotCount: number;
  cardId: string;
  startSlot: number;
  slotSpan: number;
  grabOffset: number;
}

export interface FrameDropPreview {
  kind: 'move' | 'swap';
  startSlot: number;
  slotSpan: number;
  error: string | null;
  target?: {
    cardId: string;
    name: string;
    originalStartSlot: number;
    startSlot: number;
    slotSpan: number;
  };
}

export interface FrameSlotItem {
  startSlot: number;
  slotSpan: number;
  card: Device | null;
}

export function buildFrameSlotItems(frame: Device, cards: Device[]): FrameSlotItem[] {
  const result: FrameSlotItem[] = [];
  for (let slot = 1; slot <= (frame.slotCount ?? 0); ) {
    const card = cards.find((item) => item.frameStartSlot === slot);
    const slotSpan = card ? Math.min(card.slotSpan, (frame.slotCount ?? 0) - slot + 1) : 1;
    result.push({ startSlot: slot, slotSpan, card: card ?? null });
    slot += slotSpan;
  }
  return result;
}

export function getFrameSlotAtX(clientX: number, left: number, width: number, slotCount: number): number {
  const slotWidth = (width - FRAME_SLOT_GAP_PX * (slotCount - 1)) / slotCount;
  if (slotWidth <= 0) return 0;
  return Math.floor((clientX - left) / (slotWidth + FRAME_SLOT_GAP_PX)) + 1;
}

export function getFrameCardGrabOffset(
  clientX: number,
  left: number,
  width: number,
  slotSpan: number,
): number {
  return Math.max(0, Math.min(slotSpan - 1, getFrameSlotAtX(clientX, left, width, slotSpan) - 1));
}

export function getFrameDragSourceError(
  project: ProjectRoot,
  frame: Device,
  lifecycleRevision: number,
  session: FrameCardDragSession,
): string | null {
  if (
    project.project.id !== session.projectId ||
    lifecycleRevision !== session.lifecycleRevision ||
    frame.id !== session.frameId ||
    frame.frameTypeId !== session.frameTypeId ||
    frame.slotCount !== session.slotCount
  ) {
    return 'The frame or project changed. Start the card move again.';
  }
  const card = project.devices.find((item) => item.id === session.cardId);
  if (
    !card ||
    card.frameId !== session.frameId ||
    card.frameStartSlot !== session.startSlot ||
    card.slotSpan !== session.slotSpan ||
    card.kind !== 'device' ||
    card.equipmentType !== 'frame_card'
  ) {
    return 'The source card changed. Start the card move again.';
  }
  return null;
}

export function getFrameDropPreview(
  project: ProjectRoot,
  frame: Device,
  lifecycleRevision: number,
  session: FrameCardDragSession,
  hoveredSlot: number,
): FrameDropPreview {
  const target = project.devices.find(
    (card) =>
      card.id !== session.cardId &&
      card.frameId === frame.id &&
      card.frameStartSlot !== null &&
      card.frameStartSlot <= hoveredSlot &&
      hoveredSlot < card.frameStartSlot + card.slotSpan,
  );
  if (target && target.frameStartSlot !== null)
    return {
      kind: 'swap',
      startSlot: target.frameStartSlot,
      slotSpan: session.slotSpan,
      target: {
        cardId: target.id,
        name: target.name,
        originalStartSlot: target.frameStartSlot,
        startSlot: session.startSlot,
        slotSpan: target.slotSpan,
      },
      error:
        getFrameDragSourceError(project, frame, lifecycleRevision, session) ??
        getFrameSwapError(project, {
          frameId: frame.id,
          sourceCardId: session.cardId,
          targetCardId: target.id,
        }),
    };
  const startSlot = hoveredSlot - session.grabOffset;
  return {
    kind: 'move',
    startSlot,
    slotSpan: session.slotSpan,
    error:
      getFrameDragSourceError(project, frame, lifecycleRevision, session) ??
      getFramePlacementError(project, { cardId: session.cardId, frameId: frame.id, startSlot }),
  };
}

export function getFrameSwapTargetError(
  project: ProjectRoot,
  frameId: string,
  target: FrameDropPreview['target'],
): string | null {
  if (!target) return null;
  const card = project.devices.find((item) => item.id === target.cardId);
  return !card ||
    card.frameId !== frameId ||
    card.frameStartSlot !== target.originalStartSlot ||
    card.slotSpan !== target.slotSpan ||
    card.kind !== 'device' ||
    card.equipmentType !== 'frame_card'
    ? 'The target card changed. Start the card swap again.'
    : null;
}

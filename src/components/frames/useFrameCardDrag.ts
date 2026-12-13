import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { Device, ProjectRoot } from '../../domain/types';
import {
  FRAME_CARD_DRAG_MIME,
  getFrameCardGrabOffset,
  getFrameDropPreview,
  getFrameSlotAtX,
  getFrameSwapTargetError,
  type FrameCardDragSession,
  type FrameDropPreview,
} from './frameSlotDrag';

export function useFrameCardDrag({
  project,
  frame,
  lifecycleRevision,
  assignCard,
  swapCards,
  onMoved,
}: {
  project: ProjectRoot;
  frame: Device;
  lifecycleRevision: number;
  assignCard: (placement: { cardId: string; frameId: string; startSlot: number }) => void;
  swapCards: (swap: { frameId: string; sourceCardId: string; targetCardId: string }) => void;
  onMoved: (startSlot: number) => void;
}) {
  const active = useRef<FrameCardDragSession | null>(null);
  const previewed = useRef<FrameDropPreview | null>(null);
  const sequence = useRef(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<FrameDropPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    active.current = null;
    previewed.current = null;
    setDraggingId(null);
    setPreview(null);
  }
  useEffect(() => {
    cancel();
    setError(null);
    return () => {
      active.current = null;
    };
  }, [
    project.project.id,
    project.project.mode,
    lifecycleRevision,
    frame.id,
    frame.frameTypeId,
    frame.slotCount,
  ]);

  function begin(event: DragEvent<HTMLButtonElement>, card: Device) {
    if (card.frameId !== frame.id || card.frameStartSlot === null) {
      event.preventDefault();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const token = `${project.project.id}:${frame.id}:${card.id}:${++sequence.current}`;
    previewed.current = null;
    active.current = {
      token,
      projectId: project.project.id,
      lifecycleRevision,
      frameId: frame.id,
      frameTypeId: frame.frameTypeId,
      slotCount: frame.slotCount ?? 0,
      cardId: card.id,
      startSlot: card.frameStartSlot,
      slotSpan: card.slotSpan,
      grabOffset: getFrameCardGrabOffset(event.clientX, rect.left, rect.width, card.slotSpan),
    };
    event.dataTransfer.setData(FRAME_CARD_DRAG_MIME, token);
    event.dataTransfer.effectAllowed = 'move';
    setDraggingId(card.id);
    setPreview(null);
    setError(null);
  }

  function getPreview(event: DragEvent<HTMLDivElement>, session: FrameCardDragSession) {
    const rect = event.currentTarget.getBoundingClientRect();
    const hoveredSlot = getFrameSlotAtX(event.clientX, rect.left, rect.width, frame.slotCount ?? 0);
    const next = getFrameDropPreview(project, frame, lifecycleRevision, session, hoveredSlot);
    const staleTarget = getFrameSwapTargetError(project, frame.id, previewed.current?.target);
    return { preview: staleTarget ? { ...previewed.current!, error: staleTarget } : next, staleTarget };
  }

  function over(event: DragEvent<HTMLDivElement>) {
    const session = active.current;
    if (!session || !Array.from(event.dataTransfer.types).includes(FRAME_CARD_DRAG_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    const { preview: next, staleTarget } = getPreview(event, session);
    if (!staleTarget) previewed.current = next;
    // Keep this local drag droppable so native browsers deliver the rejected release
    // to drop(), which reports the current validation error without a mutation.
    event.dataTransfer.dropEffect = 'move';
    setPreview((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    const session = active.current;
    if (!session || event.dataTransfer.getData(FRAME_CARD_DRAG_MIME) !== session.token) {
      setError('Drag an installed card from this frame to move it.');
      cancel();
      return;
    }
    const { preview: next } = getPreview(event, session);
    if (next.error) setError(next.error);
    else {
      if (next.kind === 'swap' && next.target) {
        swapCards({ frameId: frame.id, sourceCardId: session.cardId, targetCardId: next.target.cardId });
      } else if (next.startSlot !== session.startSlot)
        assignCard({ cardId: session.cardId, frameId: frame.id, startSlot: next.startSlot });
      onMoved(next.startSlot);
      setError(null);
    }
    cancel();
  }

  function leave(event: DragEvent<HTMLDivElement>) {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
      setPreview(null);
    }
  }

  return { begin, cancel, over, drop, leave, draggingId, preview, error };
}

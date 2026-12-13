import { getFramePlacementError, type FrameOperationResult } from './frameOperations';
import type { ProjectRoot } from './types';
import { PRODUCTION_LOCK } from './modePolicy';

export interface FrameCardSwap {
  frameId: string;
  sourceCardId: string;
  targetCardId: string;
}

function exchangeFrameStarts(project: ProjectRoot, input: FrameCardSwap): ProjectRoot {
  const source = project.devices.find((card) => card.id === input.sourceCardId)!;
  const target = project.devices.find((card) => card.id === input.targetCardId)!;
  return {
    ...project,
    devices: project.devices.map((card) =>
      card.id === source.id
        ? { ...card, frameStartSlot: target.frameStartSlot }
        : card.id === target.id
          ? { ...card, frameStartSlot: source.frameStartSlot }
          : card,
    ),
  };
}

export function getFrameSwapError(project: ProjectRoot, input: FrameCardSwap): string | null {
  if (project.project.mode === 'production') return PRODUCTION_LOCK;
  const source = project.devices.find((card) => card.id === input.sourceCardId);
  const target = project.devices.find((card) => card.id === input.targetCardId);
  if (source?.id === target?.id || !source || !target) return 'Select two different installed cards to swap.';
  if (
    [source, target].some(
      (card) =>
        card.kind !== 'device' ||
        card.equipmentType !== 'frame_card' ||
        card.mountType !== 'frame' ||
        card.frameId !== input.frameId ||
        !Number.isSafeInteger(card.frameStartSlot),
    )
  ) {
    return 'Both cards must be installed in the same frame.';
  }
  const proposed = exchangeFrameStarts(project, input);
  const sourceError = getFramePlacementError(proposed, {
    cardId: source.id,
    frameId: input.frameId,
    startSlot: target.frameStartSlot!,
  });
  const targetError = getFramePlacementError(proposed, {
    cardId: target.id,
    frameId: input.frameId,
    startSlot: source.frameStartSlot!,
  });
  const error = sourceError ?? targetError;
  return error ? `Swap rejected: ${error}` : null;
}

export function swapFrameCards(project: ProjectRoot, input: FrameCardSwap): FrameOperationResult {
  const error = getFrameSwapError(project, input);
  return error ? { ok: false, error } : { ok: true, project: exchangeFrameStarts(project, input) };
}

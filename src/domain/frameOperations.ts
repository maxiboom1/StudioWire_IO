import type { Device, ProjectRoot } from './types';
import { canPlaceDevice, PRODUCTION_LOCK } from './modePolicy';

export type FramePlacement = { cardId: string; frameId: string; startSlot: number };
export type FrameOperationResult = { ok: true; project: ProjectRoot } | { ok: false; error: string };

export function getFrameCards(project: ProjectRoot, frameId: string): Device[] {
  return project.devices.filter((device) => device.frameId === frameId);
}

export function getEffectiveRackId(project: ProjectRoot, device: Device): string | null {
  return device.frameId
    ? (project.devices.find((candidate) => candidate.id === device.frameId)?.rackId ?? null)
    : device.rackId;
}

export function getFrameDeviceError(project: ProjectRoot, device: Device): string | null {
  const usesFamily = device.kind === 'frame' || device.equipmentType === 'frame_card';
  if (device.equipmentType !== 'frame_card' && device.slotSpan !== 1)
    return 'Only frame cards can occupy multiple slots.';
  if (usesFamily && !project.settings.frameTypes.some((type) => type.id === device.frameTypeId)) {
    return 'Select a valid frame type.';
  }
  if (device.kind === 'frame') {
    if (
      device.equipmentType !== 'standalone' ||
      device.frameId ||
      device.frameStartSlot !== null ||
      device.mountType === 'frame'
    ) {
      return 'A frame cannot be installed inside another frame.';
    }
    if (!Number.isSafeInteger(device.slotCount) || (device.slotCount ?? 0) < 1) {
      return 'Frame slot count must be a positive integer.';
    }
    for (const card of getFrameCards(project, device.id)) {
      if (card.frameTypeId !== device.frameTypeId)
        return 'Unassign incompatible cards before changing frame type.';
      if ((card.frameStartSlot ?? 0) + card.slotSpan - 1 > (device.slotCount ?? 0)) {
        return 'Unassign cards outside the new slot capacity before reducing slots.';
      }
    }
  } else if (device.slotCount !== null) {
    return 'Only frames have a slot count.';
  }
  if (device.equipmentType === 'frame_card') {
    if (device.kind !== 'device') return 'Only standard devices can be frame cards.';
    if (!Number.isSafeInteger(device.slotSpan) || device.slotSpan < 1)
      return 'Card slot span must be a positive integer.';
    if (
      device.rackId ||
      device.rackBottomRu !== null ||
      device.rackSizeRu !== null ||
      device.mountType === 'rack'
    ) {
      return 'Frame cards cannot have independent rack placement or height.';
    }
    if (device.frameId) {
      if (device.mountType !== 'frame') return 'Installed cards must use frame mounting.';
      return getFramePlacementError(
        project,
        {
          cardId: device.id,
          frameId: device.frameId,
          startSlot: device.frameStartSlot ?? 0,
        },
        device,
      );
    }
    if (device.mountType !== 'non_rack') return 'Unassigned frame cards must use non-rack mounting.';
  } else if (device.frameId || device.frameStartSlot !== null || device.mountType === 'frame') {
    return 'Only frame cards can be installed in a frame.';
  } else if (device.kind !== 'frame' && device.frameTypeId !== null) {
    return 'Standalone devices do not have a frame type.';
  }
  if (!device.frameId && device.frameStartSlot !== null) {
    return 'Frame placement requires a frame and start slot together.';
  }
  return null;
}

export function getFramePlacementError(
  project: ProjectRoot,
  placement: FramePlacement,
  proposedCard?: Device,
): string | null {
  const card = proposedCard ?? project.devices.find((device) => device.id === placement.cardId);
  const frame = project.devices.find((device) => device.id === placement.frameId && device.kind === 'frame');
  if (!card || card.kind !== 'device' || card.equipmentType !== 'frame_card') return 'Select a frame card.';
  // A proposed card is checked for structural validity, including on an installed frame.
  if (!proposedCard && !canPlaceDevice(project, card)) return PRODUCTION_LOCK;
  if (!Number.isSafeInteger(card.slotSpan) || card.slotSpan < 1)
    return 'Card slot span must be a positive integer.';
  if (!frame) return 'Select a valid frame.';
  if (!project.settings.frameTypes.some((type) => type.id === frame.frameTypeId))
    return 'Select a valid frame type.';
  if (!Number.isSafeInteger(frame.slotCount) || (frame.slotCount ?? 0) < 1)
    return 'Frame slot count must be a positive integer.';
  if (card.rackId || card.rackBottomRu !== null || card.rackSizeRu !== null)
    return 'Frame cards cannot have independent rack placement or height.';
  if (card.frameTypeId !== frame.frameTypeId) return 'Card and frame types must match.';
  if (
    !Number.isSafeInteger(placement.startSlot) ||
    placement.startSlot < 1 ||
    placement.startSlot + card.slotSpan - 1 > (frame.slotCount ?? 0)
  )
    return 'Card does not fit inside the frame slots.';
  const endSlot = placement.startSlot + card.slotSpan - 1;
  const overlaps = getFrameCards(project, frame.id).some(
    (other) =>
      other.id !== card.id &&
      (other.frameStartSlot ?? 0) <= endSlot &&
      (other.frameStartSlot ?? 0) + other.slotSpan - 1 >= placement.startSlot,
  );
  if (overlaps) return 'The selected frame slots are occupied.';
  if (
    proposedCard?.frameId &&
    (card.locationId !== frame.locationId || card.subLocationId !== frame.subLocationId)
  ) {
    return 'Installed card location and folder must follow its frame.';
  }
  return null;
}

export function assignFrameCard(project: ProjectRoot, placement: FramePlacement): FrameOperationResult {
  const error = getFramePlacementError(project, placement);
  if (error) return { ok: false, error };
  const frame = project.devices.find((device) => device.id === placement.frameId)!;
  return {
    ok: true,
    project: {
      ...project,
      devices: project.devices.map((card) => {
        if (card.id !== placement.cardId) return card;
        const installed: Device = {
          ...card,
          frameId: frame.id,
          frameStartSlot: placement.startSlot,
          mountType: 'frame',
          rackId: null,
          rackBottomRu: null,
          rackSizeRu: null,
          locationId: frame.locationId,
          subLocationId: frame.subLocationId,
        };
        delete installed.initialPlacement;
        return installed;
      }),
    },
  };
}

export function unassignFrameCard(project: ProjectRoot, cardId: string): FrameOperationResult {
  if (project.project.mode === 'production') return { ok: false, error: PRODUCTION_LOCK };
  const card = project.devices.find((device) => device.id === cardId);
  if (!card || card.equipmentType !== 'frame_card') return { ok: false, error: 'Select a frame card.' };
  return {
    ok: true,
    project: {
      ...project,
      devices: project.devices.map((device) =>
        device.id === cardId
          ? { ...device, frameId: null, frameStartSlot: null, mountType: 'non_rack' }
          : device,
      ),
    },
  };
}

export function syncFrameCardLocations(project: ProjectRoot): ProjectRoot {
  return {
    ...project,
    devices: project.devices.map((card) => {
      if (!card.frameId) return card;
      const frame = project.devices.find((device) => device.id === card.frameId && device.kind === 'frame');
      return frame ? { ...card, locationId: frame.locationId, subLocationId: frame.subLocationId } : card;
    }),
  };
}

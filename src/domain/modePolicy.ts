import type { Cable, Device, ProjectRoot } from './types';

export const PRODUCTION_LOCK =
  'Production protects existing equipment and wiring. Start Upgrade to make this change.';

export function canPlaceDevice(project: ProjectRoot, device: Device) {
  return (
    project.project.mode !== 'production' ||
    Boolean(device.initialPlacement && !device.rackId && !device.frameId)
  );
}

export function canAssignCableType(project: ProjectRoot, cable: Cable) {
  return (
    (cable.status === 'planned' || cable.status === 'connected') &&
    (project.project.mode !== 'production' || Boolean(cable.initialSpecification))
  );
}

// One-time permissions expire when the current installation is accepted.
export function closeInitialAssignments(project: ProjectRoot): ProjectRoot {
  return {
    ...project,
    devices: project.devices.map((device) => {
      if (device.initialPlacement === undefined) return device;
      const next = { ...device };
      delete next.initialPlacement;
      return next;
    }),
    cables: project.cables.map((cable) => {
      if (cable.initialSpecification === undefined) return cable;
      const next = { ...cable };
      delete next.initialSpecification;
      return next;
    }),
  };
}

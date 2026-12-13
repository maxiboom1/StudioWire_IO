import type { ProjectRoot } from './types';
import { getViewSourceImpact, removeViewSourceReferences } from './viewOperations';
import { reconcileTopology } from './numberingPolicy';
import { PRODUCTION_LOCK } from './modePolicy';

export type DeleteDeviceResult =
  | {
      ok: true;
      project: ProjectRoot;
      deletedPortCount: number;
      deletedCableCount: number;
      releasedRangeCount: number;
      affectedViewCount: number;
      deletedViewPlacementCount: number;
      deletedViewLineCount: number;
      deletedViewPortRangeCount: number;
    }
  | { ok: false; error: string };

export function deleteNormalDeviceFromProject(project: ProjectRoot, deviceId: string): DeleteDeviceResult {
  return deleteDeviceRecordFromProject(project, deviceId, 'device');
}

export function deleteTerminalBlockFromProject(project: ProjectRoot, deviceId: string): DeleteDeviceResult {
  return deleteDeviceRecordFromProject(project, deviceId, 'terminal_block');
}

export function deleteFrameFromProject(project: ProjectRoot, deviceId: string): DeleteDeviceResult {
  if (project.devices.some((device) => device.frameId === deviceId)) {
    return { ok: false, error: 'Frame deletion blocked: unassign installed cards first.' };
  }
  return deleteDeviceRecordFromProject(project, deviceId, 'frame');
}

function deleteDeviceRecordFromProject(
  project: ProjectRoot,
  deviceId: string,
  expectedKind: 'device' | 'terminal_block' | 'frame',
): DeleteDeviceResult {
  const device = project.devices.find((candidate) => candidate.id === deviceId);

  if (!device) {
    return {
      ok: false,
      error:
        expectedKind === 'terminal_block'
          ? 'TB deletion blocked: selected terminal block no longer exists.'
          : 'Device deletion blocked: selected device no longer exists.',
    };
  }

  if (device.kind !== expectedKind) {
    return {
      ok: false,
      error:
        expectedKind === 'terminal_block'
          ? 'TB deletion blocked: selected item is not a terminal block.'
          : 'Device deletion blocked: terminal blocks use the TB workflow.',
    };
  }

  if (project.project.mode === 'production') return { ok: false, error: PRODUCTION_LOCK };
  const groups = new Set(project.portGroups.filter((g) => g.deviceId === deviceId).map((g) => g.id));
  const viewImpact = getViewSourceImpact(project, 'device', deviceId);
  let nextProject: ProjectRoot;
  try {
    nextProject = removeViewSourceReferences(
      reconcileTopology(project, {
        ...project,
        devices: project.devices.filter((d) => d.id !== deviceId),
        ports: project.ports.filter((p) => p.deviceId !== deviceId),
        portGroups: project.portGroups.filter((g) => g.deviceId !== deviceId),
      }),
      'device',
      deviceId,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not reconcile cable allocations.',
    };
  }
  const deletedPortCount = project.ports.length - nextProject.ports.length;
  const surviving = new Set(nextProject.cables.filter((c) => c.status !== 'retired').map((c) => c.id));
  const deletedCableCount = project.cables.filter(
    (c) => c.status !== 'retired' && !surviving.has(c.id),
  ).length;
  const releasedRangeCount =
    project.project.mode === 'planning'
      ? project.numberingLedgers
          .flatMap((l) => l.ranges)
          .filter((r) => r.status === 'allocated' && r.ownerType === 'portGroup' && groups.has(r.ownerId))
          .length
      : 0;
  return {
    ok: true,
    project: nextProject,
    deletedPortCount,
    deletedCableCount,
    releasedRangeCount,
    affectedViewCount: viewImpact.length,
    deletedViewPlacementCount: viewImpact.reduce((total, impact) => total + impact.placementCount, 0),
    deletedViewLineCount: viewImpact.reduce((total, impact) => total + impact.attachedLineCount, 0),
    deletedViewPortRangeCount: viewImpact.reduce((total, impact) => total + impact.attachedPortRangeCount, 0),
  };
}

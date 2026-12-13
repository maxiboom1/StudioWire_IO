import { changeProjectMode, trackUpgradeEdit } from '../../domain/projectModes';
import { canPlaceDevice, PRODUCTION_LOCK } from '../../domain/modePolicy';
import { stampProject } from '../projectStamping';
import type { ProjectState, ProjectAction } from '../projectTypes';
import type { ActionOf, ProjectHandlerContext } from './shared';

export function blockedByProduction(state: ProjectState, action: ProjectAction): boolean {
  const project = state.project;
  if (project.project.mode !== 'production') return false;
  switch (action.type) {
    case 'ASSIGN_FRAME_CARD':
    case 'MOVE_MOUNTED_DEVICE': {
      const id = action.type === 'ASSIGN_FRAME_CARD' ? action.payload.cardId : action.payload.deviceId;
      const device = project.devices.find((d) => d.id === id);
      return !device || !canPlaceDevice(project, device);
    }
    case 'UPDATE_DEVICE':
    case 'DELETE_DEVICE':
    case 'EDIT_TERMINAL_BLOCK':
    case 'DELETE_TERMINAL_BLOCK':
    case 'DELETE_FRAME':
    case 'SWAP_FRAME_CARDS':
    case 'UNASSIGN_FRAME_CARD':
    case 'DISCONNECT_PORT':
    case 'UNASSIGN_DEVICE_FROM_RACK':
    case 'MOVE_NAVIGATOR_ITEM_TO_FOLDER':
    case 'UPDATE_RACK':
    case 'DELETE_RACK':
    case 'UPDATE_LOCATION':
    case 'DELETE_LOCATION':
    case 'UPDATE_SUB_LOCATION':
    case 'DELETE_SUB_LOCATION':
    case 'UPDATE_CATEGORY':
    case 'UPDATE_CONNECTOR_GROUP':
    case 'REMOVE_CATEGORY_CONNECTOR_ASSIGNMENT':
    case 'REMOVE_CONNECTOR_GROUP_MEMBER':
    case 'UPDATE_CONNECTOR_TYPE':
    case 'UPDATE_FRAME_TYPE':
    case 'DELETE_FRAME_TYPE':
    case 'RENAME_CABLE_TYPE':
    case 'DELETE_CABLE_TYPE':
      return true;
    default:
      return false;
  }
}

export function handleModeChange(
  state: ProjectState,
  action: ActionOf<'CHANGE_MODE'>,
  context: ProjectHandlerContext,
): ProjectState {
  const { operation, expected } = action.payload;
  if (expected !== state.project)
    return { ...state, statusMessage: 'The project changed. Review the current project and try again.' };
  const result = changeProjectMode(state.project, operation, context.dependencies.nowIso());
  if (!result.ok) return { ...state, statusMessage: result.error };
  const messages = {
    startProduction: 'Production started',
    resetPlanning: 'Reset to Planning',
    startUpgrade: 'Upgrade started',
    completeUpgrade: 'Upgrade completed',
    discardUpgrade: 'Upgrade discarded',
  };
  const restored = operation === 'discardUpgrade';
  const project = result.project;
  return {
    ...state,
    project: restored ? project : stampProject(project, messages[operation], context.dependencies),
    statusMessage: messages[operation],
    importError: null,
    ...(restored ? { projectLifecycleRevision: (state.projectLifecycleRevision ?? 0) + 1 } : {}),
  };
}

export function recordModeEdit(
  before: ProjectState,
  after: ProjectState,
  action: ProjectAction,
): ProjectState {
  if (
    after.project === before.project ||
    action.type === 'CHANGE_MODE' ||
    action.type === 'IMPORT_PROJECT_JSON' ||
    action.type === 'NEW_PROJECT' ||
    action.type === 'LOAD_SAMPLE_PROJECT'
  )
    return after;
  if (before.project.project.mode === 'upgrade') {
    const project = trackUpgradeEdit(before.project, after.project);
    if (project === before.project)
      return { ...before, statusMessage: 'Invalid Upgrade baseline. Edit cancelled.' };
    return { ...after, project };
  }
  if (before.project.project.mode === 'production' && action.type === 'MOVE_MOUNTED_DEVICE') {
    const id = action.payload.deviceId;
    const devices = after.project.devices.map((d) => {
      if (d.id !== id) return d;
      const placed = { ...d };
      delete placed.initialPlacement;
      return placed;
    });
    return { ...after, project: { ...after.project, devices } };
  }
  return after;
}

export function productionBlockedState(state: ProjectState) {
  return { ...state, statusMessage: PRODUCTION_LOCK };
}

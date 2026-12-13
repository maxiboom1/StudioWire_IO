import {
  blockedByProduction,
  handleModeChange,
  productionBlockedState,
  recordModeEdit,
} from './projectHandlers/modeHandlers';
import { handleConnectPorts, handleDisconnectPort } from './projectHandlers/connectionHandlers';
import { handleCableTypeAction } from './projectHandlers/cableTypeHandlers';
import { handleFramePlacement, handleFrameType } from './projectHandlers/frameHandlers';
import {
  handleAddDevice,
  handleAddTerminalBlock,
  handleDeleteDevice,
  handleDeleteTerminalBlock,
  handleEditDevice,
  handleEditTerminalBlock,
  handleUpdateDevice,
} from './projectHandlers/deviceHandlers';
import {
  handleAddLocation,
  handleAddRack,
  handleAddSubLocation,
  handleDeleteLocation,
  handleDeleteRack,
  handleDeleteSubLocation,
  handleMoveMountedDevice,
  handleMoveNavigatorItemToFolder,
  handleUnassignDeviceFromRack,
  handleUpdateLocation,
  handleUpdateRack,
  handleUpdateSubLocation,
} from './projectHandlers/hierarchyHandlers';
import {
  createInitialProjectState as createInitialProjectStateWithContext,
  handleDismissImportError,
  handleImportProjectFailed,
  handleImportProjectJson,
  handleLoadSampleProject,
  handleNewProject,
  handleSetPersistenceState,
  handleValidateProject,
} from './projectHandlers/projectLifecycleHandlers';
import {
  handleAddCablePrefix,
  handleAddCategory,
  handleAddCategoryConnectorAssignment,
  handleAddConnectorGroup,
  handleAddConnectorGroupMember,
  handleAddConnectorType,
  handleRemoveCategoryConnectorAssignment,
  handleRemoveConnectorGroupMember,
  handleUpdateCategory,
  handleUpdateConnectorGroup,
  handleUpdateConnectorType,
  handleUpdateProjectInfo,
} from './projectHandlers/settingsHandlers';
import type { ProjectHandlerContext } from './projectHandlers/shared';
import { defaultProjectReducerDependencies, type ProjectReducerDependencies } from './projectReducerContext';
import type { ProjectAction, ProjectState } from './projectTypes';
import {
  handleAddView,
  handleAddViewAnnotation,
  handleAddViewLine,
  handleAddViewPlacement,
  handleDeleteView,
  handleRemoveViewAnnotation,
  handleRemoveViewLine,
  handleRemoveViewPlacement,
  handleReplaceViewCanvas,
  handleUpdateView,
  handleUpdateViewAnnotation,
  handleUpdateViewLine,
  handleUpdateViewPlacement,
} from './projectHandlers/viewHandlers';

export type {
  DeviceDraft,
  DevicePortGroupDraft,
  DeviceUpdate,
  ProjectAction,
  ProjectState,
  TerminalBlockDraft,
} from './projectTypes';

const defaultContext: ProjectHandlerContext = {
  dependencies: defaultProjectReducerDependencies,
};

export function createInitialProjectState(): ProjectState {
  return createInitialProjectStateWithContext(defaultContext);
}

export function createProjectReducer(dependencies: ProjectReducerDependencies) {
  const context: ProjectHandlerContext = { dependencies };

  return (state: ProjectState, action: ProjectAction): ProjectState =>
    reduceProjectState(state, action, context);
}

export function projectReducer(state: ProjectState, action: ProjectAction): ProjectState {
  return reduceProjectState(state, action, defaultContext);
}

function reduceProjectState(
  state: ProjectState,
  action: ProjectAction,
  context: ProjectHandlerContext,
): ProjectState {
  if (blockedByProduction(state, action)) return productionBlockedState(state);
  const nextState = recordModeEdit(state, dispatchProjectAction(state, action, context), action);
  return {
    ...nextState,
    projectLifecycleRevision: nextState.projectLifecycleRevision ?? state.projectLifecycleRevision ?? 0,
    ...(action.type !== 'RESUME_AUTOSAVE' && state.persistenceBlocked
      ? {
          persistenceBlocked: true,
          storageRecovery: state.storageRecovery,
          persistenceState: 'failed' as const,
        }
      : {}),
  };
}

function dispatchProjectAction(
  state: ProjectState,
  action: ProjectAction,
  context: ProjectHandlerContext,
): ProjectState {
  switch (action.type) {
    case 'CHANGE_MODE':
      return handleModeChange(state, action, context);
    case 'ADD_CABLE_TYPE':
    case 'RENAME_CABLE_TYPE':
    case 'DELETE_CABLE_TYPE':
    case 'ASSIGN_CABLE_TYPE':
      return handleCableTypeAction(state, action, context);
    case 'ADD_FRAME_TYPE':
    case 'UPDATE_FRAME_TYPE':
    case 'DELETE_FRAME_TYPE':
      return handleFrameType(state, action, context);
    case 'ASSIGN_FRAME_CARD':
    case 'SWAP_FRAME_CARDS':
    case 'UNASSIGN_FRAME_CARD':
    case 'DELETE_FRAME':
      return handleFramePlacement(state, action, context);
    case 'RESUME_AUTOSAVE':
      return {
        ...state,
        persistenceBlocked: false,
        storageRecovery: undefined,
        persistenceState: 'unsaved',
        statusMessage: 'Stored project replacement authorized',
      };
    case 'NEW_PROJECT':
      return handleNewProject(state, action, context);
    case 'LOAD_SAMPLE_PROJECT':
      return handleLoadSampleProject(state, action, context);
    case 'IMPORT_PROJECT_JSON':
      return handleImportProjectJson(state, action, context);
    case 'IMPORT_PROJECT_FAILED':
      return handleImportProjectFailed(state, action, context);
    case 'SET_PERSISTENCE_STATE':
      return handleSetPersistenceState(state, action, context);
    case 'UPDATE_PROJECT_INFO':
      return handleUpdateProjectInfo(state, action, context);
    case 'ADD_CATEGORY':
      return handleAddCategory(state, action, context);
    case 'UPDATE_CATEGORY':
      return handleUpdateCategory(state, action, context);
    case 'ADD_CATEGORY_CONNECTOR_ASSIGNMENT':
      return handleAddCategoryConnectorAssignment(state, action, context);
    case 'REMOVE_CATEGORY_CONNECTOR_ASSIGNMENT':
      return handleRemoveCategoryConnectorAssignment(state, action, context);
    case 'ADD_CONNECTOR_GROUP':
      return handleAddConnectorGroup(state, action, context);
    case 'UPDATE_CONNECTOR_GROUP':
      return handleUpdateConnectorGroup(state, action, context);
    case 'ADD_CONNECTOR_GROUP_MEMBER':
      return handleAddConnectorGroupMember(state, action, context);
    case 'REMOVE_CONNECTOR_GROUP_MEMBER':
      return handleRemoveConnectorGroupMember(state, action, context);
    case 'ADD_CONNECTOR_TYPE':
      return handleAddConnectorType(state, action, context);
    case 'UPDATE_CONNECTOR_TYPE':
      return handleUpdateConnectorType(state, action, context);
    case 'ADD_CABLE_PREFIX':
      return handleAddCablePrefix(state, action, context);
    case 'ADD_LOCATION':
      return handleAddLocation(state, action, context);
    case 'UPDATE_LOCATION':
      return handleUpdateLocation(state, action, context);
    case 'ADD_SUB_LOCATION':
      return handleAddSubLocation(state, action, context);
    case 'UPDATE_SUB_LOCATION':
      return handleUpdateSubLocation(state, action, context);
    case 'DELETE_SUB_LOCATION':
      return handleDeleteSubLocation(state, action, context);
    case 'ADD_RACK':
      return handleAddRack(state, action, context);
    case 'UPDATE_RACK':
      return handleUpdateRack(state, action, context);
    case 'ADD_VIEW':
      return handleAddView(state, action, context);
    case 'UPDATE_VIEW':
      return handleUpdateView(state, action, context);
    case 'DELETE_VIEW':
      return handleDeleteView(state, action, context);
    case 'ADD_VIEW_PLACEMENT':
      return handleAddViewPlacement(state, action, context);
    case 'UPDATE_VIEW_PLACEMENT':
      return handleUpdateViewPlacement(state, action, context);
    case 'REMOVE_VIEW_PLACEMENT':
      return handleRemoveViewPlacement(state, action, context);
    case 'ADD_VIEW_LINE':
      return handleAddViewLine(state, action, context);
    case 'UPDATE_VIEW_LINE':
      return handleUpdateViewLine(state, action, context);
    case 'REMOVE_VIEW_LINE':
      return handleRemoveViewLine(state, action, context);
    case 'ADD_VIEW_ANNOTATION':
      return handleAddViewAnnotation(state, action, context);
    case 'UPDATE_VIEW_ANNOTATION':
      return handleUpdateViewAnnotation(state, action, context);
    case 'REMOVE_VIEW_ANNOTATION':
      return handleRemoveViewAnnotation(state, action, context);
    case 'REPLACE_VIEW_CANVAS':
      return handleReplaceViewCanvas(state, action, context);
    case 'ADD_DEVICE':
      return handleAddDevice(state, action, context);
    case 'ADD_TERMINAL_BLOCK':
      return handleAddTerminalBlock(state, action, context);
    case 'EDIT_TERMINAL_BLOCK':
      return handleEditTerminalBlock(state, action, context);
    case 'DELETE_TERMINAL_BLOCK':
      return handleDeleteTerminalBlock(state, action, context);
    case 'CONNECT_PORTS':
      return handleConnectPorts(state, action, context);
    case 'DISCONNECT_PORT':
      return handleDisconnectPort(state, action, context);
    case 'UPDATE_DEVICE':
      return handleUpdateDevice(state, action, context);
    case 'EDIT_DEVICE':
      return handleEditDevice(state, action, context);
    case 'MOVE_MOUNTED_DEVICE':
      return handleMoveMountedDevice(state, action, context);
    case 'MOVE_NAVIGATOR_ITEM_TO_FOLDER':
      return handleMoveNavigatorItemToFolder(state, action, context);
    case 'UNASSIGN_DEVICE_FROM_RACK':
      return handleUnassignDeviceFromRack(state, action, context);
    case 'DELETE_LOCATION':
      return handleDeleteLocation(state, action, context);
    case 'DELETE_RACK':
      return handleDeleteRack(state, action, context);
    case 'DELETE_DEVICE':
      return handleDeleteDevice(state, action, context);
    case 'VALIDATE_PROJECT':
      return handleValidateProject(state, action, context);
    case 'DISMISS_IMPORT_ERROR':
      return handleDismissImportError(state, action, context);
    default:
      return assertNever(action);
  }
}

function assertNever(action: never): never {
  throw new Error(`Unhandled project action: ${JSON.stringify(action)}`);
}

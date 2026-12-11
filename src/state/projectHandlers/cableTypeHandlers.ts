import { assignCableType, changeCableTypeCatalog } from '../../domain/cableTypes';
import { stampProject } from '../projectStamping';
import type { ProjectAction, ProjectState } from '../projectTypes';
import type { ProjectHandlerContext } from './shared';

type CableTypeAction = Extract<
  ProjectAction,
  { type: 'ADD_CABLE_TYPE' | 'RENAME_CABLE_TYPE' | 'DELETE_CABLE_TYPE' | 'ASSIGN_CABLE_TYPE' }
>;

export function handleCableTypeAction(
  state: ProjectState,
  action: CableTypeAction,
  context: ProjectHandlerContext,
): ProjectState {
  const result =
    action.type === 'ASSIGN_CABLE_TYPE'
      ? assignCableType(state.project, action.payload.cableId, action.payload.cableTypeId)
      : changeCableTypeCatalog(
          state.project,
          action.type === 'ADD_CABLE_TYPE'
            ? { operation: 'add', type: action.payload }
            : action.type === 'RENAME_CABLE_TYPE'
              ? { operation: 'rename', ...action.payload }
              : { operation: 'delete', id: action.payload.id },
        );
  if (!result.ok) return { ...state, statusMessage: result.error };
  return {
    ...state,
    project: stampProject(result.project, 'Cable type updated', context.dependencies),
    statusMessage: 'Cable type updated',
    importError: null,
  };
}

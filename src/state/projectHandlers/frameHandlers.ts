import { assignFrameCard, unassignFrameCard } from '../../domain/frameOperations';
import { swapFrameCards } from '../../domain/frameCardSwap';
import { deleteFrameFromProject } from '../../domain/deviceDeletion';
import { stampProject } from '../projectStamping';
import type { ProjectState } from '../projectTypes';
import type { ActionOf, ProjectHandlerContext } from './shared';

export function handleFramePlacement(
  state: ProjectState,
  action:
    | ActionOf<'ASSIGN_FRAME_CARD'>
    | ActionOf<'SWAP_FRAME_CARDS'>
    | ActionOf<'UNASSIGN_FRAME_CARD'>
    | ActionOf<'DELETE_FRAME'>,
  context: ProjectHandlerContext,
): ProjectState {
  const result =
    action.type === 'SWAP_FRAME_CARDS'
      ? swapFrameCards(state.project, action.payload)
      : action.type === 'ASSIGN_FRAME_CARD'
        ? assignFrameCard(state.project, action.payload)
        : action.type === 'UNASSIGN_FRAME_CARD'
          ? unassignFrameCard(state.project, action.payload.cardId)
          : deleteFrameFromProject(state.project, action.payload.id);
  return result.ok
    ? {
        ...state,
        project: stampProject(
          {
            ...result.project,
            devices: result.project.devices.map((device) =>
              device !== state.project.devices.find((previous) => previous.id === device.id)
                ? { ...device, updatedAt: context.dependencies.nowIso() }
                : device,
            ),
          },
          'Frame placement updated',
          context.dependencies,
        ),
        statusMessage: 'Frame placement updated',
        importError: null,
      }
    : { ...state, statusMessage: result.error, importError: null };
}

export function handleFrameType(
  state: ProjectState,
  action: ActionOf<'ADD_FRAME_TYPE'> | ActionOf<'UPDATE_FRAME_TYPE'> | ActionOf<'DELETE_FRAME_TYPE'>,
  context: ProjectHandlerContext,
): ProjectState {
  const types = state.project.settings.frameTypes;
  const name = action.type === 'DELETE_FRAME_TYPE' ? '' : action.payload.name.trim();
  const id = action.payload.id;
  if (
    action.type !== 'DELETE_FRAME_TYPE' &&
    (!name || types.some((type) => type.id !== id && type.name.trim().toLowerCase() === name.toLowerCase()))
  ) {
    return { ...state, statusMessage: 'Frame type name must be nonempty and unique.' };
  }
  if (
    action.type === 'DELETE_FRAME_TYPE' &&
    state.project.devices.some((device) => device.frameTypeId === id)
  ) {
    return { ...state, statusMessage: 'Frame type deletion blocked: type is in use.' };
  }
  const frameTypes =
    action.type === 'ADD_FRAME_TYPE'
      ? [...types, { id, name }]
      : action.type === 'DELETE_FRAME_TYPE'
        ? types.filter((type) => type.id !== id)
        : types.map((type) => (type.id === id ? { ...type, name } : type));
  return {
    ...state,
    project: stampProject(
      { ...state.project, settings: { ...state.project.settings, frameTypes } },
      'Frame types updated',
      context.dependencies,
    ),
    statusMessage: 'Frame types updated',
    importError: null,
  };
}

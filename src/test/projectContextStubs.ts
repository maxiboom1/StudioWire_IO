import type { ProjectCommands, ProjectContextValue } from '../state/projectContextTypes';

type ViewCommandName =
  | 'addCableType'
  | 'renameCableType'
  | 'deleteCableType'
  | 'assignCableType'
  | 'addFrameType'
  | 'updateFrameType'
  | 'deleteFrameType'
  | 'assignFrameCard'
  | 'swapFrameCards'
  | 'unassignFrameCard'
  | 'deleteFrame'
  | 'addView'
  | 'updateView'
  | 'deleteView'
  | 'addViewPlacement'
  | 'updateViewPlacement'
  | 'removeViewPlacement'
  | 'addViewLine'
  | 'updateViewLine'
  | 'removeViewLine'
  | 'addViewAnnotation'
  | 'updateViewAnnotation'
  | 'removeViewAnnotation'
  | 'replaceViewCanvas';

export const noopViewCommands: Pick<ProjectCommands, ViewCommandName> &
  Pick<ProjectContextValue, 'downloadStoredProjectRecovery' | 'resumeAutosave'> = {
  downloadStoredProjectRecovery: () => undefined,
  resumeAutosave: () => undefined,
  addCableType: () => 'cable-type-test',
  renameCableType: () => undefined,
  deleteCableType: () => undefined,
  assignCableType: () => undefined,
  addFrameType: () => 'frame-type-test',
  updateFrameType: () => undefined,
  deleteFrameType: () => undefined,
  assignFrameCard: () => undefined,
  swapFrameCards: () => undefined,
  unassignFrameCard: () => undefined,
  deleteFrame: () => undefined,
  addView: () => 'view-test',
  updateView: () => undefined,
  deleteView: () => undefined,
  addViewPlacement: () => 'view-placement-test',
  updateViewPlacement: () => undefined,
  removeViewPlacement: () => undefined,
  addViewLine: () => 'view-line-test',
  updateViewLine: () => undefined,
  removeViewLine: () => undefined,
  addViewAnnotation: () => 'view-annotation-test',
  updateViewAnnotation: () => undefined,
  removeViewAnnotation: () => undefined,
  replaceViewCanvas: () => undefined,
};

import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import { loadInitialProjectState } from './projectInitialState';
import { projectReducer } from './projectReducer';
import type { ProjectContextValue } from './projectContextTypes';
import { useProjectAutosave } from './useProjectAutosave';
import { useProjectCommands } from './useProjectCommands';
import { downloadRawProjectJson } from './projectExport';

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(projectReducer, undefined, loadInitialProjectState);
  const commands = useProjectCommands(state.project, dispatch);

  useProjectAutosave(state.project, dispatch, state.persistenceBlocked);

  const value = useMemo<ProjectContextValue>(
    () => ({
      ...state,
      persistenceState: state.persistenceState ?? 'unsaved',
      ...commands,
      downloadStoredProjectRecovery: () => {
        if (state.storageRecovery?.raw !== null && state.storageRecovery?.raw !== undefined) {
          downloadRawProjectJson(state.storageRecovery.raw, 'recovered-project.studiowire.json');
        }
      },
      resumeAutosave: () => dispatch({ type: 'RESUME_AUTOSAVE' }),
    }),
    [state, commands],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error('useProject must be used inside ProjectProvider');
  }

  return context;
}

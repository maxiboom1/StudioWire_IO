import { useCallback, useRef } from 'react';
import { deviceEditImpact } from '../../domain/deviceEditImpact';
import { editTerminalBlockInProject } from '../../domain/terminalBlockOperations';
import type { Device, ProjectRoot } from '../../domain/types';
import type { TerminalBlockEditInput } from '../../state/projectTypes';
import { useConfirmation } from '../common/ConfirmationDialog';
import { toTerminalBlockEditInput, type TerminalBlockFormValue } from './terminalBlockForm';

export function useConfirmTerminalEdit(
  project: ProjectRoot,
  device: Device,
  edit: (input: TerminalBlockEditInput) => void,
  form: TerminalBlockFormValue,
) {
  const confirm = useConfirmation();
  const latest = useRef(project);
  latest.current = project;
  return useCallback(async () => {
    const input = { ...toTerminalBlockEditInput(device.id, form), expectedProject: project };
    const result = editTerminalBlockInProject(project, input, device.updatedAt);
    if (!result.ok) return false;
    const { confirmation } = deviceEditImpact(project, result.project);
    if (confirmation && !(await confirm(confirmation))) return false;
    if (latest.current !== project) return false;
    edit(input);
    return true;
  }, [project, device, edit, form, confirm]);
}

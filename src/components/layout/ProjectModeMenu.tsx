import { ChevronDown, DraftingCompass, LockKeyhole, Wrench } from 'lucide-react';
import type { ModeOperation } from '../../domain/projectModes';
import { useProject } from '../../state/ProjectContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import './projectModes.css';

const icons = { planning: DraftingCompass, production: LockKeyhole, upgrade: Wrench };
export const modeLabels = { planning: 'Planning', production: 'Production', upgrade: 'Upgrade' };
export const modeActions: Record<ModeOperation, string> = {
  startProduction: 'Start Production',
  startUpgrade: 'Start Upgrade',
  resetPlanning: 'Reset to Planning',
  completeUpgrade: 'Complete Upgrade',
  discardUpgrade: 'Discard Upgrade',
};

interface ProjectModeActions {
  onOperation: (operation: ModeOperation) => void;
  onReport: () => void;
}

export function ProjectModeMenuItems({ onOperation, onReport }: ProjectModeActions) {
  const { project } = useProject();
  const mode = project.project.mode;
  function action(operation: ModeOperation) {
    return (
      <DropdownMenuItem onSelect={() => onOperation(operation)}>{modeActions[operation]}</DropdownMenuItem>
    );
  }
  return (
    <>
      <DropdownMenuLabel>Project mode · {modeLabels[mode]}</DropdownMenuLabel>
      {mode === 'planning' && action('startProduction')}
      {mode === 'production' && (
        <>
          {action('startUpgrade')}
          {project.lastUpgradeReport && (
            <DropdownMenuItem onSelect={onReport}>Last Upgrade Report</DropdownMenuItem>
          )}
          {action('resetPlanning')}
        </>
      )}
      {mode === 'upgrade' && (
        <>
          <DropdownMenuItem onSelect={onReport}>Upgrade Changes</DropdownMenuItem>
          {action('completeUpgrade')}
          {action('discardUpgrade')}
        </>
      )}
    </>
  );
}

export function ProjectModeMenu(props: ProjectModeActions) {
  const { project } = useProject();
  const mode = project.project.mode;
  const Icon = icons[mode];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Project mode: ${modeLabels[mode]}`}
          className="project-mode-badge"
          data-mode={mode}
          data-ui="project-mode"
          type="button"
        >
          <Icon size={13} aria-hidden="true" /> {modeLabels[mode]}{' '}
          <ChevronDown size={12} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <ProjectModeMenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

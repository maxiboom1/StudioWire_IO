import { useState } from 'react';
import { Download } from 'lucide-react';
import { transitionError, type ModeOperation } from '../../domain/projectModes';
import { restoreProduction } from '../../domain/upgradeBaseline';
import { compareUpgrade } from '../../domain/upgradeReport';
import type { ProjectRoot } from '../../domain/types';
import { useProject } from '../../state/ProjectContext';
import { ModalFrame } from '../common/ModalFrame';
import { StandardModalFooter } from '../common/StandardModalFooter';
import { Button } from '../ui/button';
import { modeActions } from './ProjectModeMenu';
import { ChangeSummary } from './UpgradeChangesWorkspace';

const descriptions: Record<ModeOperation, string> = {
  startProduction:
    'Freeze current cable numbers. You can add equipment, interfaces and connections on free ports. Start an Upgrade to change existing hardware or wiring.',
  startUpgrade:
    'Compare hardware and wiring changes against the current Production project. Existing numbers remain protected. New allocations and retirements persist when you complete the Upgrade.',
  completeUpgrade:
    'Review the changes before making this the new Production project. The completed report will replace the previous report. You will no longer be able to discard these changes.',
  discardUpgrade:
    'Restore the original Production project. All Upgrade edits, including settings and Views, will be lost. New numbers will become available again. This cannot undo physical work.',
  resetPlanning:
    'Release retired cable numbers, clear the last Upgrade report and recalculate all current numbers. Explicitly reserved gaps remain protected. Existing cable labels may no longer match the installation.',
};
const acknowledgement: Partial<Record<ModeOperation, string>> = {
  discardUpgrade:
    'I understand that all Upgrade edits will be lost and any physical work must be checked separately.',
  resetPlanning: 'I understand that current cable numbers may change and retired numbers may be reused.',
};
function preview(project: ProjectRoot, operation: ModeOperation) {
  const error = transitionError(project, operation);
  const baseline =
    operation === 'completeUpgrade' || operation === 'discardUpgrade' ? restoreProduction(project) : null;
  return { project, error, changes: baseline ? compareUpgrade(baseline, project) : null };
}

export function ProjectModeDialog({ operation, onClose }: { operation: ModeOperation; onClose: () => void }) {
  const { project, changeMode, exportProjectJson } = useProject();
  const [review] = useState(() => preview(project, operation));
  const [accepted, setAccepted] = useState(false);
  const warning = acknowledgement[operation];
  const error =
    project !== review.project ? 'The project changed. Close this dialog and review it again.' : review.error;
  const label = modeActions[operation];

  return (
    <ModalFrame
      className="recovery-modal-frame project-mode-dialog"
      title={label}
      description={descriptions[operation]}
      onClose={onClose}
    >
      <div className="standard-modal-content grid gap-4">
        {review.changes ? (
          <ChangeSummary rows={review.changes} />
        ) : (
          <div className="mode-counts">
            <strong>{project.devices.length} devices</strong>
            <span>{project.ports.length} ports</span>
            <span>{project.cables.filter((c) => c.status === 'connected').length} connections</span>
            <span>{project.cables.length} cable records</span>
          </div>
        )}
        {error ? (
          <p className="mode-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="m-0 text-sm text-studio-muted">
            {operation === 'discardUpgrade'
              ? 'Production baseline verified.'
              : 'Validation passed with no errors.'}
          </p>
        )}
        {warning && (
          <label className="recovery-acknowledgement">
            <input
              type="checkbox"
              data-ui="mode-acknowledgement"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span>{warning}</span>
          </label>
        )}
        <Button className="justify-self-start" type="button" variant="outline" onClick={exportProjectJson}>
          <Download className="h-4 w-4" aria-hidden="true" /> Download JSON backup
        </Button>
      </div>
      <StandardModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant={warning ? 'destructive' : 'default'}
          disabled={Boolean(error || (warning && !accepted))}
          onClick={() => {
            changeMode(operation, review.project);
            onClose();
          }}
        >
          {label}
        </Button>
      </StandardModalFooter>
    </ModalFrame>
  );
}

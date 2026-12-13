import { useState } from 'react';
import { useProject } from '../../state/ProjectContext';
import { ModalFrame } from '../common/ModalFrame';
import { StandardModalFooter } from '../common/StandardModalFooter';
import { Button } from '../ui/button';

export function StoredProjectRecovery() {
  const { persistenceBlocked, storageRecovery, downloadStoredProjectRecovery, resumeAutosave } = useProject();
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  if (!persistenceBlocked || !storageRecovery) return null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="app-recovery-trigger"
        onClick={() => {
          setConfirmed(false);
          setOpen(true);
        }}
      >
        Autosave paused · Recovery
      </Button>
      {open ? (
        <ModalFrame
          className="recovery-modal-frame"
          title="Stored project recovery"
          description="The stored project could not be opened. Autosave is paused so the original record remains untouched."
          onClose={() => setOpen(false)}
        >
          <div className="standard-modal-content recovery-modal-content">
            <p className="recovery-error-message">{storageRecovery.message}</p>
            {storageRecovery.raw === null ? (
              <p>
                The stored contents could not be read. Restore storage access and reload to try again, or
                explicitly replace the stored record.
              </p>
            ) : (
              <Button type="button" variant="outline" onClick={downloadStoredProjectRecovery}>
                Download original stored project
              </Button>
            )}
            <p>
              New Project, Load Sample and Import change the working project while autosave stays paused.
              Export JSON remains available.
            </p>
            <label className="recovery-acknowledgement">
              <input
                data-ui="recovery-checkbox"
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>
                I understand that resuming autosave replaces the stored record with the current working
                project.
              </span>
            </label>
          </div>
          <StandardModalFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Keep autosave paused
            </Button>
            <Button
              type="button"
              disabled={!confirmed}
              onClick={() => {
                resumeAutosave();
                setOpen(false);
              }}
            >
              Replace stored project and resume
            </Button>
          </StandardModalFooter>
        </ModalFrame>
      ) : null}
    </>
  );
}

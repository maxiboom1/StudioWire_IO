import type { Rack } from '../../domain/types';
import { useProject } from '../../state/ProjectContext';
import { CanvasViewport } from '../common/CanvasViewport';
import { useConfirmation } from '../common/ConfirmationDialog';
import { useStartUpgrade } from '../layout/useStartUpgrade';
import { Button } from '../ui/button';
import { RackElevationCanvas } from './RackElevationCanvas';
import { RackViewSelector } from './RackViewSelector';
import { buildRackCanvasModel } from './rackCanvasModel';
import { useRackViewController } from './useRackViewController';

export function RackWorkspace({ rack }: { rack: Rack }) {
  const { project, moveMountedDevice } = useProject();
  const production = project.project.mode === 'production';
  const startUpgrade = useStartUpgrade();
  const confirm = useConfirmation();
  const rackView = useRackViewController({
    confirmRackMove: confirm,
    project,
    selectedRack: rack,
    moveMountedDevice,
  });

  return (
    <section className="workspace rack-workspace" aria-label="Rack canvas">
      {rackView.viewedRacks.length === 0 ? null : (
        <CanvasViewport
          ariaLabel="Rack canvas zoom and pan viewport"
          className="rack-canvas-viewport"
          toolbarContent={
            <div className="flex items-center gap-2">
              <RackViewSelector
                addableRacks={rackView.addableRacks}
                hasReachedRackLimit={rackView.hasReachedRackLimit}
                locations={project.locations}
                onAddRack={rackView.addRackToView}
              />
              {production && startUpgrade ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title="Start Upgrade to move installed equipment"
                  onClick={startUpgrade}
                >
                  Start Upgrade
                </Button>
              ) : null}
            </div>
          }
        >
          <div className="rack-canvas-grid" aria-label="Viewed rack elevations">
            {rackView.viewedRacks.map((viewedRack) => {
              const rackDevices = project.devices.filter((device) => device.rackId === viewedRack.id);
              const canvasModel = buildRackCanvasModel(
                viewedRack,
                rackDevices,
                rackView.getRackDiagnostics(viewedRack.id),
              );

              return (
                <div className="rack-canvas-panel" key={viewedRack.id}>
                  <RackElevationCanvas
                    canRemove={rackView.viewedRacks.length > 1}
                    dropPreview={rackView.dropPreview?.rackId === viewedRack.id ? rackView.dropPreview : null}
                    draggingDeviceId={rackView.draggingDeviceId}
                    model={canvasModel}
                    rack={viewedRack}
                    onDeviceDragEnd={rackView.handleDeviceDragEnd}
                    onDeviceDragStart={production ? undefined : rackView.handleDeviceDragStart}
                    onRackDragOver={(event) =>
                      rackView.handleRackDragOver(event, viewedRack, canvasModel.displayRus)
                    }
                    onRackDrop={(event) =>
                      void rackView.handleRackDrop(event, viewedRack, canvasModel.displayRus)
                    }
                    onRemove={() => rackView.removeRackFromView(viewedRack.id)}
                  />
                </div>
              );
            })}
          </div>
        </CanvasViewport>
      )}
    </section>
  );
}

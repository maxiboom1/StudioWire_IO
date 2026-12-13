import { useState } from 'react';
import { useProject } from '../../state/ProjectContext';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export function FrameTypesPanel() {
  const { project, addFrameType, updateFrameType, deleteFrameType } = useProject();
  const [name, setName] = useState('');
  const error =
    !name.trim() ||
    project.settings.frameTypes.some((type) => type.name.trim().toLowerCase() === name.trim().toLowerCase());
  return (
    <section className="settings-section settings-tab-panel">
      <div className="section-heading">
        <h2>Frame Types</h2>
        <span>{project.settings.frameTypes.length}</span>
      </div>
      <p>Cards can be installed only in frames with the same type. Generic is a separate type.</p>
      <div className="grid gap-3">
        {project.settings.frameTypes.map((type) => {
          const inUse = project.devices.some((device) => device.frameTypeId === type.id);
          return (
            <div key={type.id} className="flex items-center gap-3">
              <Input
                disabled={project.project.mode === 'production'}
                aria-label={`${type.name} frame type name`}
                defaultValue={type.name}
                onBlur={(event) => {
                  const requestedName = event.target.value.trim();
                  const invalid =
                    !requestedName ||
                    project.settings.frameTypes.some(
                      (other) =>
                        other.id !== type.id &&
                        other.name.trim().toLowerCase() === requestedName.toLowerCase(),
                    );
                  if (invalid) event.target.value = type.name;
                  else {
                    event.target.value = requestedName;
                    if (requestedName !== type.name) updateFrameType(type.id, requestedName);
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={inUse || project.project.mode === 'production'}
                title={inUse ? 'Frame type is in use' : 'Delete frame type'}
                onClick={() => deleteFrameType(type.id)}
              >
                Delete
              </Button>
            </div>
          );
        })}
      </div>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!error) {
            addFrameType(name.trim());
            setName('');
          }
        }}
      >
        <Input
          aria-label="New frame type name"
          placeholder="New frame type"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" disabled={error}>
          Add Frame Type
        </Button>
      </form>
    </section>
  );
}

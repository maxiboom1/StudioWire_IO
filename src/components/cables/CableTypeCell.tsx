import { canAssignCableType } from '../../domain/modePolicy';
import { useProject } from '../../state/ProjectContext';
import type { Cable } from '../../domain/types';

export function CableTypeCell({ cable }: { cable: Cable }) {
  const { project, assignCableType } = useProject();
  const disabled = !canAssignCableType(project, cable);
  const types = project.settings.cableTypes.filter((item) => item.categoryId === cable.categoryId);
  return (
    <select
      aria-label={`Cable type for ${cable.number}`}
      value={cable.cableTypeId}
      disabled={disabled}
      title={
        disabled && project.project.mode === 'production' && cable.status !== 'retired'
          ? 'Start Upgrade to change an existing cable type.'
          : undefined
      }
      onChange={(event) => assignCableType(cable.id, event.target.value)}
    >
      {!types.some((item) => item.id === cable.cableTypeId) ? (
        <option value={cable.cableTypeId}>Missing cable type</option>
      ) : null}
      {types.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}

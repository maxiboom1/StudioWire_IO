import { canAssignCableType, PRODUCTION_LOCK } from './modePolicy';
import { isConnectorAssignedToCategory } from './connectorCompatibility';
import type { CableType, ProjectRoot } from './types';

export function generalCableTypeId(categoryId: string): string {
  return `cable-type-general-${categoryId}`;
}

export function createGeneralCableType(categoryId: string): CableType {
  return { id: generalCableTypeId(categoryId), categoryId, name: 'General', isGeneral: true };
}

export function getGeneralCableTypeId(project: ProjectRoot, categoryId: string): string {
  const error = getGeneralCableTypeError(project, categoryId);
  if (error) throw new Error(error);
  const general = project.settings.cableTypes.find(
    (type) => type.categoryId === categoryId && type.isGeneral,
  );
  return general!.id;
}

export function getGeneralCableTypeError(project: ProjectRoot, categoryId: string): string | null {
  const count = project.settings.cableTypes.filter(
    (type) => type.categoryId === categoryId && type.isGeneral,
  ).length;
  return count === 1
    ? null
    : `Category ${categoryId} requires exactly one General cable type (found ${count}).`;
}

export function assignCableType(
  project: ProjectRoot,
  cableId: string,
  cableTypeId: string,
): { ok: true; project: ProjectRoot } | { ok: false; error: string } {
  const cable = project.cables.find((item) => item.id === cableId);
  const type = project.settings.cableTypes.find((item) => item.id === cableTypeId);
  if (!cable || cable.status === 'retired') return { ok: false, error: 'Select a current cable.' };
  if (!canAssignCableType(project, cable))
    return {
      ok: false,
      error: project.project.mode === 'production' ? PRODUCTION_LOCK : 'Select a current cable.',
    };
  if (!type || type.categoryId !== cable.categoryId)
    return { ok: false, error: 'Cable type must belong to the cable category.' };
  for (const endpoint of [cable.sideAEndpoint, cable.sideBEndpoint]) {
    if (endpoint.type !== 'device_port' && endpoint.type !== 'tb_port') continue;
    const port = project.ports.find((item) => item.id === endpoint.id);
    if (
      !port ||
      port.categoryId !== cable.categoryId ||
      !isConnectorAssignedToCategory(project.settings, port.categoryId, port.connectorTypeId)
    ) {
      return { ok: false, error: 'Cable endpoints and connectors must belong to its category.' };
    }
  }
  return {
    ok: true,
    project: {
      ...project,
      cables: project.cables.map((item) => {
        if (item.id !== cableId) return item;
        const next = { ...item, cableTypeId };
        delete next.initialSpecification;
        return next;
      }),
    },
  };
}

export function changeCableTypeCatalog(
  project: ProjectRoot,
  input:
    | { operation: 'add'; type: CableType }
    | { operation: 'rename'; id: string; name: string }
    | { operation: 'delete'; id: string },
): { ok: true; project: ProjectRoot } | { ok: false; error: string } {
  const current =
    input.operation === 'add' ? null : project.settings.cableTypes.find((item) => item.id === input.id);
  if (input.operation !== 'add' && !current) return { ok: false, error: 'Cable type no longer exists.' };
  if (current?.isGeneral) return { ok: false, error: 'General is protected.' };
  if (input.operation === 'delete') {
    if (project.cables.some((item) => item.cableTypeId === input.id))
      return { ok: false, error: 'Cable type is referenced by a cable.' };
    return {
      ok: true,
      project: {
        ...project,
        settings: {
          ...project.settings,
          cableTypes: project.settings.cableTypes.filter((item) => item.id !== input.id),
        },
      },
    };
  }
  const name = (input.operation === 'add' ? input.type.name : input.name).trim();
  const categoryId = input.operation === 'add' ? input.type.categoryId : current!.categoryId;
  if (!name || name.toLowerCase() === 'general')
    return { ok: false, error: 'Enter a unique cable type name other than General.' };
  if (!project.settings.categories.some((item) => item.id === categoryId))
    return { ok: false, error: 'Select a valid category.' };
  if (
    project.settings.cableTypes.some(
      (item) =>
        item.categoryId === categoryId &&
        item.id !== current?.id &&
        item.name.trim().toLowerCase() === name.toLowerCase(),
    )
  )
    return { ok: false, error: 'Cable type name is already used in this category.' };
  const types =
    input.operation === 'add'
      ? [...project.settings.cableTypes, { ...input.type, name, isGeneral: false }]
      : project.settings.cableTypes.map((item) => (item.id === current!.id ? { ...item, name } : item));
  return { ok: true, project: { ...project, settings: { ...project.settings, cableTypes: types } } };
}

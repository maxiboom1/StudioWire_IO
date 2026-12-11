import type {
  CategoryConnectorAssignment,
  ConnectorCompatibilityGroup,
  ConnectorType,
  Port,
  ProjectRoot,
  Settings,
} from './types';

export interface ConnectorCompatibilityLookup {
  connectorTypesById: ReadonlyMap<string, ConnectorType>;
  categoryAssignmentsByKey: ReadonlyMap<string, CategoryConnectorAssignment>;
  groupsById: ReadonlyMap<string, ConnectorCompatibilityGroup>;
  groupMembersByGroupId: ReadonlyMap<string, ReadonlySet<string>>;
}

export function createConnectorCompatibilityLookup(settings: Settings): ConnectorCompatibilityLookup {
  const groupMembersByGroupId = new Map<string, Set<string>>();

  for (const member of settings.connectorCompatibilityGroupMembers) {
    const connectorIds = groupMembersByGroupId.get(member.groupId) ?? new Set<string>();
    connectorIds.add(member.connectorTypeId);
    groupMembersByGroupId.set(member.groupId, connectorIds);
  }

  return {
    connectorTypesById: new Map(
      settings.connectorTypes.map((connectorType) => [connectorType.id, connectorType]),
    ),
    categoryAssignmentsByKey: new Map(
      settings.categoryConnectorAssignments.map((assignment) => [
        createCategoryAssignmentKey(assignment.categoryId, assignment.connectorTypeId),
        assignment,
      ]),
    ),
    groupsById: new Map(settings.connectorCompatibilityGroups.map((group) => [group.id, group])),
    groupMembersByGroupId,
  };
}

export function getConnectorsForCategory(settings: Settings, categoryId: string): ConnectorType[] {
  const connectorTypesById = new Map(
    settings.connectorTypes.map((connectorType) => [connectorType.id, connectorType]),
  );

  return settings.categoryConnectorAssignments
    .filter((assignment) => assignment.categoryId === categoryId)
    .map((assignment) => connectorTypesById.get(assignment.connectorTypeId) ?? null)
    .filter((connectorType): connectorType is ConnectorType => connectorType !== null)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function getConnectorGroupsForCategory(
  settings: Settings,
  categoryId: string,
): ConnectorCompatibilityGroup[] {
  return settings.connectorCompatibilityGroups.filter((group) => group.categoryId === categoryId);
}

export function getDefaultConnectorForCategory(settings: Settings, categoryId: string): ConnectorType | null {
  return getConnectorsForCategory(settings, categoryId)[0] ?? null;
}

export function isConnectorAssignedToCategory(
  settings: Settings,
  categoryId: string,
  connectorTypeId: string,
): boolean {
  return settings.categoryConnectorAssignments.some(
    (assignment) => assignment.categoryId === categoryId && assignment.connectorTypeId === connectorTypeId,
  );
}

export function arePortConnectorsCompatible(
  project: ProjectRoot,
  left: Port,
  right: Port,
  lookup = createConnectorCompatibilityLookup(project.settings),
): { ok: true } | { ok: false; reason: string } {
  if (left.categoryId !== right.categoryId) {
    return { ok: false, reason: 'Category does not match.' };
  }

  const leftConnector = lookup.connectorTypesById.get(left.connectorTypeId);
  const rightConnector = lookup.connectorTypesById.get(right.connectorTypeId);

  if (!leftConnector || !rightConnector) {
    return { ok: false, reason: 'Connector type is missing.' };
  }

  if (
    !lookup.categoryAssignmentsByKey.has(createCategoryAssignmentKey(left.categoryId, left.connectorTypeId))
  ) {
    return { ok: false, reason: 'Origin connector is not assigned to the port category.' };
  }

  if (
    !lookup.categoryAssignmentsByKey.has(createCategoryAssignmentKey(right.categoryId, right.connectorTypeId))
  ) {
    return { ok: false, reason: 'Target connector is not assigned to the port category.' };
  }

  if (left.connectorTypeId === right.connectorTypeId) {
    return { ok: true };
  }

  // These endpoints are independently routed channels of a shared physical connector.
  // Pin mating is intentionally outside the engineering model.
  if (leftConnector.mode === 'multi' || rightConnector.mode === 'multi') {
    return { ok: true };
  }

  for (const group of lookup.groupsById.values()) {
    if (group.categoryId !== left.categoryId) {
      continue;
    }

    const members = lookup.groupMembersByGroupId.get(group.id);

    if (members?.has(left.connectorTypeId) && members.has(right.connectorTypeId)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: 'Connector compatibility group does not include both connector types.' };
}

export function createCategoryAssignmentKey(categoryId: string, connectorTypeId: string): string {
  return `${categoryId}:${connectorTypeId}`;
}

import type { ProjectRoot, ValidationIssue } from '../types';
import type { ValidationIssueBuilder } from './shared';

export function validateCableTypes(project: ProjectRoot, issue: ValidationIssueBuilder): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const categories = new Set(project.settings.categories.map((item) => item.id));
  const types = new Map(project.settings.cableTypes.map((item) => [item.id, item]));
  const names = new Set<string>();
  for (const type of project.settings.cableTypes) {
    const name = type.name.trim().toLowerCase();
    const key = `${type.categoryId}:${name}`;
    if (!categories.has(type.categoryId))
      issues.push(
        issue(
          'error',
          'cable-type-category-missing',
          'Cable type references a missing category.',
          'cableType',
          type.id,
        ),
      );
    if (!name || names.has(key))
      issues.push(
        issue(
          'error',
          'cable-type-name-invalid',
          'Cable type names must be nonempty and unique within their category.',
          'cableType',
          type.id,
        ),
      );
    if ((name === 'general') !== type.isGeneral)
      issues.push(
        issue(
          'error',
          'cable-type-general-invalid',
          'General must be the protected category default.',
          'cableType',
          type.id,
        ),
      );
    names.add(key);
  }
  for (const categoryId of categories) {
    if (
      project.settings.cableTypes.filter((item) => item.categoryId === categoryId && item.isGeneral)
        .length !== 1
    ) {
      issues.push(
        issue(
          'error',
          'category-general-cable-type-required',
          'Each category requires exactly one General cable type.',
          'category',
          categoryId,
        ),
      );
    }
  }
  const ports = new Map(project.ports.map((item) => [item.id, item]));
  for (const cable of project.cables) {
    if (!categories.has(cable.categoryId))
      issues.push(
        issue('error', 'cable-category-missing', 'Cable references a missing category.', 'cable', cable.id),
      );
    const type = types.get(cable.cableTypeId);
    if (!type || type.categoryId !== cable.categoryId)
      issues.push(
        issue(
          'error',
          'cable-type-category-mismatch',
          'Cable type must resolve within the cable category.',
          'cable',
          cable.id,
        ),
      );
    for (const endpoint of [cable.sideAEndpoint, cable.sideBEndpoint]) {
      if (endpoint.type !== 'device_port' && endpoint.type !== 'tb_port') continue;
      const port = ports.get(endpoint.id ?? '');
      if (port && port.categoryId !== cable.categoryId)
        issues.push(
          issue(
            'error',
            'cable-endpoint-category-mismatch',
            'Cable category must match each endpoint channel.',
            'cable',
            cable.id,
          ),
        );
    }
  }
  return issues;
}

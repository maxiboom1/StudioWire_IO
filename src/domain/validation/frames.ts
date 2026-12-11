import { getFrameDeviceError } from '../frameOperations';
import type { ProjectRoot, ValidationIssue } from '../types';
import type { ValidationIssueBuilder } from './shared';

export function validateFrames(project: ProjectRoot, issue: ValidationIssueBuilder): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const names = new Set<string>();
  for (const type of project.settings.frameTypes) {
    const name = type.name.trim().toLowerCase();
    if (!name || names.has(name)) {
      issues.push(
        issue(
          'error',
          'frame-type-name-invalid',
          'Frame type names must be nonempty and unique.',
          'frameType',
          type.id,
        ),
      );
    }
    names.add(name);
  }
  for (const device of project.devices) {
    const error = getFrameDeviceError(project, device);
    if (error) issues.push(issue('error', 'frame-configuration-invalid', error, 'device', device.id));
  }
  return issues;
}

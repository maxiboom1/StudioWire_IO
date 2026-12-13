import { closeInitialAssignments } from './modePolicy';
import { resetPlanningNumbers } from './numberingPolicy';
import type { ProjectMode, ProjectRoot, ValidationIssue } from './types';
import { beginUpgrade, restoreProduction } from './upgradeBaseline';
import { compareUpgrade } from './upgradeReport';
import { createIssueBuilder } from './validation/shared';
import { validateProject } from './validators';

export { trackUpgradeEdit, type UpgradeBaseline } from './upgradeBaseline';
export type { UpgradeReport } from './upgradeReport';

const operationModes = {
  startProduction: 'planning',
  startUpgrade: 'production',
  resetPlanning: 'production',
  completeUpgrade: 'upgrade',
  discardUpgrade: 'upgrade',
} as const satisfies Record<string, ProjectMode>;
export type ModeOperation = keyof typeof operationModes;

function protectedNumberError(original: ProjectRoot, project: ProjectRoot) {
  const cables = new Map(project.cables.map((cable) => [cable.id, cable]));
  for (const cable of original.cables) {
    const current = cables.get(cable.id);
    if (current?.number !== cable.number || (cable.status === 'retired' && current.status !== 'retired')) {
      return `Production cable ${cable.number} was removed, renumbered or reactivated.`;
    }
  }
  const gaps = new Set(
    project.numberingLedgers.flatMap((ledger) =>
      ledger.ranges
        .filter((range) => range.status === 'reserved_gap')
        .map((range) => `${ledger.prefix}:${range.from}:${range.to}`),
    ),
  );
  for (const ledger of original.numberingLedgers) {
    if (
      ledger.ranges.some(
        (range) => range.status === 'reserved_gap' && !gaps.has(`${ledger.prefix}:${range.from}:${range.to}`),
      )
    )
      return 'A Production numbering gap was released.';
  }
}

export function validateUpgrade(project: ProjectRoot): ValidationIssue[] {
  const issue = createIssueBuilder();
  const error = (code: string, message: string) =>
    issue('error', code, message, 'project', project.project.id);
  const errors: ValidationIssue[] = [];
  const report = project.lastUpgradeReport;
  if (report) {
    const keys = new Set(report.changes.map((row) => `${row.objectType}:${row.objectId}`));
    if (
      project.project.mode === 'planning' ||
      Date.parse(report.completedAt) < Date.parse(report.startedAt) ||
      keys.size !== report.changes.length ||
      report.changes.some(
        (row) => (row.objectType === 'cable') !== Boolean(row.cableNumber) || (!row.before && !row.after),
      )
    ) {
      errors.push(
        error('upgrade-report-invalid', 'The completed report has invalid dates, changes or project mode.'),
      );
    }
  }
  const baselineError = (message: string) => error('upgrade-baseline-invalid', message);
  if (project.project.mode !== 'upgrade') {
    if (project.upgrade) errors.push(baselineError('Only an Upgrade may contain a Production baseline.'));
    return errors;
  }
  const original = restoreProduction(project);
  if (!original)
    return [...errors, baselineError('The Production baseline cannot be reconstructed for this project.')];
  // Validate the independent Production identity namespace, without carrying nested Upgrade state.
  const originalError = validateProject(original).find((item) => item.severity === 'error');
  const problem = originalError
    ? `Invalid Production baseline. ${originalError.message}`
    : protectedNumberError(original, project);
  if (problem) errors.push(baselineError(problem));
  return errors;
}

export function transitionError(project: ProjectRoot, operation: ModeOperation) {
  if (project.project.mode !== operationModes[operation])
    return 'This operation is unavailable in the current project mode.';
  const issues = operation === 'discardUpgrade' ? validateUpgrade(project) : validateProject(project);
  const firstError = issues.find((issue) => issue.severity === 'error');
  if (firstError) return firstError.message;
  return null;
}

type TransitionResult = { ok: true; project: ProjectRoot } | { ok: false; error: string };

export function changeProjectMode(
  project: ProjectRoot,
  operation: ModeOperation,
  timestamp: string,
): TransitionResult {
  const error = transitionError(project, operation);
  if (error) return { ok: false, error };
  if (operation === 'discardUpgrade') {
    const original = restoreProduction(project);
    return original
      ? { ok: true, project: original }
      : { ok: false, error: 'Production cannot be restored.' };
  }
  const mode =
    operation === 'startUpgrade' ? 'upgrade' : operation === 'resetPlanning' ? 'planning' : 'production';
  const next: ProjectRoot = {
    ...project,
    project: { ...project.project, mode },
    upgrade: null,
    validationIssues: [],
  };
  if (operation === 'startUpgrade') {
    next.upgrade = beginUpgrade(project, timestamp);
    return { ok: true, project: next };
  }
  if (operation === 'completeUpgrade') {
    const original = restoreProduction(project);
    if (!original || !project.upgrade) return { ok: false, error: 'Production cannot be restored.' };
    if (Date.parse(timestamp) < Date.parse(project.upgrade.startedAt))
      return { ok: false, error: 'Completion must follow the start of the Upgrade.' };
    next.lastUpgradeReport = {
      startedAt: project.upgrade.startedAt,
      completedAt: timestamp,
      changes: compareUpgrade(original, project),
    };
  }
  if (operation === 'resetPlanning') {
    next.lastUpgradeReport = null;
    return { ok: true, project: closeInitialAssignments(resetPlanningNumbers(next)) };
  }
  return { ok: true, project: closeInitialAssignments(next) };
}

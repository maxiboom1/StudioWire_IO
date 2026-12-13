import { formatGroupAllocations } from './allocationRuns';
import type { ConfirmationCopy } from './prompts';
import type { ProjectRoot } from './types';

export function deviceEditImpact(before: ProjectRoot, after: ProjectRoot) {
  const newCables = new Map(after.cables.map((cable) => [cable.id, cable]));
  const broken: string[] = [];
  const retired: string[] = [];
  for (const cable of before.cables) {
    const current = newCables.get(cable.id);
    if (cable.status === 'connected' && current?.status !== 'connected') broken.push(cable.number);
    if (cable.status !== 'retired' && current?.status === 'retired') retired.push(cable.number);
  }
  const lineDelta = before.views.reduce(
    (sum, view, i) => sum + view.lines.length - after.views[i].lines.length,
    0,
  );
  const rangeDelta = before.views.reduce(
    (sum, view, i) => sum + view.annotations.length - after.views[i].annotations.length,
    0,
  );
  const warnings = [
    ...(broken.length ? [list('Disconnect', broken)] : []),
    ...(retired.length ? [list('Permanently retire', retired)] : []),
    ...(lineDelta || rangeDelta ? [`Remove ${lineDelta} View line(s) and ${rangeDelta} I/O Range(s).`] : []),
  ];
  const confirmation: ConfirmationCopy | null = warnings.length
    ? {
        title: 'Apply I/O changes?',
        message: warnings.join('\n\n'),
        tone: 'danger',
        confirmLabel: 'Apply changes',
      }
    : null;
  const ranges = formatGroupAllocations(after);
  const allocations = allocationChanges(before, after, ranges);
  // Independent patch links follow numbered interfaces in Planning and have no group range.
  const owned = new Set(after.ports.map((port) => port.plannedCableId));
  for (const cable of before.cables) {
    const current = newCables.get(cable.id);
    if (current?.status === 'connected' && !owned.has(cable.id) && current.number !== cable.number) {
      allocations.push({
        name: current.labelTop + ' → ' + current.labelBottom,
        from: cable.number,
        to: current.number,
      });
    }
  }
  return { confirmation, allocations, ranges };
}

function list(action: string, numbers: string[]) {
  const limit = 6;
  return `${action} ${numbers.length} cable(s) · ${numbers.slice(0, limit).join(', ')}${numbers.length > limit ? ` and ${numbers.length - limit} more` : ''}`;
}

function allocationChanges(before: ProjectRoot, after: ProjectRoot, current: ReadonlyMap<string, string>) {
  const previous = formatGroupAllocations(before);
  const names = new Map([...before.devices, ...after.devices].map((d) => [d.id, d.name]));
  const groups = new Map([...before.portGroups, ...after.portGroups].map((group) => [group.id, group]));
  return [...groups.values()].flatMap((group) => {
    const from = previous.get(group.id) ?? '—';
    const to = current.get(group.id) ?? '—';
    return from === to ? [] : [{ name: `${names.get(group.deviceId)} · ${group.name}`, from, to }];
  });
}

export function explainDeletion(
  copy: ConfirmationCopy,
  before: ProjectRoot,
  result: { ok: true; project: ProjectRoot } | { ok: false; error: string },
): ConfirmationCopy {
  if (!result.ok) return copy;
  const { confirmation, allocations } = deviceEditImpact(before, result.project);
  const shifts = allocations.filter((item) => item.from !== '—' && item.to !== '—');
  return {
    ...copy,
    message: [
      copy.message,
      confirmation?.message,
      shifts.length ? `Change cable allocations on ${shifts.length} surviving interface(s).` : null,
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}

import { channelOrder } from '../allocationRuns';
import { getCablePortIds } from '../connectionLifecycle';
import type { Cable, ProjectRoot, ValidationIssue } from '../types';
import type { ValidationIssueBuilder } from './shared';

// Validate allocations independently from the reconstruction logic, including invisible standby slots.
export function validateCableOwnership(project: ProjectRoot, issue: ValidationIssueBuilder) {
  const issues: ValidationIssue[] = [];
  const allocations = project.numberingLedgers.flatMap((l) =>
    l.ranges.filter((r) => r.status === 'allocated'),
  );
  const rangeById = new Map(allocations.map((r) => [r.id, r]));
  const byCable = new Map(project.cables.map((c) => [c.id, c]));
  const linked = new Set<string>();
  const active = new Set(project.cables.filter((c) => c.status === 'connected').flatMap(getCablePortIds));
  const counts = new Map<string, number>();
  const count = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);
  const cableError = (c: Cable, detail: string) =>
    issues.push(
      issue('error', 'cable-allocation-invalid', 'Cable ' + c.number + ' ' + detail, 'cable', c.id),
    );
  for (const { group, ports } of channelOrder(project)) {
    if (!group.createPlannedCables) continue;
    const ranges = group.numberingRangeIds.map((id) => rangeById.get(id));
    let index = 0;
    let inconsistent = false;
    for (const range of ranges) {
      if (
        !range ||
        range.ownerType !== 'portGroup' ||
        range.ownerId !== group.id ||
        range.prefix !== group.cablePrefix
      ) {
        inconsistent = true;
        continue;
      }
      // Stop at the port count even for an imported range with enormous bounds.
      const length = range.to - range.from + 1;
      if (!Number.isSafeInteger(length) || length < 1 || length > ports.length - index) {
        inconsistent = true;
        break;
      }
      for (let offset = 0; offset < length; offset++) {
        const port = ports[index++];
        const cable = byCable.get(port.plannedCableId ?? '');
        if (
          !cable ||
          cable.index !== range.from + offset ||
          cable.prefix !== group.cablePrefix ||
          linked.has(cable.id)
        ) {
          inconsistent = true;
          continue;
        }
        linked.add(cable.id);
        count(range.id);
        if (cable.status === 'retired' || (cable.status === 'planned') === active.has(port.id))
          cableError(cable, 'has a status inconsistent with its port.');
      }
    }
    if (
      inconsistent ||
      index !== ports.length ||
      ranges[0]?.from !== group.firstCableNumber ||
      ranges[ranges.length - 1]?.to !== group.lastCableNumber
    )
      issues.push(
        issue(
          'error',
          'port-group-allocation-invalid',
          'The allocation runs must cover every channel of ' + group.name + ' in order.',
          'portGroup',
          group.id,
        ),
      );
  }
  const byOwner = new Map(allocations.filter((r) => r.ownerType !== 'portGroup').map((r) => [r.ownerId, r]));
  for (const cable of project.cables) {
    if (
      cable.status === 'retired' &&
      (project.project.mode === 'planning' ||
        cable.sideAEndpoint.type !== 'unknown' ||
        cable.sideBEndpoint.type !== 'unknown' ||
        cable.initialSpecification ||
        cable.replacement)
    )
      cableError(cable, 'is retired but still has live data.');
    if (cable.status === 'standby' && getCablePortIds(cable).length !== 1)
      cableError(cable, 'requires exactly one standby port.');
    if (linked.has(cable.id)) continue;
    const range = byOwner.get(cable.id);
    if (
      !range ||
      (cable.status !== 'retired' && cable.status !== 'connected') ||
      range.ownerType !== (cable.status === 'retired' ? 'retiredCable' : 'connection') ||
      range.from !== cable.index ||
      range.to !== cable.index ||
      range.prefix !== cable.prefix
    )
      cableError(cable, 'does not have a valid allocation owner.');
    else count(range.id);
  }
  for (const range of allocations)
    if (counts.get(range.id) !== range.to - range.from + 1)
      issues.push(
        issue(
          'error',
          'numbering-range-coverage-invalid',
          'An allocated range has missing or duplicate owners.',
          'numberingRange',
          range.id,
        ),
      );
  const seen = new Set<string>();
  for (const ledger of project.numberingLedgers) {
    let free = 1;
    for (const range of [...ledger.ranges].sort((a, b) => a.from - b.from)) {
      if (range.from > free) break;
      free = Math.max(free, range.to + 1);
    }
    if (
      seen.has(ledger.prefix) ||
      (ledger.nextSuggested !== free &&
        !ledger.ranges.some((r) => r.from <= ledger.nextSuggested && r.to >= ledger.nextSuggested))
    )
      issues.push(
        issue(
          'error',
          'ledger-availability-invalid',
          'Each prefix needs one ledger pointing at its earliest free number.',
          'numberingLedger',
          ledger.prefix,
        ),
      );
    seen.add(ledger.prefix);
  }
  return issues;
}

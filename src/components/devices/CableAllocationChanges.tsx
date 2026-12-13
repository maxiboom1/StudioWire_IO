import type { deviceEditImpact } from '../../domain/deviceEditImpact';

export function CableAllocationChanges({
  changes,
}: {
  changes?: ReturnType<typeof deviceEditImpact>['allocations'];
}) {
  if (!changes?.length) return null;
  return (
    <details open className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Cable allocation changes ({changes.length})</summary>
      <ul className="mt-2 grid gap-1">
        {changes.map(({ name, from, to }, index) => (
          <li key={index} className="flex flex-wrap justify-between gap-2">
            <span>{name}</span>
            <span className="tabular-nums">
              {from} → {to}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

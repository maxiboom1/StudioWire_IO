import { useMemo, useState } from 'react';
import { ArrowUpRight, FileCheck2, SlidersHorizontal } from 'lucide-react';
import { restoreProduction } from '../../domain/upgradeBaseline';
import { changeKinds, compareUpgrade, type UpgradeChange } from '../../domain/upgradeReport';
import { useProject } from '../../state/ProjectContext';
import { formatDate } from '../common/selection';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const types = { device: 'Equipment', portGroup: 'Interface', port: 'Port', cable: 'Cable' };

export function ChangeSummary({ rows }: { rows: UpgradeChange[] }) {
  const counts = changeKinds
    .map((kind) => ({ kind, count: rows.filter((row) => row.kind === kind).length }))
    .filter((item) => item.count);
  return (
    <div className="mode-counts" aria-label="Change summary">
      <strong>
        {rows.length} {rows.length === 1 ? 'change' : 'changes'}
      </strong>
      {counts.map(({ kind, count }) => (
        <span key={kind}>
          {count} {kind.toLowerCase()}
        </span>
      ))}
    </div>
  );
}

export function UpgradeChangesWorkspace({
  onDevice,
  onComplete,
}: {
  onDevice: (deviceId: string) => void;
  onComplete: () => void;
}) {
  const { project } = useProject();
  const [kind, setKind] = useState('');
  const [device, setDevice] = useState('');
  const [prefix, setPrefix] = useState('');
  const [number, setNumber] = useState('');
  const active = project.project.mode === 'upgrade';
  const report = project.lastUpgradeReport;
  const title = active ? 'Upgrade Changes' : 'Last Upgrade Report';
  const rows = useMemo(() => {
    if (!active) return report?.changes ?? [];
    const original = restoreProduction(project);
    return original ? compareUpgrade(original, project) : null;
  }, [project, active, report]);
  const deviceIds = useMemo(() => new Set(project.devices.map((item) => item.id)), [project.devices]);
  if (!rows)
    return (
      <section className="workspace" role="alert">
        The Production baseline could not be restored. Validate the project to review the error.
      </section>
    );
  const devices = [...new Set(rows.flatMap((row) => row.devices))].sort();
  const prefixes = [
    ...new Set(rows.flatMap((row) => (row.cableNumber ? [row.cableNumber.split('-')[0]] : []))),
  ].sort();
  const query = number.trim().toUpperCase();
  const matches = rows.filter(
    (row) =>
      (!kind || row.kind === kind) &&
      (!device || row.devices.includes(device)) &&
      (!prefix || row.cableNumber?.startsWith(prefix + '-')) &&
      (!query || row.cableNumber?.toUpperCase().includes(query)),
  );
  function resetFilters() {
    setKind('');
    setDevice('');
    setPrefix('');
    setNumber('');
  }
  return (
    <section className="workspace upgrade-report" aria-label={title}>
      <div className="upgrade-report-heading">
        <div>
          <p className="eyebrow">
            {active ? 'Compared with Production' : 'Completed Upgrade'} ·{' '}
            {formatDate(active ? (project.upgrade?.startedAt ?? '') : (report?.completedAt ?? ''))}
          </p>
          <h1>{title}</h1>
        </div>
        {active && (
          <Button type="button" onClick={onComplete}>
            <FileCheck2 size={16} /> Complete Upgrade
          </Button>
        )}
      </div>
      <p className="m-0 text-sm text-studio-muted">
        Net changes to equipment, I/O and cabling. Placement, settings and drawing edits are excluded.
      </p>
      <ChangeSummary rows={rows} />
      {rows.length > 0 && (
        <div className="upgrade-filters">
          <label>
            Change
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All changes</option>
              {changeKinds.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Device
            <select value={device} onChange={(e) => setDevice(e.target.value)}>
              <option value="">All devices</option>
              {devices.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Cable prefix
            <select value={prefix} onChange={(e) => setPrefix(e.target.value)}>
              <option value="">All prefixes</option>
              {prefixes.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Cable number
            <Input
              type="search"
              placeholder="e.g. V-021"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </label>
          <Button type="button" variant="outline" onClick={resetFilters}>
            <SlidersHorizontal size={14} /> Clear
          </Button>
        </div>
      )}
      {matches.length === 0 ? (
        <p className="upgrade-empty">
          {rows.length ? 'No matching changes.' : 'No hardware or wiring changes.'}
        </p>
      ) : (
        <div className="upgrade-list">
          <Table aria-label="Hardware and wiring changes">
            <TableHeader>
              <TableRow>
                <TableHead>Change</TableHead>
                <TableHead>Object</TableHead>
                <TableHead>Production</TableHead>
                <TableHead>Upgrade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {matches.map((row) => {
                const liveId =
                  row.kind === 'Removed' || row.kind === 'Retired'
                    ? null
                    : row.deviceIds.find((id) => deviceIds.has(id));
                return (
                  <TableRow key={row.objectType + '-' + row.objectId}>
                    <TableCell>
                      <span className="upgrade-kind" data-kind={row.kind}>
                        {row.kind}
                      </span>
                    </TableCell>
                    <TableCell>
                      <small>{types[row.objectType]}</small>
                      {liveId ? (
                        <button
                          type="button"
                          data-ui="upgrade-open"
                          className="upgrade-open"
                          onClick={() => onDevice(liveId)}
                        >
                          {row.label} <ArrowUpRight size={13} />
                        </button>
                      ) : (
                        <strong>{row.label}</strong>
                      )}
                    </TableCell>
                    <TableCell>{row.before || '—'}</TableCell>
                    <TableCell>{row.after || '—'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

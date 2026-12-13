import type { ProjectRoot } from './types';

const collections = [
  'locations',
  'subLocations',
  'racks',
  'views',
  'devices',
  'portGroups',
  'ports',
  'cables',
  'numberingLedgers',
] as const;
type Collection = (typeof collections)[number];
type RecordOf<K extends Collection> = ProjectRoot[K][number];
type StoredRecord = RecordOf<Collection>;

interface CollectionChanges<T> {
  originals: T[];
  added: string[];
  order: string[] | null;
}

export interface UpgradeBaseline {
  startedAt: string;
  checksum: string;
  project: ProjectRoot['project'];
  validationIssues: ProjectRoot['validationIssues'];
  changeLogLength: number;
  settings: ProjectRoot['settings'] | null;
  collections: { [K in Collection]?: CollectionChanges<RecordOf<K>> };
}

function key(record: StoredRecord) {
  return 'id' in record ? record.id : record.prefix;
}

function sameRecord(a: unknown, b: unknown) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

// Catch missing inverse records even when the reconstructed project would validate on its own.
// This is a corruption check, not authentication. Preserve array order and ignore JSON key order.
function productionChecksum(project: ProjectRoot) {
  const json = JSON.stringify(project, (_key, value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    hash = Math.imul(hash ^ json.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function beginUpgrade(project: ProjectRoot, startedAt: string): UpgradeBaseline {
  return {
    startedAt,
    checksum: productionChecksum(project),
    project: project.project,
    validationIssues: project.validationIssues,
    changeLogLength: project.changeLog.length,
    settings: null,
    collections: {},
  };
}

// A sparse inverse retains changed/removed records, never full copies of untouched collections.
function captureChanges<T extends StoredRecord>(original: T[], current: T[]): CollectionChanges<T> | null {
  const currentByKey = new Map(current.map((item) => [key(item), item]));
  const originalKeys = new Set(original.map(key));
  const originals = original.filter((item) => !sameRecord(item, currentByKey.get(key(item))));
  const added: string[] = [];
  let kept = 0;
  let reordered = false;
  for (const item of current) {
    const id = key(item);
    if (!originalKeys.has(id)) added.push(id);
    else {
      if (kept >= original.length || key(original[kept]) !== id) reordered = true;
      kept++;
    }
  }
  const order = reordered || kept !== original.length ? original.map(key) : null;
  return originals.length || added.length || order ? { originals, added, order } : null;
}

function restoreCollection<T extends StoredRecord>(current: T[], diff?: CollectionChanges<T>): T[] | null {
  if (!diff) return current;
  const added = new Set(diff.added);
  const items = new Map(current.map((item) => [key(item), item]));
  if (items.size !== current.length || added.size !== diff.added.length) return null;
  for (const id of added) {
    if (!items.delete(id)) return null;
  }
  const seen = new Set<string>();
  for (const item of diff.originals) {
    const id = key(item);
    if (seen.has(id) || added.has(id) || (!diff.order && !items.has(id))) return null;
    seen.add(id);
    items.set(id, item);
  }
  if (!diff.order) return [...items.values()];
  if (diff.order.length !== items.size || new Set(diff.order).size !== items.size) return null;
  const result: T[] = [];
  for (const id of diff.order) {
    const item = items.get(id);
    if (!item) return null;
    result.push(item);
  }
  return result;
}

export function trackUpgradeEdit(before: ProjectRoot, after: ProjectRoot): ProjectRoot {
  const baseline = before.upgrade;
  if (!baseline || before.project.mode !== 'upgrade' || after.project.mode !== 'upgrade' || before === after)
    return after;
  const changes = { ...baseline.collections };
  for (const field of collections) {
    if (before[field] === after[field]) continue;
    const original = restoreCollection<StoredRecord>(before[field], baseline.collections[field]);
    if (!original) return before;
    const diff = captureChanges<StoredRecord>(original, after[field]);
    if (diff) Object.assign(changes, { [field]: diff });
    else delete changes[field];
  }
  const settings = baseline.settings ?? before.settings;
  return {
    ...after,
    upgrade: {
      ...baseline,
      settings: sameRecord(settings, after.settings) ? null : settings,
      collections: changes,
    },
  };
}

export function restoreProduction(project: ProjectRoot): ProjectRoot | null {
  const baseline = project.upgrade;
  if (
    !baseline ||
    baseline.project.mode !== 'production' ||
    baseline.project.id !== project.project.id ||
    baseline.changeLogLength > project.changeLog.length
  )
    return null;
  const original: ProjectRoot = {
    ...project,
    project: baseline.project,
    settings: baseline.settings ?? project.settings,
    validationIssues: baseline.validationIssues,
    changeLog: project.changeLog.slice(0, baseline.changeLogLength),
    upgrade: null,
  };
  for (const field of collections) {
    const restored = restoreCollection<StoredRecord>(project[field], baseline.collections[field]);
    if (!restored) return null;
    Object.assign(original, { [field]: restored });
  }
  return productionChecksum(original) === baseline.checksum ? original : null;
}

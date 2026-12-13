import { useEffect, useState } from 'react';

export function toggleCollapsedKey(current: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(current);

  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }

  return next;
}

export function isTreeKeyOpen(collapsedKeys: ReadonlySet<string>, key: string): boolean {
  return !collapsedKeys.has(key);
}

export function useCollapsedTree(resetKey?: string) {
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(() => new Set());
  useEffect(() => setCollapsedKeys(new Set()), [resetKey]);

  function toggle(key: string) {
    setCollapsedKeys((current) => toggleCollapsedKey(current, key));
  }

  return {
    collapsedKeys,
    isOpen: (key: string) => isTreeKeyOpen(collapsedKeys, key),
    toggle,
  };
}

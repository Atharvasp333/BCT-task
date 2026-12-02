import { useMemo } from 'react';
import { useStore } from '../store.js';
import { computeReadiness } from '../utils/readiness.js';

// id -> { status, errorCount, warningCount, top[], summary? } for every node in the tree
export function useReadiness() {
  const tree = useStore((s) => s.tree);
  return useMemo(() => computeReadiness(tree), [tree]);
}

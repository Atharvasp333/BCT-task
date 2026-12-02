import { useEffect } from 'react';
import { useStore } from '../store.js';
import { loadTree, loadHealth } from '../actions.js';

// Loads the tree + health once, exposes tree state and a silent refresh
export function useTree() {
  const tree = useStore((s) => s.tree);
  const loaded = useStore((s) => s.loaded);
  const loading = useStore((s) => s.loading);
  const refreshing = useStore((s) => s.refreshing);
  const error = useStore((s) => s.error);

  useEffect(() => {
    const s = useStore.getState();
    if (!s.loaded && !s.loading) {
      loadHealth().finally(() => loadTree()); // currency + time zone first
    }
  }, []);

  return { tree, loaded, loading, refreshing, error, refresh: () => loadTree({ silent: true }) };
}

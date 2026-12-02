import { useCallback } from 'react';
import { useStore } from '../store.js';

const set = (checked) => useStore.setState({ checked });
const norm = (type, ids) => ({ type: ids.length ? type : null, ids });

// Checkbox selection restricted to one level (type) at a time
export function useSelection() {
  const checked = useStore((s) => s.checked);

  const toggle = useCallback((type, id) => {
    const c = useStore.getState().checked;
    if (c.type && c.type !== type) return;
    set(norm(type, c.ids.includes(id) ? c.ids.filter((x) => x !== id) : [...c.ids, id]));
  }, []);

  const setMany = useCallback((type, ids, on) => {
    const c = useStore.getState().checked;
    if (c.type && c.type !== type) return;
    const next = on ? [...new Set([...c.ids, ...ids])] : c.ids.filter((x) => !ids.includes(x));
    set(norm(type, next));
  }, []);

  const clear = useCallback(() => set({ type: null, ids: [] }), []);

  return {
    checked,
    toggle,
    setMany,
    clear,
    isChecked: (id) => checked.ids.includes(id),
    isDisabled: (type) => !!checked.type && checked.type !== type,
  };
}

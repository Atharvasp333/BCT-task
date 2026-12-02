import { useRef, useState } from 'react';
import { Copy, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { duplicateNode } from '../actions.js';
import { useClickOutside } from '../hooks/useClickOutside.js';
import { TYPE_LABEL } from '../constants.js';

// Small confirm popover anchored to the copy icon
export default function DuplicatePopover({ type, id, hasChildren }) {
  const [open, setOpen] = useState(false);
  const [deep, setDeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);

  async function run() {
    setBusy(true);
    try {
      await duplicateNode(type, id, { deep });
      setOpen(false);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="icon-btn" aria-label={`Duplicate ${TYPE_LABEL[type].toLowerCase()}`} title="Duplicate" onClick={() => setOpen((o) => !o)}>
        <Copy size={14} />
      </button>
      {open && (
        <div className="card absolute right-0 top-full z-30 mt-1 w-64 p-3 shadow-lg" role="dialog" aria-label="Confirm duplicate">
          <p className="text-sm font-medium text-slate-800">
            {hasChildren ? 'Duplicate with all child ad sets and ads?' : `Duplicate this ${TYPE_LABEL[type].toLowerCase()}?`}
          </p>
          {hasChildren && (
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} /> Include children
            </label>
          )}
          <p className="mt-1 text-xs text-slate-500">The copy is named "... - Copy" and starts paused.</p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary !px-2.5 !py-1 text-xs" disabled={busy} onClick={run}>
              {busy && <Loader2 size={13} className="animate-spin" />} Duplicate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

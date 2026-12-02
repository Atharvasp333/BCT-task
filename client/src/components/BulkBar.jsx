import { Play, Pause, Archive, Copy, Pencil, X, Loader2 } from 'lucide-react';
import { useStore } from '../store.js';
import { useSelection } from '../hooks/useSelection.js';
import { requestStatus, askConfirm, bulkDuplicate } from '../actions.js';
import { TYPE_LABEL, TYPE_PLURAL } from '../constants.js';

// Sticky bar that slides up when 1+ items are checked
export default function BulkBar() {
  const { checked, clear } = useSelection();
  const busy = useStore((s) => s.busy);
  const health = useStore((s) => s.health);
  const { type, ids } = checked;
  const open = ids.length > 0;
  const noun = type ? (ids.length === 1 ? TYPE_LABEL[type].toLowerCase() : TYPE_PLURAL[type]) : '';

  // LIVE mode: ask before anything that can start spending real money
  const live = health?.mode === 'live';
  const activate = () => (live && !health.spendGuard
    ? askConfirm({
      title: `Activate ${ids.length} ${noun} in the LIVE account?`,
      message: 'Active items can start spending real money right away.',
      confirmLabel: 'Activate',
      danger: true,
      onConfirm: () => requestStatus(type, ids, 'ACTIVE'),
    })
    : requestStatus(type, ids, 'ACTIVE'));

  const duplicate = () => askConfirm({
    title: `Duplicate ${ids.length} ${noun}?`,
    message: 'Copies are named "... - Copy" and start paused.',
    confirmLabel: 'Duplicate',
    checkbox: type === 'ad' ? undefined : { label: 'Include children', defaultChecked: true },
    onConfirm: (deep) => bulkDuplicate(type, ids, type === 'ad' ? true : deep),
  });

  const Btn = ({ icon: Icon, label, onClick, danger }) => (
    <button
      type="button" disabled={busy} onClick={onClick}
      className={`btn !px-3 !py-1.5 ${danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100'}`}
    >
      <Icon size={15} /> {label}
    </button>
  );

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)] transition-[transform,visibility] duration-200 ${open ? 'visible translate-y-0' : 'invisible translate-y-full'}`}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
        <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
          {busy && <Loader2 size={15} className="animate-spin text-brand" />}
          {ids.length} {noun} selected
        </span>
        <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
        <Btn icon={Play} label="Activate" onClick={activate} />
        <Btn icon={Pause} label="Pause" onClick={() => requestStatus(type, ids, 'PAUSED')} />
        <Btn icon={Archive} label="Archive" danger onClick={() => requestStatus(type, ids, 'ARCHIVED')} />
        <Btn icon={Copy} label="Duplicate" onClick={duplicate} />
        <button type="button" disabled={busy} className="btn-primary !px-3 !py-1.5" onClick={() => useStore.setState({ bulkEdit: true })}>
          <Pencil size={15} /> Edit
        </button>
        <button type="button" className="btn-ghost ml-auto !px-3 !py-1.5" onClick={clear}><X size={15} /> Clear selection</button>
      </div>
    </div>
  );
}

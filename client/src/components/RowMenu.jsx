import { useRef, useState } from 'react';
import { MoreVertical, Play, Pause, Archive } from 'lucide-react';
import { requestStatus } from '../actions.js';
import { useClickOutside } from '../hooks/useClickOutside.js';

const ITEMS = [
  { status: 'ACTIVE', label: 'Activate', icon: Play },
  { status: 'PAUSED', label: 'Pause', icon: Pause },
  { status: 'ARCHIVED', label: 'Archive', icon: Archive },
];

// Kebab menu with status actions
export default function RowMenu({ type, id, status }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <MoreVertical size={14} />
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 top-full z-30 mt-1 w-36 py-1 shadow-lg">
          {ITEMS.filter((i) => i.status !== status).map(({ status: s, label, icon: Icon }) => (
            <button
              key={s} type="button" role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100"
              onClick={() => { setOpen(false); requestStatus(type, [id], s); }}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

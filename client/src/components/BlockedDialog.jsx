import { XCircle } from 'lucide-react';
import { useStore } from '../store.js';
import { runStatus, requestSelect } from '../actions.js';
import { cap } from '../utils/format.js';
import { TYPE_LABEL, TYPE_PLURAL } from '../constants.js';
import Modal from './Modal.jsx';

// Shown when some selected items cannot be activated yet
export default function BlockedDialog() {
  const blocked = useStore((s) => s.blocked);
  if (!blocked) return null;
  const { type, blocked: items, validIds } = blocked;
  const close = () => useStore.setState({ blocked: null });
  const single = items.length === 1 && !validIds.length;

  return (
    <Modal
      open
      title={single ? `This ${TYPE_LABEL[type].toLowerCase()} can't be activated yet` : `${items.length} ${items.length === 1 ? TYPE_LABEL[type].toLowerCase() : TYPE_PLURAL[type]} can't be activated yet`}
      onClose={close}
      size="lg"
      footer={(
        <>
          <button type="button" className="btn-secondary" onClick={close}>Cancel</button>
          {single && (
            <button type="button" autoFocus className="btn-primary" onClick={() => { close(); requestSelect({ type, id: items[0].id }); }}>
              Go fix it
            </button>
          )}
          {validIds.length > 0 && (
            <button type="button" autoFocus className="btn-primary" onClick={() => { close(); runStatus(type, validIds, 'ACTIVE'); }}>
              Activate only valid ones ({validIds.length})
            </button>
          )}
        </>
      )}
    >
      <p className="mb-3 text-sm text-slate-600">Fix the problems below, then try again.</p>
      <ul className="space-y-2">
        {items.map((b) => (
          <li key={b.id} className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium text-red-800"><XCircle size={15} /> {b.name}</p>
            <ul className="mt-1 list-disc pl-8 text-xs text-red-700">
              {b.issues.slice(0, 6).map((i, n) => (
                <li key={n}>{i.nodeId !== b.id ? `${i.name}: ` : ''}{cap(i.message)}</li>
              ))}
              {b.issues.length > 6 && <li>and {b.issues.length - 6} more</li>}
            </ul>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

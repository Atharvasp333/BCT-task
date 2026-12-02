import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';

// Props come from the store's `confirm` slot; checkbox is optional
export default function ConfirmDialog({ confirm, onClose }) {
  const [checked, setChecked] = useState(false);
  useEffect(() => setChecked(!!confirm?.checkbox?.defaultChecked), [confirm]);
  if (!confirm) return null;

  const run = () => {
    onClose();
    confirm.onConfirm?.(checked);
  };
  return (
    <Modal
      open
      title={confirm.title}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" autoFocus className={confirm.danger ? 'btn-danger' : 'btn-primary'} onClick={run}>
            {confirm.confirmLabel || 'Confirm'}
          </button>
        </>
      )}
    >
      <p className="text-sm text-slate-600">{confirm.message}</p>
      {confirm.checkbox && (
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {confirm.checkbox.label}
        </label>
      )}
    </Modal>
  );
}

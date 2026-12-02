import { useMemo, useState } from 'react';
import { Loader2, AlertCircle, CheckCircle2, RotateCw } from 'lucide-react';
import { useStore } from '../../store.js';
import { applyBulk } from '../../actions.js';
import { findNode } from '../../utils/tree.js';
import { nodeErrors } from '../../utils/activation.js';
import { cap } from '../../utils/format.js';
import { TYPE_LABEL, TYPE_PLURAL } from '../../constants.js';
import Modal from '../Modal.jsx';
import { BULK_FIELDS, applyPatch, mergePatch } from './bulkFields.jsx';

// Errors a patch would introduce (or all errors if activating)
function blockersFor(type, item, patch) {
  const patched = applyPatch(item.node, patch);
  if (patch.status === 'ACTIVE') return nodeErrors(type, patched, item.parent).map((e) => e.message);
  const before = nodeErrors(type, item.node, item.parent, false).map((e) => e.message);
  return nodeErrors(type, patched, item.parent, false).map((e) => e.message).filter((m) => !before.includes(m));
}

function Inner({ type, ids, onClose }) {
  const tree = useStore((s) => s.tree);
  const sessionImages = useStore((s) => s.sessionImages);
  const fields = BULK_FIELDS[type];

  const items = useMemo(
    () => ids.map((id) => ({ id, ...findNode(tree, type, id) })).filter((i) => i.node),
    [ids, tree, type],
  );
  const images = useMemo(() => {
    const seen = new Map();
    const all = tree.flatMap((c) => c.adsets.flatMap((a) => a.ads.map((ad) => ad.creative)));
    for (const c of [...all, ...sessionImages]) if (c?.image_hash && !seen.has(c.image_hash)) seen.set(c.image_hash, c);
    return [...seen.values()];
  }, [tree, sessionImages]);
  const ctx = { items, images };

  const [step, setStep] = useState('configure'); // configure | preview | result
  const [enabled, setEnabled] = useState({});
  const [values, setValues] = useState({});
  const [prepared, setPrepared] = useState([]);
  const [validOnly, setValidOnly] = useState(true);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);

  const valueOf = (f) => (f.key in values ? values[f.key] : f.init(ctx));
  const active = fields.filter((f) => enabled[f.key]);
  const fieldErrors = Object.fromEntries(active.map((f) => [f.key, f.validate(valueOf(f), ctx)]));
  const canPreview = active.length > 0 && active.every((f) => !fieldErrors[f.key]);

  function buildPreview() {
    const out = items.map((item) => {
      let patch = {};
      const rows = [];
      const skips = [];
      for (const f of active) {
        const r = f.compute(item, valueOf(f), ctx);
        if (r.skip) skips.push(`${f.label}: ${r.skip}`);
        else if (r.changed !== false) {
          patch = mergePatch(patch, r.patch);
          rows.push({ field: f.label, old: r.old, next: r.next });
        }
      }
      return { id: item.id, name: item.node.name, patch, rows, skips, blockers: rows.length ? blockersFor(type, item, patch) : [] };
    });
    setPrepared(out);
    setValidOnly(out.some((p) => p.blockers.length));
    setStep('preview');
  }

  const changed = prepared.filter((p) => p.rows.length);
  const invalid = changed.filter((p) => p.blockers.length);
  const toApply = validOnly ? changed.filter((p) => !p.blockers.length) : changed;

  async function apply() {
    setBusy(true);
    try {
      setResults(await applyBulk(type, toApply.map(({ id, patch }) => ({ id, patch }))));
      setStep('result');
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    const failedIds = results.filter((r) => !r.success).map((r) => r.id);
    setBusy(true);
    try {
      const again = await applyBulk(type, prepared.filter((p) => failedIds.includes(p.id)).map(({ id, patch }) => ({ id, patch })));
      setResults((prev) => [...prev.filter((r) => r.success), ...again]);
    } finally {
      setBusy(false);
    }
  }

  const nameOf = (id) => prepared.find((p) => p.id === id)?.name || id;
  const okN = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success);
  const label = TYPE_PLURAL[type];

  const footer = step === 'configure' ? (
    <>
      <button type="button" className="btn-secondary" onClick={() => onClose(false)}>Cancel</button>
      <button type="button" className="btn-primary" disabled={!canPreview} onClick={buildPreview}>Preview changes</button>
    </>
  ) : step === 'preview' ? (
    <>
      {invalid.length > 0 && (
        <label className="mr-auto flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={validOnly} onChange={(e) => setValidOnly(e.target.checked)} />
          Apply to valid items only
        </label>
      )}
      <button type="button" className="btn-secondary" onClick={() => setStep('configure')}>Back</button>
      <button type="button" className="btn-primary" disabled={busy || !toApply.length} onClick={apply}>
        {busy && <Loader2 size={15} className="animate-spin" />} Apply to {toApply.length} {toApply.length === 1 ? TYPE_LABEL[type].toLowerCase() : label}
      </button>
    </>
  ) : (
    <>
      {failed.length > 0 && (
        <button type="button" className="btn-secondary" disabled={busy} onClick={retry}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCw size={15} />} Retry failed
        </button>
      )}
      <button type="button" className="btn-primary" onClick={() => onClose(true)}>Done</button>
    </>
  );

  return (
    <Modal open title={`Edit ${items.length} ${items.length === 1 ? TYPE_LABEL[type].toLowerCase() : label}`} size="xl" onClose={() => onClose(false)} footer={footer}>
      {step === 'configure' && (
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Selected {label}</p>
            <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {items.map((i) => <li key={i.id} className="chip border-slate-200 bg-white text-slate-700">{i.node.name}</li>)}
            </ul>
          </div>
          <p className="text-sm text-slate-600">Tick the fields you want to change. Everything else stays as it is.</p>
          <div className="space-y-2">
            {fields.map((f) => {
              const on = !!enabled[f.key];
              return (
                <div key={f.key} className={`rounded-lg border p-3 ${on ? 'border-brand/40 bg-white' : 'border-slate-200 bg-slate-50'}`}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
                    <input type="checkbox" checked={on} onChange={(e) => setEnabled((s) => ({ ...s, [f.key]: e.target.checked }))} />
                    {f.label}
                  </label>
                  {on && (
                    <div className="mt-3 pl-6">
                      <f.Editor value={valueOf(f)} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} ctx={ctx} />
                      {fieldErrors[f.key] && (
                        <p role="alert" className="mt-1.5 flex items-center gap-1 text-xs text-red-600"><AlertCircle size={13} /> {fieldErrors[f.key]}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-3">
          {changed.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Nothing would change: the selected items already have these values.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-3 py-2">Item</th><th className="px-3 py-2">Field</th><th className="px-3 py-2">Old value</th><th className="px-3 py-2">New value</th></tr>
                </thead>
                <tbody>
                  {changed.map((p) => (
                    p.rows.map((r, i) => (
                      <tr key={`${p.id}-${i}`} className={`border-t border-slate-100 ${p.blockers.length ? 'bg-red-50/60' : ''}`}>
                        <td className="max-w-[14rem] truncate px-3 py-2 font-medium">{i === 0 ? p.name : ''}</td>
                        <td className="px-3 py-2 text-slate-600">{r.field}</td>
                        <td className="max-w-[14rem] truncate px-3 py-2 text-slate-500">{r.old}</td>
                        <td className="max-w-[14rem] truncate bg-green-50 px-3 py-2 font-medium text-green-800">{r.next}</td>
                      </tr>
                    ))
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {invalid.map((p) => (
            <div key={p.id} role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span><strong>{p.name}</strong> would have problems: {[...new Set(p.blockers)].map(cap).join('; ')}.</span>
            </div>
          ))}
          {prepared.filter((p) => p.skips.length).map((p) => (
            <p key={p.id} className="text-xs text-slate-500">Skipped for <strong>{p.name}</strong>: {p.skips.join('; ')}</p>
          ))}
        </div>
      )}

      {step === 'result' && (
        <div className="space-y-3">
          <p className={`flex items-center gap-2 text-sm font-medium ${failed.length ? 'text-amber-700' : 'text-green-700'}`}>
            {failed.length ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            {okN} updated{failed.length ? `, ${failed.length} failed` : ''}
          </p>
          {failed.length > 0 && (
            <details open className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
              <summary className="cursor-pointer font-medium text-red-700">Why {failed.length} failed</summary>
              <ul className="mt-2 space-y-1 text-xs text-red-700">
                {failed.map((r) => <li key={r.id}><strong>{nameOf(r.id)}</strong>: {r.error?.message || 'Unknown error'}</li>)}
              </ul>
            </details>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function BulkEditModal() {
  const open = useStore((s) => s.bulkEdit);
  const checked = useStore((s) => s.checked);
  if (!open || !checked.type) return null;
  const close = (clear) => useStore.setState({ bulkEdit: false, ...(clear ? { checked: { type: null, ids: [] } } : {}) });
  return <Inner key={checked.ids.join(',')} type={checked.type} ids={checked.ids} onClose={close} />;
}

import { useEffect } from 'react';
import { Loader2, Rocket, ShieldCheck, Undo2 } from 'lucide-react';
import Breadcrumb from './Breadcrumb.jsx';
import ValidationBanner from './ValidationBanner.jsx';
import { TYPE_LABEL } from '../constants.js';
import { useStore } from '../store.js';
import ReviewChip from './ReviewChip.jsx';
import AdsManagerLink from './AdsManagerLink.jsx';

const GUARD_TIP = 'Activation disabled by LIVE_SPEND_GUARD. Objects are saved paused. Only the point of contact can allow activation (LIVE_SPEND_GUARD=false in server/.env).';

// Shared shell for all node forms: sticky banner on top, sticky save bar at the bottom.
export default function FormFrame({ form, breadcrumb, banner, children }) {
  const { type, mode, dirty, saving, validation, save, primaryReason, activateReason, touchAll, reset, draft } = form;

  // Ctrl/Cmd+S saves
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const guard = useStore((s) => !!s.health?.spendGuard);
  const paused = draft.status !== 'ACTIVE';
  const primaryLabel = paused && draft.status === 'PAUSED' ? 'Save as Paused' : 'Save changes';
  const title = mode === 'create' ? `New ${TYPE_LABEL[type].toLowerCase()}` : draft.name || TYPE_LABEL[type];

  return (
    <form
      className="flex h-full min-h-0 flex-col"
      noValidate
      onSubmit={(e) => { e.preventDefault(); save(false); }}
    >
      <header className="space-y-2 border-b border-slate-200 bg-white px-5 py-3">
        <Breadcrumb items={breadcrumb} />
        <div className="flex items-center justify-between gap-3">
          <h2 className="truncate text-lg font-semibold">{title}</h2>
          {mode === 'edit' && (
            <div className="flex shrink-0 items-center gap-3">
              <ReviewChip node={form.node} />
              <AdsManagerLink type={type} node={form.node} ctx={{ campaign: form.campaign, adset: type === 'ad' ? form.parent : undefined }} />
            </div>
          )}
        </div>
        <ValidationBanner validation={validation} extra={banner} />
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">{children}</div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-1">
          <button type="button" className="btn-ghost" onClick={touchAll}>
            <ShieldCheck size={15} /> Validate
          </button>
          {dirty && (
            <button type="button" className="btn-ghost" onClick={reset}>
              <Undo2 size={15} /> Discard
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {draft.status !== 'ACTIVE' && (
            <span title={guard ? GUARD_TIP : activateReason || 'Save and set live'}>
              <button type="button" className="btn-secondary" disabled={saving || guard || !!activateReason} onClick={() => save(true)}>
                <Rocket size={15} /> Save &amp; Activate
              </button>
            </span>
          )}
          <span title={saving ? '' : primaryReason || 'Ctrl+S'}>
            <button type="submit" className="btn-primary relative" disabled={saving || !!primaryReason}>
              {saving && <Loader2 size={15} className="animate-spin" />}
              {primaryLabel}
              {dirty && !saving && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-400" title="Unsaved changes" />
              )}
            </button>
          </span>
        </div>
      </footer>
    </form>
  );
}

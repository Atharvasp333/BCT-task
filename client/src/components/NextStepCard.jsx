import { Sparkles, Plus, Zap, Loader2 } from 'lucide-react';
import { useStore } from '../store.js';
import { startCreate, quickCreateAdSet } from '../actions.js';

// Guided next step for an empty campaign / ad set. Not a forced wizard.
export default function NextStepCard({ type, node }) {
  const busy = useStore((s) => s.busy);
  const isCampaign = type === 'campaign';
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand/30 bg-brand-light px-4 py-3">
      <Sparkles size={18} className="text-brand" />
      <p className="min-w-[10rem] flex-1 text-sm text-slate-700">
        {isCampaign ? 'This campaign has no ad sets yet. Add one to choose your audience and budget.'
          : 'This ad set has no ads yet. Add an ad to start delivering.'}
      </p>
      {isCampaign && (
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => quickCreateAdSet(node)}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />} Quick create
        </button>
      )}
      <button type="button" className="btn-primary" onClick={() => startCreate(isCampaign ? 'adset' : 'ad', node.id)}>
        <Plus size={15} /> {isCampaign ? 'Add your first ad set' : 'Add your first ad'}
      </button>
    </div>
  );
}

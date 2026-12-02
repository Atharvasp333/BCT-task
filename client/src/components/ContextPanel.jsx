import { MousePointerClick, Plus } from 'lucide-react';
import { useStore } from '../store.js';
import { findNode } from '../utils/tree.js';
import { startCreate } from '../actions.js';
import CampaignForm from './forms/CampaignForm.jsx';
import AdSetForm from './forms/AdSetForm.jsx';
import AdForm from './forms/AdForm.jsx';

const FORMS = { campaign: CampaignForm, adset: AdSetForm, ad: AdForm };

const Placeholder = () => (
  <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
    <MousePointerClick size={36} className="text-slate-300" />
    <p className="text-sm text-slate-600">Select an item or create a campaign</p>
    <button type="button" className="btn-primary" onClick={() => startCreate('campaign')}><Plus size={16} /> New Campaign</button>
  </div>
);

export default function ContextPanel() {
  const selected = useStore((s) => s.selected);
  const tree = useStore((s) => s.tree);
  let body = <Placeholder />;

  if (selected) {
    const Form = FORMS[selected.type];
    if (selected.mode === 'create') {
      body = <Form key={`new-${selected.type}-${selected.parentId}-${selected.nonce}`} mode="create" parentId={selected.parentId} />;
    } else {
      const found = findNode(tree, selected.type, selected.id);
      if (found) body = <Form key={`${selected.type}-${selected.id}`} mode="edit" node={found.node} />;
    }
  }
  return <div className="card min-h-0 flex-1 overflow-hidden">{body}</div>;
}

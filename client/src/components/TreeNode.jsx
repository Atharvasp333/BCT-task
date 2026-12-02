import { ChevronRight, Plus, AlertCircle } from 'lucide-react';
import { useStore } from '../store.js';
import { useSelection } from '../hooks/useSelection.js';
import { requestSelect, startCreate } from '../actions.js';
import { kidsOf } from '../utils/tree.js';
import { CHILD_TYPE, OBJECTIVE_META, TYPE_LABEL } from '../constants.js';
import StatusDot from './StatusDot.jsx';
import ReadinessBadge from './ReadinessBadge.jsx';
import DuplicatePopover from './DuplicatePopover.jsx';
import RowMenu from './RowMenu.jsx';
import LevelHeader from './LevelHeader.jsx';
import ReviewChip from './ReviewChip.jsx';
import AdsManagerLink from './AdsManagerLink.jsx';

const toggleExpanded = (id) => useStore.setState((s) => ({ expanded: { ...s.expanded, [id]: !s.expanded[id] } }));

// One row (campaign, ad set or ad) plus its visible children, recursively
// ctx = ancestors { campaign, adset } used for Ads Manager deep links
export default function TreeNode({ type, node, depth = 0, readiness, visible, filtering, ctx = {} }) {
  const expanded = useStore((s) => s.expanded[node.id]);
  const selected = useStore((s) => s.selected);
  const flash = useStore((s) => s.highlightId === node.id);
  const { isChecked, toggle, isDisabled } = useSelection();

  const kids = kidsOf(type, node).filter((k) => visible.has(k.id));
  const allKids = kidsOf(type, node);
  const childType = CHILD_TYPE[type];
  const open = filtering ? true : !!expanded;
  const isSel = !!selected && !selected.mode && selected.id === node.id;
  const info = readiness[node.id];
  const disabled = isDisabled(type);
  const pad = 8 + depth * 18;

  return (
    <div role="treeitem" aria-expanded={allKids.length ? open : undefined} aria-selected={isSel}>
      <div
        className={`group flex cursor-pointer items-center gap-1.5 rounded-md py-1.5 pr-2 ${isSel ? 'bg-brand-light' : 'hover:bg-slate-100'} ${flash ? 'animate-flash' : ''}`}
        style={{ paddingLeft: pad }}
        onClick={() => requestSelect({ type, id: node.id })}
      >
        {allKids.length ? (
          <button
            type="button" className="icon-btn !h-5 !w-5" aria-label={open ? 'Collapse' : 'Expand'}
            onClick={(e) => { e.stopPropagation(); toggleExpanded(node.id); }}
          >
            <ChevronRight size={14} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
          </button>
        ) : <span className="w-5" />}

        <span onClick={(e) => e.stopPropagation()} title={disabled ? 'Select items of the same type' : undefined}>
          <input
            type="checkbox" checked={isChecked(node.id)} disabled={disabled}
            aria-label={`Select ${node.name}`} onChange={() => toggle(type, node.id)}
          />
        </span>
        <StatusDot status={node.status} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800" title={node.name}>{node.name}</span>

        {type === 'campaign' && OBJECTIVE_META[node.objective] && (
          <span className="chip hidden border-slate-200 bg-white text-slate-500 xl:inline-flex">{OBJECTIVE_META[node.objective].label}</span>
        )}
        {type !== 'campaign' && info?.errorCount > 0 && <AlertCircle size={14} className="shrink-0 text-red-500" aria-label="Has errors" />}
        {type !== 'campaign' && <ReviewChip node={node} />}
        <ReadinessBadge info={info} />

        <div className="flex items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100" style={isSel ? { opacity: 1 } : undefined}>
          <AdsManagerLink type={type} node={node} ctx={ctx} iconOnly />
          <DuplicatePopover type={type} id={node.id} hasChildren={allKids.length > 0} />
          {childType && (
            <button
              type="button" className="icon-btn" aria-label={`Add ${TYPE_LABEL[childType].toLowerCase()}`} title={`Add ${TYPE_LABEL[childType].toLowerCase()}`}
              onClick={(e) => { e.stopPropagation(); startCreate(childType, node.id); }}
            >
              <Plus size={14} />
            </button>
          )}
          <RowMenu type={type} id={node.id} status={node.status} />
        </div>
      </div>

      {open && childType && kids.length > 0 && (
        <div role="group">
          <LevelHeader type={childType} ids={kids.map((k) => k.id)} indent={pad + 18} />
          {kids.map((k) => (
            <TreeNode
              key={k.id} type={childType} node={k} depth={depth + 1} readiness={readiness} visible={visible} filtering={filtering}
              ctx={type === 'campaign' ? { campaign: node } : { campaign: ctx.campaign, adset: node }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import { Search, ChevronsDownUp, ChevronsUpDown, FolderPlus } from 'lucide-react';
import { useStore } from '../store.js';
import { useReadiness } from '../hooks/useReadiness.js';
import { startCreate, loadTree } from '../actions.js';
import { STATUS_META } from '../constants.js';
import TreeNode from './TreeNode.jsx';
import LevelHeader from './LevelHeader.jsx';

function visibleIds(tree, q, statuses) {
  const vis = new Set();
  const term = q.trim().toLowerCase();
  // archived items stay hidden unless the Archived chip is on
  const showArchived = statuses.includes('ARCHIVED');
  const ok = (n) => (showArchived || n.status !== 'ARCHIVED')
    && (!term || (n.name || '').toLowerCase().includes(term)) && (!statuses.length || statuses.includes(n.status));
  for (const c of tree) {
    let cv = ok(c);
    for (const a of c.adsets || []) {
      let av = ok(a);
      for (const ad of a.ads || []) if (ok(ad)) { vis.add(ad.id); av = true; }
      if (av) { vis.add(a.id); cv = true; }
    }
    if (cv) vis.add(c.id);
  }
  return vis;
}

const Skeleton = () => (
  <div className="space-y-2 p-3" aria-busy="true" aria-label="Loading campaigns">
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="flex animate-pulse items-center gap-2" style={{ paddingLeft: (i % 3) * 18 }}>
        <div className="h-4 w-4 rounded bg-slate-200" />
        <div className="h-3 flex-1 rounded bg-slate-200" />
        <div className="h-4 w-12 rounded-full bg-slate-200" />
      </div>
    ))}
  </div>
);

export default function TreePanel() {
  const tree = useStore((s) => s.tree);
  const loaded = useStore((s) => s.loaded);
  const search = useStore((s) => s.search);
  const statusFilter = useStore((s) => s.statusFilter);
  const readiness = useReadiness();

  const filtering = !!search.trim() || statusFilter.length > 0;
  const visible = useMemo(() => visibleIds(tree, search, statusFilter), [tree, search, statusFilter]);
  const shown = tree.filter((c) => visible.has(c.id));

  const expandAll = () => useStore.setState({ expanded: Object.fromEntries(tree.flatMap((c) => [c.id, ...c.adsets.map((a) => a.id)]).map((id) => [id, true])) });
  const collapseAll = () => useStore.setState({ expanded: {} });
  const toggleStatus = (s) => {
    useStore.setState({ statusFilter: statusFilter.includes(s) ? statusFilter.filter((x) => x !== s) : [...statusFilter, s] });
    if (s === 'ARCHIVED') loadTree({ silent: true, fresh: true }); // archived items are fetched on demand
  };

  return (
    <div className="card flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-slate-200 p-3">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9" placeholder="Search by name" aria-label="Search campaigns, ad sets and ads"
            value={search} onChange={(e) => useStore.setState({ search: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.entries(STATUS_META).map(([s, m]) => {
            const on = statusFilter.includes(s);
            return (
              <button
                key={s} type="button" aria-pressed={on}
                className={`chip ${on ? 'border-brand bg-brand-light text-brand' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                onClick={() => toggleStatus(s)}
              >
                <span className={`h-2 w-2 rounded-full ${m.dot}`} /> {m.label}
              </button>
            );
          })}
          <span className="ml-auto flex">
            <button type="button" className="icon-btn" aria-label="Expand all" title="Expand all" onClick={expandAll}><ChevronsUpDown size={15} /></button>
            <button type="button" className="icon-btn" aria-label="Collapse all" title="Collapse all" onClick={collapseAll}><ChevronsDownUp size={15} /></button>
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2" role="tree" aria-label="Campaigns">
        {!loaded ? <Skeleton />
          : tree.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
              <FolderPlus size={32} className="text-slate-300" />
              <p className="text-sm text-slate-600">No campaigns yet. Create one and we will guide you through the rest.</p>
              <button type="button" className="btn-primary" onClick={() => startCreate('campaign')}>Create your first campaign</button>
            </div>
          ) : shown.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">Nothing matches your search or filters.</p>
          ) : (
            <>
              <LevelHeader type="campaign" ids={shown.map((c) => c.id)} />
              {shown.map((c) => (
                <TreeNode key={c.id} type="campaign" node={c} readiness={readiness} visible={visible} filtering={filtering} />
              ))}
            </>
          )}
      </div>
    </div>
  );
}

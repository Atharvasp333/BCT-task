import { Plus, RefreshCw, PanelLeft, ExternalLink } from 'lucide-react';
import { useStore } from '../store.js';
import { isLive, adsManagerHome } from '../utils/adsManager.js';
import { loadTree, startCreate } from '../actions.js';

export default function TopBar() {
  const health = useStore((s) => s.health);
  const refreshing = useStore((s) => s.refreshing || s.loading);
  const drawerOpen = useStore((s) => s.drawerOpen);

  const live = isLive(health);
  const badge = !health ? { text: '...', cls: 'bg-slate-100 text-slate-500' }
    : health.mode === 'mock' ? { text: 'Mock mode', cls: 'bg-amber-100 text-amber-800' }
      : { text: 'LIVE', cls: 'bg-red-600 text-white' };

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
      <button
        type="button" className="icon-btn lg:hidden" aria-label={drawerOpen ? 'Hide campaign tree' : 'Show campaign tree'}
        aria-expanded={drawerOpen} onClick={() => useStore.setState({ drawerOpen: !drawerOpen })}
      >
        <PanelLeft size={18} />
      </button>
      <h1 className="text-base font-bold text-brand">Ads Manager</h1>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`} title={health ? `Meta API ${health.apiVersion}` : undefined}>{badge.text}</span>
      {live && (
        <span className="hidden truncate text-sm text-slate-600 sm:inline" title={`${health.accountName} (${health.currency}, ${health.timezone})`}>
          {health.accountName}
          {health.accountStatus != null && health.accountStatus !== 1 && <span className="ml-1 text-xs font-semibold text-red-600">(account not active)</span>}
        </span>
      )}
      {live && (
        <a
          href={adsManagerHome(health)} target="_blank" rel="noopener noreferrer"
          className="hidden items-center gap-1 text-xs font-medium text-brand hover:underline md:inline-flex"
        >
          <ExternalLink size={13} /> Open in Ads Manager
        </a>
      )}
      <div className="ml-auto flex items-center gap-2">
        <button type="button" className="btn-secondary" disabled={refreshing} onClick={() => loadTree({ silent: true, fresh: true })} aria-label="Refresh">
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> <span className="hidden sm:inline">Refresh</span>
        </button>
        <button type="button" className="btn-primary" onClick={() => startCreate('campaign')}>
          <Plus size={16} /> New Campaign
        </button>
      </div>
    </header>
  );
}

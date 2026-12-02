import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { WifiOff, KeyRound, Gauge } from 'lucide-react';
import { useStore } from './store.js';
import { useTree } from './hooks/useTree.js';
import { closeConfirm, retryLoad } from './actions.js';
import TopBar from './components/TopBar.jsx';
import TreePanel from './components/TreePanel.jsx';
import ContextPanel from './components/ContextPanel.jsx';
import BulkBar from './components/BulkBar.jsx';
import BulkEditModal from './components/bulk/BulkEditModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import BlockedDialog from './components/BlockedDialog.jsx';

export default function App() {
  const { error, loading } = useTree();
  const tokenError = useStore((s) => s.tokenError);
  const rateLimit = useStore((s) => s.rateLimit);
  const drawerOpen = useStore((s) => s.drawerOpen);
  const confirm = useStore((s) => s.confirm);
  const barOpen = useStore((s) => s.checked.ids.length > 0);

  // Warn before closing the tab with unsaved edits
  useEffect(() => {
    const h = (e) => { if (useStore.getState().dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      {tokenError && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-red-300 bg-red-600 px-4 py-2 text-sm text-white">
          <span className="flex items-center gap-2">
            <KeyRound size={16} /> <strong>Token expired or invalid.</strong> Generate a new access token, update META_ACCESS_TOKEN in server/.env and restart the server.
          </span>
          <button type="button" className="btn bg-white !py-1 text-red-700 hover:bg-red-50" disabled={loading} onClick={retryLoad}>Check again</button>
        </div>
      )}
      {rateLimit && !tokenError && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-900">
          <span className="flex items-center gap-2"><Gauge size={16} /> {rateLimit.message} Your work is safe; automatic refreshes are paused.</span>
          <button type="button" className="btn-secondary !py-1" disabled={loading} onClick={retryLoad}>Try again</button>
        </div>
      )}
      {error && !tokenError && !rateLimit && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          <span className="flex items-center gap-2"><WifiOff size={16} /> {error.message}</span>
          <button type="button" className="btn-danger !py-1" disabled={loading} onClick={retryLoad}>Retry</button>
        </div>
      )}
      <main
        className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[35%_minmax(0,1fr)] lg:overflow-hidden"
        style={{ paddingBottom: barOpen ? 76 : undefined }}
      >
        <aside className={`${drawerOpen ? 'flex' : 'hidden'} max-h-[60vh] min-h-0 flex-col lg:flex lg:max-h-none`}>
          <TreePanel />
        </aside>
        <section className="flex min-h-[75vh] min-w-0 flex-col lg:min-h-0">
          <ContextPanel />
        </section>
      </main>
      <BulkBar />
      <BulkEditModal />
      <BlockedDialog />
      <ConfirmDialog confirm={confirm} onClose={closeConfirm} />
      <Toaster position="top-right" toastOptions={{ style: { fontSize: '14px', whiteSpace: 'pre-line' } }} />
    </div>
  );
}

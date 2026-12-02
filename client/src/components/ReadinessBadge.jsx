// info = { status, errorCount, top[] } from utils/readiness.js
export default function ReadinessBadge({ info }) {
  if (!info) return null;
  const { status, errorCount, top = [] } = info;
  const tip = top.length ? top.join('\n') : undefined;
  const base = 'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium';

  if (status === 'HAS_ISSUES') {
    return <span className={`${base} bg-red-100 text-red-700`} title={tip}>{errorCount} issue{errorCount === 1 ? '' : 's'}</span>;
  }
  if (status === 'EMPTY') {
    return <span className={`${base} bg-slate-200 text-slate-600`} title={tip || 'Nothing inside yet'}>Empty</span>;
  }
  return <span className={`${base} bg-green-100 text-green-700`} title={tip || 'Ready to launch'}>Ready</span>;
}

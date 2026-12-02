import { STATUS_META } from '../constants.js';

export default function StatusDot({ status, withLabel = false }) {
  const m = STATUS_META[status] || { label: status || 'Unknown', dot: 'bg-slate-300' };
  return (
    <span className="inline-flex items-center gap-1.5" title={m.label}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${m.dot}`} role="img" aria-label={`Status: ${m.label}`} />
      {withLabel && <span className="text-xs text-slate-600">{m.label}</span>}
    </span>
  );
}

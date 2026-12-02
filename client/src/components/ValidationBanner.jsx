import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

// Sticky summary: red with reasons, or green when launchable
export default function ValidationBanner({ validation, extra }) {
  const { ready, summary, warnings } = validation;
  return (
    <div className="space-y-1.5">
      <div
        role="status"
        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${ready
          ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}
      >
        {ready ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
        <span>{summary}</span>
      </div>
      {warnings.length > 0 && (
        <p className="flex items-center gap-1.5 px-1 text-xs text-amber-700">
          <AlertTriangle size={13} /> {warnings.length} suggestion{warnings.length > 1 ? 's' : ''}: {warnings.map((w) => w.message).join('; ')}
        </p>
      )}
      {extra}
    </div>
  );
}

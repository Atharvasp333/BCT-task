import { AlertTriangle } from 'lucide-react';

// Extra banner line: issues inside child items (own issues already shown in the main banner)
export default function ChildIssues({ info, own, label }) {
  if (!info || info.status !== 'HAS_ISSUES' || !own) return null;
  return (
    <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
      <AlertTriangle size={13} />
      {info.errorCount} issue{info.errorCount > 1 ? 's' : ''} inside child {label}. Select the red items in the tree to fix them.
    </p>
  );
}

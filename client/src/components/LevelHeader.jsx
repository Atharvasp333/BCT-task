import { useSelection } from '../hooks/useSelection.js';
import { TYPE_PLURAL } from '../constants.js';

// "Select all <level>" row shown above each list of siblings
export default function LevelHeader({ type, ids, indent = 8 }) {
  const { isChecked, setMany, isDisabled } = useSelection();
  const disabled = isDisabled(type);
  const all = ids.length > 0 && ids.every(isChecked);
  const some = ids.some(isChecked);
  return (
    <div className="flex items-center gap-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400" style={{ paddingLeft: indent }}>
      <span className="w-5" />
      <span title={disabled ? 'Select items of the same type' : undefined}>
        <input
          type="checkbox" checked={all} disabled={disabled}
          ref={(el) => { if (el) el.indeterminate = some && !all; }}
          aria-label={`Select all ${TYPE_PLURAL[type]}`}
          onChange={(e) => setMany(type, ids, e.target.checked)}
        />
      </span>
      {TYPE_PLURAL[type]} ({ids.length})
    </div>
  );
}

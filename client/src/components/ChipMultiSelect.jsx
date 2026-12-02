import { X, Check } from 'lucide-react';

// variant "toggle": all options shown as chips (optional exclusive "None" chip)
// variant "dropdown": selected shown as removable chips, add more from a select
export default function ChipMultiSelect({
  value = [], onChange, options, variant = 'toggle', noneLabel, addLabel = 'Add...', ariaLabel, id,
}) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const label = (v) => options.find((o) => o.value === v)?.label || v;

  if (variant === 'dropdown') {
    const remaining = options.filter((o) => !value.includes(o.value));
    return (
      <div className="space-y-2" aria-label={ariaLabel}>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {value.map((v) => (
              <span key={v} className="chip border-brand/30 bg-brand-light text-brand">
                {label(v)}
                <button type="button" aria-label={`Remove ${label(v)}`} onClick={() => toggle(v)} className="rounded-full hover:bg-brand/20">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
        <select
          id={id}
          className="input"
          value=""
          onChange={(e) => e.target.value && onChange([...value, e.target.value])}
          disabled={!remaining.length}
        >
          <option value="">{remaining.length ? addLabel : 'All options added'}</option>
          {remaining.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    );
  }

  const chip = (on) => `chip cursor-pointer ${on ? 'border-brand bg-brand-light text-brand' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`;
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ariaLabel} id={id}>
      {noneLabel && (
        <button type="button" aria-pressed={!value.length} className={chip(!value.length)} onClick={() => onChange([])}>
          {!value.length && <Check size={12} />} {noneLabel}
        </button>
      )}
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} className={chip(on)} onClick={() => toggle(o.value)}>
            {on && <Check size={12} />} {o.label}
          </button>
        );
      })}
    </div>
  );
}

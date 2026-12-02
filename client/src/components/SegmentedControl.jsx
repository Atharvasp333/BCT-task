export default function SegmentedControl({ value, onChange, options, ariaLabel, disabled, size = 'md' }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex max-w-full flex-wrap rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`rounded-md ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'} font-medium transition disabled:cursor-not-allowed disabled:opacity-50
              ${on ? 'bg-white text-brand shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

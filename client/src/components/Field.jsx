import { AlertCircle, AlertTriangle } from 'lucide-react';
import { cap } from '../utils/format.js';

// Label + control + helper text + inline error/warning
export function Field({ label, htmlFor, required, help, error, warning, right, children }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
        </label>
        {right}
      </div>
      {children}
      {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
      {error ? (
        <p role="alert" className="mt-1 flex items-start gap-1 text-xs text-red-600">
          <AlertCircle size={13} className="mt-px shrink-0" /> {cap(error)}
        </p>
      ) : warning ? (
        <p className="mt-1 flex items-start gap-1 text-xs text-amber-600">
          <AlertTriangle size={13} className="mt-px shrink-0" /> {cap(warning)}
        </p>
      ) : null}
    </div>
  );
}

const cls = (invalid, warn, extra = '') =>
  `input ${invalid ? 'input-error' : warn ? 'input-warn' : ''} ${extra}`;

export const TextInput = ({ invalid, warn, className, ...p }) => (
  <input className={cls(invalid, warn, className)} aria-invalid={!!invalid} {...p} />
);

export const TextArea = ({ invalid, warn, className, ...p }) => (
  <textarea className={cls(invalid, warn, className)} aria-invalid={!!invalid} {...p} />
);

export function Select({ options, invalid, placeholder, className, ...p }) {
  return (
    <select className={cls(invalid, false, className)} aria-invalid={!!invalid} {...p}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

// Amber near the limit, red over it
export function CharCounter({ value, max }) {
  const n = (value || '').length;
  const color = n > max ? 'text-red-600 font-semibold' : n >= max * 0.85 ? 'text-amber-600' : 'text-slate-400';
  return <span className={`text-xs tabular-nums ${color}`} aria-live="polite">{n}/{max}</span>;
}

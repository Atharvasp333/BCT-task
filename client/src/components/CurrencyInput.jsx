import { useEffect, useState } from 'react';
import { parsePaise, rupeeText, currencySymbol } from '../utils/format.js';

// User types major units (e.g. rupees); value/onChange use minor units (e.g. paise)
export default function CurrencyInput({ value, onChange, invalid, id, placeholder = '500', disabled, onBlur }) {
  const [text, setText] = useState(rupeeText(value));
  const symbol = currencySymbol();

  useEffect(() => {
    if (parsePaise(text) !== (value ?? null)) setText(rupeeText(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">{symbol}</span>
      <input
        id={id}
        inputMode="decimal"
        className={`input ${symbol.length > 1 ? 'pl-12' : 'pl-8'} ${invalid ? 'input-error' : ''}`}
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!invalid}
        onBlur={onBlur}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
          setText(t);
          onChange(parsePaise(t));
        }}
      />
    </div>
  );
}

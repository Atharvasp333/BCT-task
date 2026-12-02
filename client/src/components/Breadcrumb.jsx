import { ChevronRight } from 'lucide-react';

// items: [{ label, onClick? }]
export default function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={12} />}
          {it.onClick
            ? <button type="button" onClick={it.onClick} className="max-w-[12rem] truncate rounded hover:text-brand hover:underline">{it.label}</button>
            : <span className="max-w-[12rem] truncate font-medium text-slate-700">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

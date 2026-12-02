export default function FormSection({ title, help, children }) {
  return (
    <section className="card p-5">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {help && <p className="mt-0.5 text-xs text-slate-500">{help}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

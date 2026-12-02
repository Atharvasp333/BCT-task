// Field definitions for bulk edit: editor UI, validation and per-item compute.
// compute(item, value, ctx) -> { patch, old, next } | { skip: reason }
// item = { id, node, parent }  (parent = campaign for ad sets)
import { CTA_TYPES, OPTIMIZATION_GOALS } from '../../validation/schemas.js';
import { COUNTRIES, CTA_LABELS, GOAL_LABELS, STATUS_META } from '../../constants.js';
import { fmtMoney, defaultBudget, currencySymbol, fmtDateTime, fromLocalInput, toLocalInput, normalizeUrl, humanize } from '../../utils/format.js';
import { isCBO } from '../../utils/nodeModel.js';
import { previewSrc } from '../../utils/previews.js';
import { Select, TextInput, TextArea, CharCounter } from '../Field.jsx';
import SegmentedControl from '../SegmentedControl.jsx';
import CurrencyInput from '../CurrencyInput.jsx';
import ChipMultiSelect from '../ChipMultiSelect.jsx';
import ImageUpload from '../ImageUpload.jsx';

const NESTED = ['targeting', 'creative'];

export function mergePatch(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = NESTED.includes(k) ? { ...a[k], ...v } : v;
  return out;
}
export const applyPatch = (node, patch) => mergePatch(node, patch);

// ---------- shared editors ----------
const statusOptions = Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }));

const statusField = {
  key: 'status', label: 'Status', init: () => 'PAUSED',
  Editor: ({ value, onChange }) => <SegmentedControl ariaLabel="Status" value={value} onChange={onChange} options={statusOptions} />,
  validate: () => null,
  compute: ({ node }, v) => ({ patch: { status: v }, old: STATUS_META[node.status]?.label, next: STATUS_META[v].label, changed: node.status !== v }),
};

const budgetField = (type) => ({
  key: 'budget', label: 'Budget', init: () => ({ mode: 'set', amount: defaultBudget(), pct: 10 }),
  Editor: ({ value, onChange }) => (
    <div className="space-y-2">
      <SegmentedControl
        size="sm" ariaLabel="Budget change" value={value.mode} onChange={(mode) => onChange({ ...value, mode })}
        options={[{ value: 'set', label: `Set to ${currencySymbol()}` }, { value: 'inc', label: 'Increase by %' }, { value: 'dec', label: 'Decrease by %' }]}
      />
      {value.mode === 'set' ? (
        <div className="max-w-[12rem]"><CurrencyInput value={value.amount} onChange={(amount) => onChange({ ...value, amount })} /></div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="number" min={1} max={value.mode === 'dec' ? 99 : 1000} className="input w-24" aria-label="Percent"
            value={value.pct ?? ''} onChange={(e) => onChange({ ...value, pct: e.target.value === '' ? null : Number(e.target.value) })}
          />
          <span className="text-sm text-slate-500">%</span>
        </div>
      )}
    </div>
  ),
  validate: (v) => (v.mode === 'set' ? (v.amount > 0 ? null : 'Enter an amount above zero')
    : v.pct > 0 && (v.mode === 'inc' || v.pct < 100) ? null : 'Enter a percentage between 1 and 99'),
  compute: ({ node, parent }, v) => {
    let field;
    if (type === 'campaign') field = node.budget_type === 'DAILY' ? 'daily_budget' : node.budget_type === 'LIFETIME' ? 'lifetime_budget' : null;
    else if (isCBO(parent)) return { skip: 'Budget is set on the campaign' };
    else field = Number(node.lifetime_budget) > 0 ? 'lifetime_budget' : Number(node.daily_budget) > 0 ? 'daily_budget' : null;
    if (!field) return { skip: 'No budget to change' };
    const old = Number(node[field]);
    const next = v.mode === 'set' ? v.amount : Math.round(old * (1 + (v.mode === 'inc' ? 1 : -1) * (v.pct / 100)));
    return { patch: { [field]: next }, old: fmtMoney(old), next: fmtMoney(next), changed: next !== old };
  },
});

// ---------- campaign ----------
const nameField = {
  key: 'name', label: 'Name prefix / suffix', init: () => ({ mode: 'prefix', text: '' }),
  Editor: ({ value, onChange }) => (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl
        size="sm" ariaLabel="Add text" value={value.mode} onChange={(mode) => onChange({ ...value, mode })}
        options={[{ value: 'prefix', label: 'Add before' }, { value: 'suffix', label: 'Add after' }]}
      />
      <div className="min-w-[10rem] flex-1">
        <TextInput value={value.text} placeholder="e.g. [Q4] " aria-label="Text to add" onChange={(e) => onChange({ ...value, text: e.target.value })} />
      </div>
    </div>
  ),
  validate: (v) => (v.text.trim() ? null : 'Enter the text to add'),
  compute: ({ node }, v) => {
    const next = v.mode === 'prefix' ? `${v.text}${node.name}` : `${node.name}${v.text}`;
    return { patch: { name: next }, old: node.name, next, changed: next !== node.name };
  },
};

// ---------- ad set ----------
const endField = {
  key: 'end_time', label: 'End date', init: () => '',
  Editor: ({ value, onChange }) => (
    <input
      type="datetime-local" className="input max-w-[15rem]" aria-label="End date"
      value={toLocalInput(value)} min={toLocalInput(new Date().toISOString())} onChange={(e) => onChange(fromLocalInput(e.target.value) || '')}
    />
  ),
  validate: (v) => (v ? null : 'Pick an end date'),
  compute: ({ node }, v) => ({ patch: { end_time: v }, old: fmtDateTime(node.end_time), next: fmtDateTime(v), changed: node.end_time !== v }),
};

const ageField = {
  key: 'age', label: 'Age range', init: () => ({ min: 18, max: 65 }),
  Editor: ({ value, onChange }) => (
    <div className="flex items-center gap-2">
      <input type="number" min={13} max={65} className="input w-24" aria-label="Minimum age" value={value.min ?? ''} onChange={(e) => onChange({ ...value, min: e.target.value === '' ? null : Number(e.target.value) })} />
      <span className="text-slate-500">to</span>
      <input type="number" min={13} max={65} className="input w-24" aria-label="Maximum age" value={value.max ?? ''} onChange={(e) => onChange({ ...value, max: e.target.value === '' ? null : Number(e.target.value) })} />
    </div>
  ),
  validate: (v) => (v.min >= 13 && v.max <= 65 && v.min <= v.max ? null : 'Ages must be between 13 and 65, min not above max'),
  compute: ({ node }, v) => {
    const t = node.targeting || {};
    return {
      patch: { targeting: { age_min: v.min, age_max: v.max } },
      old: `${t.age_min ?? '?'} - ${t.age_max ?? '?'}`, next: `${v.min} - ${v.max}`,
      changed: t.age_min !== v.min || t.age_max !== v.max,
    };
  },
};

// Goals valid for every selected ad set's campaign objective
const commonGoals = (items) => {
  const lists = items.map((i) => OPTIMIZATION_GOALS[i.parent?.objective] || []);
  return (lists[0] || []).filter((g) => lists.every((l) => l.includes(g)));
};

const goalField = {
  key: 'optimization_goal', label: 'Optimization goal', init: (ctx) => commonGoals(ctx.items)[0] || '',
  Editor: ({ value, onChange, ctx }) => {
    const goals = commonGoals(ctx.items);
    if (!goals.length) return <p className="text-xs text-red-600">The selected ad sets belong to objectives with no goal in common. Select ad sets from one objective.</p>;
    return (
      <Select
        aria-label="Optimization goal" value={value} onChange={(e) => onChange(e.target.value)}
        options={goals.map((g) => ({ value: g, label: GOAL_LABELS[g] || humanize(g) }))}
      />
    );
  },
  validate: (v) => (v ? null : 'No common goal to apply'),
  compute: ({ node }, v) => ({
    patch: { optimization_goal: v }, old: GOAL_LABELS[node.optimization_goal] || node.optimization_goal,
    next: GOAL_LABELS[v] || v, changed: node.optimization_goal !== v,
  }),
};

const countryName = (c) => COUNTRIES.find((x) => x.value === c)?.label || c;
const countriesField = {
  key: 'countries', label: 'Countries', init: () => ['IN'],
  Editor: ({ value, onChange }) => (
    <ChipMultiSelect variant="dropdown" ariaLabel="Countries" options={COUNTRIES} value={value} onChange={onChange} addLabel="Add a country..." />
  ),
  validate: (v) => (v.length ? null : 'Pick at least one country'),
  compute: ({ node }, v) => {
    const old = node.targeting?.countries || [];
    return { patch: { targeting: { countries: v } }, old: old.map(countryName).join(', '), next: v.map(countryName).join(', '), changed: JSON.stringify(old) !== JSON.stringify(v) };
  },
};

// ---------- ad ----------
const creativeText = (key, label, { Input = TextInput, max, norm } = {}) => ({
  key, label, init: () => '',
  Editor: ({ value, onChange }) => (
    <div>
      <Input value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} onBlur={() => norm && onChange(norm(value))} rows={Input === TextArea ? 3 : undefined} />
      {max && <div className="mt-1 text-right"><CharCounter value={value} max={max} /></div>}
    </div>
  ),
  validate: (v) => (v.trim() ? null : `Enter the new ${label.toLowerCase()}`),
  compute: ({ node }, raw) => {
    const v = norm ? norm(raw) : raw;
    return { patch: { creative: { [key]: v } }, old: node.creative?.[key] || '-', next: v, changed: node.creative?.[key] !== v };
  },
});

const ctaField = {
  key: 'cta_type', label: 'Call to action', init: () => 'LEARN_MORE',
  Editor: ({ value, onChange }) => (
    <Select aria-label="Call to action" value={value} onChange={(e) => onChange(e.target.value)} options={CTA_TYPES.map((v) => ({ value: v, label: CTA_LABELS[v] }))} />
  ),
  validate: () => null,
  compute: ({ node }, v) => ({
    patch: { creative: { cta_type: v } }, old: CTA_LABELS[node.creative?.cta_type] || '-', next: CTA_LABELS[v], changed: node.creative?.cta_type !== v,
  }),
};

const creativeField = {
  key: 'image', label: 'Creative image', init: () => null,
  Editor: ({ value, onChange, ctx }) => (
    <div className="space-y-3">
      {ctx.images.length > 0 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Uploaded images">
          {ctx.images.map((img) => {
            const on = value?.image_hash === img.image_hash;
            return (
              <button
                key={img.image_hash} type="button" role="radio" aria-checked={on} onClick={() => onChange({ image_hash: img.image_hash, image_url: img.image_url })}
                className={`h-16 w-16 overflow-hidden rounded-lg border-2 bg-slate-100 ${on ? 'border-brand ring-2 ring-brand/30' : 'border-transparent hover:border-slate-300'}`}
              >
                {previewSrc(img) && <img src={previewSrc(img)} alt="" className="h-full w-full object-cover" />}
              </button>
            );
          })}
        </div>
      )}
      <ImageUpload compact allowRemove={false} value={value} onChange={onChange} />
    </div>
  ),
  validate: (v) => (v?.image_hash ? null : 'Choose or upload an image'),
  compute: ({ node }, v) => ({
    patch: { creative: { image_hash: v.image_hash, image_url: v.image_url } },
    old: node.creative?.image_hash ? `...${node.creative.image_hash.slice(0, 8)}` : 'none', next: `...${v.image_hash.slice(0, 8)}`,
    changed: node.creative?.image_hash !== v.image_hash,
  }),
};

export const BULK_FIELDS = {
  campaign: [statusField, nameField, budgetField('campaign')],
  adset: [budgetField('adset'), statusField, endField, ageField, goalField, countriesField],
  ad: [
    ctaField,
    creativeText('headline', 'Headline', { max: 40 }),
    creativeText('primary_text', 'Primary text', { Input: TextArea, max: 125 }),
    creativeText('link_url', 'Landing URL', { norm: normalizeUrl }),
    statusField,
    creativeField,
  ],
};

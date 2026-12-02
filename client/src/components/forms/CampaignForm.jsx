import { Lock } from 'lucide-react';
import { useNodeForm } from '../../hooks/useNodeForm.js';
import { useReadiness } from '../../hooks/useReadiness.js';
import { OBJECTIVES } from '../../validation/schemas.js';
import { OBJECTIVE_META, SPECIAL_CATEGORIES, STATUS_META, NEEDS_SETUP } from '../../constants.js';
import { defaultBudget } from '../../utils/format.js';
import { useStore } from '../../store.js';
import FormFrame from '../FormFrame.jsx';
import FormSection from '../FormSection.jsx';
import { Field, TextInput } from '../Field.jsx';
import SegmentedControl from '../SegmentedControl.jsx';
import CurrencyInput from '../CurrencyInput.jsx';
import ChipMultiSelect from '../ChipMultiSelect.jsx';
import NextStepCard from '../NextStepCard.jsx';
import ChildIssues from '../ChildIssues.jsx';

const BUDGET_OPTIONS = [
  { value: 'DAILY', label: 'Daily budget' },
  { value: 'LIFETIME', label: 'Lifetime budget' },
  { value: 'NONE', label: 'Set at ad set level' },
];

export default function CampaignForm({ mode, node }) {
  const f = useNodeForm({ type: 'campaign', mode, node });
  const { draft: d, set, setT, setMany, touch, msg } = f;
  const info = useReadiness()[node?.id];
  const live = useStore((s) => s.health?.mode === 'live');
  const edit = mode === 'edit';
  const budgetField = d.budget_type === 'LIFETIME' ? 'lifetime_budget' : 'daily_budget';

  const setBudgetType = (t) => {
    const amt = d.daily_budget ?? d.lifetime_budget ?? defaultBudget();
    setMany({ budget_type: t, daily_budget: t === 'DAILY' ? amt : null, lifetime_budget: t === 'LIFETIME' ? amt : null });
    touch('budget_type');
  };

  const name = msg('name');
  const objective = msg('objective');
  const budget = msg(budgetField);

  return (
    <FormFrame
      form={f}
      breadcrumb={[{ label: 'Campaigns' }, { label: edit ? node.name : 'New campaign' }]}
      banner={edit && <ChildIssues info={info} own={f.validation.ready} label="ad sets or ads" />}
    >
      {edit && !node.adsets?.length && <NextStepCard type="campaign" node={node} />}

      <FormSection title="Campaign basics" help="Name it so you can find it later, then pick what you want to achieve.">
        <Field label="Campaign name" htmlFor="c-name" required help="Only you see this name." {...name}>
          <TextInput
            id="c-name" value={d.name || ''} placeholder="e.g. Diwali Sale - Traffic" invalid={!!name.error}
            autoFocus={!edit} onFocus={(e) => !edit && e.target.select()}
            onChange={(e) => set('name', e.target.value)} onBlur={() => touch('name')}
          />
        </Field>

        <Field
          label="Objective" htmlFor="c-objective" required {...objective}
          help={edit ? 'The objective cannot be changed after the campaign is created.' : 'Choose the result that matters most. This sets which goals are available for ad sets.'}
        >
          <div id="c-objective" role="radiogroup" aria-label="Objective" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {OBJECTIVES.map((o) => {
              const m = OBJECTIVE_META[o];
              const on = d.objective === o;
              const Icon = m.icon;
              const setup = !edit && live ? NEEDS_SETUP[o] : null; // live Meta rejects these without extra assets
              return (
                <button
                  key={o} type="button" role="radio" aria-checked={on} disabled={edit || !!setup}
                  title={setup ? `Needs extra setup in Ads Manager: ${setup}` : undefined}
                  onClick={() => setT('objective', o)}
                  className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed
                    ${on ? 'border-brand bg-brand-light ring-1 ring-brand' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}
                    ${(edit && !on) || setup ? 'opacity-50' : ''}`}
                >
                  <span className={`flex items-center gap-2 text-sm font-semibold ${on ? 'text-brand' : 'text-slate-800'}`}>
                    <Icon size={16} /> {m.label}
                  </span>
                  <span className="text-xs text-slate-500">{setup ? `Needs extra setup: ${setup}.` : m.desc}</span>
                </button>
              );
            })}
          </div>
        </Field>
      </FormSection>

      <FormSection title="Budget" help="Set one budget here, or let each ad set manage its own.">
        <Field label="Budget type" htmlFor="c-budget-type">
          <SegmentedControl ariaLabel="Budget type" value={d.budget_type || 'NONE'} onChange={setBudgetType} options={BUDGET_OPTIONS} />
        </Field>
        {d.budget_type === 'NONE' || !d.budget_type ? (
          <p className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Lock size={13} /> Each ad set will have its own budget.
          </p>
        ) : (
          <Field
            label={d.budget_type === 'DAILY' ? 'Daily budget' : 'Lifetime budget'} htmlFor="c-budget" required {...budget}
            help={d.budget_type === 'DAILY' ? 'Average amount you are happy to spend each day.' : 'Total amount to spend over the whole schedule. Ad sets will need an end date.'}
          >
            <CurrencyInput
              id="c-budget" value={d[budgetField]} invalid={!!budget.error}
              onChange={(v) => set(budgetField, v)} onBlur={() => touch(budgetField)}
            />
          </Field>
        )}
      </FormSection>

      <FormSection title="Settings">
        <Field label="Status" htmlFor="c-status" help="New campaigns start paused so nothing goes live by accident.">
          <SegmentedControl
            ariaLabel="Status" value={d.status} onChange={(v) => setT('status', v)}
            options={Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }))}
          />
        </Field>
        <Field label="Special ad categories" htmlFor="c-special" help="Only select if your ads are about credit, jobs, housing or politics. Meta restricts targeting for these.">
          <ChipMultiSelect
            id="c-special" ariaLabel="Special ad categories" noneLabel="None" options={SPECIAL_CATEGORIES}
            value={d.special_ad_categories || []} onChange={(v) => setT('special_ad_categories', v)}
          />
        </Field>
      </FormSection>
    </FormFrame>
  );
}

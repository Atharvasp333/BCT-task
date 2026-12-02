import { Lock } from 'lucide-react';
import { useNodeForm } from '../../hooks/useNodeForm.js';
import { useReadiness } from '../../hooks/useReadiness.js';
import { requestSelect } from '../../actions.js';
import { OPTIMIZATION_GOALS } from '../../validation/schemas.js';
import { isCBO } from '../../utils/nodeModel.js';
import { COUNTRIES, GOAL_LABELS } from '../../constants.js';
import {
  fromLocalInput, toLocalInput, tomorrowAt9, addDays, humanize, fmtMoney, defaultBudget, minDailyBudget, getAccountTz,
} from '../../utils/format.js';
import FormFrame from '../FormFrame.jsx';
import FormSection from '../FormSection.jsx';
import { Field, TextInput, Select } from '../Field.jsx';
import SegmentedControl from '../SegmentedControl.jsx';
import CurrencyInput from '../CurrencyInput.jsx';
import ChipMultiSelect from '../ChipMultiSelect.jsx';
import NextStepCard from '../NextStepCard.jsx';
import ChildIssues from '../ChildIssues.jsx';

const GENDERS = [
  { value: 'ALL', label: 'All' },
  { value: '1', label: 'Men' },
  { value: '2', label: 'Women' },
];
const num = (v) => (v === '' ? null : Number(v));

export default function AdSetForm({ mode, node, parentId }) {
  const f = useNodeForm({ type: 'adset', mode, node, parentId });
  const { draft: d, set, setT, setMany, touch, msg, parent: campaign } = f;
  const info = useReadiness()[node?.id];
  const edit = mode === 'edit';
  const cbo = isCBO(campaign);
  const t = d.targeting || {};
  const lifetime = d.lifetime_budget != null;
  const budgetField = lifetime ? 'lifetime_budget' : 'daily_budget';
  const hasOwnBudget = Number(d.daily_budget) > 0 || Number(d.lifetime_budget) > 0;

  const goals = OPTIMIZATION_GOALS[campaign?.objective] || [];
  const goalOptions = goals.map((g) => ({ value: g, label: GOAL_LABELS[g] || humanize(g) }));
  if (d.optimization_goal && !goals.includes(d.optimization_goal)) {
    goalOptions.unshift({ value: d.optimization_goal, label: `${GOAL_LABELS[d.optimization_goal] || humanize(d.optimization_goal)} (not valid for this objective)` });
  }

  const setBudgetMode = (m) => {
    const amt = d.daily_budget ?? d.lifetime_budget ?? defaultBudget();
    setMany({
      daily_budget: m === 'DAILY' ? amt : null,
      lifetime_budget: m === 'LIFETIME' ? amt : null,
      ...(m === 'LIFETIME' && !d.end_time ? { end_time: addDays(d.start_time, 7) } : {}),
    });
    touch('daily_budget');
  };

  const gender = !t.genders?.length ? 'ALL' : String(t.genders[0]);
  const name = msg('name');
  const goal = msg('optimization_goal');
  const minBudget = minDailyBudget();
  const budgetBase = msg(['daily_budget', 'lifetime_budget']);
  const belowMin = !lifetime && minBudget && Number(d.daily_budget) > 0 && Number(d.daily_budget) < minBudget;
  const budget = belowMin && !budgetBase.error
    ? { ...budgetBase, warning: `Meta's minimum daily budget for this account is ${fmtMoney(minBudget)}` }
    : budgetBase;
  const start = msg('start_time');
  const end = msg('end_time');
  const countries = msg('targeting.countries');
  const ageMin = msg('targeting.age_min');
  const ageMax = msg('targeting.age_max');

  return (
    <FormFrame
      form={f}
      breadcrumb={[
        { label: campaign?.name || 'Campaign', onClick: campaign && (() => requestSelect({ type: 'campaign', id: campaign.id })) },
        { label: edit ? node.name : 'New ad set' },
      ]}
      banner={edit && <ChildIssues info={info} own={f.validation.ready} label="ads" />}
    >
      {edit && !node.ads?.length && <NextStepCard type="adset" node={node} />}

      <FormSection title="Ad set basics">
        <Field label="Ad set name" htmlFor="a-name" required help="Tip: include the audience, e.g. 'Mumbai 25-40'." {...name}>
          <TextInput
            id="a-name" value={d.name || ''} invalid={!!name.error} placeholder="e.g. Mumbai 25-40"
            autoFocus={!edit} onFocus={(e) => !edit && e.target.select()}
            onChange={(e) => set('name', e.target.value)} onBlur={() => touch('name')}
          />
        </Field>
        <Field
          label="Optimization goal" htmlFor="a-goal" required {...goal}
          help="What Meta should optimize delivery for. Only goals that fit the campaign objective are listed."
        >
          <Select
            id="a-goal" options={goalOptions} value={d.optimization_goal || ''} invalid={!!goal.error}
            placeholder="Choose a goal" onChange={(e) => setT('optimization_goal', e.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection title="Budget & schedule">
        {cbo ? (
          <div className="space-y-2">
            <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
              <Lock size={15} className="mt-0.5 shrink-0" />
              <span>
                Budget is managed at the campaign level
                ({campaign.budget_type === 'DAILY' ? `${fmtMoney(campaign.daily_budget)} per day` : `${fmtMoney(campaign.lifetime_budget)} lifetime`}).
                Meta shares it across ad sets automatically.
              </span>
            </p>
            {hasOwnBudget && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <span>This ad set still has its own budget, which conflicts with the campaign budget.</span>
                <button type="button" className="btn-secondary !py-1 text-xs" onClick={() => setMany({ daily_budget: null, lifetime_budget: null })}>
                  Remove ad set budget
                </button>
              </div>
            )}
          </div>
        ) : (
          <Field label="Budget" htmlFor="a-budget" required help={lifetime ? 'Total spend over the schedule. An end date is required.' : `Average spend per day${minBudget ? `. Minimum for this account: ${fmtMoney(minBudget)}` : ''}.`} {...budget}>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                ariaLabel="Budget type" size="sm" value={lifetime ? 'LIFETIME' : 'DAILY'} onChange={setBudgetMode}
                options={[{ value: 'DAILY', label: 'Daily' }, { value: 'LIFETIME', label: 'Lifetime' }]}
              />
              <div className="min-w-[10rem] flex-1">
                <CurrencyInput
                  id="a-budget" value={d[budgetField]} invalid={!!budget.error}
                  onChange={(v) => set(budgetField, v)} onBlur={() => touch('daily_budget')}
                />
              </div>
            </div>
          </Field>
        )}

        <Field label="Start" htmlFor="a-start" required help={`Defaults to tomorrow at 9:00 AM. Times are in the ad account time zone (${getAccountTz()}).`} {...start}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="a-start" type="datetime-local" className={`input max-w-[15rem] ${start.error ? 'input-error' : ''}`}
              value={toLocalInput(d.start_time)} min={toLocalInput(new Date().toISOString())}
              onChange={(e) => setT('start_time', fromLocalInput(e.target.value))}
            />
            <button type="button" className="chip border-slate-300 text-slate-600 hover:bg-slate-50" onClick={() => setT('start_time', tomorrowAt9())}>Tomorrow 9 AM</button>
            <button type="button" className="chip border-slate-300 text-slate-600 hover:bg-slate-50" onClick={() => setT('start_time', addDays(new Date().toISOString(), 1 / 24))}>In 1 hour</button>
          </div>
        </Field>

        <Field label="End" htmlFor="a-end" required={lifetime} {...end}>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox" checked={!d.end_time} disabled={lifetime}
                onChange={(e) => setT('end_time', e.target.checked ? null : addDays(d.start_time, 7))}
              />
              No end date
            </label>
            {d.end_time && (
              <input
                id="a-end" type="datetime-local" className={`input max-w-[15rem] ${end.error ? 'input-error' : ''}`}
                value={toLocalInput(d.end_time)} min={toLocalInput(d.start_time)}
                onChange={(e) => setT('end_time', fromLocalInput(e.target.value))}
              />
            )}
          </div>
          {lifetime && <p className="mt-1 text-xs text-slate-500">A lifetime budget needs an end date so Meta can pace spend.</p>}
        </Field>
      </FormSection>

      <FormSection title="Audience" help="Who should see these ads.">
        <Field label="Countries" htmlFor="a-countries" required help="People located in these countries will be reached." {...countries}>
          <ChipMultiSelect
            id="a-countries" variant="dropdown" ariaLabel="Countries" options={COUNTRIES} addLabel="Add a country..."
            value={t.countries || []} onChange={(v) => setT('targeting.countries', v)}
          />
        </Field>
        <Field label="Age range" htmlFor="a-age-min" required help="Meta allows 13 to 65 (65 means 65+)." error={ageMin.error || ageMax.error} warning={ageMin.warning}>
          <div className="flex items-center gap-2">
            <input
              id="a-age-min" type="number" min={13} max={65} className={`input w-24 ${ageMin.error ? 'input-error' : ''}`} aria-label="Minimum age"
              value={t.age_min ?? ''} onChange={(e) => set('targeting.age_min', num(e.target.value))} onBlur={() => touch('targeting.age_min')}
            />
            <span className="text-slate-500">to</span>
            <input
              id="a-age-max" type="number" min={13} max={65} className={`input w-24 ${ageMax.error ? 'input-error' : ''}`} aria-label="Maximum age"
              value={t.age_max ?? ''} onChange={(e) => set('targeting.age_max', num(e.target.value))} onBlur={() => touch('targeting.age_max')}
            />
          </div>
        </Field>
        <Field label="Gender" htmlFor="a-gender">
          <SegmentedControl
            ariaLabel="Gender" value={gender} options={GENDERS}
            onChange={(v) => setT('targeting.genders', v === 'ALL' ? [] : [Number(v)])}
          />
        </Field>
      </FormSection>
    </FormFrame>
  );
}

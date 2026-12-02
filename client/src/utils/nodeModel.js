// Defaults, normalization and payload building for the three node types.
import { DEFAULTS, OPTIMIZATION_GOALS, BUDGET_TYPES } from '../validation/schemas.js';
import { tomorrowAt9, defaultBudget } from './format.js';

// Fields that must be valid before a draft can be saved at all
export const BLOCKING = { campaign: ['name', 'objective'], adset: ['name'], ad: ['name'] };

const FIELDS = {
  campaign: ['name', 'objective', 'status', 'budget_type', 'daily_budget', 'lifetime_budget', 'special_ad_categories'],
  adset: ['name', 'status', 'daily_budget', 'lifetime_budget', 'optimization_goal', 'billing_event', 'start_time', 'end_time', 'targeting'],
  ad: ['name', 'status', 'creative'],
};
const NESTED = ['targeting', 'creative'];
const PARENT_KEY = { adset: 'campaign_id', ad: 'adset_id' };

export const isCBO = (campaign) => !!campaign && BUDGET_TYPES.includes(campaign.budget_type);

// parent = campaign (for adset) or adset (for ad)
export function buildDefaults(type, { parent, health, count = 0 } = {}) {
  const base = structuredClone(DEFAULTS[type]);
  if (type === 'campaign') {
    return { ...base, name: 'My Campaign', objective: 'OUTCOME_TRAFFIC', budget_type: 'DAILY', daily_budget: defaultBudget() };
  }
  if (type === 'adset') {
    return {
      ...base,
      campaign_id: parent?.id,
      name: `${parent?.name || 'Campaign'} - Ad Set ${count + 1}`,
      optimization_goal: OPTIMIZATION_GOALS[parent?.objective]?.[0] ?? '',
      daily_budget: isCBO(parent) ? null : defaultBudget(),
      start_time: tomorrowAt9(),
    };
  }
  return {
    ...base,
    adset_id: parent?.id,
    name: `${parent?.name || 'Ad set'} - Ad ${count + 1}`,
    creative: { ...base.creative, page_id: health?.pageId || '' },
  };
}

// Drop children and fill missing fields so inputs stay controlled
export function normalize(type, node) {
  const { adsets, ads, ...rest } = node;
  const base = DEFAULTS[type];
  const out = { ...rest };
  for (const k of NESTED) if (base[k]) out[k] = { ...base[k], ...(rest[k] || {}) };
  if (type === 'campaign') out.special_ad_categories ||= [];
  return out;
}

const pick = (type, o) => Object.fromEntries(FIELDS[type].map((k) => [k, o[k]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// create -> full payload; edit -> only the fields that changed
export function toPayload(type, draft, { mode, initial, parent }) {
  const cur = pick(type, draft);
  if (type === 'campaign' && cur.budget_type === 'NONE') {
    cur.daily_budget = null;
    cur.lifetime_budget = null;
  }
  if (mode === 'create') {
    if (type === 'adset' && isCBO(parent)) {
      cur.daily_budget = null;
      cur.lifetime_budget = null;
    }
    return { ...cur, ...(PARENT_KEY[type] ? { [PARENT_KEY[type]]: draft[PARENT_KEY[type]] } : {}) };
  }
  const prev = pick(type, initial);
  delete cur.objective; // immutable after creation
  const out = {};
  for (const k of Object.keys(cur)) {
    if (NESTED.includes(k)) {
      const sub = {};
      for (const sk of Object.keys(cur[k] || {})) if (!same(cur[k][sk], prev[k]?.[sk])) sub[sk] = cur[k][sk];
      if (Object.keys(sub).length) out[k] = sub;
    } else if (!same(cur[k], prev[k])) out[k] = cur[k];
  }
  return out;
}

// In-memory fake store. Same interface as metaService; no network calls.
import { createHash } from 'node:crypto';
import { OPTIMIZATION_GOALS } from '../validation/schemas.js';
import { AppError, itemError } from '../utils/errors.js';
import { mergeNode, withDefaults } from '../utils/node.js';

const db = { campaign: new Map(), adset: new Map(), ad: new Map() };
const FK = { adset: 'campaign_id', ad: 'adset_id' };
const PARENT = { adset: 'campaign', ad: 'adset' };
const CHILD = { campaign: 'adset', adset: 'ad' };
let seq = 5000;
const newId = () => String(++seq);

const get = (type, id) => {
  const n = db[type].get(String(id));
  if (!n) throw new AppError(404, 'NOT_FOUND', `${type} ${id} not found`);
  return n;
};
const kids = (type, parentId) => [...db[type].values()].filter((n) => n[FK[type]] === parentId);

// Attach children for responses (clones, so callers can't mutate the store)
function build(type, node) {
  const out = structuredClone(node);
  if (type === 'campaign') out.adsets = kids('adset', node.id).map((a) => build('adset', a));
  if (type === 'adset') out.ads = kids('ad', node.id).map((a) => build('ad', a));
  return out;
}

// budget_type is authoritative for campaigns
function fixBudgets(c) {
  if (c.budget_type !== 'DAILY') c.daily_budget = null;
  if (c.budget_type !== 'LIFETIME') c.lifetime_budget = null;
}

function create(type, data) {
  const parent = FK[type] ? get(PARENT[type], data[FK[type]]) : null;
  const node = { ...withDefaults(type, data), id: newId() };
  if (type === 'adset' && !node.optimization_goal) {
    node.optimization_goal = OPTIMIZATION_GOALS[parent.objective]?.[0] ?? null;
  }
  if (type === 'campaign') fixBudgets(node);
  // Mirror live behaviour: a CBO campaign owns the budget, so the ad set never gets one
  if (type === 'adset' && ['DAILY', 'LIFETIME'].includes(parent.budget_type)) {
    node.daily_budget = null;
    node.lifetime_budget = null;
  }
  db[type].set(node.id, node);
  return build(type, node);
}

function update(type, id, patch) {
  const cur = get(type, id);
  const next = mergeNode(cur, patch);
  if (FK[type]) next[FK[type]] = cur[FK[type]]; // parent is fixed
  if (type === 'campaign') fixBudgets(next);
  db[type].set(String(id), next);
  return build(type, next);
}

function copyNode(type, id, parentId, deep) {
  const src = get(type, id);
  const copy = { ...structuredClone(src), id: newId(), name: `${src.name} - Copy`, status: 'PAUSED' };
  if (parentId) copy[FK[type]] = parentId;
  db[type].set(copy.id, copy);
  if (deep && CHILD[type]) {
    for (const ch of kids(CHILD[type], id)) copyNode(CHILD[type], ch.id, copy.id, true);
  }
  return copy;
}

const each = (type, ids, fn) =>
  ids.map((id) => {
    try {
      fn(type, id);
      return { id, success: true };
    } catch (e) {
      return { id, success: false, error: itemError(e) };
    }
  });

// ---------- public interface ----------
export default {
  async accountInfo() {
    return {
      accountName: 'Mock Ad Account', accountId: '000000000', accountStatus: 1, disableReason: null,
      currency: 'INR', currencyOffset: 100, timezone: 'Asia/Kolkata', minDailyBudget: null,
    };
  },
  async listTree() {
    return [...db.campaign.values()].map((c) => build('campaign', c));
  },
  async createCampaign(data) { return create('campaign', data); },
  async updateCampaign(id, data) { return update('campaign', id, data); },
  async createAdSet(data) { return create('adset', data); },
  async updateAdSet(id, data) { return update('adset', id, data); },
  async createAd(data) { return create('ad', data); },
  async updateAd(id, data) { return update('ad', id, data); },

  async uploadImage(buffer, filename) {
    const hash = createHash('md5').update(buffer).digest('hex');
    return { image_hash: hash, image_url: `https://placehold.co/600x400?text=${encodeURIComponent(filename)}` };
  },

  async duplicate(type, id, { deep = true } = {}) {
    const copy = copyNode(type, id, null, deep);
    return build(type, copy);
  },

  async bulkUpdate(type, ids, patch) { return each(type, ids, (t, id) => update(t, id, patch)); },
  async bulkStatus(type, ids, status) { return each(type, ids, (t, id) => update(t, id, { status })); },
};

// ---------- seed data (deliberately includes invalid nodes) ----------
const iso = (days) => new Date(Date.now() + days * 864e5).toISOString();

function seed() {
  const good = {
    image_hash: 'mockhash1', image_url: 'https://placehold.co/600x600?text=Ad',
    headline: 'Summer Sale: 50% Off', primary_text: 'Shop our biggest sale of the year. Free shipping on all orders.',
    description: 'Limited time', cta_type: 'SHOP_NOW', link_url: 'https://example.com/sale', page_id: '1234567890',
  };
  const put = (type, data) => { const n = { ...withDefaults(type, data), id: data.id }; db[type].set(n.id, n); };

  // Campaign 1: non-CBO, traffic
  put('campaign', { id: 'mock_c1', name: 'Summer Sale - Traffic', objective: 'OUTCOME_TRAFFIC' });
  put('adset', {
    id: 'mock_as1', campaign_id: 'mock_c1', name: 'Mumbai 25-40', daily_budget: 50000,
    optimization_goal: 'LINK_CLICKS', start_time: iso(1),
    targeting: { countries: ['IN'], age_min: 25, age_max: 40, genders: [] },
  });
  put('ad', { id: 'mock_ad1', adset_id: 'mock_as1', name: 'Hero image', creative: good });
  // Invalid: no image, no headline, http link
  put('ad', {
    id: 'mock_ad2', adset_id: 'mock_as1', name: 'Draft ad',
    creative: { ...good, image_hash: null, image_url: null, headline: '', link_url: 'http://example.com' },
  });
  // Invalid: lifetime budget without end_time
  put('adset', {
    id: 'mock_as2', campaign_id: 'mock_c1', name: 'Delhi Retarget', lifetime_budget: 300000,
    optimization_goal: 'LANDING_PAGE_VIEWS', start_time: iso(2),
  });
  put('ad', { id: 'mock_ad3', adset_id: 'mock_as2', name: 'Retarget ad', creative: good });

  // Campaign 2: CBO, leads
  put('campaign', {
    id: 'mock_c2', name: 'Webinar Leads', objective: 'OUTCOME_LEADS',
    budget_type: 'DAILY', daily_budget: 100000, bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
  });
  // Invalid: budget on CBO child, wrong goal for objective, start in the past
  put('adset', {
    id: 'mock_as3', campaign_id: 'mock_c2', name: 'Lookalike 1%', daily_budget: 20000,
    optimization_goal: 'LINK_CLICKS', start_time: iso(-2),
  });
  // Valid but with a headline-length warning
  put('ad', {
    id: 'mock_ad4', adset_id: 'mock_as3', name: 'Long headline',
    creative: { ...good, headline: 'Join our free webinar and learn how to grow your business fast' },
  });
  // Invalid: no page
  put('ad', { id: 'mock_ad5', adset_id: 'mock_as3', name: 'No page', creative: { ...good, page_id: '' } });
  // Empty ad set
  put('adset', {
    id: 'mock_as4', campaign_id: 'mock_c2', name: 'Interest - Marketing',
    optimization_goal: 'LEAD_GENERATION', start_time: iso(1),
  });
}
seed();

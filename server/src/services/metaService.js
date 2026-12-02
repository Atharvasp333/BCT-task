// Real implementation against the Meta Marketing API. Same interface as mockService.
import { config } from '../config.js';
import { api } from './metaClient.js';
import { AppError } from '../utils/errors.js';
import { mergeNode, withDefaults } from '../utils/node.js';
import {
  DEFAULTS, DEFAULT_BILLING_EVENT, OPTIMIZATION_GOALS, BID_AMOUNT_STRATEGIES,
} from '../validation/schemas.js';

const ACCT = config.accountId;
const pos = (v) => Number(v) > 0;
const num = (v) => (v == null || v === '' ? null : Number(v));
// Meta returns "+0530"; JS Date (esp. Safari) wants "+05:30"
const isoFix = (s) => (s ? s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2') : null);

// Currencies whose minor unit is the base unit (offset 1). All others use 100.
const OFFSET_1 = new Set(['CLP', 'COP', 'CRC', 'HUF', 'ISK', 'IDR', 'JPY', 'KRW', 'PYG', 'TWD', 'VND']);

// ---------- fields ----------
const CAMP_FIELDS = 'id,name,objective,status,effective_status,buying_type,daily_budget,lifetime_budget,bid_strategy,special_ad_categories';
const ADSET_FIELDS = 'id,campaign_id,name,status,effective_status,daily_budget,lifetime_budget,optimization_goal,billing_event,bid_amount,bid_strategy,start_time,end_time,targeting';
const AD_FIELDS = 'id,adset_id,name,status,effective_status,ad_review_feedback,creative{id,image_hash,image_url,thumbnail_url,object_story_spec}';
const LIVE_STATUSES = JSON.stringify([
  'ACTIVE', 'PAUSED', 'PENDING_REVIEW', 'DISAPPROVED', 'PREAPPROVED', 'PENDING_BILLING_INFO',
  'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'IN_PROCESS', 'WITH_ISSUES',
]);

// Single-object reads (after create/duplicate) use nested fields; the whole tree uses flat edge queries (see listTree)
const NESTED = { a: 25, d: 25 };
const nodeFields = (type) => {
  const ads = `ads.limit(${NESTED.d}){${AD_FIELDS}}`;
  const adsets = `adsets.limit(${NESTED.a}){${ADSET_FIELDS},${ads}}`;
  return { campaign: `${CAMP_FIELDS},${adsets}`, adset: `${ADSET_FIELDS},${ads}`, ad: AD_FIELDS }[type];
};
// ---------- Meta -> internal ----------
function fromAd(a) {
  const c = a.creative || {};
  const spec = c.object_story_spec || {};
  const ld = spec.link_data || {};
  const cta = ld.call_to_action || {};
  return {
    id: a.id,
    adset_id: a.adset_id,
    name: a.name,
    status: a.status,
    effective_status: a.effective_status || null,
    review_feedback: a.ad_review_feedback || null,
    creative: {
      creative_id: c.id || null,
      image_hash: c.image_hash || ld.image_hash || null,
      image_url: c.image_url || ld.picture || c.thumbnail_url || null,
      headline: ld.name || '',
      primary_text: ld.message || '',
      description: ld.description || '',
      cta_type: cta.type || null,
      link_url: ld.link || cta.value?.link || '',
      page_id: spec.page_id || '',
    },
  };
}

function fromAdSet(a) {
  const t = a.targeting || {};
  return {
    id: a.id,
    campaign_id: a.campaign_id,
    name: a.name,
    status: a.status,
    effective_status: a.effective_status || null,
    daily_budget: num(a.daily_budget),
    lifetime_budget: num(a.lifetime_budget),
    optimization_goal: a.optimization_goal || null,
    billing_event: a.billing_event || null,
    bid_amount: num(a.bid_amount),
    bid_strategy: a.bid_strategy || null,
    start_time: isoFix(a.start_time),
    end_time: isoFix(a.end_time),
    targeting: {
      countries: t.geo_locations?.countries || [],
      age_min: t.age_min ?? null,
      age_max: t.age_max ?? null,
      genders: t.genders || [],
    },
    ads: (a.ads?.data || []).map(fromAd),
  };
}

function fromCampaign(c) {
  const daily = num(c.daily_budget);
  const life = num(c.lifetime_budget);
  return {
    id: c.id,
    name: c.name,
    objective: c.objective,
    status: c.status,
    effective_status: c.effective_status || null,
    buying_type: c.buying_type || 'AUCTION',
    budget_type: pos(daily) ? 'DAILY' : pos(life) ? 'LIFETIME' : 'NONE',
    daily_budget: daily,
    lifetime_budget: life,
    bid_strategy: c.bid_strategy || null,
    special_ad_categories: c.special_ad_categories || [],
    adsets: (c.adsets?.data || []).map(fromAdSet),
  };
}

const FROM = { campaign: fromCampaign, adset: fromAdSet, ad: fromAd };

// ---------- pagination ----------
// Follows paging.next for a connection { data, paging }
async function drain(conn) {
  if (!conn) return { data: [] };
  const data = [...(conn.data || [])];
  let next = conn.paging?.next;
  while (next) {
    const page = await api.getUrl(next);
    data.push(...(page.data || []));
    next = page.paging?.next;
  }
  return { data };
}

async function drainChildren(type, node) {
  if (type === 'campaign') {
    node.adsets = await drain(node.adsets);
    for (const a of node.adsets.data) a.ads = await drain(a.ads);
  } else if (type === 'adset') {
    node.ads = await drain(node.ads);
  }
  return node;
}

async function getNode(type, id) {
  const raw = await api.get(id, { fields: nodeFields(type) });
  return FROM[type](await drainChildren(type, raw));
}

// ---------- account info (cached 5 min) ----------
let acctCache = null;
async function accountInfo() {
  if (acctCache && Date.now() - acctCache.at < 300_000) return acctCache.data;
  const base = 'name,account_status,currency,timezone_name,disable_reason';
  let r;
  try {
    r = await api.get(ACCT, { fields: `${base},min_daily_budget` });
  } catch (e) {
    if (e.code !== 'INVALID_PARAMETER') throw e;
    r = await api.get(ACCT, { fields: base }); // min_daily_budget not readable for this account
  }
  const data = {
    accountName: r.name,
    accountId: ACCT.replace(/^act_/, ''),
    accountStatus: r.account_status,
    disableReason: r.disable_reason ?? null,
    currency: r.currency,
    currencyOffset: OFFSET_1.has(r.currency) ? 1 : 100,
    timezone: r.timezone_name,
    minDailyBudget: num(r.min_daily_budget),
  };
  acctCache = { at: Date.now(), data };
  return data;
}

// ---------- tree cache (20s, dropped on every write) ----------
let treeCache = null;
const invalidate = () => { treeCache = null; };

// ---------- internal -> Meta ----------
// Budget is authoritative via budget_type when present; otherwise inferred.
// Only ever one of daily/lifetime is returned.
function budgetFields(o) {
  const t = o.budget_type ?? (pos(o.daily_budget) ? 'DAILY' : pos(o.lifetime_budget) ? 'LIFETIME' : 'NONE');
  if (t === 'DAILY' && pos(o.daily_budget)) return { daily_budget: Number(o.daily_budget) };
  if (t === 'LIFETIME' && pos(o.lifetime_budget)) return { lifetime_budget: Number(o.lifetime_budget) };
  return {};
}

function campaignBody(c, { create }) {
  const b = {};
  if (c.name != null) b.name = c.name;
  if (create) {
    b.objective = c.objective; // objective is immutable after creation
    b.status = c.status || 'PAUSED';
    b.special_ad_categories = c.special_ad_categories ?? [];
  } else {
    if (c.status) b.status = c.status;
    if (c.special_ad_categories) b.special_ad_categories = c.special_ad_categories;
  }
  const budget = budgetFields(c);
  Object.assign(b, budget);
  // Live finding: Meta wants this flag on the CAMPAIGN when it has no campaign budget (not on the ad set)
  if (create && !Object.keys(budget).length) b.is_adset_budget_sharing_enabled = false;
  // CBO: campaign budget needs a bid strategy (default: no bid cap, so bid_amount is never required)
  if (Object.keys(budget).length || c.bid_strategy) b.bid_strategy = c.bid_strategy || 'LOWEST_COST_WITHOUT_CAP';
  return b;
}

function targetingBody(t = {}) {
  const d = DEFAULTS.adset.targeting;
  return {
    geo_locations: { countries: t.countries?.length ? t.countries : d.countries },
    age_min: t.age_min ?? d.age_min,
    age_max: t.age_max ?? d.age_max,
    ...(t.genders?.length ? { genders: t.genders } : {}),
    targeting_automation: { advantage_audience: 0 },
  };
}

function adsetCreateBody(a, camp) {
  const cbo = camp.budget_type !== 'NONE';
  const b = {
    campaign_id: a.campaign_id,
    name: a.name,
    billing_event: a.billing_event || DEFAULT_BILLING_EVENT,
    optimization_goal: a.optimization_goal || OPTIMIZATION_GOALS[camp.objective]?.[0],
    targeting: targetingBody(a.targeting),
    start_time: a.start_time || undefined,
    end_time: a.end_time || undefined,
    status: a.status || 'PAUSED',
  };
  let strategy = camp.bid_strategy;
  if (!cbo) {
    // Budget lives on the ad set; never sent when the campaign has one (CBO)
    Object.assign(b, budgetFields(a));
    strategy = a.bid_strategy || 'LOWEST_COST_WITHOUT_CAP';
    b.bid_strategy = strategy;
  }
  if (BID_AMOUNT_STRATEGIES.includes(strategy) && pos(a.bid_amount)) b.bid_amount = Number(a.bid_amount);
  // Lead campaigns need the page the form belongs to
  if (camp.objective === 'OUTCOME_LEADS' && config.pageId) b.promoted_object = { page_id: config.pageId };
  // Live finding: engagement ad sets need an ON_POST destination and the page as promoted object
  if (camp.objective === 'OUTCOME_ENGAGEMENT' && config.pageId) {
    b.destination_type = 'ON_POST';
    b.promoted_object = { page_id: config.pageId };
  }
  return b;
}

function adsetUpdateBody(p, curTargeting) {
  const b = {};
  for (const k of ['name', 'status', 'optimization_goal', 'bid_strategy', 'start_time', 'end_time']) {
    if (p[k] != null) b[k] = p[k];
  }
  Object.assign(b, budgetFields(p));
  if (pos(p.bid_amount)) b.bid_amount = Number(p.bid_amount);
  if (p.targeting) b.targeting = targetingBody({ ...curTargeting, ...p.targeting });
  return b;
}

const hasBudget = (b) => 'daily_budget' in b || 'lifetime_budget' in b;

// Ad set ids whose campaign owns the budget (CBO). Batched via ?ids=.
async function cboIds(adsetIds) {
  const out = new Set();
  for (let i = 0; i < adsetIds.length; i += 50) {
    const chunk = adsetIds.slice(i, i + 50);
    const r = await api.get('', { ids: chunk.join(','), fields: 'campaign{daily_budget,lifetime_budget}' });
    for (const id of chunk) {
      const c = r[id]?.campaign;
      if (c && (pos(c.daily_budget) || pos(c.lifetime_budget))) out.add(id);
    }
  }
  return out;
}

const CBO_MSG = 'This ad set uses the campaign budget (CBO), so an ad set budget cannot be set.';

// Creative never includes instagram_actor_id: pages without a linked Instagram account would be rejected
function creativeBody(c, name) {
  return {
    name: `${name} - creative`,
    object_story_spec: {
      page_id: c.page_id || config.pageId,
      link_data: {
        image_hash: c.image_hash,
        link: c.link_url,
        message: c.primary_text,
        name: c.headline,
        description: c.description || undefined,
        call_to_action: { type: c.cta_type || 'LEARN_MORE', value: { link: c.link_url } },
      },
    },
  };
}

async function makeCreative(c, name) {
  const r = await api.post(`${ACCT}/adcreatives`, creativeBody(c, name));
  return r.id;
}

// ---------- public interface ----------
// Fetches one account edge with paging.next handled; archived items are excluded unless asked for
async function fetchEdge(edge, fields, limit, archived) {
  const params = { fields, limit };
  if (!archived) params.effective_status = LIVE_STATUSES;
  const out = [];
  let page = await api.get(`${ACCT}/${edge}`, params);
  for (;;) {
    out.push(...(page.data || []));
    if (!page.paging?.next) break;
    page = await api.getUrl(page.paging.next);
  }
  return out;
}

// Live finding: one deeply nested campaigns->adsets->ads query timed out for ~25 campaigns (about 300s with
// retries). Three flat edge queries return the same data in 1-3s and are much cheaper for rate limits.
async function listTree({ archived = false, fresh = false } = {}) {
  const key = archived ? 'all' : 'live';
  if (!fresh && treeCache?.key === key && Date.now() - treeCache.at < 20_000) return structuredClone(treeCache.data);

  const [camps, sets, ads] = await Promise.all([
    fetchEdge('campaigns', CAMP_FIELDS, 100, archived),
    fetchEdge('adsets', ADSET_FIELDS, 100, archived),
    fetchEdge('ads', AD_FIELDS, 50, archived),
  ]);
  const adsBySet = new Map();
  for (const a of ads) adsBySet.set(a.adset_id, [...(adsBySet.get(a.adset_id) || []), fromAd(a)]);
  const setsByCamp = new Map();
  for (const s of sets) {
    const node = { ...fromAdSet(s), ads: adsBySet.get(s.id) || [] };
    setsByCamp.set(s.campaign_id, [...(setsByCamp.get(s.campaign_id) || []), node]);
  }
  const out = camps.map((c) => ({ ...fromCampaign(c), adsets: setsByCamp.get(c.id) || [] }));
  treeCache = { key, at: Date.now(), data: out };
  return structuredClone(out);
}
async function createCampaign(data) {
  const d = withDefaults('campaign', data);
  const r = await api.post(`${ACCT}/campaigns`, campaignBody(d, { create: true }));
  return getNode('campaign', r.id);
}

async function updateCampaign(id, patch) {
  await api.post(id, campaignBody(patch, { create: false }));
  return getNode('campaign', id);
}

async function createAdSet(data) {
  const d = withDefaults('adset', data);
  const camp = fromCampaign(await api.get(d.campaign_id, { fields: CAMP_FIELDS }));
  const r = await api.post(`${ACCT}/adsets`, adsetCreateBody(d, camp));
  return getNode('adset', r.id);
}

async function updateAdSet(id, patch) {
  const cur = patch.targeting ? await getNode('adset', id) : null;
  const body = adsetUpdateBody(patch, cur?.targeting);
  if (hasBudget(body) && (await cboIds([id])).has(id)) throw new AppError(409, 'CBO_CONFLICT', CBO_MSG);
  await api.post(id, body);
  return getNode('adset', id);
}

// Creates the adcreative first, then the ad
async function createAd(data) {
  const d = withDefaults('ad', data);
  const creative_id = await makeCreative(d.creative, d.name);
  const r = await api.post(`${ACCT}/ads`, {
    name: d.name,
    adset_id: d.adset_id,
    creative: { creative_id },
    status: d.status || 'PAUSED',
  });
  return getNode('ad', r.id);
}

// Creatives are immutable on Meta: a creative change creates a new creative
async function updateAd(id, patch) {
  const body = {};
  if (patch.name != null) body.name = patch.name;
  if (patch.status) body.status = patch.status;
  if (patch.creative) {
    const cur = await getNode('ad', id);
    const merged = mergeNode(cur, { creative: patch.creative }).creative;
    body.creative = { creative_id: await makeCreative(merged, patch.name || cur.name) };
  }
  await api.post(id, body);
  return getNode('ad', id);
}

async function uploadImage(fileBuffer, filename) {
  const r = await api.post(`${ACCT}/adimages`, { bytes: fileBuffer.toString('base64'), name: filename });
  const img = Object.values(r.images || {})[0];
  if (!img?.hash) throw new AppError(502, 'UPLOAD_FAILED', 'Meta did not return an image hash');
  let url = img.url;
  try {
    // Follow-up read gives a stable preview URL
    const g = await api.get(`${ACCT}/adimages`, { hashes: JSON.stringify([img.hash]), fields: 'hash,url,permalink_url' });
    url = g.data?.[0]?.permalink_url || g.data?.[0]?.url || url;
  } catch { /* the upload URL is still usable */ }
  return { image_hash: img.hash, image_url: url };
}

const COPY_KEY = { campaign: 'copied_campaign_id', adset: 'copied_adset_id', ad: 'copied_ad_id' };

async function duplicate(type, id, { deep = true } = {}) {
  try {
    const r = await api.post(`${id}/copies`, {
      deep_copy: deep,
      status_option: 'PAUSED',
      rename_options: { rename_suffix: ' - Copy' },
    });
    const newId = r[COPY_KEY[type]] || r.ad_object_ids?.[0]?.copied_id;
    if (!newId) throw new AppError(502, 'COPY_FAILED', 'Meta did not return the copied object id');
    return await getNode(type, newId); // re-fetch: /copies only returns ids
  } catch (e) {
    if (type !== 'ad' || e.code === 'INVALID_TOKEN' || e.code === 'RATE_LIMITED') throw e;
    // Ad copies can be restricted: rebuild the ad from its fetched fields
    const src = await getNode('ad', id);
    return createAd({ adset_id: src.adset_id, name: `${src.name} - Copy`, status: 'PAUSED', creative: src.creative });
  }
}

const toForm = (o) =>
  new URLSearchParams(
    Object.entries(o).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]),
  ).toString();

async function bulkUpdate(type, ids, patch) {
  let body;
  if (type === 'campaign') body = campaignBody(patch, { create: false });
  else if (type === 'adset') body = adsetUpdateBody(patch);
  else {
    if (patch.creative) {
      throw new AppError(400, 'UNSUPPORTED', 'Bulk creative edits are not supported; update ads individually');
    }
    body = {};
    if (patch.name != null) body.name = patch.name;
    if (patch.status) body.status = patch.status;
  }

  // Never send a budget to an ad set whose campaign owns it
  let blocked = [];
  let targets = ids;
  if (type === 'adset' && hasBudget(body)) {
    const cbo = await cboIds(ids);
    blocked = ids.filter((id) => cbo.has(id))
      .map((id) => ({ id, success: false, error: { code: 'CBO_CONFLICT', message: CBO_MSG } }));
    targets = ids.filter((id) => !cbo.has(id));
  }

  const form = toForm(body);
  const done = targets.length
    ? await api.batch(targets.map((id) => ({ id, method: 'POST', relative_url: id, body: form })))
    : [];
  return ids.map((id) => [...blocked, ...done].find((r) => r.id === id));
}

const bulkStatus = (type, ids, status) => bulkUpdate(type, ids, { status });

// Any write drops the tree cache, even when it fails half way
const write = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } finally {
    invalidate();
  }
};

export default {
  listTree,
  accountInfo,
  createCampaign: write(createCampaign),
  updateCampaign: write(updateCampaign),
  createAdSet: write(createAdSet),
  updateAdSet: write(updateAdSet),
  createAd: write(createAd),
  updateAd: write(updateAd),
  uploadImage,
  duplicate: write(duplicate),
  bulkUpdate: write(bulkUpdate),
  bulkStatus: write(bulkStatus),
};


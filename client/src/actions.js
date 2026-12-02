// All data mutations and cross-cutting UI actions.
import toast from 'react-hot-toast';
import { api } from './api.js';
import { useStore } from './store.js';
import { findNode, patchNodes } from './utils/tree.js';
import { activationIssues } from './utils/activation.js';
import { buildDefaults, toPayload } from './utils/nodeModel.js';
import { TYPE_LABEL, TYPE_PLURAL } from './constants.js';
import { setAccount } from './utils/format.js';

export const SPEND_GUARD_MESSAGE = 'Activation disabled by LIVE_SPEND_GUARD';
const spendGuarded = () => !!get().health?.spendGuard;

const get = () => useStore.getState();
const set = (p) => useStore.setState(p);
const isDesktop = () => window.innerWidth >= 1024;

// ---------- loading ----------
// Refetches the tree. Selection and expansion state are kept. fresh=true skips the server's 20s cache.
export async function loadTree({ silent = false, fresh = false } = {}) {
  // While Meta is throttling, background refreshes would only extend the penalty
  const rl = get().rateLimit;
  if (silent && rl && rl.until > Date.now()) return;
  set(silent ? { refreshing: true } : { loading: true });
  try {
    const tree = await api.tree({ archived: get().statusFilter.includes('ARCHIVED'), fresh });
    const first = !get().loaded;
    const patch = { tree, loaded: true, error: null, tokenError: null, rateLimit: null };
    if (first) patch.expanded = Object.fromEntries(tree.flatMap((c) => [c.id, ...c.adsets.map((a) => a.id)]).map((id) => [id, true]));
    set(patch);
    const sel = get().selected;
    if (sel && !sel.mode && !findNode(tree, sel.type, sel.id)) set({ selected: null, dirty: false });
  } catch (e) {
    set({ error: e });
    if (silent) toast.error(e.message);
  } finally {
    set({ loading: false, refreshing: false });
  }
}

// Health carries currency and time zone, so it loads before the tree
export async function loadHealth() {
  try {
    const health = await api.health();
    setAccount(health);
    set({ health });
  } catch { /* shown via the tree/token banner */ }
}

export const retryLoad = async () => {
  await loadHealth();
  await loadTree({ fresh: true });
};

// Meta rejected a budget as too low: learn the minimum from its message (best effort)
export function learnMinBudget(message) {
  const m = /minimum/i.test(message || '') && message.match(/(?:[₹$€£]|[A-Z]{3}\s)\s?([\d,]+(?:\.\d+)?)/);
  const h = get().health;
  if (!m || !h) return;
  const next = { ...h, minDailyBudget: Math.round(parseFloat(m[1].replace(/,/g, '')) * (h.currencyOffset || 100)) };
  setAccount(next);
  set({ health: next });
}

// ---------- dialogs / selection ----------
export const askConfirm = (opts) => set({ confirm: opts });
export const closeConfirm = () => set({ confirm: null });

export function applySelect(target) {
  set({ selected: target, dirty: false, drawerOpen: isDesktop() });
}

export function requestSelect(target) {
  const { selected, dirty } = get();
  const same = selected && !selected.mode && !target.mode && selected.id === target.id && selected.type === target.type;
  if (same) return;
  if (!dirty) return applySelect(target);
  askConfirm({
    title: 'Discard unsaved changes?',
    message: 'You have unsaved changes on this item. If you switch now they will be lost.',
    confirmLabel: 'Discard changes',
    danger: true,
    onConfirm: () => applySelect(target),
  });
}

export const startCreate = (type, parentId = null) => {
  if (parentId) expand([parentId]);
  requestSelect({ type, mode: 'create', parentId, nonce: Date.now() });
};

export const expand = (ids) =>
  set((s) => ({ expanded: { ...s.expanded, ...Object.fromEntries(ids.map((id) => [id, true])) } }));

function expandPath(type, id) {
  const f = findNode(get().tree, type, id);
  if (!f) return;
  expand([f.campaign.id, ...(type === 'ad' ? [f.parent.id] : []), id]);
}

export function highlight(id) {
  set({ highlightId: id });
  setTimeout(() => get().highlightId === id && set({ highlightId: null }), 2500);
}

export const addSessionImage = (img) =>
  set((s) => ({
    sessionImages: s.sessionImages.some((i) => i.image_hash === img.image_hash)
      ? s.sessionImages : [...s.sessionImages, img],
  }));

// ---------- reporting ----------
function reportResults(results, okText, failVerb = 'updated') {
  const okN = results.filter((r) => r.success).length;
  const bad = results.filter((r) => !r.success);
  if (!bad.length) return toast.success(okText(okN));
  const reason = bad[0].error?.message;
  const msg = `${okN} ${failVerb}, ${bad.length} failed${reason ? `: ${reason}` : ''}`;
  return okN ? toast(msg, { icon: '⚠️', duration: 6000 }) : toast.error(msg, { duration: 6000 });
}

// ---------- save (create / edit) ----------
export async function saveNode({ type, mode, id, payload }) {
  const data = mode === 'create' ? await api.create(type, payload) : await api.update(type, id, payload);
  await loadTree({ silent: true });
  if (mode === 'create') {
    expandPath(type, data.id);
    applySelect({ type, id: data.id });
    highlight(data.id);
  }
  return data;
}

export async function quickCreateAdSet(campaign) {
  const draft = buildDefaults('adset', { parent: campaign, count: campaign.adsets?.length || 0 });
  const payload = toPayload('adset', draft, { mode: 'create', parent: campaign });
  set({ busy: true });
  try {
    const data = await api.create('adset', payload);
    await loadTree({ silent: true });
    expandPath('adset', data.id);
    requestSelect({ type: 'adset', id: data.id });
    toast.success('Default ad set created. Next, add an ad to it.');
  } catch (e) {
    toast.error(e.message);
  } finally {
    set({ busy: false });
  }
}

// ---------- status ----------
export function requestStatus(type, ids, status, { confirmed = false } = {}) {
  if (status === 'ARCHIVED' && !confirmed) {
    return askConfirm({
      title: `Archive ${ids.length} ${ids.length === 1 ? TYPE_LABEL[type].toLowerCase() : TYPE_PLURAL[type]}?`,
      message: 'Archived items stop delivering and are hidden from most views.',
      confirmLabel: 'Archive',
      danger: true,
      onConfirm: () => requestStatus(type, ids, status, { confirmed: true }),
    });
  }
  if (status === 'ACTIVE') {
    if (spendGuarded()) return toast.error(SPEND_GUARD_MESSAGE);
    const { tree } = get();
    const blocked = [];
    const validIds = [];
    for (const id of ids) {
      const issues = activationIssues(tree, type, id);
      if (issues.length) blocked.push({ id, name: findNode(tree, type, id)?.node.name || id, issues });
      else validIds.push(id);
    }
    if (blocked.length) return set({ blocked: { type, status, blocked, validIds } });
  }
  return runStatus(type, ids, status);
}

// Optimistic update with rollback of failed items
export async function runStatus(type, ids, status) {
  if (!ids.length) return [];
  if (status === 'ACTIVE' && spendGuarded()) return toast.error(SPEND_GUARD_MESSAGE);
  const prev = Object.fromEntries(ids.map((id) => [id, findNode(get().tree, type, id)?.node.status]));
  set((s) => ({ tree: patchNodes(s.tree, type, ids, () => ({ status })), busy: true }));
  let results = [];
  try {
    ({ results } = await api.bulkStatus(type, ids, status));
  } catch (e) {
    results = ids.map((id) => ({ id, success: false, error: { message: e.message } }));
  }
  const failed = results.filter((r) => !r.success).map((r) => r.id);
  if (failed.length) set((s) => ({ tree: patchNodes(s.tree, type, failed, (n) => ({ status: prev[n.id] })) }));
  const verb = { ACTIVE: 'Activated', PAUSED: 'Paused', ARCHIVED: 'Archived' }[status];
  reportResults(results, (n) => `${verb} ${n} ${n === 1 ? TYPE_LABEL[type].toLowerCase() : TYPE_PLURAL[type]}`);
  set({ busy: false });
  loadTree({ silent: true });
  return results;
}

// ---------- duplicate ----------
export async function duplicateNode(type, id, { deep = true } = {}) {
  const data = await api.duplicate(type, id, deep);
  await loadTree({ silent: true });
  expandPath(type, data.id);
  requestSelect({ type, id: data.id });
  highlight(data.id);
  toast.success(`Duplicated as "${data.name}"`);
  return data;
}

export async function bulkDuplicate(type, ids, deep) {
  set({ busy: true });
  const results = [];
  for (const id of ids) {
    try {
      await api.duplicate(type, id, deep);
      results.push({ id, success: true });
    } catch (e) {
      results.push({ id, success: false, error: { message: e.message } });
    }
  }
  await loadTree({ silent: true });
  reportResults(results, (n) => `Duplicated ${n} ${n === 1 ? TYPE_LABEL[type].toLowerCase() : TYPE_PLURAL[type]}`, 'duplicated');
  set({ busy: false, checked: { type: null, ids: [] } });
}

// ---------- bulk edit ----------
async function pool(items, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

// items: [{ id, patch }] -> per-item results. Identical patches go in one bulk call.
export async function applyBulk(type, items) {
  const results = [];
  const needsEach = type === 'ad' && items.some((i) => i.patch.creative); // creatives are per-ad on Meta
  if (needsEach) {
    await pool(items, 4, async ({ id, patch }) => {
      try {
        await api.update(type, id, patch);
        results.push({ id, success: true });
      } catch (e) {
        results.push({ id, success: false, error: { message: e.message, code: e.code, details: e.details } });
      }
    });
  } else {
    const groups = new Map();
    for (const it of items) {
      const key = JSON.stringify(it.patch);
      groups.set(key, [...(groups.get(key) || []), it.id]);
    }
    for (const [key, ids] of groups) {
      try {
        results.push(...(await api.bulkUpdate(type, ids, JSON.parse(key))).results);
      } catch (e) {
        ids.forEach((id) => results.push({ id, success: false, error: { message: e.message } }));
      }
    }
  }
  await loadTree({ silent: true });
  return results;
}

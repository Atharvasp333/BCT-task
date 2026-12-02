// Thin axios wrapper for the Graph API: auth, retries, rate-limit awareness, error normalization.
import axios from 'axios';
import { config } from '../config.js';
import { AppError, mapMetaError, isRateLimit, itemError } from '../utils/errors.js';
import { spendGuardOn, SPEND_GUARD_MESSAGE } from '../utils/spendGuard.js';

const MAX_RETRIES = 3;
const BATCH_SIZE = 50;
const USAGE_LIMIT = 80; // percent

const http = axios.create({
  baseURL: `https://graph.facebook.com/${config.apiVersion}`,
  timeout: config.timeoutMs,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const redact = (s) => String(s).replace(/access_token=[^&]+/g, 'access_token=***');

function debug(method, url, params) {
  if (config.logLevel !== 'debug') return;
  const { access_token, ...safe } = params || {};
  console.debug(`[meta] ${method} ${redact(url)}`, JSON.stringify(safe));
}

// ---------- rate-limit usage (x-app-usage, x-business-use-case-usage, x-ad-account-usage) ----------
let usage = { pct: 0, at: 0, regain: 0 }; // regain = minutes until Meta lifts a throttle
export const getUsagePct = () => (Date.now() - usage.at < 60_000 ? usage.pct : 0);

const parseJson = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };

function readUsage(headers = {}) {
  let pct = 0;
  const nums = (u) => [u?.call_count, u?.total_cputime, u?.total_time, u?.acc_id_util_pct].filter(Number.isFinite);
  const app = parseJson(headers['x-app-usage']);
  const acct = parseJson(headers['x-ad-account-usage']);
  const biz = parseJson(headers['x-business-use-case-usage']);
  pct = Math.max(pct, ...nums(app), ...nums(acct));
  let regain = 0;
  for (const list of Object.values(biz || {})) {
    for (const u of list) {
      pct = Math.max(pct, ...nums(u));
      regain = Math.max(regain, u.estimated_time_to_regain_access || 0);
    }
  }
  if (pct > 0 || usage.pct > 0) usage = { pct, at: Date.now(), regain };
}

// ---------- spend guard backstop: no request may set ACTIVE while guarded ----------
function activates(data) {
  if (!data) return false;
  if (data.status === 'ACTIVE' || data.status_option === 'ACTIVE') return true;
  if (Array.isArray(data.batch)) return data.batch.some((b) => /(^|&)(status|status_option)=ACTIVE(&|$)/.test(b.body || ''));
  return false;
}

// Circuit breaker: once Meta throttles us, stop calling until the reported time. Every call made
// while throttled can extend the penalty, so requests fail locally instead.
let blockedUntil = 0;
let lastRate = null; // Meta's own error details for the throttle that started the block

// Always quotes Meta's original wording so the real reason is visible, not just our summary
function rateError() {
  const mins = Math.max(1, Math.ceil((blockedUntil - Date.now()) / 60000));
  const at = new Date(blockedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const d = lastRate || {};
  const official = d.meta_message
    ? ` Meta said: "${d.meta_message}" (code ${d.meta_code}/${d.meta_subcode ?? '-'}, trace ${d.fbtrace_id ?? '-'}).`
    : '';
  return new AppError(429, 'RATE_LIMITED',
    `Meta rate limit reached. Access returns in about ${mins} minute(s) (around ${at}).${official}`,
    { ...d, retry_after_minutes: mins, retry_at: new Date(blockedUntil).toISOString() });
}

function normalize(err) {
  if (err.response) {
    const e = mapMetaError(err.response.data?.error, err.response.status);
    const d = e.details || {};
    // Full Meta error in the server terminal (the token is never part of it)
    console.warn(`[meta] HTTP ${err.response.status} code=${d.meta_code}/${d.meta_subcode ?? '-'} "${d.meta_message}" trace=${d.fbtrace_id ?? '-'} usage=${JSON.stringify({ pct: usage.pct, regain_min: usage.regain })}`);
    if (e.code === 'RATE_LIMITED') {
      blockedUntil = Date.now() + Math.max(usage.regain, 1) * 60_000;
      lastRate = d;
      return rateError();
    }
    return e;
  }
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    return new AppError(504, 'NETWORK_ERROR', 'Meta did not respond in time. Please retry.');
  }
  return new AppError(502, 'NETWORK_ERROR', `Could not reach Meta: ${err.message}`);
}

// Retries on network errors, 5xx and rate-limit codes (exponential backoff).
// Note: a retried POST after a 5xx could in rare cases create a duplicate.
async function request({ method = 'GET', url, params, data, absolute = false, retries = MAX_RETRIES }) {
  if (!config.token) throw new AppError(500, 'CONFIG_ERROR', 'META_ACCESS_TOKEN is not set');
  if (Date.now() < blockedUntil) throw rateError();
  if (method === 'POST' && spendGuardOn() && activates(data)) throw new AppError(403, 'SPEND_GUARD', SPEND_GUARD_MESSAGE);
  const fullParams = absolute ? undefined : { ...params, access_token: config.token };

  for (let attempt = 0; ; attempt++) {
    if (getUsagePct() >= USAGE_LIMIT) await sleep(1500); // back off while near the limit
    debug(method, url, fullParams);
    try {
      const res = await http.request({ method, url, params: fullParams, data });
      readUsage(res.headers);
      return res.data;
    } catch (err) {
      readUsage(err.response?.headers);
      const status = err.response?.status;
      const metaCode = err.response?.data?.error?.code;
      // "Reduce the amount of data" is a size problem, not a transient one: fail fast so callers can shrink the query
      const tooBig = /reduce the amount of data/i.test(err.response?.data?.error?.message || '');
      // A long throttle (minutes) will not clear within our backoff, so fail fast
      const longThrottle = isRateLimit(metaCode) && usage.regain > 1;
      const retryable = !tooBig && !longThrottle && (!err.response || status >= 500 || isRateLimit(metaCode));
      // retrying a throttled call only extends the penalty, so rate limits get a single retry
      if (retryable && attempt < (isRateLimit(metaCode) ? Math.min(1, retries) : retries)) {
        await sleep(500 * 2 ** attempt + Math.random() * 250);
        continue;
      }
      throw normalize(err);
    }
  }
}

function parseBatchItem(id, r) {
  if (!r) return { id, success: false, error: { code: 'BATCH_NO_RESPONSE', message: 'No response from Meta for this item' } };
  let body = {};
  try { body = JSON.parse(r.body); } catch { /* keep empty */ }
  if (r.code >= 200 && r.code < 300 && !body.error) return { id, success: true };
  const e = mapMetaError(body.error, r.code);
  return { id, success: false, error: itemError(e) };
}

export const api = {
  get: (path, params, opts = {}) => request({ url: `/${path}`, params, ...opts }),
  post: (path, data, params) => request({ method: 'POST', url: `/${path}`, data, params }),
  getUrl: (url, opts = {}) => request({ url, absolute: true, ...opts }), // paging.next URLs already carry the token

  // ops: [{ id, method, relative_url, body }] -> [{ id, success, error? }] (mapped by index)
  async batch(ops) {
    const out = [];
    for (let i = 0; i < ops.length; i += BATCH_SIZE) {
      const chunk = ops.slice(i, i + BATCH_SIZE);
      try {
        const res = await request({
          method: 'POST',
          url: '/',
          data: { batch: chunk.map(({ method, relative_url, body }) => ({ method, relative_url, body })) },
        });
        chunk.forEach((op, j) => out.push(parseBatchItem(op.id, res[j])));
      } catch (e) {
        chunk.forEach((op) => out.push({ id: op.id, success: false, error: itemError(e) }));
      }
    }
    return out;
  },
};

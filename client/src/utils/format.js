export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const humanize = (s) => cap(String(s || '').toLowerCase().replace(/_/g, ' '));

// ---------- account settings (set from /api/health) ----------
let CUR = { code: 'INR', symbol: '₹', factor: 100, min: null }; // factor = minor units per major unit
let TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function setAccount(h) {
  if (!h) return;
  if (h.currency) {
    let symbol = h.currency;
    try {
      symbol = new Intl.NumberFormat('en', { style: 'currency', currency: h.currency, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0).find((p) => p.type === 'currency')?.value || h.currency;
    } catch { /* unknown currency: show the code */ }
    CUR = { code: h.currency, symbol, factor: h.currencyOffset || 100, min: h.minDailyBudget ?? null };
  }
  if (h.timezone) TZ = h.timezone;
}
export const currencySymbol = () => CUR.symbol;
export const getAccountTz = () => TZ;
export const minDailyBudget = () => CUR.min;

// Sensible starting budget in minor units: 5x the account minimum, else a fixed fallback
export const defaultBudget = () =>
  CUR.min ? Math.ceil((CUR.min * 5) / CUR.factor) * CUR.factor : CUR.code === 'INR' ? 50000 : 1000;

// ---------- money (API uses minor units; UI shows the major unit) ----------
export const fmtMoney = (p) =>
  p == null || p === '' ? '-'
    : `${CUR.symbol}${(Number(p) / CUR.factor).toLocaleString(undefined, { maximumFractionDigits: CUR.factor === 1 ? 0 : 2 })}`;
export const rupeeText = (p) => (p == null || p === '' ? '' : String(Number(p) / CUR.factor));
export const parsePaise = (text) => {
  const n = parseFloat(text);
  return Number.isNaN(n) ? null : Math.round(n * CUR.factor);
};

// ---------- dates (always in the ad account's timezone, sent as ISO 8601 with offset) ----------
const offsetMs = (tz, ms) => {
  const v = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName').value; // "GMT+05:30" | "GMT"
  const m = v.match(/([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60000 : 0;
};
const parts = (ms, tz = TZ) => Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
);
function isoWithOffset(ms) {
  const p = parts(ms);
  const off = offsetMs(TZ, ms);
  const sign = off < 0 ? '-' : '+';
  const a = Math.abs(off) / 60000;
  const pad = (n) => String(n).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

// ISO -> value for <input type="datetime-local"> in the account timezone
export function toLocalInput(iso) {
  const ms = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(ms)) return '';
  const p = parts(ms);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
// datetime-local value (wall time in the account timezone) -> ISO with offset
export function fromLocalInput(s) {
  if (!s) return null;
  const [d, t] = s.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, day, hh, mm);
  let ms = guess - offsetMs(TZ, guess);
  ms = guess - offsetMs(TZ, ms); // second pass settles DST edges
  return isoWithOffset(ms);
}
export function tomorrowAt9() {
  const p = parts(Date.now());
  const next = new Date(Date.UTC(+p.year, +p.month - 1, +p.day + 1)).toISOString().slice(0, 10);
  return fromLocalInput(`${next}T09:00`);
}
export const addDays = (iso, n) => isoWithOffset(new Date(iso || Date.now()).getTime() + n * 864e5);
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }) : 'No end date';

// ---------- urls ----------
export function isHttpsUrl(v) {
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
}
export function normalizeUrl(v) {
  const t = (v || '').trim();
  if (!t) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
}

// ---------- misc ----------
export const setPath = (obj, path, value) => {
  const [k, ...rest] = path.split('.');
  return { ...obj, [k]: rest.length ? setPath(obj[k] || {}, rest.join('.'), value) : value };
};
export const errorText = (e) => {
  const issues = e?.details?.issues;
  if (!issues?.length) return e?.message || 'Something went wrong';
  return `${e.message}\n${issues.slice(0, 3).map((i) => `• ${cap(i.message)}`).join('\n')}`;
};

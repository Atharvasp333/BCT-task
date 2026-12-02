// Shared helpers for smoke.js and demo.js. Forces live mode; never prints the token.
process.env.USE_MOCK = 'false';

export const { config } = await import('../../src/config.js');
export const { api } = await import('../../src/services/metaClient.js');
export const svc = (await import('../../src/services/metaService.js')).default;
export { makePng } from './png.js';

const OFFSET = (tz, date) => {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(date).find((x) => x.type === 'timeZoneName').value; // "GMT+05:30" | "GMT"
  return p === 'GMT' ? '+00:00' : p.replace('GMT', '');
};

// Tomorrow at 09:00 in the account timezone, as ISO 8601 with offset
export function tomorrowAt9(tz = 'UTC', plusDays = 0) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const d = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + 1 + plusDays, 12));
  const ymd = d.toISOString().slice(0, 10);
  return `${ymd}T09:00:00${OFFSET(tz, d)}`;
}

// Daily budget (minor units) at or above the account minimum
export function pickBudget(acct) {
  if (acct.minDailyBudget) return Math.ceil(acct.minDailyBudget * 2);
  return acct.currency === 'INR' ? 50000 : 1000;
}

export const adsManagerUrl = (acct) =>
  `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${acct.accountId}`;

// Archive (never delete) everything created, ads first
export async function archiveAll(created) {
  const out = [];
  for (const type of ['ad', 'adset', 'campaign']) {
    const ids = created[type];
    if (!ids.length) continue;
    const res = await svc.bulkStatus(type, ids, 'ARCHIVED');
    for (const r of res) out.push(`${r.success ? 'archived' : 'FAILED  '} ${type} ${r.id}${r.error ? ` (${r.error.message})` : ''}`);
  }
  return out;
}

export function printError(e) {
  console.log(`      ${e.code || 'ERROR'}: ${e.message}`);
  const d = e.details;
  if (d?.meta_code) console.log(`      meta code ${d.meta_code}/${d.meta_subcode ?? '-'}: ${d.meta_message}${d.fbtrace_id ? ` (trace ${d.fbtrace_id})` : ''}`);
}

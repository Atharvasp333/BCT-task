// Live smoke test: npm run smoke [-- --combos]. Creates PAUSED test objects and archives them.
import { config, api, svc, makePng, tomorrowAt9, pickBudget, archiveAll, printError, adsManagerUrl } from './lib/common.js';

const created = { campaign: [], adset: [], ad: [] };
const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
let failures = 0;
let acct = null;

async function step(name, fn, { soft = false } = {}) {
  try {
    const note = await fn();
    console.log(`PASS  ${name}${note ? `  ${note}` : ''}`);
    return true;
  } catch (e) {
    failures++;
    console.log(`FAIL  ${name}`);
    printError(e);
    if (!soft) throw e; // main flow stops at the first failure
    return false;
  }
}

const record = (type, id) => { created[type].push(id); return `${type} ${id}`; };

async function main() {
  console.log(`Meta ${config.apiVersion} | account ${config.accountId} | page ${config.pageId}\n`);

  await step('1. token valid (GET /me)', async () => {
    const me = await api.get('me', { fields: 'id,name' });
    return `${me.name} (${me.id})`;
  });

  await step('2. ad account readable', async () => {
    const r = await api.get(config.accountId, {
      fields: 'name,account_status,currency,timezone_name,disable_reason,funding_source_details',
    });
    acct = await svc.accountInfo();
    const warn = [];
    if (r.account_status !== 1) warn.push(`account_status=${r.account_status} (1 = active), disable_reason=${r.disable_reason}`);
    if (!r.funding_source_details) warn.push('no funding source');
    if (warn.length) console.log(`WARN  ${warn.join('; ')}`);
    return `${r.name} | ${r.currency} | ${r.timezone_name} | min daily budget: ${acct.minDailyBudget ?? 'unknown'}`;
  });

  await step('3. page accessible', async () => {
    const p = await api.get(config.pageId, { fields: 'id,name' });
    return `${p.name} (${p.id})`;
  });

  await step('4. list campaigns (limit 1)', async () => {
    const r = await api.get(`${config.accountId}/campaigns`, { limit: 1 });
    return `${r.data?.length ?? 0} returned`;
  });

  const tz = acct.timezone;
  const budget = pickBudget(acct);
  const adsetBase = {
    optimization_goal: 'LINK_CLICKS', billing_event: 'IMPRESSIONS', daily_budget: budget,
    start_time: tomorrowAt9(tz), status: 'PAUSED',
    targeting: { countries: ['IN'], age_min: 18, age_max: 65, genders: [] },
  };
  let campaign; let adset; let image; let ad; let copy;

  await step('5a. create campaign (PAUSED, OUTCOME_TRAFFIC)', async () => {
    campaign = await svc.createCampaign({
      name: `ZZ TEST smoke ${stamp}`, objective: 'OUTCOME_TRAFFIC', status: 'PAUSED',
      special_ad_categories: [], budget_type: 'NONE',
    });
    return record('campaign', campaign.id);
  });

  await step('5b. create ad set (PAUSED, LINK_CLICKS, budget >= minimum)', async () => {
    adset = await svc.createAdSet({ ...adsetBase, campaign_id: campaign.id, name: 'ZZ TEST ad set' });
    return `${record('adset', adset.id)} budget=${budget}`;
  });

  await step('5c. upload generated PNG (/adimages)', async () => {
    image = await svc.uploadImage(makePng(), 'smoke.png');
    return `hash ${image.image_hash}`;
  });

  await step('5d. create creative + ad (PAUSED)', async () => {
    ad = await svc.createAd({
      adset_id: adset.id, name: 'ZZ TEST ad', status: 'PAUSED',
      creative: {
        image_hash: image.image_hash, image_url: image.image_url, headline: 'Smoke test headline',
        primary_text: 'Smoke test primary text', description: '', cta_type: 'LEARN_MORE',
        link_url: 'https://example.com', page_id: config.pageId,
      },
    });
    return `${record('ad', ad.id)} creative ${ad.creative.creative_id}`;
  });

  await step('5e. duplicate ad set via /copies (deep)', async () => {
    copy = await svc.duplicate('adset', adset.id, { deep: true });
    record('adset', copy.id);
    copy.ads.forEach((a) => record('ad', a.id));
    return `copy ${copy.id} "${copy.name}" with ${copy.ads.length} ad(s)`;
  });

  await step('5f. bulk status via batch API', async () => {
    const ids = [ad.id, ...copy.ads.map((a) => a.id)];
    const res = await svc.bulkStatus('ad', ids, 'PAUSED');
    const bad = res.filter((r) => !r.success);
    if (bad.length) throw Object.assign(new Error(bad.map((b) => `${b.id}: ${b.error?.message}`).join('; ')), { code: 'BATCH_FAILED' });
    return `${res.length}/${ids.length} ok`;
  });

  await step('5g. tree query returns the new objects', async () => {
    const tree = await svc.listTree({ fresh: true });
    const c = tree.find((x) => x.id === campaign.id);
    if (!c) throw new Error('campaign missing from listTree');
    const a = c.adsets.find((x) => x.id === adset.id);
    return `adsets=${c.adsets.length}, ads in first=${a?.ads.length}, effective_status=${a?.ads[0]?.effective_status}`;
  });

  // ODAX objective / goal combinations (opt-in: ~40 extra calls, and dev-tier accounts have tight rate limits)
  if (!process.argv.includes('--combos')) {
    console.log('\nSkipped objective/goal combinations (run: npm run smoke -- --combos)');
    return;
  }
  console.log('\nObjective / goal combinations (each: campaign + ad set, PAUSED)');
  const combos = [
    ['OUTCOME_TRAFFIC', 'LANDING_PAGE_VIEWS'],
    ['OUTCOME_TRAFFIC', 'REACH'],
    ['OUTCOME_AWARENESS', 'REACH'],
    ['OUTCOME_AWARENESS', 'IMPRESSIONS'],
    ['OUTCOME_ENGAGEMENT', 'POST_ENGAGEMENT'],
    ['OUTCOME_LEADS', 'LEAD_GENERATION'],
    ['OUTCOME_SALES', 'OFFSITE_CONVERSIONS'],
    ['OUTCOME_APP_PROMOTION', 'APP_INSTALLS'],
  ];
  for (const [objective, goal] of combos) {
    await step(`combo ${objective} + ${goal}`, async () => {
      const c = await svc.createCampaign({ name: `ZZ TEST ${objective}`, objective, status: 'PAUSED', special_ad_categories: [], budget_type: 'NONE' });
      record('campaign', c.id);
      const a = await svc.createAdSet({ ...adsetBase, optimization_goal: goal, campaign_id: c.id, name: `ZZ TEST ${goal}` });
      record('adset', a.id);
      const x = await svc.createAd({
        adset_id: a.id, name: `ZZ TEST ad ${goal}`, status: 'PAUSED',
        creative: { image_hash: image.image_hash, headline: 'Combo test', primary_text: 'Combo test text', cta_type: 'LEARN_MORE', link_url: 'https://example.com', page_id: config.pageId },
      });
      record('ad', x.id);
      return `campaign ${c.id}, ad set ${a.id}, ad ${x.id}`;
    }, { soft: true });
  }
}

let fatal = null;
try {
  await main();
} catch (e) {
  fatal = e;
}

console.log('\nCleanup: archiving everything created (status ARCHIVED, nothing deleted)');
try {
  (await archiveAll(created)).forEach((l) => console.log(`  ${l}`));
} catch (e) {
  console.log('  cleanup failed:'); printError(e);
}
if (acct) console.log(`\nAds Manager: ${adsManagerUrl(acct)}`);
console.log(failures || fatal ? `\n${failures} step(s) FAILED` : '\nAll steps PASSED');
process.exit(failures || fatal ? 1 : 0);

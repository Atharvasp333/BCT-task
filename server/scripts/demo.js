// Seeds demo data in the live account (all PAUSED): node scripts/demo.js  (npm run demo)
import { config, svc, makePng, tomorrowAt9, pickBudget, adsManagerUrl, printError } from './lib/common.js';

const acct = await svc.accountInfo();
const budget = pickBudget(acct);
const start = tomorrowAt9(acct.timezone);
const targeting = (min, max) => ({ countries: ['IN'], age_min: min, age_max: max, genders: [] });

const ADSETS = [
  { name: 'India – Metro 18-35', targeting: targeting(18, 35), colors: [[24, 119, 242], [10, 40, 110]], ads: ['Hero – Metro', 'Offer – Metro'] },
  { name: 'India – Tier 2 25-45', targeting: targeting(25, 45), colors: [[250, 130, 60], [140, 50, 20]], ads: ['Hero – Tier 2', 'Offer – Tier 2'] },
];

try {
  console.log(`Seeding "${acct.accountName}" (${acct.currency}, ${acct.timezone}), all objects PAUSED\n`);
  const campaign = await svc.createCampaign({
    name: 'Demo – Summer Sale', objective: 'OUTCOME_TRAFFIC', status: 'PAUSED',
    special_ad_categories: [], budget_type: 'NONE',
  });
  console.log(`campaign  ${campaign.id}  ${campaign.name}`);

  for (const spec of ADSETS) {
    const adset = await svc.createAdSet({
      campaign_id: campaign.id, name: spec.name, status: 'PAUSED', optimization_goal: 'LINK_CLICKS',
      billing_event: 'IMPRESSIONS', daily_budget: budget, start_time: start, targeting: spec.targeting,
    });
    console.log(`  adset   ${adset.id}  ${adset.name}`);
    const image = await svc.uploadImage(makePng(1200, 628, ...spec.colors), `${spec.name}.png`);
    for (const name of spec.ads) {
      const ad = await svc.createAd({
        adset_id: adset.id, name, status: 'PAUSED',
        creative: {
          image_hash: image.image_hash, image_url: image.image_url, headline: 'Summer Sale: Up to 50% Off',
          primary_text: 'Our biggest sale of the year is here. Shop now and save on your favourites.',
          description: 'Limited time offer', cta_type: 'SHOP_NOW', link_url: 'https://example.com/summer-sale', page_id: config.pageId,
        },
      });
      console.log(`    ad    ${ad.id}  ${ad.name}`);
    }
  }

  // Deliberately incomplete: no ads, so readiness shows grey "Empty"; no end date on a lifetime-style gap
  const draft = await svc.createAdSet({
    campaign_id: campaign.id, name: 'Draft – Retargeting (no ads yet)', status: 'PAUSED', optimization_goal: 'LINK_CLICKS',
    billing_event: 'IMPRESSIONS', daily_budget: budget, start_time: start, targeting: targeting(18, 65),
  });
  console.log(`  adset   ${draft.id}  ${draft.name}  (empty on purpose)`);

  console.log(`\nDone. Open: ${adsManagerUrl(acct)}`);
} catch (e) {
  console.log('Demo seeding failed:');
  printError(e);
  process.exit(1);
}

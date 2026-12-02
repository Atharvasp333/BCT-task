// Pure validation engine. No side effects; dependency-free ES module.
// Messages are lowercase phrases so they compose into summaries.
import { OBJECTIVES, STATUSES, CTA_TYPES, BUDGET_TYPES, OPTIMIZATION_GOALS } from './schemas.js';

const error = (field, message) => ({ field, severity: 'error', message });
const warning = (field, message) => ({ field, severity: 'warning', message });
const blank = (v) => v == null || String(v).trim() === '';
const pos = (v) => Number(v) > 0;
const isCBO = (c) => !!c && BUDGET_TYPES.includes(c.budget_type);

function isHttpsUrl(v) {
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
}

function checkName(name, issues) {
  if (blank(name)) issues.push(error('name', 'name is missing'));
  else if (String(name).trim().length < 3) issues.push(error('name', 'name must be at least 3 characters'));
}

export function validateCampaign(c = {}) {
  const issues = [];
  checkName(c.name, issues);
  if (!OBJECTIVES.includes(c.objective)) issues.push(error('objective', 'objective is missing or invalid'));
  if (!STATUSES.includes(c.status)) issues.push(error('status', 'status is invalid'));
  if (c.budget_type && c.budget_type !== 'NONE') {
    if (!BUDGET_TYPES.includes(c.budget_type)) {
      issues.push(error('budget_type', 'budget_type is invalid'));
    } else {
      const field = c.budget_type === 'DAILY' ? 'daily_budget' : 'lifetime_budget';
      if (!pos(c[field])) issues.push(error(field, 'campaign budget must be greater than 0'));
    }
  }
  if (!Array.isArray(c.special_ad_categories)) {
    issues.push(error('special_ad_categories', 'special_ad_categories must be a list'));
  }
  return issues;
}

export function validateAdSet(a = {}, parent, now = Date.now()) {
  const issues = [];
  checkName(a.name, issues);
  if (!STATUSES.includes(a.status)) issues.push(error('status', 'status is invalid'));

  // Budget: CBO campaigns own the budget; otherwise the ad set needs one
  const hasDaily = pos(a.daily_budget);
  const hasLife = pos(a.lifetime_budget);
  if (isCBO(parent)) {
    if (hasDaily || hasLife) {
      issues.push(error(hasDaily ? 'daily_budget' : 'lifetime_budget',
        'ad set budget conflicts with the campaign budget (CBO); remove the ad set budget'));
    }
  } else if (!hasDaily && !hasLife) {
    issues.push(error('daily_budget', 'budget must be greater than 0'));
  } else if (hasDaily && hasLife) {
    issues.push(error('lifetime_budget', 'set either a daily or a lifetime budget, not both'));
  }

  // Optimization goal must match the parent objective
  if (blank(a.optimization_goal)) {
    issues.push(error('optimization_goal', 'optimization goal is missing'));
  } else if (parent?.objective && OPTIMIZATION_GOALS[parent.objective]
    && !OPTIMIZATION_GOALS[parent.objective].includes(a.optimization_goal)) {
    issues.push(error('optimization_goal',
      `optimization goal ${a.optimization_goal} is not valid for ${parent.objective}`));
  }

  // Schedule
  const start = blank(a.start_time) ? NaN : new Date(a.start_time).getTime();
  if (blank(a.start_time)) issues.push(error('start_time', 'start time is required'));
  else if (Number.isNaN(start)) issues.push(error('start_time', 'start time is not a valid date'));
  else if (start < now) issues.push(error('start_time', 'start time is in the past'));

  if (!blank(a.end_time)) {
    const end = new Date(a.end_time).getTime();
    if (Number.isNaN(end)) issues.push(error('end_time', 'end time is not a valid date'));
    else if (!Number.isNaN(start) && end <= start) issues.push(error('end_time', 'end time must be after start time'));
  } else if (hasLife) {
    issues.push(error('end_time', 'end time is required with a lifetime budget'));
  }

  // Targeting
  const t = a.targeting || {};
  if (!Array.isArray(t.countries) || t.countries.length < 1) {
    issues.push(error('targeting.countries', 'at least one country is required'));
  }
  const min = Number(t.age_min);
  const max = Number(t.age_max);
  if (!(min >= 13)) issues.push(error('targeting.age_min', 'minimum age must be at least 13'));
  if (!(max <= 65)) issues.push(error('targeting.age_max', 'maximum age must be 65 or less'));
  if (min > max) issues.push(error('targeting.age_min', 'minimum age cannot exceed maximum age'));
  return issues;
}

export function validateAd(ad = {}) {
  const issues = [];
  const c = ad.creative || {};
  checkName(ad.name, issues);
  if (!STATUSES.includes(ad.status)) issues.push(error('status', 'status is invalid'));

  if (blank(c.image_hash)) issues.push(error('creative.image_hash', 'creative is not uploaded'));

  if (blank(c.headline)) issues.push(error('creative.headline', 'headline is missing'));
  else if (c.headline.length > 40) issues.push(warning('creative.headline', 'headline is over 40 characters and may be truncated'));

  if (blank(c.primary_text)) issues.push(error('creative.primary_text', 'primary text is missing'));
  else if (c.primary_text.length > 125) issues.push(warning('creative.primary_text', 'primary text is over 125 characters and may be truncated'));

  if (!CTA_TYPES.includes(c.cta_type)) issues.push(error('creative.cta_type', 'call-to-action is missing or invalid'));

  if (blank(c.link_url)) issues.push(error('creative.link_url', 'link URL is missing'));
  else if (!isHttpsUrl(c.link_url)) issues.push(error('creative.link_url', 'link URL must be a valid https URL'));

  if (blank(c.page_id)) issues.push(error('creative.page_id', 'page is not selected'));
  return issues;
}

export function summarizeAd(issues) {
  const errs = issues.filter((i) => i.severity === 'error');
  if (!errs.length) return 'Ad is ready to launch.';
  return `Ad cannot be launched: ${errs.map((i) => i.message).join(', ')}.`;
}

// Readiness for one campaign tree (campaign -> adsets -> ads)
export function getReadiness(campaign = {}, now = Date.now()) {
  const byNode = {};
  const adSummaries = {};
  const adsets = campaign.adsets || [];
  const cKey = campaign.id ?? 'campaign';
  let empty = false;

  byNode[cKey] = validateCampaign(campaign);
  if (!adsets.length) {
    empty = true;
    byNode[cKey].push(warning('adsets', 'campaign has no ad sets'));
  }

  adsets.forEach((a, i) => {
    const aKey = a.id ?? `${cKey}.adset${i}`;
    byNode[aKey] = validateAdSet(a, campaign, now);
    const ads = a.ads || [];
    if (!ads.length) {
      empty = true;
      byNode[aKey].push(warning('ads', 'ad set has no ads'));
    }
    ads.forEach((ad, j) => {
      const key = ad.id ?? `${aKey}.ad${j}`;
      byNode[key] = validateAd(ad);
      adSummaries[key] = summarizeAd(byNode[key]);
    });
  });

  const all = Object.values(byNode).flat();
  const errorCount = all.filter((i) => i.severity === 'error').length;
  const warningCount = all.length - errorCount;

  let status = 'READY';
  let summary = `Ready to launch: ${adsets.length} ad set(s), ${Object.keys(adSummaries).length} ad(s).`;
  if (errorCount) {
    status = 'HAS_ISSUES';
    summary = `${errorCount} error(s) and ${warningCount} warning(s) need attention.`;
  } else if (empty) {
    status = 'EMPTY';
    summary = adsets.length ? 'One or more ad sets have no ads.' : 'Campaign has no ad sets.';
  }

  return { campaign_id: campaign.id ?? null, status, errorCount, warningCount, byNode, adSummaries, summary };
}

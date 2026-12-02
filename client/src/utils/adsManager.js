// Deep links into Meta Ads Manager (live mode only)
const BASE = 'https://adsmanager.facebook.com/adsmanager/manage';

export const isLive = (health) => health?.mode === 'live' && !!health.accountId;

export const adsManagerHome = (health) => (isLive(health) ? `${BASE}/campaigns?act=${health.accountId}` : null);

// ctx = { campaign, adset } (ancestors of the node)
export function adsManagerUrl(health, type, node, { campaign, adset } = {}) {
  if (!isLive(health) || !node?.id) return null;
  const act = `act=${health.accountId}`;
  if (type === 'campaign') return `${BASE}/campaigns?${act}&selected_campaign_ids=${node.id}`;
  if (type === 'adset') return `${BASE}/adsets?${act}&selected_campaign_ids=${campaign?.id}&selected_adset_ids=${node.id}`;
  return `${BASE}/ads?${act}&selected_campaign_ids=${campaign?.id}&selected_adset_ids=${adset?.id}&selected_ad_ids=${node.id}`;
}

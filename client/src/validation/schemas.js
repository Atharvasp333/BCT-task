// Field constants and defaults. Dependency-free; safe to copy to the client.

export const OBJECTIVES = [
  'OUTCOME_AWARENESS',
  'OUTCOME_TRAFFIC',
  'OUTCOME_ENGAGEMENT',
  'OUTCOME_LEADS',
  'OUTCOME_APP_PROMOTION',
  'OUTCOME_SALES',
];

export const STATUSES = ['ACTIVE', 'PAUSED', 'ARCHIVED'];

export const CTA_TYPES = [
  'LEARN_MORE', 'SHOP_NOW', 'SIGN_UP', 'CONTACT_US', 'DOWNLOAD',
  'BOOK_TRAVEL', 'GET_QUOTE', 'APPLY_NOW', 'SUBSCRIBE',
];

export const BUDGET_TYPES = ['DAILY', 'LIFETIME'];

// Valid optimization goals per campaign objective
export const OPTIMIZATION_GOALS = {
  OUTCOME_AWARENESS: ['REACH', 'IMPRESSIONS'],
  OUTCOME_TRAFFIC: ['LINK_CLICKS', 'LANDING_PAGE_VIEWS', 'REACH'],
  OUTCOME_ENGAGEMENT: ['POST_ENGAGEMENT'], // LINK_CLICKS is rejected by Meta for this objective (verified live)
  OUTCOME_LEADS: ['LEAD_GENERATION', 'QUALITY_LEAD'],
  OUTCOME_APP_PROMOTION: ['APP_INSTALLS', 'LINK_CLICKS'],
  OUTCOME_SALES: ['OFFSITE_CONVERSIONS', 'VALUE'],
};

export const DEFAULT_BILLING_EVENT = 'IMPRESSIONS';

export const BID_STRATEGIES = [
  'LOWEST_COST_WITHOUT_CAP', 'LOWEST_COST_WITH_BID_CAP', 'COST_CAP',
];
// Strategies that need an explicit bid_amount
export const BID_AMOUNT_STRATEGIES = ['LOWEST_COST_WITH_BID_CAP', 'COST_CAP'];

// Targeting genders use Meta's codes: 1 = male, 2 = female, [] = all
export const DEFAULTS = {
  campaign: {
    status: 'PAUSED',
    buying_type: 'AUCTION',
    budget_type: 'NONE',
    daily_budget: null,
    lifetime_budget: null,
    bid_strategy: null,
    special_ad_categories: [],
  },
  adset: {
    status: 'PAUSED',
    billing_event: DEFAULT_BILLING_EVENT,
    daily_budget: null,
    lifetime_budget: null,
    bid_amount: null,
    start_time: null,
    end_time: null,
    targeting: { countries: ['IN'], age_min: 18, age_max: 65, genders: [] },
  },
  ad: {
    status: 'PAUSED',
    creative: {
      image_hash: null, image_url: null, headline: '', primary_text: '',
      description: '', cta_type: 'LEARN_MORE', link_url: '', page_id: '',
    },
  },
};

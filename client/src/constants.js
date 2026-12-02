import {
  Megaphone, MousePointerClick, ThumbsUp, Users, Smartphone, ShoppingCart,
} from 'lucide-react';

export const OBJECTIVE_META = {
  OUTCOME_AWARENESS: { label: 'Awareness', desc: 'Show your ads to people likely to remember them.', icon: Megaphone },
  OUTCOME_TRAFFIC: { label: 'Traffic', desc: 'Send people to your website or app.', icon: MousePointerClick },
  OUTCOME_ENGAGEMENT: { label: 'Engagement', desc: 'Get more likes, comments, shares and messages.', icon: ThumbsUp },
  OUTCOME_LEADS: { label: 'Leads', desc: 'Collect sign-ups and contact details.', icon: Users },
  OUTCOME_APP_PROMOTION: { label: 'App promotion', desc: 'Get more people to install your app.', icon: Smartphone },
  OUTCOME_SALES: { label: 'Sales', desc: 'Drive purchases on your website or app.', icon: ShoppingCart },
};

export const STATUS_META = {
  ACTIVE: { label: 'Active', dot: 'bg-green-500' },
  PAUSED: { label: 'Paused', dot: 'bg-yellow-400' },
  ARCHIVED: { label: 'Archived', dot: 'bg-slate-400' },
};

export const CTA_LABELS = {
  LEARN_MORE: 'Learn more', SHOP_NOW: 'Shop now', SIGN_UP: 'Sign up', CONTACT_US: 'Contact us',
  DOWNLOAD: 'Download', BOOK_TRAVEL: 'Book now', GET_QUOTE: 'Get quote', APPLY_NOW: 'Apply now', SUBSCRIBE: 'Subscribe',
};

export const GOAL_LABELS = {
  REACH: 'Reach', IMPRESSIONS: 'Impressions', LINK_CLICKS: 'Link clicks', LANDING_PAGE_VIEWS: 'Landing page views',
  POST_ENGAGEMENT: 'Post engagement', LEAD_GENERATION: 'Lead generation', QUALITY_LEAD: 'Quality leads',
  OFFSITE_CONVERSIONS: 'Conversions', VALUE: 'Conversion value', APP_INSTALLS: 'App installs',
};

export const COUNTRIES = [
  ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'],
  ['AE', 'United Arab Emirates'], ['SG', 'Singapore'], ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'],
  ['IT', 'Italy'], ['NL', 'Netherlands'], ['BR', 'Brazil'], ['MX', 'Mexico'], ['JP', 'Japan'],
  ['ID', 'Indonesia'], ['PH', 'Philippines'], ['BD', 'Bangladesh'], ['LK', 'Sri Lanka'], ['NP', 'Nepal'],
  ['PK', 'Pakistan'], ['SA', 'Saudi Arabia'], ['ZA', 'South Africa'], ['NG', 'Nigeria'], ['NZ', 'New Zealand'],
].map(([value, label]) => ({ value, label }));

export const SPECIAL_CATEGORIES = [
  { value: 'CREDIT', label: 'Credit' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'HOUSING', label: 'Housing' },
  { value: 'ISSUES_ELECTIONS_POLITICS', label: 'Social issues, elections or politics' },
];

export const TYPE_LABEL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' };
export const TYPE_PLURAL = { campaign: 'campaigns', adset: 'ad sets', ad: 'ads' };
export const CHILD_TYPE = { campaign: 'adset', adset: 'ad' };
export const PARENT_TYPE = { adset: 'campaign', ad: 'adset' };
export const FK = { adset: 'campaign_id', ad: 'adset_id' };
// Objectives that need extra assets Meta won't accept from this tool (verified with npm run smoke).
// Disabled for new campaigns in live mode.
export const NEEDS_SETUP = {
  OUTCOME_LEADS: 'needs a lead form',
  OUTCOME_SALES: 'needs a pixel or catalog',
  OUTCOME_APP_PROMOTION: 'needs a linked app',
};

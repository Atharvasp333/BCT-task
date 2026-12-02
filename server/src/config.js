import 'dotenv/config';

const e = process.env;

export const config = {
  port: Number(e.PORT) || 4000,
  useMock: String(e.USE_MOCK ?? 'true').toLowerCase() !== 'false',
  token: e.META_ACCESS_TOKEN || '',
  accountId: e.META_AD_ACCOUNT_ID ? `act_${e.META_AD_ACCOUNT_ID.replace(/^act_/, '')}` : '',
  pageId: e.META_PAGE_ID || '',
  apiVersion: e.META_API_VERSION || 'v21.0',
  logLevel: e.LOG_LEVEL || 'info',
  // Live mode refuses to set status ACTIVE unless this is explicitly "false"
  liveSpendGuard: String(e.LIVE_SPEND_GUARD ?? 'true').toLowerCase() !== 'false',
  timeoutMs: 15_000,
};

// Fail fast in real mode when credentials are missing
if (!config.useMock && (!config.token || !config.accountId)) {
  throw new Error('USE_MOCK=false requires META_ACCESS_TOKEN and META_AD_ACCOUNT_ID');
}

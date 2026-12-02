// App error type + Meta error code -> friendly message mapper
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// 4/17/32/613 = app, user and page limits. 80000-80014 = business-use-case limits (80004 = ads management on an ad account)
const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80000, 80001, 80002, 80003, 80004, 80005, 80006, 80008, 80009, 80014]);
export const isRateLimit = (code) => RATE_LIMIT_CODES.has(code);

// Meta error body { code, error_subcode, message, error_user_msg, ... } -> AppError
export function mapMetaError(e = {}, httpStatus = 502) {
  const { code, error_subcode, message, error_user_msg, error_user_title, fbtrace_id } = e;
  const raw = error_user_msg || message || 'Unknown error from Meta';
  // user_msg is Meta's exact wording, shown inline on forms
  const details = {
    meta_code: code, meta_subcode: error_subcode, meta_message: message,
    user_msg: error_user_msg, title: error_user_title, fbtrace_id,
  };
  const mk = (status, appCode, msg) => new AppError(status, appCode, msg, details);

  if (code === 190) return mk(401, 'INVALID_TOKEN', 'Token expired or invalid. Generate a new access token and update META_ACCESS_TOKEN.');
  if (code === 200 || code === 10) return mk(403, 'PERMISSION_DENIED', `Missing permission for this action (needs ads_management / pages access). ${raw}`);
  if (isRateLimit(code)) return mk(429, 'RATE_LIMITED', 'Meta rate limit reached. Wait a few minutes and try again.');
  if (code === 2635 || /ad account.*(disabled|deactivated)/i.test(message || '')) {
    return mk(403, 'AD_ACCOUNT_DISABLED', 'This ad account is disabled. Check Meta Business Manager.');
  }
  if (code === 100) return mk(400, 'INVALID_PARAMETER', raw);
  const status = httpStatus >= 400 && httpStatus < 600 ? httpStatus : 502;
  return mk(status, 'META_ERROR', raw);
}

// Per-item error shape used in bulk results
export const itemError = (e) => ({ code: e.code || 'ERROR', message: e.message, details: e.details });

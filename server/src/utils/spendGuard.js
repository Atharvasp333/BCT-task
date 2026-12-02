import { config } from '../config.js';
import { AppError } from './errors.js';

export const spendGuardOn = () => !config.useMock && config.liveSpendGuard;

export const SPEND_GUARD_MESSAGE = 'Activation disabled by LIVE_SPEND_GUARD';

// Route-level check; metaClient repeats it at the HTTP layer as a backstop
export function assertSpendAllowed(status) {
  if (status === 'ACTIVE' && spendGuardOn()) throw new AppError(403, 'SPEND_GUARD', SPEND_GUARD_MESSAGE);
}

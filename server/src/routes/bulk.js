import { Router } from 'express';
import { z } from 'zod';
import { services } from '../services/index.js';
import { STATUSES } from '../validation/schemas.js';
import { asyncHandler as h, ok } from '../utils/http.js';
import { itemError } from '../utils/errors.js';
import { assertActivatable } from '../utils/launchGuard.js';
import { assertSpendAllowed } from '../utils/spendGuard.js';
import { once, hashOf } from '../utils/idempotency.js';

const router = Router();
const type = z.enum(['campaign', 'adset', 'ad']);
const ids = z.array(z.string().min(1)).min(1).max(500);

// Runs exec(allowedIds); items that fail the launch check become per-item errors
async function run(t, allIds, patch, exec) {
  assertSpendAllowed(patch.status);
  let allowed = allIds;
  const blocked = [];
  if (patch.status === 'ACTIVE') {
    const tree = await services.listTree();
    allowed = [];
    for (const id of allIds) {
      try {
        assertActivatable(tree, t, id, patch);
        allowed.push(id);
      } catch (e) {
        blocked.push({ id, success: false, error: itemError(e) });
      }
    }
  }
  const done = allowed.length ? await exec(allowed) : [];
  const byId = new Map([...blocked, ...done].map((r) => [r.id, r]));
  const results = allIds.map((id) => byId.get(id) ?? { id, success: false, error: { code: 'NO_RESULT', message: 'No result returned' } });
  const succeeded = results.filter((r) => r.success).length;
  return { results, succeeded, failed: results.length - succeeded };
}

router.post('/bulk/update', h(async (req, res) => {
  const b = z.object({ type, ids, patch: z.object({ status: z.enum(STATUSES).optional() }).passthrough() }).parse(req.body);
  res.json(ok(await run(b.type, b.ids, b.patch, (list) => services.bulkUpdate(b.type, list, b.patch))));
}));

router.post('/bulk/status', h(async (req, res) => {
  const b = z.object({ type, ids, status: z.enum(STATUSES) }).parse(req.body);
  res.json(ok(await run(b.type, b.ids, { status: b.status }, (list) => services.bulkStatus(b.type, list, b.status))));
}));

router.post('/duplicate', h(async (req, res) => {
  const b = z.object({ type, id: z.string().min(1), deep: z.boolean().optional() }).parse(req.body);
  const deep = b.deep ?? true;
  const out = await once(hashOf('duplicate', b.type, b.id, deep), async () => ok(await services.duplicate(b.type, b.id, { deep })));
  res.status(201).json(out);
}));

export default router;


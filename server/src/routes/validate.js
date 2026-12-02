import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler as h, ok } from '../utils/http.js';
import { getReadiness, validateCampaign, validateAdSet, validateAd } from '../validation/rules.js';

const router = Router();
const obj = z.record(z.any());

// Body: { tree: campaign | campaign[] }  -> readiness per campaign
//   or: { type: 'campaign'|'adset'|'ad', node, parent? } -> issues for one node
const schema = z.object({
  tree: z.union([obj, z.array(obj)]).optional(),
  type: z.enum(['campaign', 'adset', 'ad']).optional(),
  node: obj.optional(),
  parent: obj.optional(),
});

router.post('/validate', h(async (req, res) => {
  const b = schema.parse(req.body);

  if (b.tree) {
    const list = Array.isArray(b.tree) ? b.tree : [b.tree];
    return res.json(ok(list.map((c) => getReadiness(c))));
  }
  if (!b.type || !b.node) {
    return res.status(400).json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Send { tree } or { type, node }' } });
  }
  const issues = b.type === 'campaign' ? validateCampaign(b.node)
    : b.type === 'adset' ? validateAdSet(b.node, b.parent)
      : validateAd(b.node);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  res.json(ok({ issues, errorCount, warningCount: issues.length - errorCount }));
}));

export default router;

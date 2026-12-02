// Shared create/update router for campaigns, adsets and ads.
import { Router } from 'express';
import { z } from 'zod';
import { services } from '../services/index.js';
import { STATUSES } from '../validation/schemas.js';
import { asyncHandler as h, ok } from '../utils/http.js';
import { withDefaults } from '../utils/node.js';
import { assertActivatable } from '../utils/launchGuard.js';
import { assertSpendAllowed } from '../utils/spendGuard.js';
import { once, hashOf } from '../utils/idempotency.js';

const body = z.object({ status: z.enum(STATUSES).optional() }).passthrough();

export function crudRouter({ type, path, create, update, defaults = {} }) {
  const r = Router();

  r.post(path, h(async (req, res) => {
    const data = withDefaults(type, body.parse(req.body), defaults);
    assertSpendAllowed(data.status);
    if (data.status === 'ACTIVE') assertActivatable(await services.listTree(), type, null, data);
    // identical payloads within 5s run once (double-click protection)
    const out = await once(hashOf('create', type, data), async () => ({ status: 201, body: ok(await services[create](data)) }));
    res.status(out.status).json(out.body);
  }));

  r.patch(`${path}/:id`, h(async (req, res) => {
    const patch = body.parse(req.body);
    assertSpendAllowed(patch.status);
    if (patch.status === 'ACTIVE') assertActivatable(await services.listTree(), type, req.params.id, patch);
    res.json(ok(await services[update](req.params.id, patch)));
  }));

  return r;
}

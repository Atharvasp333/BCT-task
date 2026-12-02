import { services } from '../services/index.js';
import { getReadiness } from '../validation/rules.js';
import { asyncHandler as h, ok } from '../utils/http.js';
import { crudRouter } from './_crud.js';

const router = crudRouter({
  type: 'campaign', path: '/campaigns', create: 'createCampaign', update: 'updateCampaign',
});

// ?archived=1 includes archived items; ?fresh=1 bypasses the 20s cache
const tree = h(async (req, res) => {
  const campaigns = await services.listTree({ archived: req.query.archived === '1', fresh: req.query.fresh === '1' });
  res.json(ok(campaigns.map((c) => ({ ...c, readiness: getReadiness(c) }))));
});

router.get('/tree', tree);
router.get('/campaigns', tree);

export default router;

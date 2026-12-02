// Blocks activation (status ACTIVE) when the node, or its children, have errors.
import { getReadiness, validateAdSet, validateAd } from '../validation/rules.js';
import { AppError } from './errors.js';
import { mergeNode } from './node.js';

const tag = (nodeId, issues) =>
  issues.filter((i) => i.severity === 'error').map((i) => ({ node_id: nodeId ?? 'new', ...i }));

// tree = output of listTree(); id = null for create; data = body or patch
export function assertActivatable(tree, type, id, data) {
  const adsets = tree.flatMap((c) => c.adsets || []);
  const lookup = {
    campaign: (x) => tree.find((c) => c.id === x),
    adset: (x) => adsets.find((a) => a.id === x),
    ad: (x) => adsets.flatMap((a) => a.ads || []).find((a) => a.id === x),
  };

  let base = {};
  if (id) {
    base = lookup[type](id);
    if (!base) throw new AppError(404, 'NOT_FOUND', `${type} ${id} not found`);
  }
  const node = mergeNode(base, data);
  let errors = [];

  if (type === 'campaign') {
    const r = getReadiness(node);
    errors = Object.entries(r.byNode).flatMap(([nid, list]) => tag(nid, list));
  } else if (type === 'adset') {
    const parent = lookup.campaign(node.campaign_id);
    if (!parent) throw new AppError(404, 'NOT_FOUND', `campaign ${node.campaign_id} not found`);
    errors = [
      ...tag(node.id, validateAdSet(node, parent)),
      ...(node.ads || []).flatMap((ad) => tag(ad.id, validateAd(ad))),
    ];
  } else {
    errors = tag(node.id, validateAd(node));
  }

  if (errors.length) {
    throw new AppError(422, 'VALIDATION_FAILED',
      `Cannot activate: ${errors.length} error(s) must be fixed first`, { issues: errors });
  }
}

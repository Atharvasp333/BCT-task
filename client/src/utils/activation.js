// Mirrors the server launch check: errors on a node and its descendants block activation.
import { validateCampaign, validateAdSet, validateAd } from '../validation/rules.js';
import { findNode } from './tree.js';

const tag = (n, list) =>
  list.filter((i) => i.severity === 'error')
    .map((i) => ({ nodeId: n.id, name: n.name || 'Untitled', field: i.field, message: i.message }));

// Errors for a node (plus descendants when deep). parent = campaign for adsets.
export function nodeErrors(type, node, parent, deep = true) {
  if (type === 'ad') return tag(node, validateAd(node));
  if (type === 'adset') {
    const own = tag(node, validateAdSet(node, parent));
    return deep ? [...own, ...(node.ads || []).flatMap((ad) => tag(ad, validateAd(ad)))] : own;
  }
  const own = tag(node, validateCampaign(node));
  if (!deep) return own;
  return [...own, ...(node.adsets || []).flatMap((a) => nodeErrors('adset', a, node, true))];
}

export function activationIssues(tree, type, id) {
  const f = findNode(tree, type, id);
  if (!f) return [{ nodeId: id, name: id, field: '', message: 'item no longer exists' }];
  return nodeErrors(type, f.node, f.parent);
}

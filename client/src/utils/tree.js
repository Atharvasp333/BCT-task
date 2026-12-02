export const kidsOf = (type, node) =>
  type === 'campaign' ? node.adsets || [] : type === 'adset' ? node.ads || [] : [];

// -> { node, parent, campaign } or null. parent = direct parent node
export function findNode(tree, type, id) {
  for (const c of tree) {
    if (type === 'campaign' && c.id === id) return { node: c, parent: null, campaign: c };
    for (const a of c.adsets || []) {
      if (type === 'adset' && a.id === id) return { node: a, parent: c, campaign: c };
      for (const ad of a.ads || []) {
        if (type === 'ad' && ad.id === id) return { node: ad, parent: a, campaign: c };
      }
    }
  }
  return null;
}

export const allOfType = (tree, type) =>
  type === 'campaign' ? tree
    : type === 'adset' ? tree.flatMap((c) => c.adsets || [])
      : tree.flatMap((c) => (c.adsets || []).flatMap((a) => a.ads || []));

// Immutable update of nodes of one type by id
export function patchNodes(tree, type, ids, fn) {
  const set = new Set(ids);
  const upd = (t, n) => (t === type && set.has(n.id) ? { ...n, ...fn(n) } : n);
  return tree.map((c) => {
    const c2 = upd('campaign', c);
    return {
      ...c2,
      adsets: (c2.adsets || []).map((a) => {
        const a2 = upd('adset', a);
        return { ...a2, ads: (a2.ads || []).map((ad) => upd('ad', ad)) };
      }),
    };
  });
}

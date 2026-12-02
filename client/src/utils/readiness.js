// Client-side readiness for every node: id -> { status, errorCount, warningCount, top[] }
import { getReadiness, summarizeAd } from '../validation/rules.js';
import { cap } from './format.js';

const isErr = (i) => i.severity === 'error';

function make(errs, warns, status) {
  const list = errs.length ? errs : warns;
  return {
    status,
    errorCount: errs.length,
    warningCount: warns.length,
    top: list.slice(0, 3).map((i) => `${i.where}: ${cap(i.message)}`),
  };
}

export function computeReadiness(tree) {
  const map = {};
  for (const c of tree) {
    const r = getReadiness(c);
    const tag = (n, list = []) => list.map((i) => ({ ...i, where: n.name }));
    const adsetIssues = {};
    let all = tag(c, r.byNode[c.id]);

    for (const a of c.adsets || []) {
      const own = tag(a, r.byNode[a.id]);
      const kids = (a.ads || []).flatMap((ad) => tag(ad, r.byNode[ad.id]));
      adsetIssues[a.id] = [...own, ...kids];
      all = [...all, ...own, ...kids];

      for (const ad of a.ads || []) {
        const issues = tag(ad, r.byNode[ad.id]);
        const errs = issues.filter(isErr);
        map[ad.id] = {
          ...make(errs, issues.filter((i) => !isErr(i)), errs.length ? 'HAS_ISSUES' : 'READY'),
          summary: summarizeAd(r.byNode[ad.id] || []),
        };
      }
      const list = adsetIssues[a.id];
      const errs = list.filter(isErr);
      const status = errs.length ? 'HAS_ISSUES' : (a.ads || []).length ? 'READY' : 'EMPTY';
      map[a.id] = make(errs, list.filter((i) => !isErr(i)), status);
    }
    map[c.id] = make(all.filter(isErr), all.filter((i) => !isErr(i)), r.status);
  }
  return map;
}

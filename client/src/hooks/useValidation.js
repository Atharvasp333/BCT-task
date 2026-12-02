import { useEffect, useMemo, useState, useCallback } from 'react';
import { validateCampaign, validateAdSet, validateAd, summarizeAd } from '../validation/rules.js';
import { TYPE_LABEL } from '../constants.js';

export function useDebounced(value, ms = 150) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const run = (type, node, parent) =>
  type === 'campaign' ? validateCampaign(node) : type === 'adset' ? validateAdSet(node, parent) : validateAd(node);

// Debounced (150ms) validation of a draft node with the shared rules
export function useValidation(type, node, parent) {
  const debounced = useDebounced(node, 150);
  return useMemo(() => {
    const issues = run(type, debounced, parent);
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    const byField = {};
    for (const i of issues) {
      const cur = byField[i.field] || {};
      if (i.severity === 'error') cur.error ??= i.message;
      else cur.warning ??= i.message;
      byField[i.field] = cur;
    }
    const label = TYPE_LABEL[type].toLowerCase();
    const summary = type === 'ad'
      ? (errors.length ? summarizeAd(issues) : 'All set, this ad is ready to launch.')
      : errors.length
        ? `${TYPE_LABEL[type]} cannot be launched: ${errors.map((i) => i.message).join(', ')}.`
        : `All set, this ${label} is ready to launch.`;
    return { issues, errors, warnings, byField, summary, ready: !errors.length };
  }, [debounced, parent, type]);
}

// Errors only show after a field is touched, or after the user clicks Validate / Save
export function useTouched(validation) {
  const [touched, setTouched] = useState({});
  const [showAll, setShowAll] = useState(false);
  const touch = useCallback((f) => setTouched((t) => (t[f] ? t : { ...t, [f]: true })), []);
  const touchAll = useCallback(() => setShowAll(true), []);

  // msg('field' | ['a','b']) -> { error?, warning? }
  const msg = useCallback((fields) => {
    const list = [].concat(fields);
    if (!showAll && !list.some((f) => touched[f])) return {};
    const out = {};
    for (const f of list) {
      const m = validation.byField[f];
      if (m?.error && !out.error) out.error = m.error;
      if (m?.warning && !out.warning) out.warning = m.warning;
    }
    return out;
  }, [touched, showAll, validation]);

  return { msg, touch, touchAll };
}

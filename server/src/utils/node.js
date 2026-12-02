import { DEFAULTS } from '../validation/schemas.js';

const NESTED = ['targeting', 'creative']; // merged one level deep
const READONLY = ['id', 'adsets', 'ads'];

// Merge a patch into a node without losing nested targeting/creative fields
export function mergeNode(base = {}, patch = {}) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (READONLY.includes(k)) continue;
    out[k] = NESTED.includes(k) && v && typeof v === 'object' ? { ...base[k], ...v } : v;
  }
  return out;
}

export const withDefaults = (type, data, extra = {}) =>
  mergeNode(mergeNode(structuredClone(DEFAULTS[type]), extra), data);

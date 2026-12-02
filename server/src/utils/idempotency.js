import { createHash } from 'node:crypto';

// Identical create requests within 5s share one execution (replays the first result),
// so a double-click can never create two objects.
const recent = new Map();
const TTL = 5000;

export const hashOf = (...parts) => createHash('sha1').update(JSON.stringify(parts)).digest('hex');

export async function once(key, fn) {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > TTL) recent.delete(k);
  const hit = recent.get(key);
  if (hit) return hit.promise;
  const promise = fn();
  recent.set(key, { at: now, promise });
  try {
    return await promise;
  } catch (e) {
    recent.delete(key); // failures can be retried immediately
    throw e;
  }
}

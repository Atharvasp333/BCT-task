// Fetch wrapper for /api/*. Unwraps { ok, data, error } and throws ApiError.
import toast from 'react-hot-toast';
import { useStore } from './store.js';

export class ApiError extends Error {
  constructor(message, { code, details, status, network = false } = {}) {
    super(message);
    this.code = code;
    this.details = details;
    this.status = status;
    this.network = network;
  }
}

const netError = () =>
  new ApiError('Cannot reach the server. Check that it is running, then retry.', { network: true });

function unwrap(json, status) {
  if (json?.ok) return json.data;
  const e = json?.error || {};
  if (e.code === 'INVALID_TOKEN') useStore.setState({ tokenError: e.message });
  if (e.code === 'RATE_LIMITED') {
    const until = e.details?.retry_at ? Date.parse(e.details.retry_at) : Date.now() + 60000;
    useStore.setState({ rateLimit: { message: e.message, until } });
  }
  throw new ApiError(e.message || `Request failed (${status})`, { code: e.code, details: e.details, status });
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw netError();
  }
  const usage = res.headers.get('X-Meta-Usage');
  if (usage && Date.now() - lastUsageToast > 60000) {
    lastUsageToast = Date.now();
    toast(`Slow down: Meta rate limit near (${usage}% used)`, { icon: '⚠️', duration: 6000 });
  }
  let json;
  try {
    json = await res.json();
  } catch {
    // Vite proxy returns 500/502 with no JSON when the backend is down
    throw res.status >= 500 ? netError() : new ApiError(`Unexpected response (${res.status})`, { status: res.status });
  }
  return unwrap(json, res.status);
}

let lastUsageToast = 0;
const PLURAL = { campaign: 'campaigns', adset: 'adsets', ad: 'ads' };

export const api = {
  health: () => request('GET', '/health'),
  tree: ({ archived = false, fresh = false } = {}) => request('GET', `/tree?archived=${archived ? 1 : 0}&fresh=${fresh ? 1 : 0}`),
  create: (type, data) => request('POST', `/${PLURAL[type]}`, data),
  update: (type, id, patch) => request('PATCH', `/${PLURAL[type]}/${id}`, patch),
  duplicate: (type, id, deep = true) => request('POST', '/duplicate', { type, id, deep }),
  bulkStatus: (type, ids, status) => request('POST', '/bulk/status', { type, ids, status }),
  bulkUpdate: (type, ids, patch) => request('POST', '/bulk/update', { type, ids, patch }),
  validate: (body) => request('POST', '/validate', body),

  // XHR so we can report upload progress
  upload(file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      xhr.onerror = () => reject(netError());
      xhr.onload = () => {
        try {
          resolve(unwrap(JSON.parse(xhr.responseText), xhr.status));
        } catch (e) {
          reject(e instanceof ApiError ? e : new ApiError(`Unexpected response (${xhr.status})`, { status: xhr.status }));
        }
      };
      const fd = new FormData();
      fd.append('file', file);
      xhr.send(fd);
    });
  },
};

// Local object URLs for images uploaded this session (the mock backend returns placeholder URLs)
const cache = new Map();
export const rememberPreview = (hash, url) => cache.set(hash, url);
export const previewSrc = (c) => (c?.image_hash && cache.get(c.image_hash)) || c?.image_url || null;

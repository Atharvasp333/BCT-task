import { ExternalLink } from 'lucide-react';
import { useStore } from '../store.js';
import { adsManagerUrl } from '../utils/adsManager.js';

// "View in Ads Manager" (renders nothing in mock mode). iconOnly for tree rows.
export default function AdsManagerLink({ type, node, ctx, iconOnly = false }) {
  const health = useStore((s) => s.health);
  const url = adsManagerUrl(health, type, node, ctx);
  if (!url) return null;
  return iconOnly ? (
    <a
      href={url} target="_blank" rel="noopener noreferrer" className="icon-btn" title="View in Ads Manager"
      aria-label="View in Ads Manager" onClick={(e) => e.stopPropagation()}
    >
      <ExternalLink size={14} />
    </a>
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
      <ExternalLink size={13} /> View in Ads Manager
    </a>
  );
}

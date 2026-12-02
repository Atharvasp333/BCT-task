import { useState } from 'react';
import { Globe, ImageOff, ThumbsUp, MessageCircle, Share2 } from 'lucide-react';
import { previewSrc } from '../utils/previews.js';
import { CTA_LABELS } from '../constants.js';

// Facebook-feed style mock that updates live with the draft creative
export default function AdPreview({ creative = {}, pageName = 'Your Page' }) {
  const [broken, setBroken] = useState(null);
  const src = previewSrc(creative);
  let host = '';
  try { host = new URL(creative.link_url).hostname.toUpperCase(); } catch { host = 'YOURSITE.COM'; }
  const showImg = src && broken !== src;

  return (
    <div className="card overflow-hidden" aria-label="Ad preview">
      <div className="flex items-center gap-2 p-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
          {pageName[0]?.toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight">{pageName}</p>
          <p className="flex items-center gap-1 text-xs text-slate-500">Sponsored <Globe size={10} /></p>
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words px-3 pb-2 text-sm text-slate-800">
        {creative.primary_text || <span className="text-slate-400">Your primary text appears here...</span>}
      </p>
      <div className="flex aspect-square max-h-72 w-full items-center justify-center bg-slate-100">
        {showImg
          ? <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBroken(src)} />
          : <div className="flex flex-col items-center gap-1 text-slate-400"><ImageOff size={28} /><span className="text-xs">No image yet</span></div>}
      </div>
      <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[11px] text-slate-500">{host}</p>
          <p className="truncate text-sm font-semibold">{creative.headline || <span className="font-normal text-slate-400">Your headline</span>}</p>
          {creative.description && <p className="truncate text-xs text-slate-500">{creative.description}</p>}
        </div>
        <span className="shrink-0 rounded-md bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800">
          {CTA_LABELS[creative.cta_type] || 'Learn more'}
        </span>
      </div>
      <div className="flex justify-around border-t border-slate-200 py-2 text-xs text-slate-500">
        <span className="flex items-center gap-1"><ThumbsUp size={13} /> Like</span>
        <span className="flex items-center gap-1"><MessageCircle size={13} /> Comment</span>
        <span className="flex items-center gap-1"><Share2 size={13} /> Share</span>
      </div>
    </div>
  );
}

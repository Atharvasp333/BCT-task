// Meta review / delivery status (effective_status + ad_review_feedback), shown when it adds information
const META = {
  PENDING_REVIEW: ['In review', 'bg-amber-100 text-amber-800'],
  IN_PROCESS: ['Processing', 'bg-blue-100 text-blue-800'],
  PREAPPROVED: ['Pre-approved', 'bg-blue-100 text-blue-800'],
  DISAPPROVED: ['Disapproved', 'bg-red-100 text-red-700'],
  WITH_ISSUES: ['Has issues', 'bg-red-100 text-red-700'],
  PENDING_BILLING_INFO: ['Billing needed', 'bg-red-100 text-red-700'],
  CAMPAIGN_PAUSED: ['Campaign paused', 'bg-slate-200 text-slate-600'],
  ADSET_PAUSED: ['Ad set paused', 'bg-slate-200 text-slate-600'],
  ACTIVE: ['Delivering', 'bg-green-100 text-green-700'],
};

const feedbackText = (fb) => {
  if (!fb) return '';
  try {
    return Object.entries(fb).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n');
  } catch {
    return '';
  }
};

export default function ReviewChip({ node }) {
  const es = node?.effective_status;
  const fb = feedbackText(node?.review_feedback);
  if (!es || (es === node.status && !fb)) return null;
  const [label, cls] = META[es] || [es.replace(/_/g, ' ').toLowerCase(), 'bg-slate-100 text-slate-600'];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}
      title={`Meta status: ${es}${fb ? `\n${fb}` : ''}`}
    >
      {label}
    </span>
  );
}

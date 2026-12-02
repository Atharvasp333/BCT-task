import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { useNodeForm } from '../../hooks/useNodeForm.js';
import { requestSelect } from '../../actions.js';
import { CTA_TYPES } from '../../validation/schemas.js';
import { CTA_LABELS } from '../../constants.js';
import { isHttpsUrl, normalizeUrl } from '../../utils/format.js';
import FormFrame from '../FormFrame.jsx';
import FormSection from '../FormSection.jsx';
import { Field, TextInput, TextArea, Select, CharCounter } from '../Field.jsx';
import ImageUpload from '../ImageUpload.jsx';
import AdPreview from '../AdPreview.jsx';

const CTA_OPTIONS = CTA_TYPES.map((v) => ({ value: v, label: CTA_LABELS[v] || v }));

export default function AdForm({ mode, node, parentId }) {
  const f = useNodeForm({ type: 'ad', mode, node, parentId });
  const { draft: d, set, setT, touch, msg, parent: adset, campaign } = f;
  const [editPage, setEditPage] = useState(false);
  const edit = mode === 'edit';
  const c = d.creative || {};

  const name = msg('name');
  const image = msg('creative.image_hash');
  const headline = msg('creative.headline');
  const text = msg('creative.primary_text');
  const cta = msg('creative.cta_type');
  const url = msg('creative.link_url');
  const page = msg('creative.page_id');
  const urlOk = c.link_url && isHttpsUrl(c.link_url);

  return (
    <FormFrame
      form={f}
      breadcrumb={[
        { label: campaign?.name || 'Campaign', onClick: campaign && (() => requestSelect({ type: 'campaign', id: campaign.id })) },
        { label: adset?.name || 'Ad set', onClick: adset && (() => requestSelect({ type: 'adset', id: adset.id })) },
        { label: edit ? node.name : 'New ad' },
      ]}
    >
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <FormSection title="Ad basics">
            <Field label="Ad name" htmlFor="ad-name" required help="Only you see this name." {...name}>
              <TextInput
                id="ad-name" value={d.name || ''} invalid={!!name.error} placeholder="e.g. Hero image - 50% off"
                autoFocus={!edit} onFocus={(e) => !edit && e.target.select()}
                onChange={(e) => set('name', e.target.value)} onBlur={() => touch('name')}
              />
            </Field>
          </FormSection>

          <FormSection title="Creative" help="What people will see in their feed.">
            <Field label="Image" htmlFor="ad-image" required help="Square (1:1) images work best." {...image}>
              <ImageUpload
                id="ad-image" value={c.image_hash ? c : null}
                onChange={(img) => setT('creative', { ...c, image_hash: img?.image_hash ?? null, image_url: img?.image_url ?? null })}
              />
            </Field>
            <Field label="Headline" htmlFor="ad-headline" required right={<CharCounter value={c.headline} max={40} />} help="Keep it under 40 characters." {...headline}>
              <TextInput
                id="ad-headline" value={c.headline || ''} placeholder="e.g. Summer Sale: 50% Off" invalid={!!headline.error} warn={!!headline.warning}
                onChange={(e) => set('creative.headline', e.target.value)} onBlur={() => touch('creative.headline')}
              />
            </Field>
            <Field label="Primary text" htmlFor="ad-text" required right={<CharCounter value={c.primary_text} max={125} />} help="The main message above the image. Under 125 characters shows in full." {...text}>
              <TextArea
                id="ad-text" rows={3} value={c.primary_text || ''} placeholder="Tell people why they should click..." invalid={!!text.error} warn={!!text.warning}
                onChange={(e) => set('creative.primary_text', e.target.value)} onBlur={() => touch('creative.primary_text')}
              />
            </Field>
            <Field label="Description" htmlFor="ad-desc" help="Optional. Small text under the headline.">
              <TextInput
                id="ad-desc" value={c.description || ''} placeholder="e.g. Free shipping on all orders"
                onChange={(e) => set('creative.description', e.target.value)}
              />
            </Field>
            <Field label="Call to action" htmlFor="ad-cta" required help="The button on your ad." {...cta}>
              <Select
                id="ad-cta" options={CTA_OPTIONS} value={c.cta_type || ''} invalid={!!cta.error} placeholder="Choose a button"
                onChange={(e) => setT('creative.cta_type', e.target.value)}
              />
            </Field>
            <Field label="Landing page URL" htmlFor="ad-url" required help="Where people go after clicking. Must start with https://" {...url}>
              <div className="relative">
                <TextInput
                  id="ad-url" type="url" inputMode="url" value={c.link_url || ''} placeholder="yoursite.com/offer" invalid={!!url.error} className="pr-9"
                  onChange={(e) => set('creative.link_url', e.target.value)}
                  onBlur={() => { set('creative.link_url', normalizeUrl(c.link_url)); touch('creative.link_url'); }}
                />
                {urlOk && <Check size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-green-600" aria-label="Valid URL" />}
              </div>
            </Field>
          </FormSection>

          <FormSection title="Facebook Page" help="The Page your ad appears from.">
            <Field label="Page ID" htmlFor="ad-page" required {...page} help={editPage ? undefined : 'Prefilled from your settings.'}>
              <div className="flex items-center gap-2">
                <TextInput
                  id="ad-page" value={c.page_id || ''} readOnly={!editPage} invalid={!!page.error} placeholder="Enter your Page ID"
                  className={editPage ? '' : 'bg-slate-50 text-slate-600'}
                  onChange={(e) => set('creative.page_id', e.target.value.replace(/\D/g, ''))} onBlur={() => touch('creative.page_id')}
                />
                <button type="button" className="btn-secondary" onClick={() => setEditPage((v) => !v)} aria-label={editPage ? 'Lock Page ID' : 'Edit Page ID'}>
                  {editPage ? <Check size={15} /> : <Pencil size={15} />}
                </button>
              </div>
            </Field>
          </FormSection>
        </div>

        <aside className="xl:sticky xl:top-0 xl:self-start">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Live preview</p>
          <AdPreview creative={c} />
        </aside>
      </div>
    </FormFrame>
  );
}

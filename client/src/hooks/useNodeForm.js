import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useStore } from '../store.js';
import { saveNode, learnMinBudget } from '../actions.js';
import { findNode } from '../utils/tree.js';
import { buildDefaults, normalize, toPayload, BLOCKING } from '../utils/nodeModel.js';
import { setPath, errorText, cap } from '../utils/format.js';
import { TYPE_LABEL, PARENT_TYPE, FK } from '../constants.js';
import { useValidation, useTouched } from './useValidation.js';

// Map a Meta rejection to the form field it is about (exact Meta wording, no generic text)
function fieldFor(e) {
  if (!['INVALID_PARAMETER', 'META_ERROR', 'CBO_CONFLICT'].includes(e.code)) return null;
  const message = e.details?.user_msg || e.details?.meta_message || e.message;
  const t = `${e.details?.title || ''} ${message}`.toLowerCase();
  if (/budget|spend/.test(t)) return { fields: ['daily_budget', 'lifetime_budget'], message };
  if (/optimization|billing|bid|objective|goal|promoted object/.test(t)) return { fields: ['optimization_goal'], message };
  if (/start|end time|schedule/.test(t)) return { fields: ['start_time', 'end_time'], message };
  return null;
}

// Draft state, validation, dirty tracking and saving for one node form
export function useNodeForm({ type, mode, node, parentId }) {
  const tree = useStore((s) => s.tree);
  const health = useStore((s) => s.health);

  const pid = mode === 'create' ? parentId : node?.[FK[type]];
  const pf = PARENT_TYPE[type] ? findNode(tree, PARENT_TYPE[type], pid) : null;
  const parent = pf?.node ?? null; // campaign for adset, adset for ad
  const campaign = type === 'campaign' ? node : pf?.campaign ?? null;
  const count = parent ? (type === 'adset' ? parent.adsets : parent.ads)?.length || 0 : 0;

  const nodeKey = mode === 'edit' ? JSON.stringify(node) : '';
  const initial = useMemo(
    () => (mode === 'create' ? buildDefaults(type, { parent, health, count }) : normalize(type, node)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, nodeKey, parent?.id, health?.pageId],
  );

  const [draft, setDraft] = useState(initial);
  const initialJson = useMemo(() => JSON.stringify(initial), [initial]);
  const dirty = useMemo(() => JSON.stringify(draft) !== initialJson, [draft, initialJson]);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  // Pick up server changes unless the user has unsaved edits
  useEffect(() => {
    if (!dirtyRef.current) setDraft(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJson]);

  useEffect(() => { useStore.setState({ dirty }); }, [dirty]);
  useEffect(() => () => useStore.setState({ dirty: false }), []);

  const validation = useValidation(type, draft, parent);
  const touched = useTouched(validation);
  const { touch, touchAll } = touched;
  const msg = (fields) => {
    const base = touched.msg(fields);
    return serverErr && [].concat(fields).some((f) => serverErr.fields.includes(f)) ? { ...base, error: serverErr.message } : base;
  };
  const guard = useStore((s) => !!s.health?.spendGuard);
  const [saving, setSaving] = useState(false);

  // Meta's own rejection message, shown inline on the field it is about; cleared on the next edit
  const [serverErr, setServerErr] = useState(null);
  const set = useCallback((path, value) => { setServerErr(null); setDraft((d) => setPath(d, path, value)); }, []);
  const setMany = useCallback((obj) => { setServerErr(null); setDraft((d) => ({ ...d, ...obj })); }, []);
  const setT = useCallback((path, value) => { set(path, value); touch(path); }, [set, touch]);
  const reset = useCallback(() => setDraft(initial), [initial]);

  // Why saving is blocked (empty string = allowed)
  const { errors } = validation;
  const blocking = errors.filter((i) => BLOCKING[type].includes(i.field));
  const list = (arr) => arr.slice(0, 3).map((i) => cap(i.message)).join('; ');
  const primaryReason = mode === 'edit' && !dirty ? 'No changes to save'
    : blocking.length ? `Fix first: ${list(blocking)}`
      : guard && draft.status === 'ACTIVE' && node?.status !== 'ACTIVE' ? 'Activation disabled by LIVE_SPEND_GUARD (save as Paused)'
      : draft.status === 'ACTIVE' && errors.length ? `Can't stay active until fixed: ${list(errors)}`
        : '';
  const activateReason = errors.length ? `Fix before activating: ${list(errors)}` : '';

  async function save(activate = false) {
    if (saving) return;
    touchAll();
    const reason = activate ? activateReason : primaryReason;
    if (reason) return toast.error(reason);
    const toSave = activate ? { ...draft, status: 'ACTIVE' } : draft;
    const payload = toPayload(type, toSave, { mode, initial, parent });
    if (mode === 'edit' && !Object.keys(payload).length) return;
    setSaving(true);
    try {
      const saved = await saveNode({ type, mode, id: node?.id, payload });
      if (mode === 'edit') setDraft(normalize(type, saved));
      const issues = !activate && errors.length ? ` (draft, ${errors.length} issue${errors.length > 1 ? 's' : ''} to fix)` : '';
      toast.success(`${TYPE_LABEL[type]} ${mode === 'create' ? 'created' : 'saved'}${activate ? ' and activated' : ''}${issues}`);
    } catch (e) {
      const inline = fieldFor(e);
      if (inline) {
        setServerErr(inline);
        learnMinBudget(inline.message);
        toast.error('Meta rejected a setting. See the highlighted field.', { duration: 5000 });
      } else {
        toast.error(errorText(e), { duration: 7000 });
      }
    } finally {
      setSaving(false);
    }
  }

  return {
    type, mode, node, draft, set, setT, setMany, reset, dirty, parent, campaign,
    validation, msg, touch, touchAll, saving, save, primaryReason, activateReason,
  };
}

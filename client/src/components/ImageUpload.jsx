import { useRef, useState } from 'react';
import { UploadCloud, Loader2, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import { api } from '../api.js';
import { addSessionImage } from '../actions.js';
import { previewSrc, rememberPreview } from '../utils/previews.js';

const MAX = 5 * 1024 * 1024;

// Drag-and-drop / click upload with preview, progress, and inline errors.
// value = { image_hash, image_url } | null
export default function ImageUpload({ value, onChange, id, compact = false, allowRemove = true }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const src = previewSrc(value);
  const has = !!value?.image_hash;

  async function handle(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Only image files (JPG, PNG, GIF) are allowed.');
    if (file.size > MAX) return setError('That image is over 5MB. Choose a smaller file.');
    setError('');
    setBusy(true);
    setProgress(0);
    try {
      const img = await api.upload(file, setProgress);
      rememberPreview(img.image_hash, URL.createObjectURL(file));
      addSessionImage(img);
      onChange({ image_hash: img.image_hash, image_url: img.image_url });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => handle(e.target.files?.[0])}
    />
  );

  return (
    <div>
      {input}
      {has && !busy ? (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
          {src ? <img src={src} alt="Uploaded creative" className={`${compact ? 'h-12 w-12' : 'h-20 w-20'} rounded-md bg-slate-100 object-cover`} />
            : <div className="h-16 w-16 rounded-md bg-slate-100" />}
          <div className="min-w-0 flex-1 text-xs text-slate-500">
            <p className="font-medium text-green-700">Image uploaded</p>
            <p className="truncate">ID {value.image_hash.slice(0, 10)}</p>
          </div>
          <button type="button" className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => inputRef.current?.click()}>
            <RefreshCw size={13} /> Replace
          </button>
          {allowRemove && (
            <button type="button" className="icon-btn" aria-label="Remove image" onClick={() => onChange(null)}>
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ) : (
        <button
          id={id}
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files?.[0]); }}
          className={`flex w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 ${compact ? 'py-4' : 'py-8'} text-center transition
            ${drag ? 'border-brand bg-brand-light' : 'border-slate-300 hover:border-brand hover:bg-slate-50'}`}
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin text-brand" size={22} />
              <span className="text-sm text-slate-600">Uploading... {progress}%</span>
              <span className="h-1.5 w-40 overflow-hidden rounded-full bg-slate-200">
                <span className="block h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
              </span>
            </>
          ) : (
            <>
              <UploadCloud className="text-slate-400" size={compact ? 20 : 26} />
              <span className="text-sm font-medium text-slate-700">Drop an image here or click to browse</span>
              <span className="text-xs text-slate-500">JPG, PNG or GIF, up to 5MB</span>
            </>
          )}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-1.5 flex items-start gap-1 text-xs text-red-600">
          <AlertCircle size={13} className="mt-px shrink-0" /> {error}
        </p>
      )}
    </div>
  );
}

import { useState } from 'react';
import { uploadImage } from '@/api/storage';
import { errorMessage } from '@/lib/supabase';

/** 管理画面用：画像を選ぶと Storage に上げて URL を返す */
export function ImageUpload({
  label, value, folder, onChange,
}: { label: string; value: string | null; folder: string; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await uploadImage(file, folder));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <span>{label}</span>
      <div className="row">
        {value && <img src={value} alt="" className="thumb" />}
        <input type="file" accept="image/*" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
        {value && <button type="button" className="btn link" onClick={() => onChange(null)}>削除</button>}
      </div>
      {busy && <div className="muted">アップロード中…</div>}
      {error && <div className="alert error">{error}</div>}
    </div>
  );
}

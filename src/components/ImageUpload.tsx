import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { uploadImage } from '@/api/storage';
import { errorMessage } from '@/lib/supabase';
import { BtnSpinner } from './ui';

/** 管理画面用：画像を選ぶと Storage に上げて URL を返す */
export function ImageUpload({
  label, value, folder, onChange,
}: { label: string; value: string | null; folder: string; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError('5MB 以下の画像を選んでください');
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
      <label className="upload">
        <div className="preview">
          {busy ? <BtnSpinner /> : value ? <img src={value} alt="" /> : <ImagePlus />}
        </div>
        <div className="grow">
          <strong style={{ fontSize: '0.9rem' }}>{value ? '画像を変更' : '画像をアップロード'}</strong>
          <div className="muted small">JPG / PNG · 5MB まで</div>
        </div>
        {value && !busy && (
          <button type="button" className="icon-btn" aria-label="画像を削除"
            onClick={(e) => { e.preventDefault(); onChange(null); }}>
            <X />
          </button>
        )}
        <input type="file" accept="image/*" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {error && <div className="alert error" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}

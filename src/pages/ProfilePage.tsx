import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { isShippingInfoComplete, updateMyProfile } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { ProfileFields, emptyProfileForm, type ProfileForm } from '@/components/ProfileFields';
import { Loading } from '@/components/Loading';
import { errorMessage } from '@/lib/supabase';
import type { Profile } from '@/lib/types';
import { safeNext } from './LoginPage';

function toForm(p: Profile): ProfileForm {
  return {
    last_name: p.last_name ?? '',
    first_name: p.first_name ?? '',
    last_name_kana: p.last_name_kana ?? '',
    first_name_kana: p.first_name_kana ?? '',
    phone: p.phone ?? '',
    postal_code: p.postal_code ?? '',
    address: p.address ?? '',
    birth_year: p.birth_year ? String(p.birth_year) : '',
    gender: p.gender ?? '',
    receive_newsletter: p.receive_newsletter,
  };
}

/** マイページ：個人情報（賞品の送付先）はここで入力する */
export function ProfilePage() {
  const { session, profile, isAdmin, signOut } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');

  const [form, setForm] = useState<ProfileForm>(emptyProfileForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile) setForm(toForm(profile));
  }, [profile]);

  if (!profile || !session) return <Loading />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const updated = await updateMyProfile(session!.user.id, {
        ...form,
        username: `${form.last_name} ${form.first_name}`.trim(),
        birth_year: form.birth_year ? Number(form.birth_year) : null,
        gender: form.gender || null,
      });
      qc.setQueryData(['profile', session!.user.id], updated);
      if (next) navigate(safeNext(next), { replace: true });
      else setMessage({ type: 'success', text: '保存しました' });
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>マイページ</h1>

      <div className="card">
        <div className="muted">ログイン中のメールアドレス</div>
        <div><strong>{session.user.email}</strong></div>
      </div>

      <form className="card" onSubmit={onSubmit}>
        <h2>賞品の送付先</h2>
        {!isShippingInfoComplete(profile) && (
          <div className="alert info">賞品に応募するには、お名前・電話番号・住所の登録が必要です。</div>
        )}
        {message && <div className={`alert ${message.type}`}>{message.text}</div>}
        <ProfileFields value={form} onChange={setForm} />
        <button className="btn block" disabled={busy}>{busy ? '保存中…' : next ? '保存して戻る' : '保存する'}</button>
      </form>

      <div className="card stack">
        <Link to="/notices" className="btn secondary block">お知らせ</Link>
        <Link to="/forgot-password" className="btn secondary block">パスワードを変更</Link>
        {isAdmin && <Link to="/admin" className="btn secondary block">管理画面へ</Link>}
        <button className="btn secondary block" onClick={signOut}>ログアウト</button>
      </div>
    </div>
  );
}

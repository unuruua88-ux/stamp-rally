import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronRight, FileText, Gift, KeyRound, LayoutDashboard, LogOut, PackageCheck, Save, ShieldCheck } from 'lucide-react';
import { isShippingInfoComplete, updateMyProfile } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { ProfileFields, emptyProfileForm, type ProfileForm } from '@/components/ProfileFields';
import { Loading } from '@/components/Loading';
import { BtnSpinner, useConfirm, useToast } from '@/components/ui';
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
  const toast = useToast();
  const confirm = useConfirm();
  const [params] = useSearchParams();
  const next = params.get('next');

  const [form, setForm] = useState<ProfileForm>(emptyProfileForm);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) setForm(toForm(profile));
  }, [profile]);

  if (!profile || !session) return <Loading />;

  const meta = session.user.user_metadata as { avatar_url?: string; full_name?: string };
  const displayName = [profile.last_name, profile.first_name].filter(Boolean).join(' ') || meta.full_name || 'ゲスト';
  const complete = isShippingInfoComplete(profile);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await updateMyProfile(session!.user.id, {
        ...form,
        username: `${form.last_name} ${form.first_name}`.trim(),
        birth_year: form.birth_year ? Number(form.birth_year) : null,
        gender: form.gender || null,
      });
      qc.setQueryData(['profile', session!.user.id], updated);
      toast.success('保存しました');
      if (next) navigate(safeNext(next), { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    if (await confirm({ title: 'ログアウトしますか？', confirmText: 'ログアウト', icon: LogOut })) await signOut();
  }

  return (
    <div className="page">
      <div className="page-title"><h1>マイページ</h1></div>

      <div className="profile-grid">
        <aside className="stack-lg">
          <div className="card">
            <div className="profile-head">
              <div className="avatar">{meta.avatar_url ? <img src={meta.avatar_url} alt="" referrerPolicy="no-referrer" /> : displayName.slice(0, 1)}</div>
              <div className="grow">
                <strong style={{ fontSize: '1.05rem' }}>{displayName}</strong>
                <div className="muted small truncate">{session.user.email}</div>
              </div>
            </div>
            <div className={`alert ${complete ? 'success' : 'gold'}`} style={{ marginTop: 16 }}>
              {complete ? <PackageCheck /> : <Gift />}
              {complete ? '送付先の登録が完了しています' : '賞品に応募するには送付先の登録が必要です'}
            </div>
          </div>

          <div className="card pad-0">
            <ul className="menu-list">
              <li><Link to="/notices"><Bell />お知らせ<ChevronRight className="chev" /></Link></li>
              <li><Link to="/forgot-password"><KeyRound />パスワードを変更<ChevronRight className="chev" /></Link></li>
              <li><Link to="/privacy"><ShieldCheck />プライバシーポリシー<ChevronRight className="chev" /></Link></li>
              <li><Link to="/terms"><FileText />利用規約<ChevronRight className="chev" /></Link></li>
              {isAdmin && <li><Link to="/admin"><LayoutDashboard />管理画面<ChevronRight className="chev" /></Link></li>}
              <li><button className="danger" onClick={onLogout}><LogOut />ログアウト</button></li>
            </ul>
          </div>
        </aside>

        <form className="card" onSubmit={onSubmit}>
          <div className="card-head">
            <div>
              <h2>賞品の送付先</h2>
              <p className="muted small" style={{ marginTop: 2 }}>当選した賞品のお届けにのみ使用します</p>
            </div>
          </div>
          <ProfileFields value={form} onChange={setForm} />
          <div className="sticky-actions">
            <button className="btn lg grow" disabled={busy}>
              {busy ? <BtnSpinner /> : <><Save />{next ? '保存して戻る' : '保存する'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ExternalLink, Gift, LayoutDashboard, Lock, LogOut, Mail, Megaphone, Menu, QrCode, Settings, ShieldAlert, Stamp,
  Store, Users, XCircle,
} from 'lucide-react';
import { fetchAdminStats } from '@/api/admin';
import { login } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { BtnSpinner } from '@/components/ui';
import { errorMessage } from '@/lib/supabase';
import { safeNext } from '../LoginPage';

export function AdminLayout() {
  const { session, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const stats = useQuery({ queryKey: ['admin_stats'], queryFn: fetchAdminStats, refetchInterval: 60_000 });
  const pending = stats.data?.applications_pending ?? 0;

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [location.pathname]);

  const name = [profile?.last_name, profile?.first_name].filter(Boolean).join(' ') || session?.user.email || '';

  return (
    <div className="admin">
      <header className="admin-topbar">
        <button className="icon-btn" onClick={() => setOpen(true)} aria-label="メニューを開く"><Menu /></button>
        <strong style={{ fontFamily: 'var(--font-display)' }}>管理画面</strong>
      </header>

      {open && <div className="admin-scrim" onClick={() => setOpen(false)} />}

      <aside className={`admin-side${open ? ' open' : ''}`}>
        <div className="side-brand">
          <div className="logo"><Stamp /></div>
          <div><strong>スタンプラリー</strong><small>管理画面</small></div>
        </div>
        <nav>
          <NavLink to="/admin" end><LayoutDashboard />ダッシュボード</NavLink>
          <NavLink to="/admin/applications"><Gift />応募管理{pending > 0 && <span className="count">{pending}</span>}</NavLink>
          <div className="side-label">コンテンツ</div>
          <NavLink to="/admin/shops" end><Store />店舗</NavLink>
          <NavLink to="/admin/shops/qr"><QrCode />QRコード</NavLink>
          <NavLink to="/admin/rally"><Settings />ラリー設定・賞品</NavLink>
          <NavLink to="/admin/notices"><Megaphone />お知らせ</NavLink>
          <div className="side-label">ユーザー</div>
          <NavLink to="/admin/users"><Users />会員一覧</NavLink>
          <Link to="/" target="_blank"><ExternalLink />ユーザー画面を開く</Link>
        </nav>
        <div className="side-foot">
          <div className="avatar">{name.slice(0, 1).toUpperCase()}</div>
          <div className="grow">
            <div className="truncate" style={{ color: '#fff', fontSize: '0.85rem' }}>{name}</div>
            <div style={{ fontSize: '0.7rem', color: '#8f847b' }}>管理者</div>
          </div>
          <button className="icon-btn" aria-label="ログアウト" title="ログアウト"
            onClick={async () => { await signOut(); navigate('/admin/login'); }}>
            <LogOut />
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div key={location.pathname} className="fade-in"><Outlet /></div>
      </main>
    </div>
  );
}

/** 管理画面の各ページ上部 */
export function AdminHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="admin-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function AdminLoginPage() {
  const { session, isAdmin, loading, signOut } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next') ?? '/admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && session && isAdmin) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20, background: '#1d1916' }}>
      <div className="card fade-in" style={{ width: '100%', maxWidth: 400, padding: 28 }}>
        <div className="row" style={{ marginBottom: 20 }}>
          <div className="stat-icon tone-brand" style={{ width: 44, height: 44, borderRadius: 14, display: 'grid', placeItems: 'center' }}><Stamp /></div>
          <div><h1 style={{ fontSize: '1.25rem' }}>管理者ログイン</h1><div className="muted small">スタンプラリー管理画面</div></div>
        </div>
        {session && !loading && !isAdmin && (
          <div className="alert error" style={{ marginBottom: 16 }}>
            <ShieldAlert />
            <div>このアカウントには管理者権限がありません。<br />
              <button className="link-btn" onClick={signOut}>別のアカウントでログイン</button></div>
          </div>
        )}
        <form onSubmit={onSubmit}>
          {error && <div className="alert error" style={{ marginBottom: 16 }}><XCircle />{error}</div>}
          <label className="field">
            <span>メールアドレス</span>
            <div className="input-icon"><Mail /><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          </label>
          <label className="field">
            <span>パスワード</span>
            <div className="input-icon"><Lock /><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          </label>
          <button className="btn block lg" disabled={busy}>{busy ? <BtnSpinner /> : 'ログイン'}</button>
        </form>
        <p className="center muted small" style={{ marginTop: 16 }}>
          Google アカウントの方は <Link to="/login?next=/admin">こちら</Link>
        </p>
      </div>
    </div>
  );
}

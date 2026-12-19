import { useState, type FormEvent } from 'react';
import { NavLink, Navigate, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { login } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { errorMessage } from '@/lib/supabase';
import { safeNext } from '../LoginPage';

export function AdminLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="brand">🏁 管理画面</div>
        <NavLink to="/admin" end>ダッシュボード</NavLink>
        <NavLink to="/admin/applications">応募管理</NavLink>
        <NavLink to="/admin/shops">店舗・QRコード</NavLink>
        <NavLink to="/admin/rally">ラリー設定・賞品</NavLink>
        <NavLink to="/admin/notices">お知らせ</NavLink>
        <NavLink to="/admin/users">会員一覧</NavLink>
        <NavLink to="/">ユーザー画面を見る</NavLink>
        <button className="btn secondary small" onClick={async () => { await signOut(); navigate('/admin/login'); }}>
          ログアウト
        </button>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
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
    <div className="auth-page">
      <h1>管理者ログイン</h1>
      {session && !loading && !isAdmin && (
        <div className="alert error">
          このアカウントには管理者権限がありません。
          <button className="btn link" onClick={signOut}>別のアカウントでログイン</button>
        </div>
      )}
      <form onSubmit={onSubmit} className="card">
        {error && <div className="alert error">{error}</div>}
        <label className="field">
          <span>メールアドレス</span>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>パスワード</span>
          <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn block" disabled={busy}>ログイン</button>
      </form>
    </div>
  );
}

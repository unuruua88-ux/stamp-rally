import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { login } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { GoogleButton } from '@/components/GoogleButton';
import { useRallyConfig } from '@/hooks';
import { errorMessage } from '@/lib/supabase';
import { formatDate } from '@/lib/format';

/** next= に安全な（同一サイト内の）パスだけ許可する */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function LoginPage() {
  const { session } = useAuth();
  const { data: config } = useRallyConfig();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg.includes('Invalid login') ? 'メールアドレスまたはパスワードが正しくありません'
        : msg.includes('Email not confirmed') ? 'メールアドレスの確認が完了していません。確認メールのリンクを開いてください'
        : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <img className="auth-cover" src={config?.cover_image_url || '/cover.png'} alt="" />
      <h1 className="center">{config?.title ?? 'スタンプラリー'}</h1>
      {config?.start_date && (
        <p className="center muted">
          開催期間：{formatDate(config.start_date)} 〜 {formatDate(config.end_date)}
        </p>
      )}
      {next.startsWith('/scan') && (
        <div className="alert info">スタンプを受け取るにはログインしてください</div>
      )}

      <form onSubmit={onSubmit} className="card">
        {error && <div className="alert error">{error}</div>}
        <GoogleButton next={next} />
        <div className="divider">またはメールアドレスで</div>
        <label className="field">
          <span>メールアドレス</span>
          <input className="input" type="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>パスワード</span>
          <input className="input" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn block" disabled={busy}>{busy ? 'ログイン中…' : 'ログイン'}</button>
        <p className="center" style={{ marginBottom: 0 }}>
          <Link to="/forgot-password">パスワードを忘れた方</Link>
        </p>
      </form>

      <Link to={`/register?next=${encodeURIComponent(next)}`} className="btn secondary block">
        はじめての方（新規登録）
      </Link>
    </div>
  );
}

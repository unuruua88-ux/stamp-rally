import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, QrCode, XCircle } from 'lucide-react';
import { login } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import { GoogleButton } from '@/components/GoogleButton';
import { BtnSpinner } from '@/components/ui';
import { useRallyConfig } from '@/hooks';
import { errorMessage } from '@/lib/supabase';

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
        : msg.includes('Email not confirmed') ? 'メールアドレスの確認が完了していません'
        : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <h1>ようこそ</h1>
      <p className="lead">{config?.title ?? 'スタンプラリー'}にログインして、スタンプを集めよう。</p>

      {next.startsWith('/scan') && (
        <div className="alert info" style={{ marginBottom: 16 }}><QrCode />ログインするとスタンプを受け取れます</div>
      )}

      <GoogleButton next={next} />
      <div className="divider">またはメールアドレスで</div>

      <form onSubmit={onSubmit}>
        {error && <div className="alert error" style={{ marginBottom: 16 }}><XCircle />{error}</div>}
        <label className="field">
          <span>メールアドレス</span>
          <div className="input-icon">
            <Mail />
            <input className="input" type="email" autoComplete="email" required placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </label>
        <label className="field">
          <span className="row between">パスワード <Link to="/forgot-password" className="small">お忘れの方</Link></span>
          <div className="input-icon">
            <Lock />
            <input className="input" type="password" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </label>
        <button className="btn block lg" disabled={busy}>{busy ? <BtnSpinner /> : 'ログイン'}</button>
      </form>

      <p className="center muted" style={{ marginTop: 24 }}>
        はじめての方は <Link to={`/register?next=${encodeURIComponent(next)}`}><strong>新規登録</strong></Link>
      </p>
    </AuthShell>
  );
}

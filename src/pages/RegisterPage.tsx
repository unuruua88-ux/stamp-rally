import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { register } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { GoogleButton } from '@/components/GoogleButton';
import { errorMessage } from '@/lib/supabase';
import { safeNext } from './LoginPage';

/**
 * 新規登録はメールとパスワードだけ。
 * 氏名・住所などは賞品応募のときにマイページで入力してもらう。
 */
export function RegisterPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  if (session) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('パスワードは8文字以上で入力してください');

    setBusy(true);
    try {
      const res = await register(email, password);
      // メール確認が有効な場合は session が null で返る
      if (res.session) navigate(next, { replace: true });
      else setNeedsConfirm(true);
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg.includes('already registered') ? 'このメールアドレスは既に登録されています' : msg);
    } finally {
      setBusy(false);
    }
  }

  if (needsConfirm) {
    return (
      <div className="auth-page">
        <div className="card center">
          <h1>確認メールを送信しました</h1>
          <p>{email} に届いたメールのリンクを開いて登録を完了してください。</p>
          <Link to="/login" className="btn block">ログイン画面へ</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <h1>新規登録</h1>
      <p className="muted">メールアドレスとパスワードだけで、すぐに始められます。</p>
      <form onSubmit={onSubmit} className="card">
        {error && <div className="alert error">{error}</div>}
        <GoogleButton next={next} />
        <div className="divider">またはメールアドレスで</div>
        <label className="field">
          <span>メールアドレス</span>
          <input className="input" type="email" required autoComplete="email" placeholder="info@example.com"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>パスワード（8文字以上）</span>
          <input className="input" type="password" required autoComplete="new-password" minLength={8}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          利用規約・プライバシーポリシーに同意する
        </label>
        <button className="btn block" disabled={busy || !agree}>{busy ? '登録中…' : '登録してはじめる'}</button>
      </form>
      <p className="center"><Link to={`/login?next=${encodeURIComponent(next)}`}>アカウントをお持ちの方はログイン</Link></p>
    </div>
  );
}

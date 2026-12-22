import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, MailCheck, XCircle } from 'lucide-react';
import { register } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/AuthShell';
import { GoogleButton } from '@/components/GoogleButton';
import { BtnSpinner } from '@/components/ui';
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
      <AuthShell>
        <div className="center">
          <div className="empty-icon" style={{ margin: '0 auto 16px', width: 72, height: 72, borderRadius: 24, display: 'grid', placeItems: 'center', background: 'var(--brand-50)', color: 'var(--brand)' }}>
            <MailCheck size={34} />
          </div>
          <h1>確認メールを送信しました</h1>
          <p className="lead">{email} に届いたメールのリンクを開いて登録を完了してください。</p>
          <Link to="/login" className="btn block lg">ログイン画面へ</Link>
        </div>
      </AuthShell>
    );
  }

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Za-z]/.test(password) && /\d/.test(password) && password.length >= 10 ? 3 : 2;

  return (
    <AuthShell>
      <h1>新規登録</h1>
      <p className="lead">メールアドレスとパスワードだけで、すぐに始められます。</p>

      <GoogleButton next={next} label="Google で登録" />
      <div className="divider">またはメールアドレスで</div>

      <form onSubmit={onSubmit}>
        {error && <div className="alert error" style={{ marginBottom: 16 }}><XCircle />{error}</div>}
        <label className="field">
          <span>メールアドレス</span>
          <div className="input-icon">
            <Mail />
            <input className="input" type="email" required autoComplete="email" placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </label>
        <label className="field">
          <span>パスワード</span>
          <div className="input-icon">
            <Lock />
            <input className="input" type="password" required autoComplete="new-password" minLength={8} placeholder="8文字以上"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="row" style={{ gap: 4, marginTop: 8 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, transition: 'background .2s',
                background: strength >= i ? ['', 'var(--red)', 'var(--gold)', 'var(--green)'][strength] : 'var(--line)' }} />
            ))}
          </div>
        </label>
        <label className="check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            <Link to="/terms" target="_blank">利用規約</Link>・<Link to="/privacy" target="_blank">プライバシーポリシー</Link>に同意する
          </span>
        </label>
        <button className="btn block lg" disabled={busy || !agree}>{busy ? <BtnSpinner /> : '登録してはじめる'}</button>
      </form>

      <p className="center muted" style={{ marginTop: 24 }}>
        アカウントをお持ちの方は <Link to={`/login?next=${encodeURIComponent(next)}`}><strong>ログイン</strong></Link>
      </p>
    </AuthShell>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sendPasswordReset, updatePassword } from '@/api/profile';
import { errorMessage } from '@/lib/supabase';

/** パスワード再設定メールの送信 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <h1>パスワード再設定</h1>
      {sent ? (
        <div className="alert success">再設定用のメールを送信しました。メール内のリンクを開いてください。</div>
      ) : (
        <form onSubmit={onSubmit} className="card">
          {error && <div className="alert error">{error}</div>}
          <label className="field">
            <span>登録したメールアドレス</span>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn block" disabled={busy}>送信する</button>
        </form>
      )}
      <p className="center"><Link to="/login">ログイン画面へ戻る</Link></p>
    </div>
  );
}

/** メールのリンクから開く：新しいパスワードの設定 */
export function UpdatePasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('パスワードは8文字以上で入力してください');
    setBusy(true);
    setError('');
    try {
      await updatePassword(password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <h1>新しいパスワード</h1>
      <form onSubmit={onSubmit} className="card">
        {error && <div className="alert error">{error}</div>}
        <label className="field">
          <span>新しいパスワード（8文字以上）</span>
          <input className="input" type="password" required autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn block" disabled={busy}>変更する</button>
      </form>
    </div>
  );
}

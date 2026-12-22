import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Info, Lock, Mail, XCircle } from 'lucide-react';
import { sendPasswordReset, updatePassword } from '@/api/profile';
import { AuthShell } from '@/components/AuthShell';
import { GoogleButton } from '@/components/GoogleButton';
import { BtnSpinner, useToast } from '@/components/ui';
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
    <AuthShell>
      <Link to="/login" className="back-link"><ArrowLeft />ログインへ戻る</Link>
      <h1>パスワード再設定</h1>
      <p className="lead">登録したメールアドレスに再設定用のリンクを送ります。</p>
      {sent ? (
        <div className="alert success"><CheckCircle2 />再設定用のメールを送信しました。メール内のリンクを開いてください。</div>
      ) : (
        <form onSubmit={onSubmit}>
          {error && <div className="alert error" style={{ marginBottom: 16 }}><XCircle />{error}</div>}
          <label className="field">
            <span>メールアドレス</span>
            <div className="input-icon">
              <Mail />
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </label>
          <button className="btn block lg" disabled={busy}>{busy ? <BtnSpinner /> : '送信する'}</button>
        </form>
      )}

      <div className="alert info" style={{ marginTop: 20 }}>
        <Info />
        <div>
          <strong>メールが届かない場合</strong>
          <div className="small" style={{ marginTop: 4 }}>
            迷惑メールフォルダもご確認ください。登録したメールアドレスが Gmail の場合は、下のボタンから Google でログインできます。
          </div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}><GoogleButton next="/" /></div>
    </AuthShell>
  );
}

/** メールのリンクから開く：新しいパスワードの設定 */
export function UpdatePasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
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
      toast.success('パスワードを変更しました');
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <h1>新しいパスワード</h1>
      <p className="lead">8文字以上で設定してください。</p>
      <form onSubmit={onSubmit}>
        {error && <div className="alert error" style={{ marginBottom: 16 }}><XCircle />{error}</div>}
        <label className="field">
          <span>新しいパスワード</span>
          <div className="input-icon">
            <Lock />
            <input className="input" type="password" required autoComplete="new-password"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </label>
        <button className="btn block lg" disabled={busy}>{busy ? <BtnSpinner /> : '変更する'}</button>
      </form>
    </AuthShell>
  );
}

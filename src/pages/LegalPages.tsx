import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useRallyConfig } from '@/hooks';

/** ログインしなくても読めるページ（プライバシーポリシー・利用規約） */
function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  const rally = useRallyConfig().data?.title ?? 'スタンプラリー';
  return (
    <div className="legal">
      <header className="legal-head">
        <Link to="/" className="brand"><img src="/logo.svg" alt="" /><span className="name truncate">{rally}</span></Link>
      </header>
      <main className="legal-body fade-in">
        <button type="button" className="back-link" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/'))}>
          <ArrowLeft />戻る
        </button>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function PrivacyPage() {
  const rally = useRallyConfig().data?.title ?? 'スタンプラリー';
  return (
    <LegalShell title="プライバシーポリシー">
      <p>
        {rally}のスタンプラリーWebアプリ（以下「本サービス」）の運営者（以下「運営者」）は、
        利用者の個人情報を次のとおり取り扱います。
      </p>

      <h2>1. 取得する情報</h2>
      <ul>
        <li><strong>アカウント情報：</strong>メールアドレス、パスワード（暗号化して保存）。Googleでログインした場合は、Googleから提供されるメールアドレスと氏名。</li>
        <li><strong>賞品の送付先：</strong>氏名、フリガナ、電話番号、郵便番号、住所。賞品に応募するときに入力いただきます。</li>
        <li><strong>任意の情報：</strong>ニックネーム、生まれた年、性別、お知らせメールの受信設定。</li>
        <li><strong>利用の記録：</strong>スタンプを取得した店舗と日時、賞品への応募内容と状況。</li>
        <li><strong>位置情報：</strong>スタンプ取得時の現在地。</li>
      </ul>

      <h2>2. 位置情報の取り扱い</h2>
      <p>
        位置情報は、QRコードを読み取った際に、利用者が店舗の近くにいるかを確認するためだけに使用します。
        確認はその場で行い、位置情報（緯度・経度）は保存しません。位置情報の利用は、端末の設定でいつでも許可・拒否できます。
        拒否した場合、位置の確認が必要な店舗ではスタンプを取得できません。
      </p>

      <h2>3. 利用目的</h2>
      <ul>
        <li>本サービスの提供（ログイン、スタンプの記録、賞品への応募の受付）</li>
        <li>賞品の当選連絡と発送</li>
        <li>不正な利用の防止</li>
        <li>お知らせの配信（受信を希望された方のみ）</li>
        <li>個人を特定できない形に集計した、イベントの実施状況の分析</li>
      </ul>

      <h2>4. 第三者への提供</h2>
      <p>
        法令に基づく場合を除き、本人の同意なく個人情報を第三者に提供しません。
        賞品の発送に必要な範囲で、配送事業者に氏名・住所・電話番号を渡すことがあります。
      </p>

      <h2>5. 利用するサービス</h2>
      <p>本サービスは、次の外部サービスを利用しています。</p>
      <ul>
        <li><strong>Supabase：</strong>データの保存とログイン。データは日本国内（東京リージョン）のサーバーに保存されます。</li>
        <li><strong>Cloudflare：</strong>Webサイトの配信。</li>
        <li><strong>Google：</strong>Googleアカウントでのログイン（利用した場合のみ）。</li>
      </ul>

      <h2>6. 安全管理</h2>
      <p>
        通信は暗号化（HTTPS）しています。利用者が閲覧できるのは自分の情報だけで、すべての利用者の情報を閲覧できるのは運営者の管理者に限られます。
      </p>

      <h2>7. 保存期間</h2>
      <p>
        個人情報は、イベントの終了後、賞品の発送やお問い合わせへの対応に必要な期間が過ぎた時点で、適切な方法で削除します。
      </p>

      <h2>8. 開示・訂正・削除</h2>
      <p>
        登録情報はマイページでいつでも確認・変更できます。アカウントの削除、または個人情報の開示・利用停止をご希望の場合は、運営者までご連絡ください。
        ご本人であることを確認したうえで、速やかに対応します。
      </p>

      <h2>9. ブラウザへの保存</h2>
      <p>ログイン状態を保つため、ブラウザの保存領域（ローカルストレージ）を使用します。広告目的のCookieは使用していません。</p>

      <h2>10. 改定</h2>
      <p>本ポリシーを改定する場合は、本ページでお知らせします。</p>

      <p className="legal-date">制定日：2026年12月22日</p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="利用規約">
      <p>利用規約は準備中です。公開までに掲載いたします。</p>
      <p>個人情報の取り扱いについては、<Link to="/privacy">プライバシーポリシー</Link>をご覧ください。</p>
    </LegalShell>
  );
}

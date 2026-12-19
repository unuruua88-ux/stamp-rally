import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applyReward, type MyCard } from '@/api/rally';
import { isShippingInfoComplete } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { keys, useMyApplications, useMyCards, useRallyConfig, useRewardLevels, useShops } from '@/hooks';
import { ErrorBox, Loading } from '@/components/Loading';
import { formatDate, formatDateTime, statusLabel } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import type { RewardLevel, Shop } from '@/lib/types';

export function HomePage() {
  const config = useRallyConfig();
  const shops = useShops();
  const cards = useMyCards();
  const levels = useRewardLevels();
  const apps = useMyApplications();

  if (config.isLoading || shops.isLoading || cards.isLoading || levels.isLoading) return <Loading />;
  const error = config.error || shops.error || cards.error || levels.error;
  if (error) return <div className="page"><ErrorBox error={error} /></div>;

  const allCards = cards.data ?? [];
  // 今使っているカード = まだ応募していない最新のカード
  const current = [...allCards].reverse().find((c) => !c.completed_at) ?? null;
  const pastCards = allCards.filter((c) => c.completed_at).reverse();
  const usedAll = !current && allCards.length >= (config.data?.max_entries ?? 1);

  return (
    <div className="page">
      {config.data && (
        <div className="card">
          <h1>{config.data.title}</h1>
          {config.data.start_date && (
            <div className="muted">
              {formatDate(config.data.start_date)} 〜 {formatDate(config.data.end_date)}
            </div>
          )}
          {!config.data.active && <div className="alert error" style={{ marginTop: 10 }}>現在ラリーは開催されていません</div>}
          {config.data.description && <p style={{ marginBottom: 0 }}>{config.data.description}</p>}
        </div>
      )}

      {usedAll ? (
        <div className="card center">
          <h2>🎉 すべての応募が完了しました</h2>
          <p className="muted">ご参加ありがとうございました！</p>
        </div>
      ) : (
        <StampCardView
          card={current}
          shops={shops.data ?? []}
          levels={levels.data ?? []}
          maxEntries={config.data?.max_entries ?? 1}
        />
      )}

      {(apps.data?.length ?? 0) > 0 && (
        <div className="card">
          <h2>応募履歴</h2>
          <ul className="list">
            {apps.data!.map((a) => (
              <li key={a.id} className="list-item">
                <div className="grow">
                  <div><strong>{a.reward_name}</strong></div>
                  <div className="muted">{formatDateTime(a.applied_at)}</div>
                </div>
                <span className={`badge ${a.status === 'shipped' || a.status === 'approved' ? 'success' : a.status === 'rejected' ? 'danger' : 'primary'}`}>
                  {statusLabel[a.status]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pastCards.length > 0 && (
        <div className="card">
          <h2>応募済みのカード</h2>
          <ul className="list">
            {pastCards.map((c) => (
              <li key={c.id} className="list-item">
                <div className="grow">{c.entry_number}口目</div>
                <span className="muted">スタンプ {c.stamps.length}個 · {formatDate(c.completed_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StampCardView({
  card, shops, levels, maxEntries,
}: { card: MyCard | null; shops: Shop[]; levels: RewardLevel[]; maxEntries: number }) {
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const collected = new Map((card?.stamps ?? []).map((s) => [s.shop_id, s]));
  const count = card?.stamps.length ?? 0;
  const total = shops.length;

  const apply = useMutation({
    mutationFn: (level: RewardLevel) => applyReward(card!.id, level.id),
    onSuccess: (res) => {
      let text = `「${res.reward_name}」に応募しました！`;
      if (res.transferred > 0) text += `\n余った${res.transferred}個のスタンプは${res.next_entry_number}口目のカードに引き継がれました。`;
      else if (res.remaining_stamps > 0) text += `\n（応募口数の上限のため、残りのスタンプは引き継がれません）`;
      setMessage({ type: 'success', text });
      qc.invalidateQueries({ queryKey: keys.myCards(uid) });
      qc.invalidateQueries({ queryKey: keys.myApplications(uid) });
    },
    onError: (e) => setMessage({ type: 'error', text: errorMessage(e) }),
  });

  function onApply(level: RewardLevel) {
    // 賞品の発送先がまだ無ければ、先にマイページで入力してもらう
    if (!isShippingInfoComplete(profile)) {
      if (window.confirm('賞品の送付先（お名前・電話番号・住所）が未登録です。\nマイページで入力しますか？')) {
        navigate('/profile?next=/');
      }
      return;
    }
    const leftover = count - level.stamps_required;
    const ok = window.confirm(
      `「${level.name}」に応募しますか？\n\nスタンプ${level.stamps_required}個を使い、このカードは応募済みになります。` +
      (leftover > 0 ? `\n余りの${leftover}個は次のカードに引き継がれます。` : ''),
    );
    if (ok) apply.mutate(level);
  }

  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>
          スタンプカード{maxEntries > 1 && card ? `（${card.entry_number}口目）` : ''}
        </h2>
        <strong style={{ color: 'var(--primary)' }}>{count} / {total}</strong>
      </div>
      <div className="progress" style={{ marginTop: 10 }}>
        <div style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
      </div>

      <div className="stamp-grid">
        {shops.map((shop) => {
          const got = collected.has(shop.id);
          return (
            <Link key={shop.id} to={`/shops/${shop.id}`} className={`stamp-slot${got ? ' got' : ''}`} title={shop.name}>
              {got && shop.stamp_image_url ? <img src={shop.stamp_image_url} alt={shop.name} /> : got ? shop.name : shop.stamp_number || '?'}
            </Link>
          );
        })}
      </div>

      {count === 0 && (
        <div className="center" style={{ marginTop: 16 }}>
          <p className="muted">お店のQRコードを読み取ってスタンプを集めよう！</p>
          <Link to="/scan" className="btn">📷 QRコードを読み取る</Link>
        </div>
      )}

      {message && <div className={`alert ${message.type}`} style={{ marginTop: 16 }}>{message.text}</div>}

      {levels.length > 0 && (
        <>
          <h3 style={{ marginTop: 20 }}>賞品</h3>
          {levels.map((level) => {
            const ready = !!card && count >= level.stamps_required;
            return (
              <div key={level.id} className={`reward${ready ? ' ready' : ''}`}>
                {level.image_url && <img src={level.image_url} alt="" className="thumb" />}
                <div className="grow">
                  <div><strong>{level.name}</strong></div>
                  <div className="muted">
                    スタンプ{level.stamps_required}個で応募
                    {!level.allow_duplicate && ' · お一人様1回限り'}
                  </div>
                </div>
                {ready ? (
                  <button className="btn small" disabled={apply.isPending} onClick={() => onApply(level)}>応募する</button>
                ) : (
                  <span className="muted">あと{Math.max(level.stamps_required - count, 0)}個</span>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

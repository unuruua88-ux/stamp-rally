import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ChevronRight, Clock, Gift, History, PartyPopper, QrCode, Stamp, Store, Trophy } from 'lucide-react';
import { applyReward, type MyCard } from '@/api/rally';
import { isShippingInfoComplete } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { keys, useMyApplications, useMyCards, useRallyConfig, useRewardLevels, useShops } from '@/hooks';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, PageSkeleton, ProgressRing, useConfirm, useToast } from '@/components/ui';
import { formatDate, formatDateTime, statusLabel } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import type { ApplicationStatus, RallyConfig, RewardLevel, Shop } from '@/lib/types';

const statusTone: Record<ApplicationStatus, string> = {
  applied: 'brand', approved: 'green', shipped: 'green', rejected: 'red', cancelled: '',
};

function rallyState(c: RallyConfig): 'live' | 'upcoming' | 'ended' | 'paused' {
  if (!c.active) return 'paused';
  const today = new Date().toISOString().slice(0, 10);
  if (c.start_date && today < c.start_date) return 'upcoming';
  if (c.end_date && today > c.end_date) return 'ended';
  return 'live';
}

export function HomePage() {
  const config = useRallyConfig();
  const shops = useShops();
  const cards = useMyCards();
  const levels = useRewardLevels();
  const apps = useMyApplications();

  if (config.isLoading || shops.isLoading || cards.isLoading || levels.isLoading) return <PageSkeleton />;
  const error = config.error || shops.error || cards.error || levels.error;
  if (error) return <div className="page"><ErrorBox error={error} /></div>;

  const cfg = config.data!;
  const allCards = cards.data ?? [];
  // 今使っているカード = まだ応募していない最新のカード
  const current = [...allCards].reverse().find((c) => !c.completed_at) ?? null;
  const pastCards = allCards.filter((c) => c.completed_at).reverse();
  const usedAll = !current && allCards.length >= cfg.max_entries;
  const state = rallyState(cfg);

  return (
    <div className="page">
      <section className="hero">
        <img className="cover" src={cfg.cover_image_url || '/cover.svg'} alt="" />
        <div className="content">
          <h1>{cfg.title}</h1>
          <div className="meta">
            {state === 'live' && <span className="pill live">開催中</span>}
            {state === 'upcoming' && <span className="pill"><Clock />まもなく開始</span>}
            {state === 'ended' && <span className="pill">終了しました</span>}
            {state === 'paused' && <span className="pill">一時停止中</span>}
            {cfg.start_date && (
              <span className="pill"><CalendarDays />{formatDate(cfg.start_date)} 〜 {formatDate(cfg.end_date)}</span>
            )}
          </div>
        </div>
      </section>

      <div className="home-grid">
        <div className="stack-lg">
          {usedAll ? (
            <div className="card">
              <EmptyState icon={PartyPopper} title="すべての応募が完了しました" text="ご参加ありがとうございました！" />
            </div>
          ) : (
            <StampCardView card={current} shops={shops.data ?? []} levels={levels.data ?? []} maxEntries={cfg.max_entries} />
          )}
          {cfg.description && (
            <div className="card">
              <div className="card-head"><h2>ラリーについて</h2></div>
              <p className="pre" style={{ color: 'var(--ink-2)', fontSize: '0.92rem' }}>{cfg.description}</p>
            </div>
          )}
        </div>

        <div className="stack-lg">
          <RewardList card={current} levels={levels.data ?? []} />

          {(apps.data?.length ?? 0) > 0 && (
            <div className="card">
              <div className="card-head"><h2><History />応募履歴</h2></div>
              <ul className="timeline">
                {apps.data!.map((a) => (
                  <li key={a.id}>
                    <div className="dot"><Gift /></div>
                    <div className="grow">
                      <div className="row between top">
                        <strong>{a.reward_name}</strong>
                        <span className={`badge ${statusTone[a.status]}`}>{statusLabel[a.status]}</span>
                      </div>
                      <div className="muted small">{formatDateTime(a.applied_at)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pastCards.length > 0 && (
            <div className="card">
              <div className="card-head"><h2><CheckCircle2 />応募済みのカード</h2></div>
              <ul className="timeline">
                {pastCards.map((c) => (
                  <li key={c.id}>
                    <div className="dot"><Stamp /></div>
                    <div className="grow">
                      <strong>{c.entry_number}口目</strong>
                      <div className="muted small">スタンプ {c.stamps.length}個 · {formatDate(c.completed_at)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StampCardView({ card, shops, levels, maxEntries }: {
  card: MyCard | null; shops: Shop[]; levels: RewardLevel[]; maxEntries: number;
}) {
  const location = useLocation();
  const justGot = (location.state as { justGot?: string } | null)?.justGot;
  const collected = new Set((card?.stamps ?? []).map((s) => s.shop_id));
  const count = card?.stamps.length ?? 0;
  const total = shops.length;
  const nextReward = levels.find((l) => l.stamps_required > count);
  // 店舗が多いラリーでは全店舗のマスを並べず、次の賞品までのマスだけを出す
  const many = total > 24;
  const goal = many ? (nextReward?.stamps_required ?? Math.max(0, ...levels.map((l) => l.stamps_required))) || total : total;
  const slots = many ? (goal <= 24 ? Math.max(goal, count) : count) : 0;
  const byId = new Map(shops.map((s) => [s.id, s]));
  const got = (card?.stamps ?? []).map((st) => byId.get(st.shop_id)).filter((s): s is Shop => !!s);

  return (
    <div className="card stamp-card">
      <div className="card-top">
        <ProgressRing value={count} total={goal} />
        <div className="grow">
          <h2>スタンプカード{maxEntries > 1 && card ? <span className="badge brand" style={{ marginLeft: 8, verticalAlign: 'middle' }}>{card.entry_number}口目</span> : null}</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            {count === total && total > 0 ? 'コンプリート！おめでとうございます'
              : nextReward ? <>あと<strong style={{ color: 'var(--brand)' }}>{nextReward.stamps_required - count}個</strong>で「{nextReward.name}」に応募できます</>
              : 'お店を巡ってスタンプを集めよう'}
          </p>
        </div>
      </div>

      {total === 0 ? (
        <EmptyState icon={Stamp} title="参加店舗の準備中です" text="もうしばらくお待ちください" />
      ) : many ? (
        <>
          {slots > 0 ? (
            <div className="stamp-grid with-names">
              {Array.from({ length: slots }, (_, i) => {
                const shop = got[i];
                if (!shop) return <div key={`empty-${i}`} className="stamp-slot">{i + 1}</div>;
                return (
                  <Link key={shop.id} to={`/shops/${shop.id}`} title={shop.name}
                    className={`stamp-slot got${shop.id === justGot ? ' just-got' : ''}`}>
                    <div className="hanko">
                      {shop.stamp_image_url ? <img src={shop.stamp_image_url} alt={shop.name} /> : shop.name.slice(0, 6)}
                    </div>
                    <span className="slot-name truncate">{shop.name}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="muted center" style={{ margin: '20px 0 4px' }}>参加店舗でQRコードを読み取ると、ここにスタンプが押されます</p>
          )}
          <Link to="/shops" className="btn ghost block" style={{ marginTop: 16 }}><Store />参加店舗を見る（{total}店舗）</Link>
        </>
      ) : (
        <div className="stamp-grid with-names">
          {shops.map((shop) => {
            const got = collected.has(shop.id);
            return (
              <Link key={shop.id} to={`/shops/${shop.id}`} title={shop.name}
                className={`stamp-slot${got ? ' got' : ''}${got && shop.id === justGot ? ' just-got' : ''}`}>
                {got ? (
                  <div className="hanko">
                    {shop.stamp_image_url ? <img src={shop.stamp_image_url} alt={shop.name} /> : shop.name.slice(0, 6)}
                  </div>
                ) : (shop.stamp_number || '?')}
                <span className="slot-name truncate">{shop.name}</span>
              </Link>
            );
          })}
        </div>
      )}

      <Link to="/scan" className="btn block lg" style={{ marginTop: 28 }}><QrCode />QRコードを読み取る</Link>
    </div>
  );
}

function RewardList({ card, levels }: { card: MyCard | null; levels: RewardLevel[] }) {
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const count = card?.stamps.length ?? 0;

  const apply = useMutation({
    mutationFn: (level: RewardLevel) => applyReward(card!.id, level.id),
    onSuccess: (res) => {
      let text = `「${res.reward_name}」に応募しました！`;
      if (res.transferred > 0) text += `\n余った${res.transferred}個は${res.next_entry_number}口目に引き継がれました`;
      toast.success(text);
      qc.invalidateQueries({ queryKey: keys.myCards(uid) });
      qc.invalidateQueries({ queryKey: keys.myApplications(uid) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  async function onApply(level: RewardLevel) {
    // 賞品の発送先がまだ無ければ、先にマイページで入力してもらう
    if (!isShippingInfoComplete(profile)) {
      const go = await confirm({
        title: '送付先を登録してください',
        body: '賞品をお届けするため、お名前・電話番号・住所の登録が必要です。',
        confirmText: '登録する',
        icon: Gift,
      });
      if (go) navigate('/profile?next=/');
      return;
    }
    const leftover = count - level.stamps_required;
    const ok = await confirm({
      title: `「${level.name}」に応募しますか？`,
      body: `スタンプ${level.stamps_required}個を使い、このカードは応募済みになります。`
        + (leftover > 0 ? `\n余りの${leftover}個は次のカードに引き継がれます。` : ''),
      confirmText: '応募する',
      icon: Gift,
    });
    if (ok) apply.mutate(level);
  }

  return (
    <div className="card">
      <div className="card-head"><h2><Trophy />賞品</h2></div>
      {levels.length === 0 ? (
        <EmptyState icon={Gift} title="賞品は準備中です" />
      ) : levels.map((level) => {
        const ready = !!card && count >= level.stamps_required;
        const pct = Math.min(count / level.stamps_required, 1) * 100;
        return (
          <div key={level.id} className={`reward${ready ? ' ready' : ''}`}>
            {level.image_url ? <img src={level.image_url} alt="" className="reward-img" /> : <div className="reward-img"><Gift /></div>}
            <div className="grow">
              <div className="name">{level.name}</div>
              <div className="muted small">
                スタンプ{level.stamps_required}個{!level.allow_duplicate && ' · お一人様1回'}
              </div>
              {!ready && <div className="mini-progress"><div style={{ width: `${pct}%` }} /></div>}
            </div>
            {ready ? (
              <button className="btn sm" disabled={apply.isPending} onClick={() => onApply(level)}>
                応募<ChevronRight />
              </button>
            ) : (
              <span className="badge">あと{level.stamps_required - count}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

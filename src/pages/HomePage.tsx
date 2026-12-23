import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Clock, MapPinned, QrCode, Stamp } from 'lucide-react';
import { useNotices, useRallyConfig } from '@/hooks';
import { ErrorBox } from '@/components/Loading';
import { PageSkeleton } from '@/components/ui';
import { isLive } from '@/pages/NoticePages';
import { formatDate, formatDotDate } from '@/lib/format';
import { rallyState } from '@/pages/StampsPage';

/** トップ：バナー → お知らせ → 大きなボタン3つ */
export function HomePage() {
  const config = useRallyConfig();
  const notices = useNotices();

  if (config.isLoading) return <PageSkeleton />;
  if (config.error) return <div className="page"><ErrorBox error={config.error} /></div>;
  const cfg = config.data!;
  const state = rallyState(cfg);
  const latest = (notices.data ?? []).filter(isLive).slice(0, 3);

  return (
    <div className="page home">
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

      <section className="home-notices">
        <div className="row between">
          <h2>お知らせ</h2>
          <Link to="/notices" className="see-all">すべて見る<ChevronRight /></Link>
        </div>
        {latest.length === 0 ? (
          <p className="muted small" style={{ margin: '12px 0 4px' }}>現在お知らせはありません</p>
        ) : (
          <ul>
            {latest.map((n) => (
              <li key={n.id}>
                <Link to={`/notices/${n.id}`}>
                  <div className="grow">
                    <div className="row" style={{ gap: 8 }}>
                      <span className={`date${n.priority > 0 ? ' hot' : ''}`}>{formatDotDate(n.publish_at)}</span>
                      <span className="tag">{n.category}</span>
                    </div>
                    <div className="row top" style={{ gap: 8, marginTop: 6 }}>
                      {n.priority > 0 && <span className="important">重要</span>}
                      <span className="title">{n.title}</span>
                    </div>
                  </div>
                  <ChevronRight className="chev" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="big-buttons">
        <Link to="/scan" className="big-btn"><QrCode />店舗のQRコードをスキャンする</Link>
        <Link to="/shops" className="big-btn"><MapPinned />参加店舗マップ</Link>
        <Link to="/stamps" className="big-btn"><Stamp />取得スタンプ</Link>
      </div>
    </div>
  );
}

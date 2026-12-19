import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BellOff, ChevronRight, Megaphone } from 'lucide-react';
import { useNotices } from '@/hooks';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { Notice } from '@/lib/types';

/** 管理者でログインしていても、ユーザー画面では公開中のものだけ表示 */
function isLive(n: Notice): boolean {
  const now = Date.now();
  return n.is_published && new Date(n.publish_at).getTime() <= now && (!n.end_at || new Date(n.end_at).getTime() > now);
}

export function NoticesPage() {
  const { data, isLoading, error } = useNotices();
  const [cat, setCat] = useState('すべて');

  if (error) return <div className="page"><ErrorBox error={error} /></div>;
  const live = (data ?? []).filter(isLive);
  const cats = ['すべて', ...Array.from(new Set(live.map((n) => n.category)))];
  const notices = live.filter((n) => cat === 'すべて' || n.category === cat);

  return (
    <div className="page page-narrow">
      <div className="page-title"><h1>お知らせ</h1></div>
      {cats.length > 2 && (
        <div className="chips" style={{ marginBottom: 16 }}>
          {cats.map((c) => <button key={c} className={`chip${cat === c ? ' active' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      )}
      <div className="card pad-0">
        {isLoading ? (
          <div style={{ padding: 18 }} className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={56} />)}</div>
        ) : notices.length === 0 ? (
          <EmptyState icon={BellOff} title="お知らせはありません" />
        ) : (
          <ul className="list-card">
            {notices.map((n) => (
              <li key={n.id}>
                <Link to={`/notices/${n.id}`} className="list-row">
                  {n.thumbnail_url ? <img src={n.thumbnail_url} alt="" className="thumb" />
                    : <div className="thumb" style={{ display: 'grid', placeItems: 'center', color: 'var(--brand)', background: 'var(--brand-50)' }}><Megaphone size={24} /></div>}
                  <div className="grow">
                    <div className="row"><span className="badge brand">{n.category}</span><span className="muted small">{formatDate(n.publish_at)}</span></div>
                    <div style={{ marginTop: 6, fontWeight: 700 }}>{n.title}</div>
                  </div>
                  <ChevronRight className="chev" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function NoticeDetailPage() {
  const { id } = useParams();
  const { data: notices, isLoading } = useNotices();

  if (isLoading) return <div className="page"><Skeleton h={300} r={16} /></div>;
  const notice = notices?.find((n) => n.id === id);
  if (!notice) {
    return <div className="page"><div className="card"><EmptyState icon={BellOff} title="お知らせが見つかりません" /></div></div>;
  }

  return (
    <div className="page">
      <article className="article">
        <Link to="/notices" className="back-link"><ArrowLeft />お知らせ一覧</Link>
        <div className="card">
          <div className="row"><span className="badge brand">{notice.category}</span><span className="muted small">{formatDate(notice.publish_at)}</span></div>
          <h1 style={{ margin: '12px 0 16px' }}>{notice.title}</h1>
          {notice.thumbnail_url && <img src={notice.thumbnail_url} alt="" style={{ borderRadius: 14, marginBottom: 18, width: '100%' }} />}
          {/* 本文はプレーンテキストとして表示（HTML は解釈しない） */}
          <div className="body-text">{notice.body}</div>
        </div>
      </article>
    </div>
  );
}

import { Link, useParams } from 'react-router-dom';
import { useNotices } from '@/hooks';
import { ErrorBox, Loading } from '@/components/Loading';
import { formatDate } from '@/lib/format';
import type { Notice } from '@/lib/types';

/** 管理者でログインしていても、ユーザー画面では公開中のものだけ表示 */
function isLive(n: Notice): boolean {
  const now = Date.now();
  return n.is_published && new Date(n.publish_at).getTime() <= now && (!n.end_at || new Date(n.end_at).getTime() > now);
}

export function NoticesPage() {
  const { data, isLoading, error } = useNotices();

  if (isLoading) return <Loading />;
  if (error) return <div className="page"><ErrorBox error={error} /></div>;
  const notices = (data ?? []).filter(isLive);

  return (
    <div className="page">
      <h1>お知らせ</h1>
      <div className="card">
        {notices.length === 0 && <p className="muted center">お知らせはありません</p>}
        <ul className="list">
          {notices.map((n) => (
            <li key={n.id}>
              <Link to={`/notices/${n.id}`} className="list-item">
                {n.thumbnail_url && <img src={n.thumbnail_url} alt="" className="thumb" />}
                <div className="grow">
                  <div className="row"><span className="badge primary">{n.category}</span><span className="muted">{formatDate(n.publish_at)}</span></div>
                  <div style={{ marginTop: 4 }}><strong>{n.title}</strong></div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function NoticeDetailPage() {
  const { id } = useParams();
  const { data: notices, isLoading } = useNotices();

  if (isLoading) return <Loading />;
  const notice = notices?.find((n) => n.id === id);
  if (!notice) return <div className="page"><div className="alert error">お知らせが見つかりません</div></div>;

  return (
    <div className="page">
      <div className="card">
        <div className="row"><span className="badge primary">{notice.category}</span><span className="muted">{formatDate(notice.publish_at)}</span></div>
        <h1 style={{ marginTop: 10 }}>{notice.title}</h1>
        {notice.thumbnail_url && <img src={notice.thumbnail_url} alt="" style={{ borderRadius: 10, marginBottom: 12 }} />}
        {/* 本文はプレーンテキストとして表示（HTML は解釈しない） */}
        <p style={{ whiteSpace: 'pre-line' }}>{notice.body}</p>
      </div>
      <Link to="/notices" className="btn link">← お知らせ一覧へ</Link>
    </div>
  );
}

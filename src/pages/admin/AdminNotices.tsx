import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteNotice, fetchNotice, fetchNotices, saveNotice, type NoticeInput } from '@/api/notices';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { keys } from '@/hooks';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';

export function AdminNotices() {
  // 管理者は RLS で非公開分も含め全件取得できる
  const { data, isLoading, error } = useQuery({ queryKey: keys.notices, queryFn: fetchNotices });
  const now = Date.now();

  return (
    <>
      <div className="row between">
        <h1>お知らせ</h1>
        <Link to="/admin/notices/new" className="btn small">＋ 新規作成</Link>
      </div>
      {isLoading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="card table-wrap">
          {data!.length === 0 && <p className="muted center">お知らせはまだありません</p>}
          {data!.length > 0 && (
            <table className="table">
              <thead><tr><th>公開日時</th><th>タイトル</th><th>カテゴリ</th><th>状態</th><th></th></tr></thead>
              <tbody>
                {data!.map((n) => {
                  const live = n.is_published && new Date(n.publish_at).getTime() <= now
                    && (!n.end_at || new Date(n.end_at).getTime() > now);
                  return (
                    <tr key={n.id}>
                      <td>{formatDateTime(n.publish_at)}</td>
                      <td><strong>{n.title}</strong></td>
                      <td>{n.category}</td>
                      <td>{live ? <span className="badge success">公開中</span> : n.is_published ? <span className="badge primary">予約・終了</span> : <span className="badge">下書き</span>}</td>
                      <td><Link to={`/admin/notices/${n.id}`} className="btn secondary small">編集</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

/** datetime-local 用の "YYYY-MM-DDTHH:mm"（ローカル時刻） */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const emptyNotice = (): NoticeInput => ({
  title: '', body: '', category: 'お知らせ', priority: 0, thumbnail_url: null,
  is_published: false, publish_at: new Date().toISOString(), end_at: null,
});

export function AdminNoticeForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<NoticeInput>(emptyNotice);
  const [error, setError] = useState('');

  const existing = useQuery({ queryKey: ['notice', id], queryFn: () => fetchNotice(id!), enabled: !isNew });
  useEffect(() => {
    if (existing.data) {
      const n = existing.data;
      setForm({
        title: n.title, body: n.body, category: n.category, priority: n.priority, thumbnail_url: n.thumbnail_url,
        is_published: n.is_published, publish_at: n.publish_at, end_at: n.end_at,
      });
    }
  }, [existing.data]);

  const done = () => {
    qc.invalidateQueries({ queryKey: keys.notices });
    navigate('/admin/notices');
  };
  const save = useMutation({ mutationFn: () => saveNotice(id ?? null, form), onSuccess: done, onError: (e) => setError(errorMessage(e)) });
  const remove = useMutation({ mutationFn: () => deleteNotice(id!), onSuccess: done, onError: (e) => setError(errorMessage(e)) });

  if (!isNew && existing.isLoading) return <Loading />;
  const set = <K extends keyof NoticeInput>(k: K, v: NoticeInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    save.mutate();
  }

  return (
    <>
      <h1>{isNew ? 'お知らせを作成' : 'お知らせを編集'}</h1>
      <form className="card" onSubmit={onSubmit}>
        {error && <div className="alert error">{error}</div>}
        <div className="form-grid">
          <label className="field full">
            <span>タイトル<em className="req">*</em></span>
            <input className="input" required value={form.title} onChange={(e) => set('title', e.target.value)} />
          </label>
          <label className="field">
            <span>カテゴリ</span>
            <select className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
              <option>お知らせ</option><option>イベント</option><option>キャンペーン</option><option>メンテナンス</option>
            </select>
          </label>
          <label className="field">
            <span>優先度（大きいほど上に表示）</span>
            <input className="input" type="number" value={form.priority} onChange={(e) => set('priority', Number(e.target.value))} />
          </label>
          <label className="field full">
            <span>本文</span>
            <textarea className="input" style={{ minHeight: 200 }} value={form.body} onChange={(e) => set('body', e.target.value)} />
          </label>
          <label className="field">
            <span>公開開始</span>
            <input className="input" type="datetime-local" required value={toLocalInput(form.publish_at)}
              onChange={(e) => set('publish_at', new Date(e.target.value).toISOString())} />
          </label>
          <label className="field">
            <span>公開終了（空欄なら無期限）</span>
            <input className="input" type="datetime-local" value={toLocalInput(form.end_at)}
              onChange={(e) => set('end_at', e.target.value ? new Date(e.target.value).toISOString() : null)} />
          </label>
          <ImageUpload label="サムネイル" folder="notices" value={form.thumbnail_url} onChange={(v) => set('thumbnail_url', v)} />
          <label className="checkbox">
            <input type="checkbox" checked={form.is_published} onChange={(e) => set('is_published', e.target.checked)} />
            公開する
          </label>
        </div>
        <div className="row">
          <button className="btn" disabled={save.isPending}>保存</button>
          <Link to="/admin/notices" className="btn secondary">キャンセル</Link>
          {!isNew && (
            <button type="button" className="btn danger" style={{ marginLeft: 'auto' }}
              onClick={() => window.confirm('このお知らせを削除しますか？') && remove.mutate()}>削除</button>
          )}
        </div>
      </form>
    </>
  );
}

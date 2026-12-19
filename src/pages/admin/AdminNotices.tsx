import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Megaphone, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { deleteNotice, fetchNotice, fetchNotices, saveNotice, type NoticeInput } from '@/api/notices';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { BtnSpinner, EmptyState, Skeleton, Switch, useConfirm, useToast } from '@/components/ui';
import { keys } from '@/hooks';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import type { Notice } from '@/lib/types';
import { AdminHeader } from './AdminLayout';

function noticeState(n: Notice): { label: string; tone: string } {
  const now = Date.now();
  if (!n.is_published) return { label: '下書き', tone: '' };
  if (new Date(n.publish_at).getTime() > now) return { label: '予約', tone: 'blue' };
  if (n.end_at && new Date(n.end_at).getTime() <= now) return { label: '終了', tone: '' };
  return { label: '公開中', tone: 'green' };
}

export function AdminNotices() {
  // 管理者は RLS で非公開分も含め全件取得できる
  const { data, isLoading, error } = useQuery({ queryKey: keys.notices, queryFn: fetchNotices });

  return (
    <>
      <AdminHeader title="お知らせ" sub="ユーザーのお知らせ一覧に表示されます">
        <Link to="/admin/notices/new" className="btn sm"><Plus />新規作成</Link>
      </AdminHeader>
      {error ? <ErrorBox error={error} /> : (
        <div className="card pad-0">
          {isLoading ? <div style={{ padding: 18 }} className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={52} />)}</div>
            : data!.length === 0 ? (
              <EmptyState icon={Megaphone} title="お知らせはまだありません">
                <Link to="/admin/notices/new" className="btn sm"><Plus />新規作成</Link>
              </EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table stackable">
                  <thead><tr><th>タイトル</th><th>カテゴリ</th><th>公開日時</th><th>状態</th><th /></tr></thead>
                  <tbody>
                    {data!.map((n) => {
                      const st = noticeState(n);
                      return (
                        <tr key={n.id}>
                          <td data-label=""><strong>{n.title}</strong></td>
                          <td data-label="カテゴリ"><span className="badge brand">{n.category}</span></td>
                          <td data-label="公開日時" className="muted">{formatDateTime(n.publish_at)}</td>
                          <td data-label="状態"><span className={`badge ${st.tone}`}>{st.label}</span></td>
                          <td data-label="" className="actions-cell"><Link to={`/admin/notices/${n.id}`} className="btn secondary sm"><Pencil />編集</Link></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<NoticeInput>(emptyNotice);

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

  const done = (msg: string) => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: keys.notices });
    navigate('/admin/notices');
  };
  const save = useMutation({ mutationFn: () => saveNotice(id ?? null, form), onSuccess: () => done('保存しました'), onError: (e) => toast.error(errorMessage(e)) });
  const remove = useMutation({ mutationFn: () => deleteNotice(id!), onSuccess: () => done('削除しました'), onError: (e) => toast.error(errorMessage(e)) });

  if (!isNew && existing.isLoading) return <Loading />;
  const set = <K extends keyof NoticeInput>(k: K, v: NoticeInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  async function onDelete() {
    if (await confirm({ title: 'このお知らせを削除しますか？', confirmText: '削除する', danger: true, icon: Trash2 })) remove.mutate();
  }

  return (
    <>
      <Link to="/admin/notices" className="back-link"><ArrowLeft />お知らせ一覧</Link>
      <AdminHeader title={isNew ? 'お知らせを作成' : 'お知らせを編集'} />
      <form className="card" onSubmit={onSubmit}>
        <section className="form-section">
          <div className="sec-title"><h3>内容</h3></div>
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
              <span>優先度</span>
              <input className="input" type="number" value={form.priority} onChange={(e) => set('priority', Number(e.target.value))} />
              <span className="hint">大きいほど上に表示されます</span>
            </label>
            <label className="field full">
              <span>本文</span>
              <textarea className="input" style={{ minHeight: 220 }} value={form.body} onChange={(e) => set('body', e.target.value)} />
            </label>
            <ImageUpload label="サムネイル" folder="notices" value={form.thumbnail_url} onChange={(v) => set('thumbnail_url', v)} />
          </div>
        </section>
        <section className="form-section">
          <div className="sec-title"><h3>公開設定</h3><p>公開開始日時を未来にすると予約投稿になります。</p></div>
          <div className="form-grid">
            <label className="field">
              <span>公開開始</span>
              <input className="input" type="datetime-local" required value={toLocalInput(form.publish_at)}
                onChange={(e) => e.target.value && set('publish_at', new Date(e.target.value).toISOString())} />
            </label>
            <label className="field">
              <span>公開終了</span>
              <input className="input" type="datetime-local" value={toLocalInput(form.end_at)}
                onChange={(e) => set('end_at', e.target.value ? new Date(e.target.value).toISOString() : null)} />
              <span className="hint">空欄なら無期限</span>
            </label>
            <div className="full"><Switch checked={form.is_published} onChange={(v) => set('is_published', v)} label="公開する" hint="オフの間は下書きとして保存されます" /></div>
          </div>
        </section>
        <div className="sticky-actions">
          <button className="btn" disabled={save.isPending}>{save.isPending ? <BtnSpinner /> : <><Save />保存</>}</button>
          <Link to="/admin/notices" className="btn ghost">キャンセル</Link>
          <div className="grow" />
          {!isNew && <button type="button" className="btn ghost" style={{ color: 'var(--red)' }} onClick={onDelete}><Trash2 />削除</button>}
        </div>
      </form>
    </>
  );
}

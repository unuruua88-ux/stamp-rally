import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteRewardLevel, fetchAllRewardLevels, saveRewardLevel, updateRallyConfig, type RallyConfigInput, type RewardLevelInput,
} from '@/api/admin';
import { fetchRallyConfig } from '@/api/rally';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { keys } from '@/hooks';
import { errorMessage } from '@/lib/supabase';
import type { RewardLevel } from '@/lib/types';

export function AdminRally() {
  return (
    <>
      <h1>ラリー設定・賞品</h1>
      <RallyConfigForm />
      <RewardLevels />
    </>
  );
}

function RallyConfigForm() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: keys.config, queryFn: fetchRallyConfig });
  const [form, setForm] = useState<RallyConfigInput | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (data) {
      setForm({
        title: data.title, description: data.description, start_date: data.start_date, end_date: data.end_date,
        max_entries: data.max_entries, active: data.active, cover_image_url: data.cover_image_url,
        logo_url: data.logo_url, stamp_message: data.stamp_message,
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: (f: RallyConfigInput) => updateRallyConfig(f),
    onSuccess: (updated) => {
      qc.setQueryData(keys.config, updated);
      setMessage({ type: 'success', text: '保存しました' });
    },
    onError: (e) => setMessage({ type: 'error', text: errorMessage(e) }),
  });

  if (isLoading || !form) return <Loading />;
  if (error) return <ErrorBox error={error} />;

  const set = <K extends keyof RallyConfigInput>(k: K, v: RallyConfigInput[K]) => setForm({ ...form, [k]: v });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    save.mutate(form!);
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h2>基本設定</h2>
      {message && <div className={`alert ${message.type}`}>{message.text}</div>}
      <div className="form-grid">
        <label className="field full">
          <span>ラリー名<em className="req">*</em></span>
          <input className="input" required value={form.title} onChange={(e) => set('title', e.target.value)} />
        </label>
        <label className="field full">
          <span>説明文</span>
          <textarea className="input" value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />
        </label>
        <label className="field">
          <span>開始日</span>
          <input className="input" type="date" value={form.start_date ?? ''} onChange={(e) => set('start_date', e.target.value || null)} />
        </label>
        <label className="field">
          <span>終了日</span>
          <input className="input" type="date" value={form.end_date ?? ''} onChange={(e) => set('end_date', e.target.value || null)} />
        </label>
        <label className="field">
          <span>1人あたりの最大応募口数</span>
          <input className="input" type="number" min={1} value={form.max_entries}
            onChange={(e) => set('max_entries', Math.max(1, Number(e.target.value)))} />
        </label>
        <label className="field">
          <span>スタンプ獲得時のメッセージ</span>
          <input className="input" value={form.stamp_message} onChange={(e) => set('stamp_message', e.target.value)} />
        </label>
        <ImageUpload label="カバー画像" folder="rally" value={form.cover_image_url} onChange={(v) => set('cover_image_url', v)} />
        <ImageUpload label="ロゴ" folder="rally" value={form.logo_url} onChange={(v) => set('logo_url', v)} />
        <label className="checkbox full">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
          開催中（オフにするとスタンプ取得・応募ができなくなります）
        </label>
      </div>
      <button className="btn" disabled={save.isPending}>{save.isPending ? '保存中…' : '保存'}</button>
    </form>
  );
}

const emptyLevel: RewardLevelInput = {
  stamps_required: 3, name: '', description: '', image_url: null, allow_duplicate: true, active: true, sort_order: 0,
};

function RewardLevels() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_reward_levels'], queryFn: fetchAllRewardLevels });
  const [editing, setEditing] = useState<{ id: string | null; form: RewardLevelInput } | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin_reward_levels'] });
    qc.invalidateQueries({ queryKey: keys.rewardLevels });
  };
  const save = useMutation({
    mutationFn: () => saveRewardLevel(editing!.id, editing!.form),
    onSuccess: () => { invalidate(); setEditing(null); },
  });
  const remove = useMutation({ mutationFn: deleteRewardLevel, onSuccess: invalidate });

  function startEdit(level: RewardLevel | null) {
    if (!level) return setEditing({ id: null, form: emptyLevel });
    const { id, ...form } = level;
    setEditing({ id, form });
  }

  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>賞品</h2>
        <button className="btn small" onClick={() => startEdit(null)}>＋ 賞品を追加</button>
      </div>
      <p className="muted">ユーザーは必要数のスタンプを使って賞品に応募します。余ったスタンプは次のカードへ引き継がれます。</p>
      {(error || save.error || remove.error) && <ErrorBox error={error || save.error || remove.error} />}

      {editing && (
        <form className="card" style={{ background: 'var(--bg)' }}
          onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="form-grid">
            <label className="field">
              <span>賞品名<em className="req">*</em></span>
              <input className="input" required value={editing.form.name}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, name: e.target.value } })} />
            </label>
            <label className="field">
              <span>必要スタンプ数<em className="req">*</em></span>
              <input className="input" type="number" min={1} required value={editing.form.stamps_required}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, stamps_required: Number(e.target.value) } })} />
            </label>
            <label className="field full">
              <span>説明</span>
              <input className="input" value={editing.form.description ?? ''}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, description: e.target.value } })} />
            </label>
            <ImageUpload label="画像" folder="rewards" value={editing.form.image_url}
              onChange={(v) => setEditing({ ...editing, form: { ...editing.form, image_url: v } })} />
            <div>
              <label className="checkbox">
                <input type="checkbox" checked={!editing.form.allow_duplicate}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, allow_duplicate: !e.target.checked } })} />
                お一人様1回限り
              </label>
              <label className="checkbox">
                <input type="checkbox" checked={editing.form.active}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, active: e.target.checked } })} />
                公開する
              </label>
            </div>
          </div>
          <div className="row">
            <button className="btn small" disabled={save.isPending}>保存</button>
            <button type="button" className="btn secondary small" onClick={() => setEditing(null)}>キャンセル</button>
          </div>
        </form>
      )}

      {isLoading ? <Loading /> : (
        <table className="table">
          <thead><tr><th>必要数</th><th>賞品名</th><th>条件</th><th>状態</th><th></th></tr></thead>
          <tbody>
            {data?.length === 0 && <tr><td colSpan={5} className="muted center">賞品がまだありません</td></tr>}
            {data?.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.stamps_required}個</strong></td>
                <td>{l.name}</td>
                <td>{l.allow_duplicate ? '何度でも' : '1回限り'}</td>
                <td>{l.active ? <span className="badge success">公開</span> : <span className="badge">非公開</span>}</td>
                <td className="row">
                  <button className="btn secondary small" onClick={() => startEdit(l)}>編集</button>
                  <button className="btn link" onClick={() => window.confirm(`「${l.name}」を削除しますか？`) && remove.mutate(l.id)}>削除</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

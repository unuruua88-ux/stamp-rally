import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gift, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import {
  deleteRewardLevel, fetchAllRewardLevels, saveRewardLevel, updateRallyConfig, type RallyConfigInput, type RewardLevelInput,
} from '@/api/admin';
import { fetchRallyConfig } from '@/api/rally';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { BtnSpinner, EmptyState, Modal, Switch, useConfirm, useToast } from '@/components/ui';
import { keys } from '@/hooks';
import { errorMessage } from '@/lib/supabase';
import type { RewardLevel } from '@/lib/types';
import { AdminHeader } from './AdminLayout';

export function AdminRally() {
  return (
    <>
      <AdminHeader title="ラリー設定・賞品" sub="ラリーの基本情報と、応募できる賞品を設定します" />
      <div className="stack-lg">
        <RewardLevels />
        <RallyConfigForm />
      </div>
    </>
  );
}

function RallyConfigForm() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading, error } = useQuery({ queryKey: keys.config, queryFn: fetchRallyConfig });
  const [form, setForm] = useState<RallyConfigInput | null>(null);

  useEffect(() => {
    if (data) {
      setForm({
        title: data.title, description: data.description, start_date: data.start_date, end_date: data.end_date,
        max_entries: data.max_entries, active: data.active, cover_image_url: data.cover_image_url,
        logo_url: data.logo_url, stamp_message: data.stamp_message,
        location_check: data.location_check, location_radius_m: data.location_radius_m,
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: (f: RallyConfigInput) => updateRallyConfig(f),
    onSuccess: (updated) => { qc.setQueryData(keys.config, updated); toast.success('ラリー設定を保存しました'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (error) return <ErrorBox error={error} />;
  if (isLoading || !form) return <Loading />;

  const set = <K extends keyof RallyConfigInput>(k: K, v: RallyConfigInput[K]) => setForm({ ...form, [k]: v });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (form!.start_date && form!.end_date && form!.start_date > form!.end_date) return toast.error('終了日は開始日より後にしてください');
    save.mutate(form!);
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <section className="form-section">
        <div className="sec-title"><h3>基本情報</h3><p>ホーム画面とログイン画面に表示されます。</p></div>
        <div className="form-grid">
          <label className="field full">
            <span>ラリー名<em className="req">*</em></span>
            <input className="input" required value={form.title} onChange={(e) => set('title', e.target.value)} />
          </label>
          <label className="field full">
            <span>説明文</span>
            <textarea className="input" value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />
          </label>
          <ImageUpload label="カバー画像（横長推奨）" folder="rally" value={form.cover_image_url} onChange={(v) => set('cover_image_url', v)} />
          <ImageUpload label="ロゴ（正方形）" folder="rally" value={form.logo_url} onChange={(v) => set('logo_url', v)} />
        </div>
      </section>

      <section className="form-section">
        <div className="sec-title"><h3>開催期間・ルール</h3><p>期間外はスタンプを取得できません。</p></div>
        <div className="form-grid">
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
            <input className="input" type="number" min={1} value={form.max_entries} onChange={(e) => set('max_entries', Math.max(1, Number(e.target.value)))} />
            <span className="hint">2以上にすると、応募後に新しいカードで再挑戦できます</span>
          </label>
          <label className="field">
            <span>スタンプ獲得時のメッセージ</span>
            <input className="input" value={form.stamp_message} onChange={(e) => set('stamp_message', e.target.value)} />
          </label>
          <div className="full">
            <Switch checked={form.active} onChange={(v) => set('active', v)} label="ラリーを開催する" hint="オフにするとスタンプ取得・応募ができなくなります" />
          </div>
        </div>
      </section>

      <section className="form-section">
        <div className="sec-title"><h3>位置情報の確認</h3><p>QRコードの写真が共有されても、お店の外では使えないようにします。</p></div>
        <div>
          <Switch checked={form.location_check} onChange={(v) => set('location_check', v)} label="お店の近くでのみスタンプを取得できる"
            hint="位置が登録されている店舗だけが対象です。店舗の編集画面で登録してください" />
          {form.location_check && (
            <label className="field" style={{ marginTop: 16, maxWidth: 260 }}>
              <span>取得できる範囲（店舗からの距離・m）</span>
              <input className="input" type="number" min={5} max={5000} required value={form.location_radius_m || ''}
                onChange={(e) => set('location_radius_m', Number(e.target.value))} />
              <span className="hint">スマートフォンが報告するGPSの誤差（最大100m）が自動で上乗せされるため、5mなどの小さい値でも店内で取得できます</span>
            </label>
          )}
        </div>
      </section>

      <div className="sticky-actions">
        <button className="btn" disabled={save.isPending}>{save.isPending ? <BtnSpinner /> : <><Save />保存</>}</button>
      </div>
    </form>
  );
}

const emptyLevel: RewardLevelInput = {
  stamps_required: 3, name: '', description: '', image_url: null, allow_duplicate: true, active: true, sort_order: 0,
};

function RewardLevels() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_reward_levels'], queryFn: fetchAllRewardLevels });
  const [editing, setEditing] = useState<{ id: string | null; form: RewardLevelInput } | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin_reward_levels'] });
    qc.invalidateQueries({ queryKey: keys.rewardLevels });
  };
  const save = useMutation({
    mutationFn: () => saveRewardLevel(editing!.id, editing!.form),
    onSuccess: () => { toast.success('賞品を保存しました'); invalidate(); setEditing(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: deleteRewardLevel,
    onSuccess: () => { toast.success('賞品を削除しました'); invalidate(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function startEdit(level: RewardLevel | null) {
    if (!level) return setEditing({ id: null, form: emptyLevel });
    const { id, stamps_required, name, description, image_url, allow_duplicate, active, sort_order } = level;
    setEditing({ id, form: { stamps_required, name, description, image_url, allow_duplicate, active, sort_order } });
  }
  const setF = <K extends keyof RewardLevelInput>(k: K, v: RewardLevelInput[K]) =>
    setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  async function onDelete(l: RewardLevel) {
    if (await confirm({ title: `「${l.name}」を削除しますか？`, confirmText: '削除する', danger: true, icon: Trash2 })) remove.mutate(l.id);
  }

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2><Gift />賞品</h2>
          <p className="muted small" style={{ marginTop: 4 }}>スタンプを使って応募します。余ったスタンプは次のカードへ引き継がれます。</p>
        </div>
        <button className="btn sm" onClick={() => startEdit(null)}><Plus />追加</button>
      </div>
      {error && <ErrorBox error={error} />}

      {isLoading ? <Loading /> : (data?.length ?? 0) === 0 ? (
        <EmptyState icon={Gift} title="賞品がまだありません" text="「追加」から賞品を登録しましょう" />
      ) : (
        <div>
          {data!.map((l) => (
            <div key={l.id} className="reward" style={{ opacity: l.active ? 1 : 0.55 }}>
              {l.image_url ? <img src={l.image_url} alt="" className="reward-img" /> : <div className="reward-img"><Gift /></div>}
              <div className="grow">
                <div className="name">{l.name}</div>
                <div className="row wrap" style={{ marginTop: 4, gap: 6 }}>
                  <span className="badge brand">スタンプ{l.stamps_required}個</span>
                  <span className="badge">{l.allow_duplicate ? '何度でも応募可' : '1人1回'}</span>
                  {!l.active && <span className="badge">非公開</span>}
                </div>
              </div>
              <button className="icon-btn" aria-label="編集" onClick={() => startEdit(l)}><Pencil /></button>
              <button className="icon-btn" aria-label="削除" onClick={() => onDelete(l)}><Trash2 /></button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)} sheet>
          <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <h2 style={{ marginBottom: 18 }}>{editing.id ? '賞品を編集' : '賞品を追加'}</h2>
            <label className="field">
              <span>賞品名<em className="req">*</em></span>
              <input className="input" required autoFocus value={editing.form.name} onChange={(e) => setF('name', e.target.value)} />
            </label>
            <label className="field">
              <span>必要スタンプ数<em className="req">*</em></span>
              <input className="input" type="number" min={1} required value={editing.form.stamps_required}
                onChange={(e) => setF('stamps_required', Number(e.target.value))} />
            </label>
            <ImageUpload label="画像" folder="rewards" value={editing.form.image_url} onChange={(v) => setF('image_url', v)} />
            <Switch checked={!editing.form.allow_duplicate} onChange={(v) => setF('allow_duplicate', !v)}
              label="お一人様1回限り" hint="オンにすると、同じ人が2回以上応募できません" />
            <Switch checked={editing.form.active} onChange={(v) => setF('active', v)} label="公開する" />
            <div className="actions" style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button type="button" className="btn secondary grow" onClick={() => setEditing(null)}>キャンセル</button>
              <button className="btn grow" disabled={save.isPending}>{save.isPending ? <BtnSpinner /> : '保存'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

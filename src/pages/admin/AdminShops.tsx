import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  createShop, deleteShop, fetchAllShopCodes, fetchShop, fetchShops, rotateShopCode, updateShop, type ShopInput,
} from '@/api/shops';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { stampQrUrl } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import { keys } from '@/hooks';

// ---------------------------------------------------------------- 一覧
export function AdminShops() {
  const { data, isLoading, error } = useQuery({ queryKey: keys.shops, queryFn: fetchShops });

  return (
    <>
      <div className="row between">
        <h1>店舗・QRコード</h1>
        <div className="row">
          <Link to="/admin/shops/qr" className="btn secondary small">QRコード一覧（印刷）</Link>
          <Link to="/admin/shops/new" className="btn small">＋ 店舗を追加</Link>
        </div>
      </div>
      {isLoading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="card table-wrap">
          {data!.length === 0 && <p className="muted center">まだ店舗がありません</p>}
          {data!.length > 0 && (
            <table className="table">
              <thead><tr><th>No.</th><th></th><th>店舗名</th><th>住所</th><th>状態</th><th></th></tr></thead>
              <tbody>
                {data!.map((s) => (
                  <tr key={s.id}>
                    <td>{s.stamp_number}</td>
                    <td>{s.image_url ? <img src={s.image_url} alt="" className="thumb" style={{ width: 40, height: 40 }} /> : null}</td>
                    <td><strong>{s.name}</strong></td>
                    <td className="muted">{s.address}</td>
                    <td>{s.active ? <span className="badge success">公開</span> : <span className="badge">非公開</span>}</td>
                    <td><Link to={`/admin/shops/${s.id}`} className="btn secondary small">編集</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- 追加・編集
const emptyShop: ShopInput = {
  name: '', stamp_number: 0, description: '', postal_code: '', address: '', phone: '', email: '',
  opening_hours: '', regular_holiday: '', google_map_url: '', latitude: null, longitude: null,
  image_url: null, stamp_image_url: null, links: [], stamp_message: '', active: true,
};

export function AdminShopForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<ShopInput>(emptyShop);
  const [error, setError] = useState('');

  const existing = useQuery({ queryKey: ['shop', id], queryFn: () => fetchShop(id!), enabled: !isNew });
  const shopsCount = useQuery({ queryKey: keys.shops, queryFn: fetchShops, enabled: isNew });

  useEffect(() => {
    if (existing.data) {
      // フォームで扱う列だけ取り出す（id / created_at などは送らない）
      const d = existing.data as unknown as Record<string, unknown>;
      setForm(Object.fromEntries(Object.keys(emptyShop).map((k) => [k, d[k]])) as unknown as ShopInput);
    }
  }, [existing.data]);

  useEffect(() => {
    // 新規なら次のスタンプ番号を自動で入れる
    if (isNew && shopsCount.data) {
      setForm((f) => ({ ...f, stamp_number: Math.max(0, ...shopsCount.data.map((s) => s.stamp_number)) + 1 }));
    }
  }, [isNew, shopsCount.data]);

  const save = useMutation({
    mutationFn: () => (isNew ? createShop(form) : updateShop(id!, form)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.shops });
      navigate('/admin/shops');
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => deleteShop(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.shops });
      navigate('/admin/shops');
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (!isNew && existing.isLoading) return <Loading />;

  const set = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: keyof ShopInput, label: string, opts: { required?: boolean; full?: boolean; type?: string } = {}) => (
    <label className={`field${opts.full ? ' full' : ''}`}>
      <span>{label}{opts.required && <em className="req">*</em>}</span>
      <input className="input" type={opts.type ?? 'text'} required={opts.required}
        value={(form[k] as string | number | null) ?? ''}
        onChange={(e) => set(k, e.target.value as never)} />
    </label>
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    save.mutate();
  }

  return (
    <>
      <h1>{isNew ? '店舗を追加' : '店舗を編集'}</h1>
      <form className="card" onSubmit={onSubmit}>
        {error && <div className="alert error">{error}</div>}
        <div className="form-grid">
          {text('name', '店舗名', { required: true })}
          <label className="field">
            <span>スタンプ番号（表示順）</span>
            <input className="input" type="number" value={form.stamp_number}
              onChange={(e) => set('stamp_number', Number(e.target.value))} />
          </label>
          <label className="field full">
            <span>紹介文</span>
            <textarea className="input" value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />
          </label>
          {text('postal_code', '郵便番号')}
          {text('address', '住所')}
          {text('phone', '電話番号')}
          {text('email', 'メールアドレス', { type: 'email' })}
          {text('opening_hours', '営業時間')}
          {text('regular_holiday', '定休日')}
          {text('google_map_url', 'Google マップ URL', { full: true })}
          <label className="field">
            <span>緯度</span>
            <input className="input" type="number" step="any" value={form.latitude ?? ''}
              onChange={(e) => set('latitude', e.target.value === '' ? null : Number(e.target.value))} />
          </label>
          <label className="field">
            <span>経度</span>
            <input className="input" type="number" step="any" value={form.longitude ?? ''}
              onChange={(e) => set('longitude', e.target.value === '' ? null : Number(e.target.value))} />
          </label>
          {text('stamp_message', 'スタンプ獲得時のメッセージ（空ならラリー共通）', { full: true })}
          <ImageUpload label="店舗画像" folder="shops" value={form.image_url} onChange={(v) => set('image_url', v)} />
          <ImageUpload label="スタンプ画像（丸く表示）" folder="stamps" value={form.stamp_image_url} onChange={(v) => set('stamp_image_url', v)} />

          <div className="field full">
            <span>SNS・Web リンク</span>
            {form.links.map((l, i) => (
              <div key={i} className="row" style={{ marginBottom: 6 }}>
                <input className="input" placeholder="表示名（例：Instagram）" value={l.label} style={{ maxWidth: 180 }}
                  onChange={(e) => set('links', form.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input className="input" placeholder="https://..." value={l.url}
                  onChange={(e) => set('links', form.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <button type="button" className="btn link" onClick={() => set('links', form.links.filter((_, j) => j !== i))}>削除</button>
              </div>
            ))}
            <button type="button" className="btn secondary small" onClick={() => set('links', [...form.links, { label: '', url: '' }])}>
              ＋ リンクを追加
            </button>
          </div>

          <label className="checkbox full">
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
            公開する（非公開の店舗ではスタンプを取得できません）
          </label>
        </div>
        <div className="row">
          <button className="btn" disabled={save.isPending}>{save.isPending ? '保存中…' : '保存'}</button>
          <Link to="/admin/shops" className="btn secondary">キャンセル</Link>
          {!isNew && (
            <button type="button" className="btn danger" style={{ marginLeft: 'auto' }} disabled={remove.isPending}
              onClick={() => window.confirm('この店舗を削除しますか？\nこの店舗で押されたスタンプもすべて削除されます。') && remove.mutate()}>
              削除
            </button>
          )}
        </div>
      </form>
    </>
  );
}

// ---------------------------------------------------------------- QR 一覧（印刷用）
export function AdminShopQr() {
  const qc = useQueryClient();
  const shops = useQuery({ queryKey: keys.shops, queryFn: fetchShops });
  const codes = useQuery({ queryKey: ['shop_codes'], queryFn: fetchAllShopCodes });

  const rotate = useMutation({
    mutationFn: rotateShopCode,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shop_codes'] }),
  });

  if (shops.isLoading || codes.isLoading) return <Loading />;
  const error = shops.error || codes.error || rotate.error;

  return (
    <>
      <div className="row between no-print">
        <h1>QRコード一覧</h1>
        <button className="btn small" onClick={() => window.print()}>🖨 印刷</button>
      </div>
      <p className="muted no-print">
        各店舗にこの QR コードを掲示してください。スマホの標準カメラで読み取ると、そのままスタンプが押されます。<br />
        「コード再発行」を押すと、以前に印刷した QR は使えなくなります。
      </p>
      {error && <ErrorBox error={error} />}
      <div className="qr-sheet">
        {shops.data!.map((shop) => {
          const code = codes.data?.[shop.id];
          return (
            <div key={shop.id} className="qr-card">
              <h3>{shop.name}</h3>
              {code ? <QRCodeSVG value={stampQrUrl(shop.id, code)} size={200} level="M" marginSize={2} /> : <p className="muted">コードなし</p>}
              <div className="muted">No.{shop.stamp_number}{!shop.active && '（非公開）'}</div>
              <button className="btn link no-print" disabled={rotate.isPending}
                onClick={() => window.confirm(`「${shop.name}」のQRコードを再発行しますか？\n印刷済みのQRは使えなくなります。`) && rotate.mutate(shop.id)}>
                コード再発行
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

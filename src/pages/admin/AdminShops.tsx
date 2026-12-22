import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeCanvas } from 'qrcode.react';
import {
  ArrowLeft, Download, FileSpreadsheet, ExternalLink, Eye, EyeOff, Link2, LocateFixed, MapPin, MapPinOff, Pencil, Plus, Printer, QrCode, RefreshCw, Save, Search, Store, Trash2, X,
} from 'lucide-react';
import {
  createShop, deleteShop, fetchAllShopCodes, fetchShop, fetchShops, rotateShopCode, updateShop, type ShopInput,
} from '@/api/shops';
import { ImageUpload } from '@/components/ImageUpload';
import { ErrorBox, Loading } from '@/components/Loading';
import { BtnSpinner, EmptyState, Skeleton, Switch, useConfirm, useToast } from '@/components/ui';
import { stampQrUrl } from '@/lib/format';
import { getDeviceLocation, parseLatLng } from '@/lib/geolocation';
import { errorMessage } from '@/lib/supabase';
import { keys, useRallyConfig } from '@/hooks';
import { AdminHeader } from './AdminLayout';

// ---------------------------------------------------------------- 一覧
export function AdminShops() {
  const { data, isLoading, error } = useQuery({ queryKey: keys.shops, queryFn: fetchShops });
  const locationCheck = useRallyConfig().data?.location_check;
  const [q, setQ] = useState('');
  const rows = (data ?? []).filter((s) => !q || `${s.name} ${s.address ?? ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <AdminHeader title="店舗" sub={`${data?.length ?? 0}店舗が登録されています`}>
        <Link to="/admin/shops/import" className="btn secondary sm"><FileSpreadsheet />CSVで一括登録</Link>
        <Link to="/admin/shops/qr" className="btn secondary sm"><QrCode />QRコード</Link>
        <Link to="/admin/shops/new" className="btn sm"><Plus />店舗を追加</Link>
      </AdminHeader>

      <div className="toolbar">
        <div className="input-icon"><Search /><input className="input" placeholder="店名・住所で検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      {error ? <ErrorBox error={error} /> : (
        <div className="card pad-0">
          {isLoading ? <div style={{ padding: 18 }} className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={52} />)}</div>
            : rows.length === 0 ? (
              <EmptyState icon={Store} title="店舗がありません" text="最初の店舗を追加しましょう">
                <Link to="/admin/shops/new" className="btn sm"><Plus />店舗を追加</Link>
              </EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table stackable">
                  <thead><tr><th>No.</th><th>店舗</th><th>住所</th><th>状態</th><th /></tr></thead>
                  <tbody>
                    {rows.map((s) => (
                      <tr key={s.id}>
                        <td data-label="No."><strong>{s.stamp_number}</strong></td>
                        <td data-label="">
                          <div className="row" style={{ gap: 12 }}>
                            {s.image_url ? <img src={s.image_url} alt="" className="thumb" style={{ width: 44, height: 44 }} />
                              : <div className="thumb" style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', color: 'var(--ink-3)' }}><Store size={20} /></div>}
                            <strong>{s.name}</strong>
                          </div>
                        </td>
                        <td data-label="住所" className="muted">{s.address || '—'}</td>
                        <td data-label="状態">
                          <div className="row wrap" style={{ gap: 6 }}>
                            {s.active ? <span className="badge green"><Eye />公開</span> : <span className="badge"><EyeOff />非公開</span>}
                            {locationCheck && s.latitude == null && <span className="badge gold" title="位置情報の確認が行われません"><MapPinOff />位置未設定</span>}
                          </div>
                        </td>
                        <td data-label="" className="actions-cell">
                          <Link to={`/admin/shops/${s.id}`} className="btn secondary sm"><Pencil />編集</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<ShopInput>(emptyShop);

  const existing = useQuery({ queryKey: ['shop', id], queryFn: () => fetchShop(id!), enabled: !isNew });
  const allShops = useQuery({ queryKey: keys.shops, queryFn: fetchShops, enabled: isNew });

  useEffect(() => {
    if (existing.data) {
      // フォームで扱う列だけ取り出す（id / created_at などは送らない）
      const d = existing.data as unknown as Record<string, unknown>;
      setForm(Object.fromEntries(Object.keys(emptyShop).map((k) => [k, d[k]])) as unknown as ShopInput);
    }
  }, [existing.data]);

  useEffect(() => {
    // 新規なら次のスタンプ番号を自動で入れる
    if (isNew && allShops.data) {
      setForm((f) => ({ ...f, stamp_number: Math.max(0, ...allShops.data.map((s) => s.stamp_number)) + 1 }));
    }
  }, [isNew, allShops.data]);

  const done = (msg: string) => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: keys.shops });
    qc.invalidateQueries({ queryKey: ['shop', id] });
    navigate('/admin/shops');
  };
  const save = useMutation({
    mutationFn: () => (isNew ? createShop(form) : updateShop(id!, form)),
    onSuccess: () => done(isNew ? '店舗を追加しました' : '保存しました'),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => deleteShop(id!),
    onSuccess: () => done('店舗を削除しました'),
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!isNew && existing.isLoading) return <Loading />;

  const set = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: keyof ShopInput, label: string, opts: { required?: boolean; full?: boolean; type?: string; placeholder?: string } = {}) => (
    <label className={`field${opts.full ? ' full' : ''}`}>
      <span>{label}{opts.required && <em className="req">*</em>}</span>
      <input className="input" type={opts.type ?? 'text'} required={opts.required} placeholder={opts.placeholder}
        value={(form[k] as string | number | null) ?? ''} onChange={(e) => set(k, e.target.value as never)} />
    </label>
  );

  async function onDelete() {
    const ok = await confirm({
      title: 'この店舗を削除しますか？', body: 'この店舗で押されたスタンプもすべて削除されます。この操作は取り消せません。',
      confirmText: '削除する', danger: true, icon: Trash2,
    });
    if (ok) remove.mutate();
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <>
      <Link to="/admin/shops" className="back-link"><ArrowLeft />店舗一覧</Link>
      <AdminHeader title={isNew ? '店舗を追加' : form.name || '店舗を編集'} />

      <form className="card" onSubmit={onSubmit}>
        <section className="form-section">
          <div className="sec-title"><h3>基本情報</h3><p>ユーザーの店舗一覧・詳細に表示されます。</p></div>
          <div className="form-grid">
            {text('name', '店舗名', { required: true })}
            <label className="field">
              <span>スタンプ番号<span className="hint" style={{ display: 'inline', marginLeft: 6 }}>表示順</span></span>
              <input className="input" type="number" min={0} value={form.stamp_number} onChange={(e) => set('stamp_number', Number(e.target.value))} />
            </label>
            <label className="field full">
              <span>紹介文</span>
              <textarea className="input" value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />
            </label>
            <ImageUpload label="店舗画像" folder="shops" value={form.image_url} onChange={(v) => set('image_url', v)} />
            <ImageUpload label="スタンプ画像（丸く表示されます）" folder="stamps" value={form.stamp_image_url} onChange={(v) => set('stamp_image_url', v)} />
          </div>
        </section>

        <section className="form-section">
          <div className="sec-title"><h3>店舗情報</h3><p>住所や営業時間など。</p></div>
          <div className="form-grid">
            {text('postal_code', '郵便番号', { placeholder: '111-0032' })}
            {text('address', '住所')}
            {text('opening_hours', '営業時間', { placeholder: '10:00〜20:00' })}
            {text('regular_holiday', '定休日', { placeholder: '水曜日' })}
            {text('phone', '電話番号')}
            {text('email', 'メールアドレス', { type: 'email' })}
            {text('google_map_url', 'Google マップ URL', { full: true, placeholder: '空欄なら住所で検索します' })}
            <LocationField latitude={form.latitude} longitude={form.longitude} address={form.address}
              onChange={(latitude, longitude) => setForm((f) => ({ ...f, latitude, longitude }))} />
          </div>
        </section>

        <section className="form-section">
          <div className="sec-title"><h3>リンク</h3><p>SNS や公式サイトへのリンク。</p></div>
          <div>
            {form.links.map((l, i) => (
              <div key={i} className="row" style={{ marginBottom: 8 }}>
                <input className="input" placeholder="表示名" value={l.label} style={{ maxWidth: 160 }}
                  onChange={(e) => set('links', form.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input className="input" placeholder="https://..." value={l.url}
                  onChange={(e) => set('links', form.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <button type="button" className="icon-btn" aria-label="削除" onClick={() => set('links', form.links.filter((_, j) => j !== i))}><X /></button>
              </div>
            ))}
            <button type="button" className="btn soft sm" onClick={() => set('links', [...form.links, { label: '', url: '' }])}><Link2 />リンクを追加</button>
          </div>
        </section>

        <section className="form-section">
          <div className="sec-title"><h3>スタンプ設定</h3></div>
          <div>
            {text('stamp_message', 'スタンプ獲得時のメッセージ', { full: true, placeholder: '空欄ならラリー共通のメッセージ' })}
            <Switch checked={form.active} onChange={(v) => set('active', v)} label="公開する" hint="非公開の店舗は一覧に表示されず、スタンプも取得できません" />
          </div>
        </section>

        <div className="sticky-actions">
          <button className="btn" disabled={save.isPending}>{save.isPending ? <BtnSpinner /> : <><Save />保存</>}</button>
          <Link to="/admin/shops" className="btn ghost">キャンセル</Link>
          <div className="grow" />
          {!isNew && <button type="button" className="btn ghost" style={{ color: 'var(--red)' }} disabled={remove.isPending} onClick={onDelete}><Trash2 />削除</button>}
        </div>
      </form>
    </>
  );
}

/** 店舗の位置（スタンプ取得時の距離確認に使う）。Google マップの座標を貼り付けるか、店頭で現在地を登録する */
function LocationField({ latitude, longitude, address, onChange }: {
  latitude: number | null; longitude: number | null; address: string | null;
  onChange: (latitude: number | null, longitude: number | null) => void;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // 読み込み・現在地で値が変わったら入力欄に反映（入力途中の文字は消さない）
  useEffect(() => {
    setText((t) => {
      const p = parseLatLng(t);
      if ((p?.latitude ?? null) === latitude && (p?.longitude ?? null) === longitude) return t;
      return latitude == null || longitude == null ? '' : `${latitude}, ${longitude}`;
    });
  }, [latitude, longitude]);

  const invalid = text.trim() !== '' && !parseLatLng(text);
  useEffect(() => {
    inputRef.current?.setCustomValidity(invalid ? '「35.7111, 139.7964」の形式で入力してください' : '');
  }, [invalid]);

  const locate = useMutation({
    mutationFn: getDeviceLocation,
    onSuccess: (p) => {
      if (p.accuracy > 100) return toast.error(`現在地の誤差が大きいため登録しませんでした（約${Math.round(p.accuracy)}m）。スマートフォンで試すか、座標を貼り付けてください`);
      onChange(Number(p.latitude.toFixed(6)), Number(p.longitude.toFixed(6)));
      toast.success(`現在地を入力しました（誤差 約${Math.round(p.accuracy)}m）。保存すると反映されます`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const mapQuery = latitude != null && longitude != null ? `${latitude},${longitude}` : address;

  return (
    <div className="field full">
      <label className="field-label" htmlFor="shop-location">店舗の位置（緯度, 経度）</label>
      <input ref={inputRef} id="shop-location" className="input" placeholder="35.7111, 139.7964" value={text}
        onChange={(e) => {
          setText(e.target.value);
          const p = parseLatLng(e.target.value);
          onChange(p?.latitude ?? null, p?.longitude ?? null);
        }} />
      <span className="hint">
        Google マップでお店を右クリックし、表示された数字をクリックするとコピーできます。登録すると、お店の近くでのみスタンプを取得できます。
      </span>
      <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
        <button type="button" className="btn soft sm" disabled={locate.isPending} onClick={() => locate.mutate()}>
          {locate.isPending ? <BtnSpinner /> : <><LocateFixed />現在地を使う（店頭で）</>}
        </button>
        {mapQuery && (
          <a className="btn ghost sm" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}>
            <MapPin />地図で確認<ExternalLink />
          </a>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- QR 一覧（印刷・ダウンロード）
export function AdminShopQr() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const shops = useQuery({ queryKey: keys.shops, queryFn: fetchShops });
  const codes = useQuery({ queryKey: ['shop_codes'], queryFn: fetchAllShopCodes });

  const rotate = useMutation({
    mutationFn: rotateShopCode,
    onSuccess: () => { toast.success('QRコードを再発行しました'); qc.invalidateQueries({ queryKey: ['shop_codes'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (shops.isLoading || codes.isLoading) return <Loading />;
  const error = shops.error || codes.error;

  async function onRotate(id: string, name: string) {
    const ok = await confirm({
      title: `「${name}」のQRを再発行しますか？`, body: '印刷済みの古いQRコードは使えなくなります。',
      confirmText: '再発行', danger: true, icon: RefreshCw,
    });
    if (ok) rotate.mutate(id);
  }

  return (
    <>
      <AdminHeader title="QRコード" sub="各店舗に掲示してください。スマホの標準カメラで読み取るとスタンプが押されます。">
        <button className="btn sm no-print" onClick={() => window.print()}><Printer />すべて印刷</button>
      </AdminHeader>
      {error && <ErrorBox error={error} />}
      {shops.data!.length === 0 ? (
        <div className="card"><EmptyState icon={QrCode} title="店舗がありません"><Link to="/admin/shops/new" className="btn sm"><Plus />店舗を追加</Link></EmptyState></div>
      ) : (
        <div className="qr-sheet">
          {shops.data!.map((shop) => (
            <QrCard key={shop.id} name={shop.name} no={shop.stamp_number} active={shop.active}
              url={codes.data?.[shop.id] ? stampQrUrl(shop.id, codes.data[shop.id]) : null}
              busy={rotate.isPending} onRotate={() => onRotate(shop.id, shop.name)} />
          ))}
        </div>
      )}
    </>
  );
}

function QrCard({ name, no, active, url, busy, onRotate }: {
  name: string; no: number; active: boolean; url: string | null; busy: boolean; onRotate: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  function download() {
    const canvas = ref.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `qr_${String(no).padStart(2, '0')}_${name}.png`;
    a.click();
  }

  return (
    <div className="qr-card">
      {url ? (
        <div className="qr-box"><QRCodeCanvas ref={ref} value={url} size={720} level="M" marginSize={2} /></div>
      ) : <p className="muted">コードがありません</p>}
      <h3>{name}</h3>
      <div className="muted small">No.{no}{!active && ' · 非公開'}</div>
      <div className="qr-actions no-print">
        <button className="btn secondary sm" onClick={download} disabled={!url}><Download />PNG</button>
        <button className="btn ghost sm" onClick={onRotate} disabled={busy}><RefreshCw />再発行</button>
      </div>
    </div>
  );
}

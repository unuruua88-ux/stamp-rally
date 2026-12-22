import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, CheckSquare, Download, Plus, Printer, QrCode, RefreshCw, Search, Square } from 'lucide-react';
import { fetchAllShopCodes, fetchShops, rotateShopCode } from '@/api/shops';
import { ErrorBox, Loading } from '@/components/Loading';
import { EmptyState, useConfirm, useToast } from '@/components/ui';
import { keys, useRallyConfig } from '@/hooks';
import { stampQrUrl } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import type { Shop } from '@/lib/types';
import { AdminHeader } from './AdminLayout';

type Layout = 'poster' | 'sheet';
type PrintItem = { shop: Shop; url: string };

const LAYOUTS: { id: Layout; label: string; hint: string }[] = [
  { id: 'poster', label: '掲示用（A4に1店舗）', hint: '店頭に貼るポスター。QRを大きく印刷します' },
  { id: 'sheet', label: '一覧（A4に6店舗）', hint: '点線で切り分けて配布・保管する用' },
];

/** QR コードの印刷・ダウンロード。印刷は専用のレイアウト（.print-area）で行う */
export function AdminShopQr() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const title = useRallyConfig().data?.title ?? 'スタンプラリー';
  const shops = useQuery({ queryKey: keys.shops, queryFn: fetchShops });
  const codes = useQuery({ queryKey: ['shop_codes'], queryFn: fetchAllShopCodes });

  const [q, setQ] = useState('');
  const [layout, setLayout] = useState<Layout>('poster');
  const [unselected, setUnselected] = useState<Set<string>>(new Set()); // 既定はすべて選択
  const [job, setJob] = useState<{ layout: Layout; items: PrintItem[] } | null>(null);

  const rotate = useMutation({
    mutationFn: rotateShopCode,
    onSuccess: () => { toast.success('QRコードを再発行しました'); qc.invalidateQueries({ queryKey: ['shop_codes'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const items = useMemo<PrintItem[]>(
    () => (shops.data ?? []).filter((s) => codes.data?.[s.id]).map((s) => ({ shop: s, url: stampQrUrl(s.id, codes.data![s.id]) })),
    [shops.data, codes.data],
  );
  const visible = items.filter(({ shop }) => !q || `${shop.stamp_number} ${shop.name} ${shop.address ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const selected = items.filter(({ shop }) => !unselected.has(shop.id));

  // 印刷用の DOM を描いてから印刷ダイアログを開き、閉じたら片付ける
  useEffect(() => {
    if (!job) return;
    const done = () => setJob(null);
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done); };
  }, [job]);

  if (shops.isLoading || codes.isLoading) return <Loading />;
  const error = shops.error || codes.error;

  const toggle = (id: string) => setUnselected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setVisible = (on: boolean) => setUnselected((s) => {
    const n = new Set(s);
    visible.forEach(({ shop }) => (on ? n.delete(shop.id) : n.add(shop.id)));
    return n;
  });

  async function onRotate(shop: Shop) {
    const ok = await confirm({
      title: `「${shop.name}」のQRを再発行しますか？`, body: '印刷済みの古いQRコードは使えなくなります。',
      confirmText: '再発行', danger: true, icon: RefreshCw,
    });
    if (ok) rotate.mutate(shop.id);
  }

  return (
    <>
      <div className="no-print">
        <Link to="/admin/shops" className="back-link"><ArrowLeft />店舗一覧</Link>
        <AdminHeader title="QRコード" sub="印刷して各店舗に掲示します。スマホの標準カメラで読み取るとスタンプが押されます。" />
        {error && <ErrorBox error={error} />}

        {items.length === 0 ? (
          <div className="card"><EmptyState icon={QrCode} title="店舗がありません"><Link to="/admin/shops/new" className="btn sm"><Plus />店舗を追加</Link></EmptyState></div>
        ) : (
          <>
            <div className="card stack" style={{ marginBottom: 16 }}>
              <div>
                <div className="field-label">印刷の形式</div>
                <div className="chips">
                  {LAYOUTS.map((l) => (
                    <button key={l.id} type="button" className={`chip${layout === l.id ? ' active' : ''}`} onClick={() => setLayout(l.id)}>{l.label}</button>
                  ))}
                </div>
                <p className="muted small" style={{ marginTop: 6 }}>{LAYOUTS.find((l) => l.id === layout)!.hint}</p>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn" disabled={!selected.length} onClick={() => setJob({ layout, items: selected })}>
                  <Printer />{selected.length === items.length ? `すべて印刷（${items.length}店舗）` : `選んだ${selected.length}店舗を印刷`}
                </button>
                <span className="muted small">印刷ダイアログで「PDFに保存」を選ぶと、印刷所に渡すPDFも作れます。</span>
              </div>
            </div>

            <div className="toolbar">
              <div className="input-icon"><Search /><input className="input" placeholder="番号・店名・住所で検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn ghost sm" onClick={() => setVisible(true)}><CheckSquare />{q ? '表示中を選択' : 'すべて選択'}</button>
                <button type="button" className="btn ghost sm" onClick={() => setVisible(false)}><Square />{q ? '表示中を解除' : 'すべて解除'}</button>
              </div>
            </div>

            <div className="qr-sheet">
              {visible.map(({ shop, url }) => (
                <QrCard key={shop.id} shop={shop} url={url} checked={!unselected.has(shop.id)} busy={rotate.isPending}
                  onToggle={() => toggle(shop.id)} onRotate={() => onRotate(shop)}
                  onPrint={() => setJob({ layout: 'poster', items: [{ shop, url }] })} />
              ))}
            </div>
          </>
        )}
      </div>

      {job && <PrintArea title={title} job={job} />}
    </>
  );
}

function QrCard({ shop, url, checked, busy, onToggle, onRotate, onPrint }: {
  shop: Shop; url: string; checked: boolean; busy: boolean; onToggle: () => void; onRotate: () => void; onPrint: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  function download() {
    const canvas = ref.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `qr_${String(shop.stamp_number).padStart(3, '0')}_${shop.name}.png`;
    a.click();
  }

  return (
    <div className={`qr-card${checked ? '' : ' off'}`}>
      <label className="qr-check">
        <input type="checkbox" checked={checked} onChange={onToggle} />印刷する
      </label>
      <div className="qr-box"><QRCodeCanvas ref={ref} value={url} size={720} level="M" marginSize={2} /></div>
      <h3>{shop.name}</h3>
      <div className="muted small">No.{shop.stamp_number}{!shop.active && ' · 非公開'}</div>
      <div className="qr-actions">
        <button className="btn secondary sm" onClick={onPrint}><Printer />印刷</button>
        <button className="btn secondary sm" onClick={download}><Download />PNG</button>
        <button className="btn ghost sm" onClick={onRotate} disabled={busy} aria-label="再発行" title="再発行"><RefreshCw /></button>
      </div>
    </div>
  );
}

/** 印刷専用の紙面。画面には出さず、印刷時だけ表示する */
function PrintArea({ title, job }: { title: string; job: { layout: Layout; items: PrintItem[] } }) {
  if (job.layout === 'poster') {
    return (
      <div className="print-area">
        {job.items.map(({ shop, url }) => (
          <section key={shop.id} className="print-poster">
            <div className="pp-event">{title}</div>
            <div className="pp-lead">スタンプラリー参加店</div>
            <QRCodeSVG value={url} level="M" marginSize={2} className="pp-qr" />
            <div className="pp-name">{shop.name}</div>
            <div className="pp-no">No.{shop.stamp_number}</div>
            <ol className="pp-steps">
              <li>スマートフォンのカメラでQRコードを読み取る</li>
              <li>ログインすると、スタンプが押されます</li>
            </ol>
            <div className="pp-note">※ お店の近くでのみ取得できます（位置情報を使用します）</div>
          </section>
        ))}
      </div>
    );
  }
  const pages: PrintItem[][] = [];
  for (let i = 0; i < job.items.length; i += 6) pages.push(job.items.slice(i, i + 6));
  return (
    <div className="print-area">
      {pages.map((page, i) => (
        <section key={i} className="print-sheet">
          {page.map(({ shop, url }) => (
            <div key={shop.id} className="ps-card">
              <QRCodeSVG value={url} level="M" marginSize={2} className="ps-qr" />
              <div className="ps-name">{shop.name}</div>
              <div className="ps-no">No.{shop.stamp_number} · {title}</div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

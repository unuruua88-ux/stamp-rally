import { useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, FileSpreadsheet, MapPin, MapPinOff, Upload } from 'lucide-react';
import { fetchShops, importShops } from '@/api/shops';
import { ErrorBox, Loading } from '@/components/Loading';
import { BtnSpinner, useConfirm, useToast } from '@/components/ui';
import { downloadCsv, parseCsv, readCsvFile } from '@/lib/csv';
import { analyzeShopCsv, SHOP_COLUMNS, shopCsvTemplate, shopsToCsv, type ShopRow } from '@/lib/shopCsv';
import { errorMessage } from '@/lib/supabase';
import { keys } from '@/hooks';
import { AdminHeader } from './AdminLayout';

/** 店舗の CSV 一括登録。読み込み → 内容の確認 → 登録 の順に進む */
export function AdminShopImport() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const shops = useQuery({ queryKey: keys.shops, queryFn: fetchShops });

  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<ReturnType<typeof analyzeShopCsv> | null>(null);
  const [progress, setProgress] = useState(0);

  const rows = result?.rows ?? [];
  const creates = rows.filter((r) => r.action === 'create');
  const updates = rows.filter((r) => r.action === 'update');
  const errors = rows.filter((r) => r.action === 'error');
  const total = creates.length + updates.length;
  const blocked = !result || result.missingName || errors.length > 0 || total === 0;

  const run = useMutation({
    mutationFn: () => importShops(
      creates.map((r) => r.values),
      updates.map((r) => ({ id: r.existingId!, values: r.values })),
      setProgress,
    ),
    onSuccess: () => {
      toast.success(`新規${creates.length}件・更新${updates.length}件を登録しました`);
      qc.invalidateQueries({ queryKey: keys.shops });
      navigate('/admin/shops');
    },
    onError: (e) => {
      toast.error(`途中で失敗しました（${progress}件まで登録済み）: ${errorMessage(e)}`);
      qc.invalidateQueries({ queryKey: keys.shops });
    },
  });

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // 同じファイルを選び直せるように
    if (!file || !shops.data) return;
    try {
      const table = parseCsv(await readCsvFile(file));
      if (table.length < 2) return toast.error('データの行がありません（1行目は見出しにしてください）');
      setFileName(file.name);
      setResult(analyzeShopCsv(table, shops.data));
    } catch (err) {
      toast.error(`ファイルを読み込めませんでした: ${errorMessage(err)}`);
    }
  }

  async function onImport() {
    const ok = await confirm({
      title: `${total}件を登録しますか？`,
      body: `新規 ${creates.length}件、更新 ${updates.length}件。\n更新では、CSVに書かれた項目だけが上書きされます（空欄の項目は今の内容のまま）。`,
      confirmText: '登録する', icon: Upload,
    });
    if (ok) { setProgress(0); run.mutate(); }
  }

  if (shops.isLoading) return <Loading />;
  if (shops.error) return <ErrorBox error={shops.error} />;

  return (
    <>
      <Link to="/admin/shops" className="back-link"><ArrowLeft />店舗一覧</Link>
      <AdminHeader title="CSVで一括登録" sub="Excel などで作った店舗の一覧を、まとめて登録・更新できます" />

      <div className="card stack">
        <ol className="import-steps">
          <li>
            <strong>ひな形をダウンロードし、Excelで1行に1店舗ずつ入力します。</strong>
            <span className="muted small">
              必須は「店舗名」だけです。使う列は{SHOP_COLUMNS.map((c) => c.header).join('・')}。
              緯度と経度は「緯度」「経度」の2列に分けても構いません。
            </span>
            <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
              <button type="button" className="btn secondary sm" onClick={() => downloadCsv('shops_template.csv', shopCsvTemplate())}>
                <Download />ひな形
              </button>
              {shops.data!.length > 0 && (
                <button type="button" className="btn ghost sm" onClick={() => downloadCsv(`shops_${new Date().toISOString().slice(0, 10)}.csv`, shopsToCsv(shops.data!))}>
                  <Download />今の店舗を書き出す（{shops.data!.length}件）
                </button>
              )}
            </div>
          </li>
          <li>
            <strong>CSV形式で保存して、ここで選びます。</strong>
            <span className="muted small">
              「CSV UTF-8」でも通常の「CSV」でも読み込めます。登録済みと同じ店舗名の行は、その店舗の更新になります。
            </span>
            <label className="upload" style={{ marginTop: 8 }}>
              <input type="file" accept=".csv,text/csv" onChange={onFile} hidden />
              <FileSpreadsheet />
              <div>
                <strong>{fileName || 'CSVファイルを選ぶ'}</strong>
                <div className="muted small">{fileName ? '別のファイルを選ぶ' : '.csv'}</div>
              </div>
            </label>
          </li>
          <li>
            <strong>内容を確認して登録します。</strong>
            <span className="muted small">画像は登録後に、各店舗の編集画面で追加してください。</span>
          </li>
        </ol>
      </div>

      {result && (
        <div className="card pad-0" style={{ marginTop: 16 }}>
          <div className="card-head" style={{ padding: '18px 18px 0' }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="badge green">新規 {creates.length}</span>
              <span className="badge blue">更新 {updates.length}</span>
              {errors.length > 0 && <span className="badge red">エラー {errors.length}</span>}
              <span className="badge">位置あり {rows.filter((r) => r.values.latitude != null).length} / {rows.length}</span>
            </div>
          </div>

          <div style={{ padding: '12px 18px 0' }} className="stack">
            {result.missingName && <div className="alert error"><AlertTriangle /><span>「店舗名」の列が見つかりません。1行目の見出しを確認してください。</span></div>}
            {result.unknownHeaders.length > 0 && (
              <div className="alert gold"><AlertTriangle /><span>次の列は読み込みません: {result.unknownHeaders.join('、')}</span></div>
            )}
            {errors.length > 0 && <div className="alert error"><AlertTriangle /><span>エラーの行を修正して、もう一度ファイルを選んでください。</span></div>}
          </div>

          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table stackable">
              <thead><tr><th>行</th><th>店舗名</th><th>住所</th><th>位置</th><th>結果</th></tr></thead>
              <tbody>
                {rows.map((r) => <ImportRow key={r.line} row={r} />)}
              </tbody>
            </table>
          </div>

          <div className="sticky-actions" style={{ margin: 0 }}>
            <button className="btn" disabled={blocked || run.isPending} onClick={onImport}>
              {run.isPending ? <><BtnSpinner />{progress} / {total}</> : <><Upload />{total}件を登録する</>}
            </button>
            <button className="btn ghost" disabled={run.isPending} onClick={() => { setResult(null); setFileName(''); }}>やり直す</button>
          </div>
        </div>
      )}
    </>
  );
}

function ImportRow({ row }: { row: ShopRow }) {
  const hasLocation = row.values.latitude != null;
  return (
    <tr>
      <td data-label="行" className="muted">{row.line}</td>
      <td data-label="店舗名"><strong>{row.name || '—'}</strong></td>
      <td data-label="住所" className="muted">{row.values.address || '—'}</td>
      <td data-label="位置">
        {hasLocation ? <span className="badge green"><MapPin />あり</span>
          : <span className="badge" title={row.action === 'update' ? '空欄なら今の位置のまま' : undefined}><MapPinOff />{row.action === 'update' ? '変更なし' : 'なし'}</span>}
      </td>
      <td data-label="結果">
        {row.action === 'error' ? (
          <div className="small" style={{ color: 'var(--red)' }}>{row.errors.map((e) => <div key={e}>{e}</div>)}</div>
        ) : row.action === 'update'
          ? <span className="badge blue"><CheckCircle2 />更新</span>
          : <span className="badge green"><CheckCircle2 />新規（No.{row.values.stamp_number}）</span>}
      </td>
    </tr>
  );
}

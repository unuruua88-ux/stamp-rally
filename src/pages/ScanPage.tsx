import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, MapPin, ScanLine, X, XCircle } from 'lucide-react';
import { collectStamp } from '@/api/rally';
import { useAuth } from '@/auth/AuthProvider';
import { StampCelebration } from '@/components/StampCelebration';
import { BtnSpinner } from '@/components/ui';
import { keys } from '@/hooks';
import { getDeviceLocation, isLocationGranted, LocationError } from '@/lib/geolocation';
import { errorMessage } from '@/lib/supabase';
import type { CollectStampResult } from '@/lib/types';

/**
 * QR 読み取り画面。2通りの入り方がある:
 *  1) スマホの標準カメラで QR を読む → /scan?c=STAMPCODE:... が開き、自動でスタンプ
 *  2) この画面でカメラを起動して読む
 *
 * 位置情報は、サーバーが必要と答えたとき（hint = LOCATION_REQUIRED）だけ使う。
 * 未許可なら、理由を説明してからボタンで許可を求める。
 */
const hintOf = (e: unknown) => String((e as { hint?: string | null } | null)?.hint ?? '');

async function collectWithLocation({ code, locate }: { code: string; locate: boolean }) {
  if (locate) return collectStamp(code, await getDeviceLocation());
  try {
    return await collectStamp(code);
  } catch (e) {
    if (hintOf(e) === 'LOCATION_REQUIRED' && (await isLocationGranted())) return collectStamp(code, await getDeviceLocation());
    throw e;
  }
}

export function ScanPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const uid = useAuth().session?.user.id;

  const [result, setResult] = useState<CollectStampResult | null>(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [locationCode, setLocationCode] = useState<string | null>(null); // 位置確認待ちのコード

  const collect = useMutation({
    mutationFn: collectWithLocation,
    onSuccess: (res) => {
      setLocationCode(null);
      setResult(res);
      qc.invalidateQueries({ queryKey: keys.myCards(uid) });
    },
    onError: (e, { code }) => {
      const hint = hintOf(e);
      setLocationCode(e instanceof LocationError || hint.startsWith('LOCATION_') ? code : null);
      setError(hint === 'LOCATION_REQUIRED' ? '' : errorMessage(e)); // 必要なだけならエラーではなく案内を出す
    },
  });

  // 1) URL から来た場合
  const codeFromUrl = params.get('c');
  const handledUrl = useRef(false);
  useEffect(() => {
    if (codeFromUrl && !handledUrl.current) {
      handledUrl.current = true;
      setParams({}, { replace: true }); // リロードで二重送信しないよう消す
      collect.mutate({ code: codeFromUrl, locate: false });
    }
  }, [codeFromUrl, collect, setParams]);

  function onDetected(text: string) {
    setScanning(false);
    setError('');
    navigator.vibrate?.(30);
    collect.mutate({ code: text, locate: false });
  }

  return (
    <div className="page page-narrow">
      <div className="page-title center">
        <h1>QRコードを読み取る</h1>
        <p>お店に掲示されているQRコードを枠の中に写してください</p>
      </div>

      {error && (
        <div className="alert error" style={{ marginBottom: 16 }}>
          <XCircle /><span className="grow">{error}</span>
          <button className="icon-btn" style={{ width: 28, height: 28, margin: -4 }} onClick={() => setError('')} aria-label="閉じる"><X size={16} /></button>
        </div>
      )}

      {locationCode && (
        <div className="card center" style={{ marginBottom: 16 }}>
          <h2>お店にいることを確認します</h2>
          <p className="muted small" style={{ margin: '8px 0 16px' }}>
            スタンプはお店の近くでのみ取得できます。位置情報は距離の確認だけに使い、保存しません。
          </p>
          <button className="btn lg block" disabled={collect.isPending}
            onClick={() => { setError(''); collect.mutate({ code: locationCode, locate: true }); }}>
            {collect.isPending ? <BtnSpinner /> : <><MapPin />{error ? 'もう一度確認する' : '現在地を確認してスタンプを取得'}</>}
          </button>
          <button className="btn ghost sm" style={{ marginTop: 8 }} disabled={collect.isPending}
            onClick={() => { setError(''); setLocationCode(null); }}>別のQRコードを読み取る</button>
        </div>
      )}

      {!locationCode && <div className="scan-stage">
        {scanning ? (
          <>
            <QrScanner onDetected={onDetected} onError={(m) => { setError(m); setScanning(false); }} />
            <div className="scan-frame"><span /><span /><span /><span /><div className="scan-line" /></div>
            <div className="scan-hint">読み取り中…</div>
          </>
        ) : (
          <div className="scan-idle">
            <div className="big-icon">{collect.isPending ? <BtnSpinner /> : <ScanLine />}</div>
            {collect.isPending ? <p>スタンプを確認しています…</p> : (
              <>
                <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>カメラを使ってQRコードを読み取ります</p>
                <button className="btn lg" onClick={() => { setError(''); setScanning(true); }}>
                  <Camera />カメラを起動
                </button>
              </>
            )}
          </div>
        )}
      </div>}

      {scanning && (
        <button className="btn secondary block" style={{ marginTop: 16 }} onClick={() => setScanning(false)}>
          <CameraOff />カメラを停止
        </button>
      )}

      <div className="steps">
        <div className="step"><span className="num">1</span><span className="small">参加店舗に行く</span></div>
        <div className="step"><span className="num">2</span><span className="small">店頭のQRコードを読み取る</span></div>
        <div className="step"><span className="num">3</span><span className="small">スタンプを集めて賞品に応募</span></div>
      </div>
      <p className="muted center small" style={{ marginTop: 16 }}>スマートフォンの標準カメラアプリで読み取ることもできます</p>

      {result && (
        <StampCelebration result={result} onClose={() => navigate('/', { state: { justGot: result.shop_id } })} />
      )}
    </div>
  );
}

function QrScanner({ onDetected, onError }: { onDetected: (text: string) => void; onError: (msg: string) => void }) {
  const elementId = 'qr-reader';
  // コールバックは ref 経由で呼ぶ（effect を貼り直さないため）
  const cb = useRef({ onDetected, onError });
  cb.current = { onDetected, onError };

  useEffect(() => {
    const scanner = new Html5Qrcode(elementId, { verbose: false });
    let done = false;
    const started = scanner
      .start(
        { facingMode: 'environment' },
        { fps: 12, qrbox: (w, h) => { const s = Math.floor(Math.min(w, h) * 0.68); return { width: s, height: s }; } },
        (text) => {
          if (done) return;
          done = true;
          cb.current.onDetected(text);
        },
        () => { /* フレームごとの読み取り失敗は無視 */ },
      )
      .catch(() => {
        cb.current.onError('カメラを起動できませんでした。ブラウザのカメラ許可を確認してください。');
      });

    return () => {
      started.then(() => (scanner.isScanning ? scanner.stop() : undefined)).catch(() => {});
    };
  }, []);

  return <div id={elementId} />;
}

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import { collectStamp } from '@/api/rally';
import { useAuth } from '@/auth/AuthProvider';
import { StampCelebration } from '@/components/StampCelebration';
import { keys } from '@/hooks';
import { errorMessage } from '@/lib/supabase';
import type { CollectStampResult } from '@/lib/types';

/**
 * QR 読み取り画面。2通りの入り方がある:
 *  1) スマホの標準カメラで QR を読む → /scan?c=STAMPCODE:... が開き、自動でスタンプ
 *  2) アプリ内のこの画面でカメラを使って読む
 */
export function ScanPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const uid = useAuth().session?.user.id;

  const [result, setResult] = useState<CollectStampResult | null>(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);

  const collect = useMutation({
    mutationFn: collectStamp,
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: keys.myCards(uid) });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  // 1) URL から来た場合
  const codeFromUrl = params.get('c');
  const handledUrl = useRef(false);
  useEffect(() => {
    if (codeFromUrl && !handledUrl.current) {
      handledUrl.current = true;
      setParams({}, { replace: true }); // リロードで二重送信しないよう消す
      collect.mutate(codeFromUrl);
    }
  }, [codeFromUrl, collect, setParams]);

  function onDetected(text: string) {
    setScanning(false);
    setError('');
    collect.mutate(text);
  }

  return (
    <div className="page">
      <h1>QRコード読み取り</h1>

      {error && <div className="alert error">{error}</div>}
      {collect.isPending && <div className="alert info">スタンプを確認しています…</div>}

      {scanning ? (
        <>
          <QrScanner onDetected={onDetected} onError={(m) => { setError(m); setScanning(false); }} />
          <button className="btn secondary block" style={{ marginTop: 12 }} onClick={() => setScanning(false)}>
            キャンセル
          </button>
        </>
      ) : (
        <div className="card center">
          <div style={{ fontSize: '4rem' }}>📷</div>
          <p>お店に置いてあるQRコードを読み取ると<br />スタンプがもらえます。</p>
          <button className="btn block" disabled={collect.isPending} onClick={() => { setError(''); setScanning(true); }}>
            カメラを起動する
          </button>
          <p className="muted" style={{ marginBottom: 0 }}>スマートフォンの標準カメラで読み取ることもできます。</p>
        </div>
      )}

      {result && <StampCelebration result={result} onClose={() => navigate('/')} />}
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
        { fps: 10, qrbox: { width: 240, height: 240 } },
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

  return <div id={elementId} className="scanner" />;
}

import { useEffect } from 'react';
import type { CollectStampResult } from '@/lib/types';

/** スタンプ獲得時の演出（音 + アニメーション） */
export function StampCelebration({ result, onClose }: { result: CollectStampResult; onClose: () => void }) {
  useEffect(() => {
    const audio = new Audio('/get_SE.mp3');
    audio.play().catch(() => { /* 自動再生がブロックされても無視 */ });
    navigator.vibrate?.(120);
  }, []);

  return (
    <div className="celebrate" onClick={onClose}>
      <div className="box" onClick={(e) => e.stopPropagation()}>
        <div className="big-stamp">
          {result.stamp_image_url ? <img src={result.stamp_image_url} alt="" /> : result.shop_name}
        </div>
        <h2>{result.message}</h2>
        <p className="muted">
          {result.shop_name}<br />
          {result.entry_number > 1 && `${result.entry_number}口目のカード · `}
          スタンプ {result.stamp_count} 個
        </p>
        <button className="btn block" onClick={onClose}>カードを見る</button>
      </div>
    </div>
  );
}

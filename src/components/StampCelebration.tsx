import { useEffect, useMemo } from 'react';
import { Stamp } from 'lucide-react';
import { Modal } from './ui';
import type { CollectStampResult } from '@/lib/types';

const COLORS = ['#c30d23', '#f5c000', '#2b8a3e', '#1c7ed6', '#f783ac', '#ffd43b'];

/** スタンプ獲得時の演出（音・振動・紙吹雪・はんこアニメーション） */
export function StampCelebration({ result, onClose }: { result: CollectStampResult; onClose: () => void }) {
  useEffect(() => {
    const audio = new Audio('/get_SE.mp3');
    audio.play().catch(() => { /* 自動再生がブロックされても無視 */ });
    navigator.vibrate?.([60, 40, 120]);
  }, []);

  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      delay: `${0.2 + Math.random() * 0.5}s`,
      dx: `${(Math.random() - 0.5) * 160}px`,
      rot: `${Math.random() * 720 - 360}deg`,
      color: COLORS[i % COLORS.length],
    })),
    [],
  );

  return (
    <Modal onClose={onClose} className="celebrate">
      <div className="confetti" aria-hidden="true">
        {pieces.map((p, i) => (
          <i key={i} style={{ left: p.left, background: p.color, animationDelay: p.delay, ['--dx' as string]: p.dx, ['--rot' as string]: p.rot }} />
        ))}
      </div>
      <div className="big-stamp">
        <div className="hanko">
          {result.stamp_image_url ? <img src={result.stamp_image_url} alt="" /> : result.shop_name}
        </div>
      </div>
      <h2 style={{ fontSize: '1.35rem' }}>{result.message}</h2>
      <p className="muted" style={{ marginTop: 4 }}>{result.shop_name}</p>
      <div className="count-pill">
        <Stamp size={16} />
        {result.entry_number > 1 && `${result.entry_number}口目 · `}スタンプ {result.stamp_count} 個
      </div>
      <button className="btn block lg" onClick={onClose}>カードを見る</button>
    </Modal>
  );
}

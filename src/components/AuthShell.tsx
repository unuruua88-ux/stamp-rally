import type { ReactNode } from 'react';
import { CalendarDays } from 'lucide-react';
import { useRallyConfig } from '@/hooks';
import { formatDate } from '@/lib/format';

/** ログイン・登録画面の外枠。PC では左にビジュアル、右にフォーム */
export function AuthShell({ children }: { children: ReactNode }) {
  const { data: config } = useRallyConfig();
  const cover = config?.cover_image_url || '/cover.png';

  return (
    <div className="auth">
      <div className="auth-visual">
        <img src={cover} alt="" />
        <div>
          <h2>{config?.title ?? 'スタンプラリー'}</h2>
          {config?.start_date && (
            <p className="row"><CalendarDays size={18} />{formatDate(config.start_date)} 〜 {formatDate(config.end_date)}</p>
          )}
        </div>
      </div>
      <div className="auth-panel fade-in">
        <div className="auth-mobile-cover"><img src={cover} alt="" /></div>
        {children}
      </div>
    </div>
  );
}

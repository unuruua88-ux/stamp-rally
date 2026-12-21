import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CalendarCheck, Gift, Hourglass, Stamp, Store, Trophy, Users, type LucideIcon } from 'lucide-react';
import { fetchAdminStats } from '@/api/admin';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton } from '@/components/ui';
import { AdminHeader } from './AdminLayout';

/** 直近14日分（データの無い日は 0） */
function last14(daily: { day: string; stamp_count: number }[]) {
  const map = new Map(daily.map((d) => [d.day, d.stamp_count]));
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }); // YYYY-MM-DD
    return { key, label: `${Number(key.slice(5, 7))}/${Number(key.slice(8))}`, v: map.get(key) ?? 0 };
  });
}

export function AdminDashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_stats'], queryFn: fetchAdminStats });

  if (error) return <ErrorBox error={error} />;

  return (
    <>
      <AdminHeader title="ダッシュボード" sub="ラリーの状況をひと目で確認できます" />

      <div className="stats">
        {isLoading || !data ? [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} h={124} r={16} />) : (
          <>
            <Stat icon={Users} tone="blue" label="会員数" value={data.users} />
            <Stat icon={Stamp} tone="brand" label="スタンプ総数" value={data.stamps} />
            <Stat icon={CalendarCheck} tone="green" label="今日のスタンプ" value={data.stamps_today} />
            <Stat icon={Gift} tone="gold" label="応募数" value={data.applications} />
            <Stat icon={Hourglass} tone="red" label="未処理の応募" value={data.applications_pending} to="/admin/applications" />
            <Stat icon={Store} tone="ink" label="公開中の店舗" value={data.shops} to="/admin/shops" />
          </>
        )}
      </div>

      {data && (
        <div className="admin-grid two">
          <div className="card">
            <div className="card-head"><h2><BarChart3 />スタンプ数の推移（14日間）</h2></div>
            {data.stamps === 0 ? <EmptyState icon={BarChart3} title="まだデータがありません" /> : (() => {
              const days = last14(data.daily);
              const max = Math.max(1, ...days.map((d) => d.v));
              return (
                <div className="bar-chart">
                  {days.map((d, i) => (
                    <div key={d.key} className="b">
                      <div className={`fill${d.v === 0 ? ' zero' : ''}`} data-v={`${d.v}件`} style={{ height: `calc((100% - 20px) * ${d.v / max})`, animationDelay: `${i * 30}ms` }} />
                      <small>{i % 2 === 1 ? d.label : ''}</small>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="card">
            <div className="card-head"><h2><Trophy />店舗ランキング</h2></div>
            {data.shop_ranking.length === 0 ? <EmptyState icon={Store} title="店舗がありません" /> : (() => {
              const max = Math.max(1, ...data.shop_ranking.map((r) => r.stamp_count));
              return (
                <ul className="rank">
                  {data.shop_ranking.slice(0, 8).map((r, i) => (
                    <li key={r.id}>
                      <span className="pos">{i + 1}</span>
                      <div className="grow">
                        <div className="truncate" style={{ fontSize: '0.9rem', fontWeight: 500 }}>{r.name}</div>
                        <div className="track"><div style={{ width: `${(r.stamp_count / max) * 100}%`, animationDelay: `${i * 60}ms` }} /></div>
                      </div>
                      <strong style={{ fontFamily: 'var(--font-display)' }}>{r.stamp_count}</strong>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ icon: Icon, tone, label, value, to }: { icon: LucideIcon; tone: string; label: string; value: number; to?: string }) {
  const inner = (
    <>
      <div className={`stat-icon tone-${tone}`}><Icon /></div>
      <div className="num">{value.toLocaleString()}</div>
      <div className="lbl">{label}</div>
    </>
  );
  return to ? <Link to={to} className="stat">{inner}</Link> : <div className="stat">{inner}</div>;
}

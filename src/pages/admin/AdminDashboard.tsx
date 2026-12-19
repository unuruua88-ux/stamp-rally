import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchAdminStats } from '@/api/admin';
import { ErrorBox, Loading } from '@/components/Loading';

export function AdminDashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_stats'], queryFn: fetchAdminStats });

  if (isLoading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const s = data!;
  const maxShop = Math.max(1, ...s.shop_ranking.map((r) => r.stamp_count));
  const maxDay = Math.max(1, ...s.daily.map((d) => d.stamp_count));

  return (
    <>
      <h1>ダッシュボード</h1>
      <div className="stats">
        <Stat label="会員数" value={s.users} />
        <Stat label="スタンプ総数" value={s.stamps} />
        <Stat label="今日のスタンプ" value={s.stamps_today} />
        <Stat label="応募数" value={s.applications} />
        <Stat label="未処理の応募" value={s.applications_pending} link="/admin/applications" />
        <Stat label="有効な店舗" value={s.shops} />
      </div>

      <div className="card">
        <h2>店舗別スタンプ数</h2>
        {s.shop_ranking.length === 0 && <p className="muted">店舗がありません</p>}
        <table className="table">
          <tbody>
            {s.shop_ranking.map((r, i) => (
              <tr key={r.id}>
                <td style={{ width: 30 }}>{i + 1}</td>
                <td style={{ width: '35%' }}>{r.name}</td>
                <td><div className="bar" style={{ width: `${(r.stamp_count / maxShop) * 100}%` }} /></td>
                <td style={{ width: 60, textAlign: 'right' }}><strong>{r.stamp_count}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>直近30日のスタンプ数</h2>
        {s.daily.length === 0 && <p className="muted">まだデータがありません</p>}
        <table className="table">
          <tbody>
            {s.daily.map((d) => (
              <tr key={d.day}>
                <td style={{ width: 110 }}>{d.day}</td>
                <td><div className="bar" style={{ width: `${(d.stamp_count / maxDay) * 100}%` }} /></td>
                <td style={{ width: 60, textAlign: 'right' }}>{d.stamp_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Stat({ label, value, link }: { label: string; value: number; link?: string }) {
  const body = (
    <div className="stat">
      <div className="muted">{label}</div>
      <div className="num">{value.toLocaleString()}</div>
    </div>
  );
  return link ? <Link to={link} style={{ color: 'inherit' }}>{body}</Link> : body;
}

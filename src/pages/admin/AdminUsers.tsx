import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Search, ShieldCheck, Users } from 'lucide-react';
import { fetchUsers } from '@/api/admin';
import { isShippingInfoComplete } from '@/api/profile';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { AdminHeader } from './AdminLayout';

const genderLabel: Record<string, string> = { male: '男性', female: '女性', other: 'その他', no_answer: '回答なし' };

export function AdminUsers() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_users'], queryFn: fetchUsers });
  const [q, setQ] = useState('');

  const rows = (data ?? []).filter((u) =>
    !q || [u.email, u.last_name, u.first_name, u.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <AdminHeader title="会員一覧" sub={`${data?.length ?? 0}人が登録しています`} />
      <div className="toolbar">
        <div className="input-icon"><Search /><input className="input" placeholder="メール・氏名・電話番号で検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {error ? <ErrorBox error={error} /> : (
        <div className="card pad-0">
          {isLoading ? <div style={{ padding: 18 }} className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={52} />)}</div>
            : rows.length === 0 ? <EmptyState icon={Users} title="該当する会員はいません" />
            : (
              <div className="table-wrap">
                <table className="table stackable">
                  <thead><tr><th>会員</th><th>登録日</th><th>生まれ年</th><th>性別</th><th>送付先</th><th>メール配信</th></tr></thead>
                  <tbody>
                    {rows.map((u) => {
                      const name = [u.last_name, u.first_name].filter(Boolean).join(' ');
                      return (
                        <tr key={u.id}>
                          <td data-label="">
                            <div className="row" style={{ gap: 12 }}>
                              <div className="avatar" style={{ width: 38, height: 38, fontSize: '0.9rem' }}>{(name || u.email || '?').slice(0, 1).toUpperCase()}</div>
                              <div style={{ minWidth: 0 }}>
                                <div className="row" style={{ gap: 6 }}>
                                  <strong>{name || '未登録'}</strong>
                                  {u.role === 'admin' && <span className="badge brand"><ShieldCheck />管理者</span>}
                                </div>
                                <div className="muted small truncate">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td data-label="登録日" className="muted">{formatDate(u.created_at)}</td>
                          <td data-label="生まれ年">{u.birth_year ?? '—'}</td>
                          <td data-label="性別">{u.gender ? genderLabel[u.gender] : '—'}</td>
                          <td data-label="送付先">{isShippingInfoComplete(u) ? <span className="badge green">登録済</span> : <span className="badge">未登録</span>}</td>
                          <td data-label="メール配信">{u.receive_newsletter ? <Check size={18} color="var(--green)" /> : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}
    </>
  );
}

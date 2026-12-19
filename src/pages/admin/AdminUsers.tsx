import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchUsers } from '@/api/admin';
import { isShippingInfoComplete } from '@/api/profile';
import { ErrorBox, Loading } from '@/components/Loading';
import { formatDate } from '@/lib/format';

const genderLabel: Record<string, string> = { male: '男性', female: '女性', other: 'その他', no_answer: '回答なし' };

export function AdminUsers() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin_users'], queryFn: fetchUsers });
  const [q, setQ] = useState('');

  const filtered = (data ?? []).filter((u) =>
    !q || [u.email, u.last_name, u.first_name, u.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <>
      <h1>会員一覧</h1>
      <input className="input" placeholder="メール・氏名・電話番号で検索" value={q} onChange={(e) => setQ(e.target.value)}
        style={{ maxWidth: 360, marginBottom: 16 }} />
      {isLoading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="card table-wrap">
          <div className="muted" style={{ marginBottom: 8 }}>{filtered.length} 件</div>
          <table className="table">
            <thead><tr><th>登録日</th><th>メール</th><th>氏名</th><th>生まれ年</th><th>性別</th><th>送付先</th><th>メルマガ</th></tr></thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>{formatDate(u.created_at)}</td>
                  <td>{u.email}{u.role === 'admin' && <span className="badge primary" style={{ marginLeft: 6 }}>管理者</span>}</td>
                  <td>{u.last_name} {u.first_name}</td>
                  <td>{u.birth_year ?? ''}</td>
                  <td>{u.gender ? genderLabel[u.gender] : ''}</td>
                  <td>{isShippingInfoComplete(u) ? <span className="badge success">登録済</span> : <span className="badge">未登録</span>}</td>
                  <td>{u.receive_newsletter ? '✓' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

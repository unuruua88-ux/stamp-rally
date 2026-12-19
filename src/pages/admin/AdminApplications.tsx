import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchApplications, updateApplicationStatus, type ApplicationWithUser } from '@/api/admin';
import { ErrorBox, Loading } from '@/components/Loading';
import { formatDateTime, statusLabel } from '@/lib/format';
import type { ApplicationStatus } from '@/lib/types';

const statuses: ApplicationStatus[] = ['applied', 'approved', 'shipped', 'rejected', 'cancelled'];

export function AdminApplications() {
  const [filter, setFilter] = useState<ApplicationStatus | 'all'>('applied');
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin_applications', filter],
    queryFn: () => fetchApplications(filter),
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => updateApplicationStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_applications'] });
      qc.invalidateQueries({ queryKey: ['admin_stats'] });
    },
  });

  return (
    <>
      <div className="row between">
        <h1>応募管理</h1>
        <button className="btn secondary small" disabled={!data?.length} onClick={() => downloadCsv(data ?? [])}>
          CSV ダウンロード
        </button>
      </div>

      <div className="tabs">
        {(['all', ...statuses] as const).map((s) => (
          <button key={s} className={filter === s ? 'active' : ''} onClick={() => setFilter(s)}>
            {s === 'all' ? 'すべて' : statusLabel[s]}
          </button>
        ))}
      </div>

      {update.error && <ErrorBox error={update.error} />}
      {isLoading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="card table-wrap">
          {data!.length === 0 && <p className="muted center">該当する応募はありません</p>}
          {data!.length > 0 && (
            <table className="table">
              <thead>
                <tr><th>応募日時</th><th>賞品</th><th>氏名</th><th>送付先</th><th>連絡先</th><th>状態</th></tr>
              </thead>
              <tbody>
                {data!.map((a) => (
                  <tr key={a.id}>
                    <td>{formatDateTime(a.applied_at)}</td>
                    <td>
                      {a.reward_name}
                      <div className="muted">{a.entries?.entry_number}口目 · {a.stamps_required}個</div>
                    </td>
                    <td>
                      {a.profiles?.last_name} {a.profiles?.first_name}
                      <div className="muted">{a.profiles?.last_name_kana} {a.profiles?.first_name_kana}</div>
                    </td>
                    <td>〒{a.profiles?.postal_code}<br />{a.profiles?.address}</td>
                    <td>{a.profiles?.phone}<div className="muted">{a.profiles?.email}</div></td>
                    <td>
                      <select className="input" value={a.status} disabled={update.isPending}
                        onChange={(e) => update.mutate({ id: a.id, status: e.target.value as ApplicationStatus })}>
                        {statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

function downloadCsv(rows: ApplicationWithUser[]) {
  const header = ['応募日時', '賞品', '必要スタンプ', '口数', '状態', '姓', '名', 'セイ', 'メイ', '郵便番号', '住所', '電話番号', 'メール'];
  const lines = rows.map((a) => [
    formatDateTime(a.applied_at), a.reward_name, a.stamps_required, a.entries?.entry_number ?? '', statusLabel[a.status],
    a.profiles?.last_name, a.profiles?.first_name, a.profiles?.last_name_kana, a.profiles?.first_name_kana,
    a.profiles?.postal_code, a.profiles?.address, a.profiles?.phone, a.profiles?.email,
  ]);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [header, ...lines].map((r) => r.map(esc).join(',')).join('\r\n');
  // BOM 付きにして Excel で文字化けしないようにする
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `applications_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

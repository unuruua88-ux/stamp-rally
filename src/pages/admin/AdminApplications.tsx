import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Gift, Search } from 'lucide-react';
import { fetchApplications, updateApplicationStatus, type ApplicationWithUser } from '@/api/admin';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton, useToast } from '@/components/ui';
import { formatDateTime, statusLabel } from '@/lib/format';
import { errorMessage } from '@/lib/supabase';
import type { ApplicationStatus } from '@/lib/types';
import { AdminHeader } from './AdminLayout';

const statuses: ApplicationStatus[] = ['applied', 'approved', 'shipped', 'rejected', 'cancelled'];
const tone: Record<ApplicationStatus, string> = { applied: 'brand', approved: 'blue', shipped: 'green', rejected: 'red', cancelled: '' };

export function AdminApplications() {
  const [filter, setFilter] = useState<ApplicationStatus | 'all'>('applied');
  const [q, setQ] = useState('');
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin_applications', filter],
    queryFn: () => fetchApplications(filter),
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => updateApplicationStatus(id, status),
    onSuccess: (_d, v) => {
      toast.success(`状態を「${statusLabel[v.status]}」に変更しました`);
      qc.invalidateQueries({ queryKey: ['admin_applications'] });
      qc.invalidateQueries({ queryKey: ['admin_stats'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const rows = (data ?? []).filter((a) => !q || [a.reward_name, a.profiles?.last_name, a.profiles?.first_name, a.profiles?.email, a.profiles?.phone]
    .some((v) => v?.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <AdminHeader title="応募管理" sub="賞品への応募を確認し、発送状況を管理します">
        <button className="btn secondary sm" disabled={!rows.length} onClick={() => downloadCsv(rows)}><Download />CSV</button>
      </AdminHeader>

      <div className="toolbar">
        <div className="input-icon"><Search /><input className="input" placeholder="氏名・メール・賞品で検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="chips">
          {(['all', ...statuses] as const).map((s) => (
            <button key={s} className={`chip${filter === s ? ' active' : ''}`} onClick={() => setFilter(s)}>
              {s === 'all' ? 'すべて' : statusLabel[s]}
            </button>
          ))}
        </div>
      </div>

      {error ? <ErrorBox error={error} /> : (
        <div className="card pad-0">
          {isLoading ? <div style={{ padding: 18 }} className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={52} />)}</div>
            : rows.length === 0 ? <EmptyState icon={Gift} title="該当する応募はありません" />
            : (
              <div className="table-wrap">
                <table className="table stackable">
                  <thead>
                    <tr><th>応募日時</th><th>賞品</th><th>氏名</th><th>送付先</th><th>連絡先</th><th>状態</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((a) => (
                      <tr key={a.id}>
                        <td data-label="応募日時" className="muted">{formatDateTime(a.applied_at)}</td>
                        <td data-label="賞品">
                          <div><strong>{a.reward_name}</strong>
                            <div className="muted small">{a.entries?.entry_number}口目 · {a.stamps_required}個</div></div>
                        </td>
                        <td data-label="氏名">
                          <div>{a.profiles?.last_name} {a.profiles?.first_name}
                            <div className="muted small">{a.profiles?.last_name_kana} {a.profiles?.first_name_kana}</div></div>
                        </td>
                        <td data-label="送付先"><div className="small">〒{a.profiles?.postal_code}<br />{a.profiles?.address}</div></td>
                        <td data-label="連絡先"><div className="small">{a.profiles?.phone}<div className="muted">{a.profiles?.email}</div></div></td>
                        <td data-label="状態">
                          <div className="row">
                            <span className={`badge ${tone[a.status]} hide-mobile`}>{statusLabel[a.status]}</span>
                            <select className="input" style={{ minHeight: 36, width: 'auto', fontSize: 14, padding: '4px 10px' }}
                              value={a.status} disabled={update.isPending} aria-label="状態を変更"
                              onChange={(e) => update.mutate({ id: a.id, status: e.target.value as ApplicationStatus })}>
                              {statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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

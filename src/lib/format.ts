import type { ApplicationStatus } from './types';

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export const statusLabel: Record<ApplicationStatus, string> = {
  applied: '応募受付',
  approved: '当選・承認',
  shipped: '発送済み',
  rejected: '対象外',
  cancelled: 'キャンセル',
};

/** QR に埋め込む URL。スマホの標準カメラで読むとアプリの /scan が開く */
export function stampQrUrl(shopId: string, code: string): string {
  return `${window.location.origin}/scan?c=${encodeURIComponent(`STAMPCODE:${shopId}:${code}`)}`;
}

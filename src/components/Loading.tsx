import { XCircle } from 'lucide-react';

export function Loading() {
  return <div className="spinner" role="status" aria-label="読み込み中" />;
}

export function ErrorBox({ error }: { error: unknown }) {
  const msg = error && typeof error === 'object' && 'message' in error
    ? String((error as { message: unknown }).message)
    : 'エラーが発生しました';
  return <div className="alert error"><XCircle /><span>{msg}</span></div>;
}

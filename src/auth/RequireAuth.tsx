import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { Loading } from '@/components/Loading';

/** ログイン必須のルート。admin=true なら管理者のみ */
export function RequireAuth({ admin = false }: { admin?: boolean }) {
  const { session, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;

  if (!session) {
    // ログイン後に元のページ（例: QR から開いた /scan?c=...）へ戻る
    const next = location.pathname + location.search;
    return <Navigate to={`${admin ? '/admin/login' : '/login'}?next=${encodeURIComponent(next)}`} replace />;
  }

  if (admin && !isAdmin) return <Navigate to="/admin/login?denied=1" replace />;

  return <Outlet />;
}

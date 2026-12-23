import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/auth/RequireAuth';
import { AppLayout } from '@/components/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ForgotPasswordPage, UpdatePasswordPage } from '@/pages/PasswordPages';
import { HomePage } from '@/pages/HomePage';
import { ScanPage } from '@/pages/ScanPage';
import { ShopDetailPage } from '@/pages/ShopPages';
import { PageSkeleton } from '@/components/ui';
import { StampsPage } from '@/pages/StampsPage';
import { NoticeDetailPage, NoticesPage } from '@/pages/NoticePages';
import { ProfilePage } from '@/pages/ProfilePage';
import { AdminLayout, AdminLoginPage } from '@/pages/admin/AdminLayout';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { AdminApplications } from '@/pages/admin/AdminApplications';
import { AdminShopForm, AdminShops } from '@/pages/admin/AdminShops';
import { AdminShopQr } from '@/pages/admin/AdminShopQr';
import { PrivacyPage, TermsPage } from '@/pages/LegalPages';
import { AdminShopImport } from '@/pages/admin/AdminShopImport';
import { AdminRally } from '@/pages/admin/AdminRally';
import { AdminNoticeForm, AdminNotices } from '@/pages/admin/AdminNotices';
import { AdminUsers } from '@/pages/admin/AdminUsers';

// 地図ライブラリは地図ページを開いたときだけ読み込む
const ShopMapPage = lazy(() => import('@/pages/ShopMapPage').then((m) => ({ default: m.ShopMapPage })));

export function App() {
  return (
    <Routes>
      {/* ログイン不要 */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/update-password" element={<UpdatePasswordPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />

      {/* 一般ユーザー（ログイン必須） */}
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="scan" element={<ScanPage />} />
          <Route path="shops" element={<Suspense fallback={<PageSkeleton />}><ShopMapPage /></Suspense>} />
          <Route path="stamps" element={<StampsPage />} />
          <Route path="shops/:id" element={<ShopDetailPage />} />
          <Route path="notices" element={<NoticesPage />} />
          <Route path="notices/:id" element={<NoticeDetailPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* 管理者 */}
      <Route path="/admin" element={<RequireAuth admin />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="applications" element={<AdminApplications />} />
          <Route path="shops" element={<AdminShops />} />
          <Route path="shops/new" element={<AdminShopForm />} />
          <Route path="shops/qr" element={<AdminShopQr />} />
          <Route path="shops/import" element={<AdminShopImport />} />
          <Route path="shops/:id" element={<AdminShopForm />} />
          <Route path="rally" element={<AdminRally />} />
          <Route path="notices" element={<AdminNotices />} />
          <Route path="notices/new" element={<AdminNoticeForm />} />
          <Route path="notices/:id" element={<AdminNoticeForm />} />
          <Route path="users" element={<AdminUsers />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

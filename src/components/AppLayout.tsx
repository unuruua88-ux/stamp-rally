import { NavLink, Outlet } from 'react-router-dom';
import { useRallyConfig } from '@/hooks';

/** 一般ユーザー画面の共通レイアウト（ヘッダー + 下部ナビ） */
export function AppLayout() {
  const { data: config } = useRallyConfig();

  return (
    <div className="app">
      <header className="app-header">
        <img src={config?.logo_url || '/logo.png'} alt="" />
        <div className="title">{config?.title ?? 'スタンプラリー'}</div>
        <NavLink to="/notices" aria-label="お知らせ" style={{ fontSize: '1.3rem' }}>🔔</NavLink>
      </header>

      <Outlet />

      <nav className="bottom-nav">
        <NavLink to="/" end><span className="icon">🏠</span>ホーム</NavLink>
        <NavLink to="/scan" className="scan"><span className="icon">📷</span>QR読取</NavLink>
        <NavLink to="/shops"><span className="icon">🏪</span>店舗</NavLink>
        <NavLink to="/profile"><span className="icon">👤</span>マイページ</NavLink>
      </nav>
    </div>
  );
}

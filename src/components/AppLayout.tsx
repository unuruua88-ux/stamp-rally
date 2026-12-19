import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Bell, Home, QrCode, Store, UserRound } from 'lucide-react';
import { useNotices, useRallyConfig } from '@/hooks';

const NOTICE_SEEN_KEY = 'notices_seen_at';

/** 一般ユーザー画面の共通レイアウト：スマホは下部タブ、PC は上部ナビ */
export function AppLayout() {
  const { data: config } = useRallyConfig();
  const { data: notices } = useNotices();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ページ遷移時は先頭へ
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  // 未読のお知らせがあればベルに印（お知らせを開いたら既読）
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(NOTICE_SEEN_KEY) ?? 0));
  useEffect(() => {
    if (location.pathname.startsWith('/notices')) {
      const now = Date.now();
      localStorage.setItem(NOTICE_SEEN_KEY, String(now));
      setSeenAt(now);
    }
  }, [location.pathname]);
  const hasUnread = !location.pathname.startsWith('/notices')
    && (notices ?? []).some((n) => n.is_published && new Date(n.publish_at).getTime() > seenAt && new Date(n.publish_at).getTime() <= Date.now());

  return (
    <div className="app">
      <header className={`app-header${scrolled ? ' scrolled' : ''}`}>
        <div className="inner">
          <Link to="/" className="brand">
            <img src={config?.logo_url || '/logo.png'} alt="" />
            <span className="name truncate">{config?.title ?? 'スタンプラリー'}</span>
          </Link>

          <nav className="top-nav">
            <NavLink to="/" end><Home />ホーム</NavLink>
            <NavLink to="/shops"><Store />参加店舗</NavLink>
            <NavLink to="/notices"><Bell />お知らせ</NavLink>
            <NavLink to="/profile"><UserRound />マイページ</NavLink>
          </nav>

          <div className="grow" />
          <Link to="/scan" className="btn sm hide-mobile"><QrCode />QRを読み取る</Link>
          <Link to="/notices" className={`icon-btn hide-desktop${hasUnread ? ' notif-dot' : ''}`} aria-label="お知らせ">
            <Bell />
          </Link>
        </div>
      </header>

      <main key={location.pathname} className="fade-in">
        <Outlet />
      </main>

      <nav className="tab-bar" aria-label="メインメニュー">
        <NavLink to="/" end><Home />ホーム</NavLink>
        <NavLink to="/shops"><Store />店舗</NavLink>
        <NavLink to="/scan" className="scan-tab" aria-label="QRを読み取る"><span className="scan-fab"><QrCode /></span></NavLink>
        <NavLink to="/notices" className={hasUnread ? 'notif-dot' : ''}><Bell />お知らせ</NavLink>
        <NavLink to="/profile"><UserRound />マイページ</NavLink>
      </nav>
    </div>
  );
}

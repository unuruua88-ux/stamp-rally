import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, CircleUserRound, Home, MapPinned, Menu, QrCode, Stamp, UserRound, X } from 'lucide-react';
import { useNotices, useRallyConfig } from '@/hooks';

const NOTICE_SEEN_KEY = 'notices_seen_at';

const NAV = [
  { to: '/', label: 'ホーム', icon: Home, end: true },
  { to: '/scan', label: 'QRコードをスキャン', icon: QrCode },
  { to: '/shops', label: '参加店舗マップ', icon: MapPinned },
  { to: '/stamps', label: '取得スタンプ', icon: Stamp },
  { to: '/notices', label: 'お知らせ', icon: Bell },
  { to: '/profile', label: 'マイページ', icon: UserRound },
];

function titleOf(path: string, rallyTitle: string) {
  if (path === '/') return rallyTitle;
  if (path === '/scan') return 'QRコードスキャン';
  if (path === '/shops') return '参加店舗マップ';
  if (path.startsWith('/shops/')) return '店舗詳細';
  if (path.startsWith('/stamps')) return '取得スタンプ';
  if (path.startsWith('/notices')) return 'お知らせ';
  if (path.startsWith('/profile')) return 'マイページ';
  return rallyTitle;
}

/** 一般ユーザー画面の共通レイアウト：赤いヘッダー。ホームはメニュー、その他は戻る */
export function AppLayout() {
  const { data: config } = useRallyConfig();
  const { data: notices } = useNotices();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);
  const isHome = location.pathname === '/';

  // ページ遷移時は先頭へ・メニューを閉じる
  useEffect(() => { window.scrollTo(0, 0); setDrawer(false); }, [location.pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawer]);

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

  const rallyTitle = config?.title ?? 'スタンプラリー';
  const title = titleOf(location.pathname, rallyTitle);

  function goBack() {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/');
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="inner">
          {isHome ? (
            <button type="button" className="hd-btn" aria-label="メニュー" onClick={() => setDrawer(true)}><Menu /></button>
          ) : (
            <button type="button" className="hd-btn" aria-label="戻る" onClick={goBack}><ArrowLeft /></button>
          )}
          <h1 className="hd-title truncate">{title}</h1>

          <nav className="top-nav" aria-label="メインメニュー">
            {NAV.map(({ to, label, end }) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
          </nav>

          <Link to="/notices" className={`hd-btn${hasUnread ? ' notif-dot' : ''}`} aria-label="お知らせ"><Bell /></Link>
          <Link to="/profile" className="hd-btn" aria-label="マイページ"><CircleUserRound /></Link>
        </div>
      </header>

      <div className={`drawer-backdrop${drawer ? ' open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside className={`drawer${drawer ? ' open' : ''}`} aria-hidden={!drawer} aria-label="メニュー">
        <div className="drawer-head">
          <img src={config?.logo_url || '/logo.svg'} alt="" />
          <strong className="truncate">{rallyTitle}</strong>
          <button type="button" className="hd-btn" aria-label="閉じる" onClick={() => setDrawer(false)} tabIndex={drawer ? 0 : -1}><X /></button>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} tabIndex={drawer ? 0 : -1}><Icon />{label}</NavLink>
          ))}
        </nav>
        <div className="drawer-foot">
          <Link to="/terms" tabIndex={drawer ? 0 : -1}>利用規約</Link>
          <Link to="/privacy" tabIndex={drawer ? 0 : -1}>プライバシーポリシー</Link>
        </div>
      </aside>

      <main key={location.pathname} className="fade-in">
        <Outlet />
      </main>
    </div>
  );
}

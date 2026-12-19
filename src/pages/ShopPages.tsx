import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarX, CheckCircle2, Circle, Clock, ExternalLink, Mail, MapPin, Navigation, Phone, Search, Store,
} from 'lucide-react';
import { useMyCards, useShops } from '@/hooks';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton } from '@/components/ui';
import type { Shop } from '@/lib/types';

function mapUrl(shop: Shop): string | null {
  if (shop.google_map_url) return shop.google_map_url;
  if (shop.latitude != null && shop.longitude != null) {
    return `https://www.google.com/maps/search/?api=1&query=${shop.latitude},${shop.longitude}`;
  }
  if (shop.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}`;
  return null;
}

/** 現在のカードで取得済みの店舗 ID */
function useCollectedShopIds(): Set<string> {
  const { data: cards } = useMyCards();
  const current = [...(cards ?? [])].reverse().find((c) => !c.completed_at);
  return new Set((current?.stamps ?? []).map((s) => s.shop_id));
}

function StampBadge({ got }: { got: boolean }) {
  return got
    ? <span className="badge green"><CheckCircle2 />取得済み</span>
    : <span className="badge"><Circle />未取得</span>;
}

type Filter = 'all' | 'todo' | 'done';

export function ShopsPage() {
  const { data: shops, isLoading, error } = useShops();
  const collected = useCollectedShopIds();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  if (error) return <div className="page"><ErrorBox error={error} /></div>;

  const all = shops ?? [];
  const doneCount = all.filter((s) => collected.has(s.id)).length;
  const list = all
    .filter((s) => filter === 'all' || (filter === 'done') === collected.has(s.id))
    .filter((s) => !q || `${s.name} ${s.address ?? ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="page">
      <div className="page-title">
        <h1>参加店舗</h1>
        <p>{all.length}店舗 · {doneCount}店舗でスタンプ取得済み</p>
      </div>

      <div className="toolbar">
        <div className="input-icon">
          <Search />
          <input className="input" placeholder="店名・住所で検索" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips">
          {([['all', 'すべて', all.length], ['todo', '未取得', all.length - doneCount], ['done', '取得済み', doneCount]] as const).map(([k, label, n]) => (
            <button key={k} className={`chip${filter === k ? ' active' : ''}`} onClick={() => setFilter(k)}>
              {label}<span className="count">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="shop-grid">{[0, 1, 2].map((i) => <Skeleton key={i} h={240} r={16} />)}</div>
      ) : list.length === 0 ? (
        <div className="card"><EmptyState icon={Store} title="該当する店舗がありません" /></div>
      ) : (
        <div className="shop-grid">
          {list.map((shop) => (
            <Link key={shop.id} to={`/shops/${shop.id}`} className="shop-card">
              <div className="media">
                {shop.image_url ? <img src={shop.image_url} alt="" loading="lazy" /> : <Store />}
                {shop.stamp_number > 0 && <span className="no">{shop.stamp_number}</span>}
                <StampBadge got={collected.has(shop.id)} />
              </div>
              <div className="body">
                <h3>{shop.name}</h3>
                {shop.address && <div className="meta-line"><MapPin /><span className="truncate">{shop.address}</span></div>}
                {shop.opening_hours && <div className="meta-line"><Clock /><span className="truncate">{shop.opening_hours}</span></div>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function ShopDetailPage() {
  const { id } = useParams();
  const { data: shops, isLoading } = useShops();
  const collected = useCollectedShopIds();

  if (isLoading) return <div className="page"><Skeleton h={300} r={24} /></div>;
  const shop = shops?.find((s) => s.id === id);
  if (!shop) {
    return <div className="page"><div className="card"><EmptyState icon={Store} title="店舗が見つかりません">
      <Link to="/shops" className="btn secondary">店舗一覧へ</Link></EmptyState></div></div>;
  }

  const map = mapUrl(shop);
  const address = [shop.postal_code && `〒${shop.postal_code}`, shop.address].filter(Boolean).join(' ');
  const info = [
    { icon: MapPin, k: '住所', v: address },
    { icon: Clock, k: '営業時間', v: shop.opening_hours },
    { icon: CalendarX, k: '定休日', v: shop.regular_holiday },
    { icon: Phone, k: '電話番号', v: shop.phone, href: shop.phone ? `tel:${shop.phone}` : undefined },
    { icon: Mail, k: 'メール', v: shop.email, href: shop.email ? `mailto:${shop.email}` : undefined },
  ].filter((r) => r.v);

  return (
    <div className="page">
      <Link to="/shops" className="back-link"><ArrowLeft />店舗一覧</Link>
      <div className="detail-hero">
        {shop.image_url ? <img src={shop.image_url} alt="" /> : <Store />}
      </div>

      <div className="detail-grid">
        <div className="card">
          <div className="row between top" style={{ marginBottom: 12 }}>
            <div>
              {shop.stamp_number > 0 && <div className="muted small">No.{shop.stamp_number}</div>}
              <h1>{shop.name}</h1>
            </div>
            <StampBadge got={collected.has(shop.id)} />
          </div>
          {shop.description ? <p className="pre" style={{ color: 'var(--ink-2)' }}>{shop.description}</p>
            : <p className="muted">店舗の紹介文はまだありません。</p>}
        </div>

        <div className="card">
          <ul className="info-list">
            {info.map(({ icon: Icon, k, v, href }) => (
              <li key={k}>
                <span className="ico"><Icon /></span>
                <div className="grow">
                  <div className="k">{k}</div>
                  {href ? <a href={href}>{v}</a> : <div>{v}</div>}
                </div>
              </li>
            ))}
          </ul>
          <div className="stack" style={{ marginTop: 16 }}>
            {map && <a href={map} target="_blank" rel="noreferrer" className="btn block"><Navigation />Google マップで開く</a>}
            {shop.links.filter((l) => l.url).map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="btn secondary block">
                {l.label || l.url}<ExternalLink />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

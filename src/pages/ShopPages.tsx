import { Link, useParams } from 'react-router-dom';
import { useMyCards, useShops } from '@/hooks';
import { ErrorBox, Loading } from '@/components/Loading';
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

export function ShopsPage() {
  const { data: shops, isLoading, error } = useShops();
  const collected = useCollectedShopIds();

  if (isLoading) return <Loading />;
  if (error) return <div className="page"><ErrorBox error={error} /></div>;

  return (
    <div className="page">
      <h1>参加店舗</h1>
      <div className="card">
        {shops!.length === 0 && <p className="muted center">店舗はまだ登録されていません</p>}
        <ul className="list">
          {shops!.map((shop) => (
            <li key={shop.id}>
              <Link to={`/shops/${shop.id}`} className="list-item">
                {shop.image_url ? <img src={shop.image_url} alt="" className="thumb" /> : <div className="thumb" />}
                <div className="grow">
                  <div><strong>{shop.name}</strong></div>
                  {shop.address && <div className="muted">{shop.address}</div>}
                </div>
                {collected.has(shop.id) ? <span className="badge success">取得済み</span> : <span className="badge">未取得</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ShopDetailPage() {
  const { id } = useParams();
  const { data: shops, isLoading } = useShops();
  const collected = useCollectedShopIds();

  if (isLoading) return <Loading />;
  const shop = shops?.find((s) => s.id === id);
  if (!shop) return <div className="page"><div className="alert error">店舗が見つかりません</div></div>;

  const map = mapUrl(shop);
  const rows: [string, string | null][] = [
    ['住所', [shop.postal_code && `〒${shop.postal_code}`, shop.address].filter(Boolean).join(' ') || null],
    ['営業時間', shop.opening_hours],
    ['定休日', shop.regular_holiday],
    ['電話番号', shop.phone],
  ];

  return (
    <div className="page">
      {shop.image_url && <img src={shop.image_url} alt="" style={{ borderRadius: 14, marginBottom: 16, width: '100%' }} />}
      <div className="card">
        <div className="row between">
          <h1 style={{ margin: 0 }}>{shop.name}</h1>
          {collected.has(shop.id) ? <span className="badge success">取得済み</span> : <span className="badge">未取得</span>}
        </div>
        {shop.description && <p style={{ whiteSpace: 'pre-line' }}>{shop.description}</p>}
        <table className="table">
          <tbody>
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <tr key={k}><th>{k}</th><td>{k === '電話番号' ? <a href={`tel:${v}`}>{v}</a> : v}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="stack" style={{ marginTop: 16 }}>
          {map && <a href={map} target="_blank" rel="noreferrer" className="btn block">📍 Google マップで開く</a>}
          {shop.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="btn secondary block">{l.label}</a>
          ))}
        </div>
      </div>
      <Link to="/shops" className="btn link">← 店舗一覧へ</Link>
    </div>
  );
}

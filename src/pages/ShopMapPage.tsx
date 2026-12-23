import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Map as MapIcon, MapPin, RotateCw, Stamp } from 'lucide-react';
import { useShops } from '@/hooks';
import { ErrorBox } from '@/components/Loading';
import { EmptyState, Skeleton } from '@/components/ui';
import { isLocationGranted } from '@/lib/geolocation';
import type { Shop } from '@/lib/types';
import { useCollectedShopIds } from './ShopPages';

const ASAKUSA: L.LatLngTuple = [35.7178, 139.7955];
const PIN_GOT = '#E53935';
const PIN_TODO = '#2B39E0';

const pinIcon = (got: boolean) => L.divIcon({
  className: 'map-pin',
  iconSize: [30, 40],
  iconAnchor: [15, 39],
  popupAnchor: [0, -34],
  html: `<svg viewBox="0 0 30 40" width="30" height="40" aria-hidden="true">
    <path d="M15 1C7.3 1 1 7.1 1 14.7 1 25 15 39 15 39s14-14 14-24.3C29 7.1 22.7 1 15 1z" fill="${got ? PIN_GOT : PIN_TODO}" stroke="#fff" stroke-width="2"/>
    <circle cx="15" cy="14.5" r="5.2" fill="#fff"/></svg>`,
});

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 色分けの決まったカテゴリ。それ以外は灰色 */
const CATEGORY_TONE: Record<string, string> = { 居酒屋: 'orange', バー: 'purple', スナック: 'pink', 焼き鳥: 'orange', カフェ: 'brown' };

type LocState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export function ShopMapPage() {
  const { data: shops, isLoading, error, refetch, isFetching } = useShops();
  const collected = useCollectedShopIds();
  const navigate = useNavigate();

  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const me = useRef<L.CircleMarker | null>(null);
  const watchId = useRef<number | null>(null);

  const [loc, setLoc] = useState<LocState>('unknown');
  const [category, setCategory] = useState<string>('all');

  const active = useMemo(() => (shops ?? []).filter((s) => s.active), [shops]);
  const categories = useMemo(() => {
    const set = new Set(active.map((s) => s.category?.trim()).filter(Boolean) as string[]);
    const list = [...set].filter((c) => c !== 'その他').sort((a, b) => a.localeCompare(b, 'ja'));
    // 「その他」は最後に。カテゴリなしの店舗も「その他」に入れる
    if (set.has('その他') || (list.length && active.some((s) => !s.category?.trim()))) list.push('その他');
    return list;
  }, [active]);
  const catOf = (s: Shop) => s.category?.trim() || 'その他';
  const visible = useMemo(
    () => (category === 'all' ? active : active.filter((s) => catOf(s) === category)),
    [active, category],
  );

  // 地図の作成（一度だけ）
  useEffect(() => {
    if (!mapEl.current || map.current) return;
    const m = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView(ASAKUSA, 16);
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer">地理院タイル</a>',
    }).addTo(m);
    L.control.zoom({ position: 'topleft' }).addTo(m);
    m.attributionControl.setPrefix(false);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      markers.current.clear();
      me.current = null;
    };
  }, [isLoading]);

  // ピン（取得済み = 赤、未取得 = 青）
  const collectedKey = [...collected].sort().join(',');
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
    const pts: L.LatLngTuple[] = [];
    for (const s of visible) {
      if (s.latitude == null || s.longitude == null) continue;
      const got = collected.has(s.id);
      const mk = L.marker([s.latitude, s.longitude], { icon: pinIcon(got), title: s.name, zIndexOffset: got ? 0 : 100 })
        .bindPopup(
          `<div class="map-popup"><strong>${escapeHtml(s.name)}</strong>
            <span class="state ${got ? 'got' : ''}">${got ? '取得済み' : '未取得'}</span>
            <button type="button" data-shop="${s.id}">詳細を見る</button></div>`,
          { closeButton: false, minWidth: 150 },
        )
        .addTo(m);
      markers.current.set(s.id, mk);
      pts.push([s.latitude, s.longitude]);
    }
    if (pts.length && !me.current) m.fitBounds(pts, { padding: [36, 36], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, collectedKey, isLoading]);

  // ポップアップの「詳細を見る」
  useEffect(() => {
    const el = mapEl.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-shop]')?.dataset.shop;
      if (id) navigate(`/shops/${id}`);
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [navigate, isLoading]);

  // 現在地（許可済みなら自動で表示。位置は保存しない）
  function startWatch() {
    if (!('geolocation' in navigator)) { setLoc('unsupported'); return; }
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    let first = true;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLoc('granted');
        const ll: L.LatLngTuple = [pos.coords.latitude, pos.coords.longitude];
        const m = map.current;
        if (!m) return;
        if (!me.current) {
          me.current = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(m);
        } else me.current.setLatLng(ll);
        if (first) { first = false; m.setView(ll, Math.max(m.getZoom(), 16)); }
      },
      (err) => setLoc(err.code === err.PERMISSION_DENIED ? 'denied' : 'unknown'),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  }

  useEffect(() => {
    let alive = true;
    isLocationGranted().then((ok) => { if (alive && ok) startWatch(); });
    return () => {
      alive = false;
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  function fitAll() {
    const m = map.current;
    if (!m) return;
    const pts = visible.filter((s) => s.latitude != null && s.longitude != null).map((s) => [s.latitude!, s.longitude!] as L.LatLngTuple);
    if (pts.length) m.fitBounds(pts, { padding: [36, 36], maxZoom: 17 });
    else m.setView(ASAKUSA, 16);
  }

  function refresh() {
    refetch();
    if (loc === 'granted') startWatch();
  }

  function focusShop(s: Shop) {
    const mk = markers.current.get(s.id);
    if (!mk || !map.current) { navigate(`/shops/${s.id}`); return; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    map.current.flyTo(mk.getLatLng(), 18, { duration: 0.6 });
    mk.openPopup();
  }

  if (error) return <ErrorBox error={error} />;

  const gotCount = active.filter((s) => collected.has(s.id)).length;

  return (
    <div className="page map-page">
      {loc !== 'granted' && (
        <div className="loc-banner">
          <MapPin />
          <span>{loc === 'denied' ? '位置情報がオフになっています。端末とブラウザの設定で許可してください' : '位置情報の許可が必要です'}</span>
          {loc !== 'denied' && loc !== 'unsupported' && <button type="button" onClick={startWatch}>許可する</button>}
        </div>
      )}

      <div className="map-wrap">
        {isLoading ? <Skeleton h="100%" /> : <div ref={mapEl} className="map" />}
        <div className="map-legend">
          <span><i style={{ background: PIN_TODO }} />未取得</span>
          <span><i style={{ background: PIN_GOT }} />取得済み</span>
        </div>
        <div className="map-fabs">
          <button type="button" className="fab yellow" onClick={refresh} aria-label="更新">
            <RotateCw className={isFetching ? 'spin' : ''} />
          </button>
          <button type="button" className="fab red" onClick={fitAll} aria-label="全店舗を表示">
            <MapIcon />
          </button>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="chips" role="tablist" aria-label="カテゴリ">
          {['all', ...categories].map((c) => (
            <button key={c} type="button" role="tab" aria-selected={category === c}
              className={`chip${category === c ? ' active' : ''}`} onClick={() => setCategory(c)}>
              {c === 'all' ? 'すべて' : c}
            </button>
          ))}
        </div>
      )}

      <div className="map-count">参加店舗 {active.length} 店 ・ 取得 {gotCount} 店</div>

      {isLoading ? (
        <div className="shop-rows">{[0, 1, 2].map((i) => <Skeleton key={i} h={72} />)}</div>
      ) : visible.length === 0 ? (
        <EmptyState icon={MapPin} title="店舗がありません" />
      ) : (
        <ul className="shop-rows">
          {visible.map((s) => {
            const got = collected.has(s.id);
            const cat = s.category?.trim();
            return (
              <li key={s.id}>
                <button type="button" className="shop-row" onClick={() => focusShop(s)}>
                  <span className={`shop-ic${got ? ' got' : ''}`}><Stamp /></span>
                  <span className="body">
                    <strong className="truncate">{s.name}</strong>
                    {s.address && <small className="truncate">{s.address}</small>}
                  </span>
                  {cat && <span className={`cat-badge ${CATEGORY_TONE[cat] ?? 'gray'}`}>{cat}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

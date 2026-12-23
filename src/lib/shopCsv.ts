// 店舗の CSV 一括登録：列の定義と、1行ずつの検証
import type { ShopInput } from '@/api/shops';
import type { Shop } from '@/lib/types';
import { parseLatLng } from '@/lib/geolocation';

type Field = Exclude<keyof ShopInput, 'image_url' | 'stamp_image_url' | 'links'>;

/** CSV の列（見出しはこの名前で書く。順番は自由、無い列はそのまま） */
export const SHOP_COLUMNS: { header: string; field: Field | 'location'; example: string }[] = [
  { header: '店舗名', field: 'name', example: '雷門カフェ' },
  { header: 'スタンプ番号', field: 'stamp_number', example: '1' },
  { header: 'カテゴリ', field: 'category', example: '居酒屋' },
  { header: '紹介文', field: 'description', example: '浅草寺すぐそばの喫茶店です' },
  { header: '郵便番号', field: 'postal_code', example: '111-0032' },
  { header: '住所', field: 'address', example: '東京都台東区浅草1-2-3' },
  { header: '電話番号', field: 'phone', example: '03-1234-5678' },
  { header: 'メールアドレス', field: 'email', example: '' },
  { header: '営業時間', field: 'opening_hours', example: '10:00〜20:00' },
  { header: '定休日', field: 'regular_holiday', example: '水曜日' },
  { header: 'GoogleマップURL', field: 'google_map_url', example: '' },
  { header: '位置（緯度・経度）', field: 'location', example: '35.7111, 139.7964' },
  { header: 'スタンプメッセージ', field: 'stamp_message', example: '' },
  { header: '公開', field: 'active', example: '公開' },
];

export type ShopRow = {
  line: number; // CSV の行番号（見出し = 1）
  name: string;
  action: 'create' | 'update' | 'error';
  errors: string[];
  existingId?: string;
  /** 送る値。空欄の列は含めない（更新時は今の値のまま） */
  values: Partial<ShopInput>;
};

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

const TRUE_WORDS = ['公開', '1', 'true', 'yes', 'はい', '○', '◯'];
const FALSE_WORDS = ['非公開', '0', 'false', 'no', 'いいえ', '×'];

export function analyzeShopCsv(table: string[][], existing: Shop[]): { rows: ShopRow[]; missingName: boolean; unknownHeaders: string[] } {
  const [header = [], ...body] = table;
  const colOf = new Map(SHOP_COLUMNS.map((c) => [norm(c.header), c]));
  // 別名：「位置」「緯度経度」でも良い。緯度・経度を別の列にしても良い
  for (const alias of ['位置', '緯度経度', '緯度', '経度']) colOf.set(norm(alias), { header: alias, field: 'location', example: '' });
  const cols = header.map((h) => colOf.get(norm(h)) ?? null);
  const unknownHeaders = header.filter((h, i) => h.trim() && !cols[i]);
  const missingName = !cols.some((c) => c?.field === 'name');

  const byName = new Map(existing.map((s) => [norm(s.name), s]));
  const seen = new Map<string, number>();
  let nextNo = Math.max(0, ...existing.map((s) => s.stamp_number));

  const rows = body.map((cells, idx): ShopRow => {
    const line = idx + 2;
    const errors: string[] = [];
    const values: Partial<ShopInput> = {};
    let lat = '';
    let lng = '';
    let location = '';

    cols.forEach((col, i) => {
      const raw = (cells[i] ?? '').trim();
      if (!col || raw === '') return;
      const h = header[i].normalize('NFKC').trim();
      switch (col.field) {
        case 'location':
          if (h === '緯度') lat = raw; else if (h === '経度') lng = raw; else location = raw;
          break;
        case 'stamp_number': {
          const n = Number(raw.normalize('NFKC'));
          if (Number.isInteger(n) && n >= 0) values.stamp_number = n; else errors.push('スタンプ番号は0以上の整数にしてください');
          break;
        }
        case 'active': {
          const v = raw.normalize('NFKC').toLowerCase();
          if (TRUE_WORDS.includes(v)) values.active = true;
          else if (FALSE_WORDS.includes(v)) values.active = false;
          else errors.push('「公開」は「公開」か「非公開」にしてください');
          break;
        }
        case 'email':
          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) values.email = raw; else errors.push('メールアドレスの形式が正しくありません');
          break;
        case 'google_map_url':
          if (/^https?:\/\//.test(raw)) values.google_map_url = raw; else errors.push('GoogleマップURLは https:// で始めてください');
          break;
        default:
          (values as Record<string, unknown>)[col.field] = raw;
      }
    });

    if (lat || lng) location = `${lat}, ${lng}`;
    if (location) {
      const p = parseLatLng(location);
      if (p) { values.latitude = p.latitude; values.longitude = p.longitude; }
      else errors.push('位置は「35.7111, 139.7964」の形式で入力してください');
    }

    const name = values.name ?? '';
    if (!name) errors.push('店舗名がありません');
    const key = norm(name);
    if (name && seen.has(key)) errors.push(`店舗名が${seen.get(key)}行目と重複しています`);
    if (name) seen.set(key, line);

    const found = name ? byName.get(key) : undefined;
    if (!errors.length && !found && values.stamp_number === undefined) values.stamp_number = ++nextNo;

    return {
      line, name, errors, values,
      action: errors.length ? 'error' : found ? 'update' : 'create',
      existingId: found?.id,
    };
  });

  return { rows, missingName, unknownHeaders };
}

/** ひな形（見出し＋記入例1行） */
export function shopCsvTemplate(): string[][] {
  return [SHOP_COLUMNS.map((c) => c.header), SHOP_COLUMNS.map((c) => c.example)];
}

/** 今の店舗を同じ形式で書き出す（修正して読み込み直せる） */
export function shopsToCsv(shops: Shop[]): unknown[][] {
  return [
    SHOP_COLUMNS.map((c) => c.header),
    ...shops.map((s) => SHOP_COLUMNS.map((c) => {
      if (c.field === 'location') return s.latitude != null && s.longitude != null ? `${s.latitude}, ${s.longitude}` : '';
      if (c.field === 'active') return s.active ? '公開' : '非公開';
      return s[c.field] ?? '';
    })),
  ];
}

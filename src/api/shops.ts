import { supabase, unwrap } from '@/lib/supabase';
import type { Shop } from '@/lib/types';

export async function fetchShops(): Promise<Shop[]> {
  return unwrap(await supabase.from('shops').select('*').order('stamp_number').order('name'));
}

export async function fetchShop(id: string): Promise<Shop> {
  return unwrap(await supabase.from('shops').select('*').eq('id', id).single());
}

export type ShopInput = Omit<Shop, 'id'>;

/** カテゴリ未入力のときは列ごと送らない（空欄は null に） */
function clean<T extends Partial<ShopInput>>(input: T): T {
  const out = { ...input };
  if (out.category === undefined) delete out.category;
  else if (!out.category?.trim()) out.category = null;
  else out.category = out.category.trim();
  return out;
}

export async function createShop(input: ShopInput): Promise<Shop> {
  return unwrap(await supabase.from('shops').insert(clean(input)).select().single());
}

export async function updateShop(id: string, input: Partial<ShopInput>): Promise<Shop> {
  return unwrap(await supabase.from('shops').update(clean(input)).eq('id', id).select().single());
}

export async function deleteShop(id: string) {
  unwrap(await supabase.from('shops').delete().eq('id', id));
}

/** 管理者のみ：QR に埋め込む検証コード（shop_id → code） */
export async function fetchAllShopCodes(): Promise<Record<string, string>> {
  const rows = unwrap(await supabase.from('shop_secrets').select('shop_id, verification_code'));
  return Object.fromEntries(rows.map((r) => [r.shop_id, r.verification_code]));
}

/** 管理者のみ：コードを作り直す（印刷済みの古い QR は使えなくなる） */
export async function rotateShopCode(shopId: string): Promise<string> {
  return unwrap(await supabase.rpc('rotate_shop_code', { p_shop_id: shopId })) as string;
}

/** CSV 一括登録。新規はまとめて追加、既存（同じ店舗名）は書かれた列だけ更新する */
export async function importShops(
  creates: Partial<ShopInput>[],
  updates: { id: string; values: Partial<ShopInput> }[],
  onProgress: (done: number) => void,
) {
  let done = 0;
  for (let i = 0; i < creates.length; i += 100) {
    const chunk = creates.slice(i, i + 100);
    // 書かれていない列は DB の既定値にする（公開 = true など）
    unwrap(await supabase.from('shops').insert(chunk, { defaultToNull: false }));
    onProgress((done += chunk.length));
  }
  for (let i = 0; i < updates.length; i += 8) {
    const chunk = updates.slice(i, i + 8);
    await Promise.all(chunk.map(async (u) => unwrap(await supabase.from('shops').update(u.values).eq('id', u.id))));
    onProgress((done += chunk.length));
  }
}

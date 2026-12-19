import { supabase, unwrap } from '@/lib/supabase';
import type { Shop } from '@/lib/types';

export async function fetchShops(): Promise<Shop[]> {
  return unwrap(await supabase.from('shops').select('*').order('stamp_number').order('name'));
}

export async function fetchShop(id: string): Promise<Shop> {
  return unwrap(await supabase.from('shops').select('*').eq('id', id).single());
}

export type ShopInput = Omit<Shop, 'id'>;

export async function createShop(input: ShopInput): Promise<Shop> {
  return unwrap(await supabase.from('shops').insert(input).select().single());
}

export async function updateShop(id: string, input: Partial<ShopInput>): Promise<Shop> {
  return unwrap(await supabase.from('shops').update(input).eq('id', id).select().single());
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

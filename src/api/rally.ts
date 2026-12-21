import { supabase, unwrap } from '@/lib/supabase';
import type { DeviceLocation } from '@/lib/geolocation';
import type {
  ApplyRewardResult, CollectStampResult, Entry, RallyConfig, RewardApplication, RewardLevel, Stamp,
} from '@/lib/types';

export async function fetchRallyConfig(): Promise<RallyConfig> {
  return unwrap(await supabase.from('rally_config').select('*').eq('id', 1).single());
}

export async function fetchRewardLevels(): Promise<RewardLevel[]> {
  return unwrap(
    await supabase.from('reward_levels').select('*').eq('active', true)
      .order('stamps_required').order('sort_order'),
  );
}

export interface MyCard extends Entry {
  stamps: Stamp[];
}

/** 自分のカード（応募口）とスタンプ。entry_number 昇順
 *  ※ 管理者は RLS で全員分が読めるので必ず user_id で絞る */
export async function fetchMyCards(userId: string): Promise<MyCard[]> {
  return unwrap(
    await supabase.from('entries')
      .select('*, stamps(id, entry_id, shop_id, collected_at)')
      .eq('user_id', userId)
      .order('entry_number'),
  ) as MyCard[];
}

export async function fetchMyApplications(userId: string): Promise<RewardApplication[]> {
  return unwrap(
    await supabase.from('reward_applications').select('*')
      .eq('user_id', userId)
      .order('applied_at', { ascending: false }),
  );
}

/** QR の中身（または URL）を送ってスタンプを押す。検証はすべて DB 側 */
export async function collectStamp(code: string, location?: DeviceLocation): Promise<CollectStampResult> {
  return unwrap(await supabase.rpc('collect_stamp', {
    p_code: code,
    ...(location && { p_lat: location.latitude, p_lng: location.longitude, p_accuracy: location.accuracy }),
  })) as CollectStampResult;
}

export async function applyReward(entryId: string, rewardLevelId: string): Promise<ApplyRewardResult> {
  return unwrap(
    await supabase.rpc('apply_reward', { p_entry_id: entryId, p_reward_level_id: rewardLevelId }),
  ) as ApplyRewardResult;
}

import { supabase, unwrap } from '@/lib/supabase';
import type {
  AdminStats, ApplicationStatus, Profile, RallyConfig, RewardApplication, RewardLevel,
} from '@/lib/types';

export async function fetchAdminStats(): Promise<AdminStats> {
  return unwrap(await supabase.rpc('admin_stats')) as AdminStats;
}

// ---- ラリー設定 ----
export type RallyConfigInput = Omit<RallyConfig, 'id'>;

export async function updateRallyConfig(input: RallyConfigInput): Promise<RallyConfig> {
  return unwrap(await supabase.from('rally_config').update(input).eq('id', 1).select().single());
}

// ---- 賞品 ----
export async function fetchAllRewardLevels(): Promise<RewardLevel[]> {
  return unwrap(await supabase.from('reward_levels').select('*').order('stamps_required').order('sort_order'));
}

export type RewardLevelInput = Omit<RewardLevel, 'id'>;

export async function saveRewardLevel(id: string | null, input: RewardLevelInput): Promise<RewardLevel> {
  const q = id
    ? supabase.from('reward_levels').update(input).eq('id', id)
    : supabase.from('reward_levels').insert(input);
  return unwrap(await q.select().single());
}

export async function deleteRewardLevel(id: string) {
  unwrap(await supabase.from('reward_levels').delete().eq('id', id));
}

// ---- 応募 ----
export type ApplicationWithUser = RewardApplication & {
  profiles: Pick<
    Profile,
    'email' | 'last_name' | 'first_name' | 'last_name_kana' | 'first_name_kana' | 'phone' | 'postal_code' | 'address'
  > | null;
  entries: { entry_number: number } | null;
};

export async function fetchApplications(status: ApplicationStatus | 'all'): Promise<ApplicationWithUser[]> {
  let q = supabase
    .from('reward_applications')
    .select('*, profiles(email, last_name, first_name, last_name_kana, first_name_kana, phone, postal_code, address), entries(entry_number)')
    .order('applied_at', { ascending: false });
  if (status !== 'all') q = q.eq('status', status);
  return unwrap(await q) as ApplicationWithUser[];
}

export async function updateApplicationStatus(id: string, status: ApplicationStatus) {
  unwrap(
    await supabase.from('reward_applications')
      .update({ status, status_updated_at: new Date().toISOString() })
      .eq('id', id),
  );
}

// ---- 会員 ----
export async function fetchUsers(): Promise<Profile[]> {
  return unwrap(await supabase.from('profiles').select('*').order('created_at', { ascending: false }));
}

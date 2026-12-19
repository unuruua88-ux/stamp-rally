// 画面間で共有するデータ取得フック（React Query のキーはここで一元管理）
import { useQuery } from '@tanstack/react-query';
import { fetchMyApplications, fetchMyCards, fetchRallyConfig, fetchRewardLevels } from '@/api/rally';
import { fetchShops } from '@/api/shops';
import { fetchNotices } from '@/api/notices';
import { useAuth } from '@/auth/AuthProvider';

export const keys = {
  config: ['rally_config'] as const,
  rewardLevels: ['reward_levels'] as const,
  shops: ['shops'] as const,
  notices: ['notices'] as const,
  myCards: (uid?: string) => ['my_cards', uid] as const,
  myApplications: (uid?: string) => ['my_applications', uid] as const,
};

export const useRallyConfig = () => useQuery({ queryKey: keys.config, queryFn: fetchRallyConfig });
export const useRewardLevels = () => useQuery({ queryKey: keys.rewardLevels, queryFn: fetchRewardLevels });
export const useShops = () => useQuery({ queryKey: keys.shops, queryFn: fetchShops });
export const useNotices = () => useQuery({ queryKey: keys.notices, queryFn: fetchNotices });

export function useMyCards() {
  const uid = useAuth().session?.user.id;
  return useQuery({ queryKey: keys.myCards(uid), queryFn: () => fetchMyCards(uid!), enabled: !!uid });
}

export function useMyApplications() {
  const uid = useAuth().session?.user.id;
  return useQuery({ queryKey: keys.myApplications(uid), queryFn: () => fetchMyApplications(uid!), enabled: !!uid });
}

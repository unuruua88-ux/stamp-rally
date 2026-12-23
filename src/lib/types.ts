// DB の行の型（supabase/migrations の定義と一致させること）

export type Gender = 'male' | 'female' | 'other' | 'no_answer';

export interface Profile {
  id: string;
  email: string | null;
  username: string | null;
  last_name: string | null;
  first_name: string | null;
  last_name_kana: string | null;
  first_name_kana: string | null;
  phone: string | null;
  postal_code: string | null;
  address: string | null;
  birth_year: number | null;
  gender: Gender | null;
  receive_newsletter: boolean;
  role: 'user' | 'admin';
  created_at: string;
}

export interface RallyConfig {
  id: 1;
  title: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  max_entries: number;
  active: boolean;
  cover_image_url: string | null;
  logo_url: string | null;
  stamp_message: string;
  location_check: boolean;
  location_radius_m: number;
}

export interface RewardLevel {
  id: string;
  stamps_required: number;
  name: string;
  description: string | null;
  image_url: string | null;
  allow_duplicate: boolean;
  active: boolean;
  sort_order: number;
}

export interface Shop {
  id: string;
  name: string;
  stamp_number: number;
  description: string | null;
  postal_code: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  opening_hours: string | null;
  regular_holiday: string | null;
  google_map_url: string | null;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  stamp_image_url: string | null;
  links: { label: string; url: string }[];
  stamp_message: string | null;
  /** 業態（居酒屋・バーなど）。地図の絞り込みに使う */
  category?: string | null;
  active: boolean;
}

export interface Entry {
  id: string;
  user_id: string;
  entry_number: number;
  transferred_from_entry: number | null;
  created_at: string;
  completed_at: string | null;
}

export interface Stamp {
  id: string;
  entry_id: string;
  shop_id: string;
  collected_at: string;
}

export type ApplicationStatus = 'applied' | 'approved' | 'shipped' | 'rejected' | 'cancelled';

export interface RewardApplication {
  id: string;
  user_id: string;
  entry_id: string;
  reward_level_id: string | null;
  reward_name: string;
  stamps_required: number;
  status: ApplicationStatus;
  admin_note: string | null;
  applied_at: string;
  status_updated_at: string | null;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: number;
  thumbnail_url: string | null;
  is_published: boolean;
  publish_at: string;
  end_at: string | null;
  created_at: string;
}

// RPC の戻り値
export interface CollectStampResult {
  shop_id: string;
  shop_name: string;
  stamp_image_url: string | null;
  message: string;
  entry_id: string;
  entry_number: number;
  stamp_count: number;
}

export interface ApplyRewardResult {
  application_id: string;
  reward_name: string;
  remaining_stamps: number;
  transferred: number;
  next_entry_number: number | null;
}

export interface AdminStats {
  users: number;
  stamps: number;
  stamps_today: number;
  applications: number;
  applications_pending: number;
  shops: number;
  shop_ranking: { id: string; name: string; stamp_number: number; stamp_count: number }[];
  daily: { day: string; stamp_count: number }[];
}

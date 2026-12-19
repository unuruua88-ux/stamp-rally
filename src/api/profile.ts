import { supabase, unwrap } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

export type ProfileUpdate = Partial<
  Pick<
    Profile,
    | 'username' | 'last_name' | 'first_name' | 'last_name_kana' | 'first_name_kana'
    | 'phone' | 'postal_code' | 'address' | 'birth_year' | 'gender' | 'receive_newsletter'
  >
>;

export async function fetchMyProfile(userId: string): Promise<Profile> {
  return unwrap(await supabase.from('profiles').select('*').eq('id', userId).single());
}

/** 会員登録（メール + パスワードのみ）。profiles 行は DB トリガーが作る */
export async function register(email: string, password: string) {
  const res = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/` },
  });
  if (res.error) throw res.error;
  return res.data;
}

/** 賞品の発送に必要な情報が揃っているか */
export function isShippingInfoComplete(p: Profile | null): boolean {
  return !!(p && p.last_name && p.first_name && p.phone && p.postal_code && p.address);
}

/** Google でログイン / 登録（初回は自動で会員登録される）。終わると next に戻る */
export async function loginWithGoogle(next: string) {
  const res = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${next}` },
  });
  if (res.error) throw res.error;
}

export async function login(email: string, password: string) {
  const res = await supabase.auth.signInWithPassword({ email, password });
  if (res.error) throw res.error;
  return res.data;
}

export async function sendPasswordReset(email: string) {
  const res = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/update-password`,
  });
  if (res.error) throw res.error;
}

export async function updatePassword(password: string) {
  const res = await supabase.auth.updateUser({ password });
  if (res.error) throw res.error;
}

export async function updateMyProfile(userId: string, patch: ProfileUpdate) {
  return unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select().single()) as Profile;
}

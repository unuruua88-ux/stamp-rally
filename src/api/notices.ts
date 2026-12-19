import { supabase, unwrap } from '@/lib/supabase';
import type { Notice } from '@/lib/types';

/** 一般ユーザー向け：RLS により公開中のものだけ返る（管理者は全件） */
export async function fetchNotices(): Promise<Notice[]> {
  return unwrap(
    await supabase.from('notices').select('*')
      .order('priority', { ascending: false })
      .order('publish_at', { ascending: false }),
  );
}

export async function fetchNotice(id: string): Promise<Notice> {
  return unwrap(await supabase.from('notices').select('*').eq('id', id).single());
}

export type NoticeInput = Omit<Notice, 'id' | 'created_at'>;

export async function saveNotice(id: string | null, input: NoticeInput): Promise<Notice> {
  const q = id
    ? supabase.from('notices').update(input).eq('id', id)
    : supabase.from('notices').insert(input);
  return unwrap(await q.select().single());
}

export async function deleteNotice(id: string) {
  unwrap(await supabase.from('notices').delete().eq('id', id));
}

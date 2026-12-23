-- 店舗のカテゴリ（居酒屋・バーなど）。参加店舗マップの絞り込みに使う
alter table public.shops add column if not exists category text;

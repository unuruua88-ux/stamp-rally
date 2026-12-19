-- =====================================================================
-- Stamp Rally – initial schema
-- Apply: Supabase Dashboard > SQL Editor (or `supabase db push`)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles: 1 row per auth user (created by trigger on sign-up)
-- ---------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  email              text,
  username           text,
  last_name          text,
  first_name         text,
  last_name_kana     text,
  first_name_kana    text,
  phone              text,
  postal_code        text,
  address            text,
  birth_year         int check (birth_year between 1900 and 2100),
  gender             text check (gender in ('male', 'female', 'other', 'no_answer')),
  receive_newsletter boolean not null default false,
  role               text not null default 'user' check (role in ('user', 'admin')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Users may not promote themselves. (SQL editor / service role have no auth.uid() and may.)
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'role は変更できません';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- Create profile on sign-up from the metadata passed to supabase.auth.signUp()
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (
    id, email, username, last_name, first_name, last_name_kana, first_name_kana,
    phone, postal_code, address, birth_year, gender, receive_newsletter
  ) values (
    new.id,
    new.email,
    nullif(m ->> 'username', ''),
    nullif(m ->> 'last_name', ''),
    nullif(m ->> 'first_name', ''),
    nullif(m ->> 'last_name_kana', ''),
    nullif(m ->> 'first_name_kana', ''),
    nullif(m ->> 'phone', ''),
    nullif(m ->> 'postal_code', ''),
    nullif(m ->> 'address', ''),
    nullif(m ->> 'birth_year', '')::int,
    nullif(m ->> 'gender', ''),
    coalesce((m ->> 'receive_newsletter')::boolean, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- rally_config: single row (id = 1)
-- ---------------------------------------------------------------------
create table public.rally_config (
  id              int primary key default 1 check (id = 1),
  title           text not null default 'スタンプラリー',
  description     text,
  start_date      date,
  end_date        date,
  max_entries     int not null default 1 check (max_entries >= 1),
  active          boolean not null default true,
  cover_image_url text,
  logo_url        text,
  stamp_message   text not null default 'スタンプを獲得しました！',
  updated_at      timestamptz not null default now()
);

create trigger rally_config_updated_at before update on public.rally_config
  for each row execute function public.set_updated_at();

insert into public.rally_config (id) values (1);

-- ---------------------------------------------------------------------
-- reward_levels: what you can apply for with N stamps
-- ---------------------------------------------------------------------
create table public.reward_levels (
  id              uuid primary key default gen_random_uuid(),
  stamps_required int not null check (stamps_required > 0),
  name            text not null,
  description     text,
  image_url       text,
  allow_duplicate boolean not null default true, -- false: once per user across all entries
  active          boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- shops (public info) + shop_secrets (QR verification code, admin only)
-- ---------------------------------------------------------------------
create table public.shops (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  stamp_number    int not null default 0,
  description     text,
  postal_code     text,
  address         text,
  phone           text,
  email           text,
  opening_hours   text,
  regular_holiday text,
  google_map_url  text,
  latitude        double precision,
  longitude       double precision,
  image_url       text,
  stamp_image_url text,
  links           jsonb not null default '[]'::jsonb, -- [{ "label": "Instagram", "url": "..." }]
  stamp_message   text,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index shops_stamp_number_idx on public.shops (stamp_number);

create trigger shops_updated_at before update on public.shops
  for each row execute function public.set_updated_at();

create table public.shop_secrets (
  shop_id           uuid primary key references public.shops (id) on delete cascade,
  verification_code text not null default replace(gen_random_uuid()::text, '-', ''),
  rotated_at        timestamptz not null default now()
);

create or replace function public.create_shop_secret()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.shop_secrets (shop_id) values (new.id);
  return new;
end;
$$;

create trigger shops_create_secret after insert on public.shops
  for each row execute function public.create_shop_secret();

-- ---------------------------------------------------------------------
-- entries: a user's stamp cards (応募口). Max per user = rally_config.max_entries
-- ---------------------------------------------------------------------
create table public.entries (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.profiles (id) on delete cascade,
  entry_number           int not null check (entry_number >= 1),
  transferred_from_entry int,
  created_at             timestamptz not null default now(),
  completed_at           timestamptz,
  unique (user_id, entry_number)
);

-- ---------------------------------------------------------------------
-- stamps: one per (card, shop)
-- ---------------------------------------------------------------------
create table public.stamps (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  entry_id       uuid not null references public.entries (id) on delete cascade,
  shop_id        uuid not null references public.shops (id) on delete cascade,
  method         text not null default 'qr',
  collected_at   timestamptz not null default now(),
  transferred_at timestamptz,
  unique (entry_id, shop_id)
);

create index stamps_user_idx on public.stamps (user_id);
create index stamps_shop_idx on public.stamps (shop_id);
create index stamps_collected_idx on public.stamps (collected_at);

-- ---------------------------------------------------------------------
-- reward_applications
-- ---------------------------------------------------------------------
create table public.reward_applications (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  entry_id          uuid not null references public.entries (id) on delete cascade,
  reward_level_id   uuid references public.reward_levels (id) on delete set null,
  reward_name       text not null,   -- snapshot at the time of applying
  stamps_required   int not null,    -- snapshot at the time of applying
  status            text not null default 'applied'
                    check (status in ('applied', 'approved', 'shipped', 'rejected', 'cancelled')),
  admin_note        text,
  applied_at        timestamptz not null default now(),
  status_updated_at timestamptz
);

create index reward_applications_user_idx on public.reward_applications (user_id);
create index reward_applications_status_idx on public.reward_applications (status);

-- ---------------------------------------------------------------------
-- notices (お知らせ)
-- ---------------------------------------------------------------------
create table public.notices (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  body          text not null default '',
  category      text not null default 'お知らせ',
  priority      int not null default 0,
  thumbnail_url text,
  is_published  boolean not null default false,
  publish_at    timestamptz not null default now(),
  end_at        timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger notices_updated_at before update on public.notices
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles            enable row level security;
alter table public.rally_config        enable row level security;
alter table public.reward_levels       enable row level security;
alter table public.shops               enable row level security;
alter table public.shop_secrets        enable row level security;
alter table public.entries             enable row level security;
alter table public.stamps              enable row level security;
alter table public.reward_applications enable row level security;
alter table public.notices             enable row level security;

-- profiles
create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- rally_config / reward_levels: public read, admin write
create policy "rally_config: public read" on public.rally_config for select using (true);
create policy "rally_config: admin update" on public.rally_config
  for update using (public.is_admin()) with check (public.is_admin());

create policy "reward_levels: public read" on public.reward_levels
  for select using (active or public.is_admin());
create policy "reward_levels: admin write" on public.reward_levels
  for all using (public.is_admin()) with check (public.is_admin());

-- shops: active ones are public, admin sees/edits all
create policy "shops: public read" on public.shops
  for select using (active or public.is_admin());
create policy "shops: admin write" on public.shops
  for all using (public.is_admin()) with check (public.is_admin());

-- shop_secrets: admin only (never exposed to users → QR codes can't be forged)
create policy "shop_secrets: admin" on public.shop_secrets
  for all using (public.is_admin()) with check (public.is_admin());

-- entries / stamps: users read their own; all writes go through RPCs below
create policy "entries: read own or admin" on public.entries
  for select using (user_id = auth.uid() or public.is_admin());
create policy "entries: admin write" on public.entries
  for all using (public.is_admin()) with check (public.is_admin());

create policy "stamps: read own or admin" on public.stamps
  for select using (user_id = auth.uid() or public.is_admin());
create policy "stamps: admin write" on public.stamps
  for all using (public.is_admin()) with check (public.is_admin());

-- reward_applications
create policy "applications: read own or admin" on public.reward_applications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "applications: admin write" on public.reward_applications
  for all using (public.is_admin()) with check (public.is_admin());

-- notices
create policy "notices: public read published" on public.notices
  for select using (
    public.is_admin()
    or (is_published and publish_at <= now() and (end_at is null or end_at > now()))
  );
create policy "notices: admin write" on public.notices
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- RPC: collect_stamp
--   p_code: "STAMPCODE:<shop_id>:<verification_code>"
--           or a URL containing ?c=<that string>
-- =====================================================================
create or replace function public.collect_stamp(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid     uuid := auth.uid();
  v_raw     text := trim(coalesce(p_code, ''));
  v_parts   text[];
  v_shop_id uuid;
  v_shop    public.shops%rowtype;
  v_cfg     public.rally_config%rowtype;
  v_entry   public.entries%rowtype;
  v_max_no  int;
  v_today   date := (now() at time zone 'Asia/Tokyo')::date;
  v_count   int;
begin
  if v_uid is null then
    raise exception 'ログインが必要です';
  end if;

  -- Accept a URL like https://.../scan?c=STAMPCODE:...
  if v_raw ~ '[?&]c=' then
    v_raw := regexp_replace(v_raw, '^.*[?&]c=([^&#]*).*$', '\1');
    v_raw := replace(replace(v_raw, '%3A', ':'), '%3a', ':');
  end if;

  v_parts := string_to_array(v_raw, ':');
  if coalesce(array_length(v_parts, 1), 0) <> 3 or v_parts[1] <> 'STAMPCODE' then
    raise exception '無効なQRコードです';
  end if;

  begin
    v_shop_id := v_parts[2]::uuid;
  exception when invalid_text_representation then
    raise exception '無効なQRコードです';
  end;

  select * into v_shop from public.shops where id = v_shop_id;
  if not found or not v_shop.active then
    raise exception 'この店舗は現在スタンプを発行していません';
  end if;

  if not exists (
    select 1 from public.shop_secrets
    where shop_id = v_shop_id and verification_code = v_parts[3]
  ) then
    raise exception 'QRコードが無効または期限切れです';
  end if;

  select * into v_cfg from public.rally_config where id = 1;
  if not v_cfg.active then
    raise exception 'スタンプラリーは現在開催されていません';
  end if;
  if v_cfg.start_date is not null and v_today < v_cfg.start_date then
    raise exception 'スタンプラリーはまだ始まっていません';
  end if;
  if v_cfg.end_date is not null and v_today > v_cfg.end_date then
    raise exception 'スタンプラリーは終了しました';
  end if;

  -- serialize per user (double scans, two tabs …)
  perform pg_advisory_xact_lock(hashtext('stamp:' || v_uid::text));

  -- current card = newest card that hasn't been used for a reward yet
  select * into v_entry from public.entries
  where user_id = v_uid and completed_at is null
  order by entry_number desc limit 1;

  if not found then
    select coalesce(max(entry_number), 0) into v_max_no from public.entries where user_id = v_uid;
    if v_max_no >= v_cfg.max_entries then
      raise exception '応募できる口数の上限（%口）に達しています', v_cfg.max_entries;
    end if;
    insert into public.entries (user_id, entry_number)
    values (v_uid, v_max_no + 1)
    returning * into v_entry;
  end if;

  if exists (select 1 from public.stamps where entry_id = v_entry.id and shop_id = v_shop_id) then
    raise exception 'この店舗のスタンプは既に取得済みです';
  end if;

  insert into public.stamps (user_id, entry_id, shop_id, method)
  values (v_uid, v_entry.id, v_shop_id, 'qr');

  select count(*) into v_count from public.stamps where entry_id = v_entry.id;

  return jsonb_build_object(
    'shop_id',         v_shop.id,
    'shop_name',       v_shop.name,
    'stamp_image_url', v_shop.stamp_image_url,
    'message',         coalesce(nullif(v_shop.stamp_message, ''), v_cfg.stamp_message),
    'entry_id',        v_entry.id,
    'entry_number',    v_entry.entry_number,
    'stamp_count',     v_count
  );
end;
$$;

-- =====================================================================
-- RPC: apply_reward
--   Uses up `stamps_required` stamps of the card and closes the card.
--   Leftover stamps move (random pick) to a new card if one is allowed.
-- =====================================================================
create or replace function public.apply_reward(p_entry_id uuid, p_reward_level_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_entry     public.entries%rowtype;
  v_level     public.reward_levels%rowtype;
  v_cfg       public.rally_config%rowtype;
  v_count     int;
  v_remaining int;
  v_moved     int := 0;
  v_next      public.entries%rowtype;
  v_app_id    uuid;
begin
  if v_uid is null then
    raise exception 'ログインが必要です';
  end if;

  perform pg_advisory_xact_lock(hashtext('stamp:' || v_uid::text));

  select * into v_entry from public.entries where id = p_entry_id and user_id = v_uid;
  if not found then
    raise exception 'カードが見つかりません';
  end if;
  if v_entry.completed_at is not null then
    raise exception 'このカードは既に応募済みです';
  end if;

  select * into v_level from public.reward_levels where id = p_reward_level_id and active;
  if not found then
    raise exception 'この賞品は現在応募できません';
  end if;

  select * into v_cfg from public.rally_config where id = 1;
  if not v_cfg.active then
    raise exception 'スタンプラリーは現在開催されていません';
  end if;

  select count(*) into v_count from public.stamps where entry_id = v_entry.id;
  if v_count < v_level.stamps_required then
    raise exception 'スタンプが不足しています（%/%個）', v_count, v_level.stamps_required;
  end if;

  if not v_level.allow_duplicate and exists (
    select 1 from public.reward_applications
    where user_id = v_uid and reward_level_id = v_level.id
      and status not in ('cancelled', 'rejected')
  ) then
    raise exception 'この賞品には一度しか応募できません';
  end if;

  insert into public.reward_applications (user_id, entry_id, reward_level_id, reward_name, stamps_required)
  values (v_uid, v_entry.id, v_level.id, v_level.name, v_level.stamps_required)
  returning id into v_app_id;

  update public.entries set completed_at = now() where id = v_entry.id;

  v_remaining := v_count - v_level.stamps_required;

  if v_remaining > 0 and v_entry.entry_number < v_cfg.max_entries then
    insert into public.entries (user_id, entry_number, transferred_from_entry)
    values (
      v_uid,
      (select max(entry_number) + 1 from public.entries where user_id = v_uid),
      v_entry.entry_number
    )
    returning * into v_next;

    with picked as (
      select id from public.stamps
      where entry_id = v_entry.id
      order by random()
      limit v_remaining
    )
    update public.stamps s
       set entry_id = v_next.id, transferred_at = now()
      from picked
     where s.id = picked.id;

    get diagnostics v_moved = row_count;
  end if;

  return jsonb_build_object(
    'application_id',    v_app_id,
    'reward_name',       v_level.name,
    'remaining_stamps',  v_remaining,
    'transferred',       v_moved,
    'next_entry_number', case when v_moved > 0 then v_next.entry_number end
  );
end;
$$;

-- =====================================================================
-- RPC: rotate_shop_code (admin) – invalidates printed QR codes
-- =====================================================================
create or replace function public.rotate_shop_code(p_shop_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.is_admin() then
    raise exception '権限がありません';
  end if;
  update public.shop_secrets
     set verification_code = v_code, rotated_at = now()
   where shop_id = p_shop_id;
  if not found then
    insert into public.shop_secrets (shop_id, verification_code) values (p_shop_id, v_code);
  end if;
  return v_code;
end;
$$;

-- =====================================================================
-- RPC: admin_stats (admin dashboard numbers)
-- =====================================================================
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception '権限がありません';
  end if;
  return jsonb_build_object(
    'users',                (select count(*) from public.profiles where role = 'user'),
    'stamps',               (select count(*) from public.stamps),
    'stamps_today',         (select count(*) from public.stamps
                              where (collected_at at time zone 'Asia/Tokyo')::date
                                    = (now() at time zone 'Asia/Tokyo')::date),
    'applications',         (select count(*) from public.reward_applications where status <> 'cancelled'),
    'applications_pending', (select count(*) from public.reward_applications where status = 'applied'),
    'shops',                (select count(*) from public.shops where active),
    'shop_ranking', coalesce((
      select jsonb_agg(r order by r.stamp_count desc, r.stamp_number)
      from (
        select s.id, s.name, s.stamp_number, count(st.id) as stamp_count
        from public.shops s
        left join public.stamps st on st.shop_id = s.id
        group by s.id
      ) r
    ), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(d order by d.day)
      from (
        select (collected_at at time zone 'Asia/Tokyo')::date as day, count(*) as stamp_count
        from public.stamps
        where collected_at > now() - interval '30 days'
        group by 1
      ) d
    ), '[]'::jsonb)
  );
end;
$$;

-- RPCs: only signed-in users
revoke execute on function public.collect_stamp(text)          from public, anon;
revoke execute on function public.apply_reward(uuid, uuid)     from public, anon;
revoke execute on function public.rotate_shop_code(uuid)       from public, anon;
revoke execute on function public.admin_stats()                from public, anon;
grant  execute on function public.collect_stamp(text)          to authenticated;
grant  execute on function public.apply_reward(uuid, uuid)     to authenticated;
grant  execute on function public.rotate_shop_code(uuid)       to authenticated;
grant  execute on function public.admin_stats()                to authenticated;

-- =====================================================================
-- Storage: public "images" bucket, admin-only uploads
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do nothing;

create policy "images: public read" on storage.objects
  for select using (bucket_id = 'images');
create policy "images: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'images' and public.is_admin());
create policy "images: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'images' and public.is_admin());
create policy "images: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'images' and public.is_admin());

-- =====================================================================
-- Location check: a stamp is only given near the shop, so a shared photo
-- of a QR code cannot be used from somewhere else.
-- Shops without coordinates are not checked.
-- =====================================================================
alter table public.rally_config
  add column location_check    boolean not null default true,
  add column location_radius_m int     not null default 150 check (location_radius_m between 30 and 5000);

alter table public.shops
  add constraint shops_location_check check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90 and longitude between -180 and 180)
  );

-- Distance in metres (haversine)
create function public.distance_m(
  lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision
)
returns double precision language sql immutable set search_path = public as $$
  select 2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )));
$$;

-- Replace (not overload) collect_stamp, otherwise the old one would bypass the check.
drop function public.collect_stamp(text);

create function public.collect_stamp(
  p_code     text,
  p_lat      double precision default null,
  p_lng      double precision default null,
  p_accuracy double precision default null
)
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
  v_acc     double precision := coalesce(p_accuracy, 0);
  v_dist    double precision;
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

  -- Location check. Runs last so the phone is only asked for its position when
  -- everything else is fine. The position is compared here and never stored.
  -- The client reacts to the hints (LOCATION_*), see src/pages/ScanPage.tsx.
  if v_cfg.location_check and v_shop.latitude is not null then
    if p_lat is null or p_lng is null
       or p_lat not between -90 and 90 or p_lng not between -180 and 180 or v_acc < 0 then
      raise exception using
        message = 'お店にいることを確認するため、位置情報が必要です',
        hint    = 'LOCATION_REQUIRED';
    end if;
    if v_acc > 500 then
      raise exception using
        message = '位置情報の精度が低いため確認できませんでした。「正確な位置情報」をオンにして、もう一度お試しください',
        hint    = 'LOCATION_INACCURATE';
    end if;

    v_dist := public.distance_m(p_lat, p_lng, v_shop.latitude, v_shop.longitude);
    -- GPS is imprecise indoors: allow for the reported error, up to 100 m
    if v_dist > v_cfg.location_radius_m + least(v_acc, 100) then
      raise exception using
        message = format('お店から離れているため、スタンプを取得できません（約%s）。お店の近くでもう一度お試しください',
          case when v_dist < 1000 then round(v_dist)::int || 'm'
               else round((v_dist / 1000)::numeric, 1) || 'km' end),
        hint    = 'LOCATION_TOO_FAR';
    end if;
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

revoke execute on function public.distance_m(double precision, double precision, double precision, double precision)
  from public, anon, authenticated;
revoke execute on function public.collect_stamp(text, double precision, double precision, double precision)
  from public, anon;
grant execute on function public.collect_stamp(text, double precision, double precision, double precision)
  to authenticated;

notify pgrst, 'reload schema';

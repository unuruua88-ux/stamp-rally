-- 登録はメール+パスワードのみ。賞品応募の時点で送付先（氏名・電話・住所）を必須にする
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

  if not exists (
    select 1 from public.profiles
    where id = v_uid
      and coalesce(last_name, '') <> '' and coalesce(first_name, '') <> ''
      and coalesce(phone, '') <> '' and coalesce(postal_code, '') <> ''
      and coalesce(address, '') <> ''
  ) then
    raise exception '賞品の送付先（お名前・電話番号・住所）をマイページで登録してください';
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

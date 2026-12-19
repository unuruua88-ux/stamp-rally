-- テスト用データ（店舗6件・賞品2件・ラリー期間）。本番前に削除すること:
--   delete from public.shops where name like '[テスト]%';
--   delete from public.reward_levels where name like '[テスト]%';
update public.rally_config set
  title = '浅草さんぽスタンプラリー',
  description = '浅草の街を歩いて、参加店舗でスタンプを集めよう！' || chr(10) || 'スタンプを集めると素敵な賞品に応募できます。',
  start_date = current_date - 1,
  end_date = current_date + 60,
  max_entries = 3,
  active = true
where id = 1;

insert into public.shops (name, stamp_number, description, postal_code, address, phone, opening_hours, regular_holiday, active) values
  ('[テスト] 雷門カフェ',     1, '雷門のすぐ近く。抹茶ラテが人気のカフェです。', '111-0032', '東京都台東区浅草1-1-1', '03-0000-0001', '9:00〜18:00', '水曜日', true),
  ('[テスト] 仲見世せんべい', 2, '焼きたてのおせんべいをどうぞ。',             '111-0032', '東京都台東区浅草1-2-3', '03-0000-0002', '10:00〜19:00', '不定休', true),
  ('[テスト] 隅田川ベーカリー', 3, '隅田川を眺めながら焼きたてパンを。',       '111-0033', '東京都台東区花川戸1-4-5', '03-0000-0003', '7:00〜17:00', '月曜日', true),
  ('[テスト] 浅草和雑貨 こもれび', 4, '手ぬぐいや和小物のお店。',            '111-0032', '東京都台東区浅草2-3-4', '03-0000-0004', '11:00〜19:00', '火曜日', true),
  ('[テスト] 伝法院どら焼き', 5, 'ふわふわのどら焼き専門店。',               '111-0032', '東京都台東区浅草1-5-6', '03-0000-0005', '10:00〜18:00', '木曜日', true),
  ('[テスト] ホッピー通り食堂', 6, '昼から飲める下町の食堂。',                '111-0032', '東京都台東区浅草2-5-7', '03-0000-0006', '12:00〜23:00', 'なし', true);

insert into public.reward_levels (name, stamps_required, description, allow_duplicate, sort_order) values
  ('[テスト] オリジナルステッカー', 3, '浅草オリジナルデザインのステッカー', true, 1),
  ('[テスト] 手ぬぐいセット',       6, 'コンプリート賞品（お一人様1回）',    false, 2);

# Stamp Rally（スタンプラリー）

Дэлгүүр тойрч QR код уншуулан тамга цуглуулж, бэлэгт бүртгүүлдэг вэб апп.
React (Vite + TypeScript) + Supabase. UI нь Япон хэл дээр.

## Ажиллуулах

```bash
npm install
cp .env.example .env   # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY-г бөглөнө
npm run dev            # http://localhost:3000
```

> `.env`-д зөвхөн **anon** түлхүүр бичнэ. `service_role` түлхүүрийг frontend-д хэзээ ч бүү оруул.

## Админ болгох

Эхлээд аппаар энгийн хэрэглэгчээр бүртгүүлээд, Supabase SQL Editor дээр:

```sql
update public.profiles set role = 'admin' where email = 'admin@example.com';
```

Админ хуудас: `/admin`

## Бүтэц

```
supabase/migrations/   DB схем, RLS, серверийн логик (RPC)
src/
  lib/        supabase холболт, төрлүүд, туслах функц
  api/        DB-тэй ярих функцууд (хүснэгт бүрээр)
  auth/       нэвтрэлт (AuthProvider, RequireAuth)
  hooks.ts    хуудсуудын хуваалцдаг өгөгдөл (React Query)
  components/ нийтлэг UI
  pages/      хэрэглэгчийн хуудсууд
  pages/admin админы хуудсууд
```

## Хуудсууд

| Хэрэглэгч | |
|---|---|
| `/login`, `/register` | Нэвтрэх / бүртгүүлэх (зөвхөн имэйл + нууц үг) |
| `/` | Тамгын карт, бэлэгт бүртгүүлэх, бүртгэлийн түүх |
| `/scan` | QR уншуулах. `/scan?c=...` гэж нээгдвэл шууд тамга дарна |
| `/shops`, `/shops/:id` | Дэлгүүрийн жагсаалт / дэлгэрэнгүй |
| `/notices` | Мэдэгдэл |
| `/profile` | Хувийн мэдээлэл (бэлэг илгээх хаяг), гарах |

| Админ | |
|---|---|
| `/admin` | Тоон үзүүлэлт, дэлгүүр бүрийн тамга |
| `/admin/applications` | Бэлгийн хүсэлт, төлөв солих, CSV |
| `/admin/shops`, `/admin/shops/qr` | Дэлгүүр удирдах, QR хэвлэх / шинэчлэх |
| `/admin/rally` | Раллигийн тохиргоо, бэлгүүд |
| `/admin/notices` | Мэдэгдэл бичих |
| `/admin/users` | Гишүүдийн жагсаалт |

## Гол дүрмүүд (бүгд DB талд шалгагдана)

- **QR код** = `https://<site>/scan?c=STAMPCODE:<shop_id>:<нууц код>`. Утасны энгийн камераар уншуулахад апп нээгдэнэ.
  Нууц кодыг зөвхөн админ харна (`shop_secrets`).
- **Байршил шалгах**: дэлгүүр координаттай бол зөвхөн ойролцоо (`rally_config.location_radius_m`, анхдагч 150м + GPS алдаа, дээд тал нь 100м)
  байхад тамга өгнө. Координатгүй дэлгүүрт шалгахгүй (админ жагсаалтад `位置未設定` гэж харагдана).
  Хэрэглэгчийн байршлыг **хадгалахгүй**. Утсан дээр байршлыг хуурамчаар үүсгэх (fake GPS) боломжтой тул 100% хамгаалалт биш.
- Нэг картад нэг дэлгүүрээс **нэг л тамга** авна.
- **Бэлэгт бүртгүүлэх** (`apply_reward`): шаардлагатай тооны тамга зарцуулагдаж, карт хаагдана.
  Илүү гарсан тамга дараагийн картад шилжинэ (`max_entries` хүртэл).
- Бэлэгт бүртгүүлэхийн өмнө нэр, утас, хаяг заавал оруулсан байх ёстой.
- `allow_duplicate = false` бэлэгт нэг хүн нэг л удаа бүртгүүлнэ.

## Деплой

- **Frontend:** `main` салбар руу push хийхэд Cloudflare Workers автоматаар build хийж https://stamp-rally.superstamp.workers.dev руу гаргана.
  Build-д хэрэглэх Supabase-ийн нийтийн утгууд `.env.production`-д байна (`service_role`-г энд хэзээ ч бүү бич).
  Хуучин Netlify сайт (https://stamp-rally-jp.netlify.app) түр зэрэгцэн ажиллаж байгаа.
- **DB өөрчлөлт:** `supabase/migrations/`-д шинэ файл нэмээд `npx supabase db push --remote`.

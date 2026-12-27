-- Meital'is Travel: מריצים פעם אחת ב-Supabase, SQL Editor.
-- אפשר להריץ שוב בבטחה: שום דיל קיים לא נמחק.

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;  -- בלי מדיניות: אף אחד לא קורא או משנה דרך האתר

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 90),
  badge text not null default '' check (char_length(badge) <= 24),
  description text not null default '' check (char_length(description) <= 3000),
  includes text[] not null default '{}',
  start_date date,
  end_date date,
  price numeric(10,2) check (price >= 0),
  currency text not null default 'ILS' check (currency in ('ILS','USD','EUR')),
  price_note text not null default '' check (char_length(price_note) <= 60),
  image_url text not null default '' check (image_url = '' or image_url ~ '^(https://|img/)'),
  is_active boolean not null default true,
  expires_on date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (end_date is null or (start_date is not null and end_date >= start_date))
);
alter table public.deals enable row level security;
revoke all on public.deals, public.admins from anon, authenticated;
grant select on public.deals to anon, authenticated;
grant insert, update, delete on public.deals to authenticated;

drop policy if exists "visitors see live deals" on public.deals;
create policy "visitors see live deals" on public.deals for select to anon, authenticated
  using (is_active and (expires_on is null or expires_on >= (now() at time zone 'Asia/Jerusalem')::date));
drop policy if exists "admin manages deals" on public.deals;
create policy "admin manages deals" on public.deals for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- תמונות הדילים
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deals', 'deals', true, 5242880, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;
drop policy if exists "admin reads deal images" on storage.objects;
create policy "admin reads deal images" on storage.objects for select to authenticated using (bucket_id = 'deals' and public.is_admin());
drop policy if exists "admin adds deal images" on storage.objects;
create policy "admin adds deal images" on storage.objects for insert to authenticated with check (bucket_id = 'deals' and public.is_admin());
drop policy if exists "admin removes deal images" on storage.objects;
create policy "admin removes deal images" on storage.objects for delete to authenticated using (bucket_id = 'deals' and public.is_admin());

-- שני הדילים הראשונים (רק אם הטבלה ריקה)
insert into public.deals (title, badge, description, includes, start_date, end_date, price, price_note, image_url, expires_on, sort_order)
select * from (values
  ('תאילנד: פוקט, קוסמוי ובנגקוק', '', E'מחליפים את מרץ בארץ בחופים של תאילנד.\nאפשר להזמין דרכי גם העברות ואטרקציות.',
   array['טיסות עם קונקשן קצר וכבודה מלאה','3 מלונות כולל ארוחת בוקר','טיסות פנים כולל כבודה'],
   date '2027-03-08', date '2027-03-22', 9000::numeric, 'לאדם בהרכב זוגי', 'img/deals/thailand-march-2027.webp', date '2027-03-07', 1),
  ('קפדוקיה ואיסטנבול: טיול נשים', 'עד 12 נשים', E'טיול נשים עם מיטל וציפי: 8 ימים, 7 לילות.\nנבקר באתרי צילום של סדרות טורקיות, ואולי אפילו נפגוש את השחקנים!',
   array['טיסות עם קונקשן וטיסות פנים','כבודה כלולה','מלונות וארוחות בוקר','העברות ונהגים צמודים','מדריך מקומי בקפדוקיה'],
   date '2027-05-23', date '2027-05-30', null, '', 'img/deals/turkey-may-2027.webp', date '2027-05-22', 2)
) v where not exists (select 1 from public.deals);

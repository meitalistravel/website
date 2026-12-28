-- סרטונים מהאינסטגרם ("בואו לטייל איתי"). מריצים פעם אחת ב-Supabase, SQL Editor, אחרי setup.sql. אפשר להריץ שוב בבטחה.
create table if not exists public.reels (
  id uuid primary key default gen_random_uuid(),
  url text not null check (url ~ '^https://www\.instagram\.com/[A-Za-z0-9._/-]+$' and char_length(url) <= 200),
  caption text not null check (char_length(caption) between 2 and 60),
  image_url text not null check (image_url ~ '^(https://|img/)'),
  video_url text not null default '' check (video_url = '' or video_url ~ '^(https://|video/)'),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.reels enable row level security;
revoke all on public.reels from anon, authenticated;
grant select on public.reels to anon, authenticated;
grant insert, update, delete on public.reels to authenticated;
drop policy if exists "visitors see live reels" on public.reels;
create policy "visitors see live reels" on public.reels for select to anon, authenticated using (is_active);
drop policy if exists "admin manages reels" on public.reels;
create policy "admin manages reels" on public.reels for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reels', 'reels', true, 15728640, array['video/mp4','video/webm','image/webp','image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "admin reads reel files" on storage.objects;
create policy "admin reads reel files" on storage.objects for select to authenticated using (bucket_id = 'reels' and public.is_admin());
drop policy if exists "admin adds reel files" on storage.objects;
create policy "admin adds reel files" on storage.objects for insert to authenticated with check (bucket_id = 'reels' and public.is_admin());
drop policy if exists "admin removes reel files" on storage.objects;
create policy "admin removes reel files" on storage.objects for delete to authenticated using (bucket_id = 'reels' and public.is_admin());

-- חמשת הסרטונים שכבר באתר (רק אם הטבלה ריקה)
insert into public.reels (url, caption, image_url, video_url, sort_order)
select 'https://www.instagram.com/meital_alonn/reel/' || c || '/', t, 'img/reels/' || c || '.webp', 'video/reels/' || c || '.mp4', n
from (values ('DatBXPrqAsx','סוויטה עם בריכה פרטית מול הים',1), ('Dft_g2SC4Mr','חופים ברפובליקה הדומיניקנית',2), ('DgFU48xowxE','פארק מים בכרתים',3), ('DfR6ZzPIWbF','איסטנבול: תה וקינוח',4), ('DfcXodrIUUb','לקוחות בטיול אתגרי',5)) v(c,t,n)
where not exists (select 1 from public.reels);
select count(*) as reels from public.reels;

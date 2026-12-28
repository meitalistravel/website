-- המילוי החכם והפליירים: מפתח OpenAI אחד, תקציב חודשי, יתרה משוערת ומעקב שימוש. מריצים ב-SQL Editor, אחרי setup.sql.
-- אפשר להריץ שוב בבטחה: המפתח, התקציב והשימוש נשמרים.
create extension if not exists supabase_vault with schema vault;

create table if not exists public.ai_settings (
  id boolean primary key default true check (id),
  key_id uuid,                       -- מצביע לכספת. המפתח עצמו לא נשמר כאן
  key_hint text not null default '',
  budget numeric(8,2) not null default 5 check (budget between 0 and 1000)
);
-- היתרה ש-OpenAI הציגו ומתי. OpenAI לא מאפשרים לקרוא אותה, אז מורידים ממנה את השימוש מאז
alter table public.ai_settings add column if not exists credit numeric(8,2), add column if not exists credit_at timestamptz;
insert into public.ai_settings default values on conflict do nothing;
-- גרסה קודמת החזיקה שני מפתחות
alter table public.ai_settings drop column if exists img_key_id, drop column if exists img_hint;
drop function if exists public.ai_set_key(text, text);
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  model text not null, tokens_in integer not null, tokens_out integer not null,
  cost numeric(12,6) not null check (cost >= 0)
);
create index if not exists ai_usage_at on public.ai_usage (at);
alter table public.ai_settings enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.ai_settings, public.ai_usage from anon, authenticated;

create or replace function public.ai_spent() returns numeric
language sql stable security definer set search_path = '' as
$$ select coalesce(sum(cost), 0) from public.ai_usage where at >= date_trunc('month', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem' $$;

create or replace function public.ai_left() returns numeric
language sql stable security definer set search_path = '' as
$$ select s.credit - coalesce((select sum(u.cost) from public.ai_usage u where u.at > s.credit_at), 0) from public.ai_settings s $$;

-- למנהלת: מצב, תקציב ומפתח. המפתח אף פעם לא חוזר לדפדפן
create or replace function public.ai_status() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  return (select json_build_object('has_key', key_id is not null, 'hint', key_hint, 'budget', budget, 'spent', public.ai_spent(), 'left', case when credit is not null then greatest(public.ai_left(), 0) end) from public.ai_settings);
end $$;

create or replace function public.ai_set_budget(amount numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  if amount is null or amount < 0 or amount > 1000 then raise exception 'bad budget' using errcode = '22023'; end if;
  update public.ai_settings set budget = round(amount, 2) where id;
end $$;

-- היתרה שרואים עכשיו בדף התשלומים של OpenAI. ריק = בלי מעקב
create or replace function public.ai_set_credit(amount numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  if amount < 0 or amount > 10000 then raise exception 'bad credit' using errcode = '22023'; end if;
  update public.ai_settings set credit = round(amount, 2), credit_at = now() where id;
end $$;

create or replace function public.ai_set_key(secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare old uuid; k text := btrim(coalesce(secret, ''));
begin
  if not public.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  if k <> '' and (length(k) not between 27 and 300 or k !~ '^sk-[A-Za-z0-9_-]+$' or k like 'sk-ant-%') then raise exception 'bad key' using errcode = '22023'; end if;
  select key_id into old from public.ai_settings where id for update;
  if k = '' then
    delete from vault.secrets where id = old; old := null;
  elsif old is null then
    old := vault.create_secret(k);
  else
    perform vault.update_secret(old, k);
  end if;
  update public.ai_settings set key_id = old, key_hint = right(k, 4) where id;
end $$;

-- רק לפונקציה בשרת (service_role)
create or replace function public.ai_begin() returns json
language sql stable security definer set search_path = '' as
$$ select json_build_object('key', v.decrypted_secret, 'budget', s.budget, 'spent', public.ai_spent())
   from public.ai_settings s left join vault.decrypted_secrets v on v.id = s.key_id $$;
-- פעולה שהצליחה אחרי שהיתרה המשוערת נגמרה אומרת שנטענו כסף, והיתרה לא ידועה
create or replace function public.ai_record(p_model text, p_in integer, p_out integer, p_cost numeric) returns void
language sql security definer set search_path = '' as $$
  update public.ai_settings set credit = null where public.ai_left() <= 0;
  insert into public.ai_usage (model, tokens_in, tokens_out, cost) values (p_model, p_in, p_out, p_cost);
$$;
-- OpenAI אמרו שהכסף נגמר
create or replace function public.ai_empty() returns void
language sql security definer set search_path = '' as
$$ update public.ai_settings set credit = 0, credit_at = now() where id $$;

revoke all on function public.ai_spent(), public.ai_left(), public.ai_status(), public.ai_set_budget(numeric), public.ai_set_credit(numeric), public.ai_set_key(text), public.ai_begin(), public.ai_empty(), public.ai_record(text, integer, integer, numeric) from public, anon, authenticated;
grant execute on function public.ai_status(), public.ai_set_budget(numeric), public.ai_set_credit(numeric), public.ai_set_key(text) to authenticated;
grant execute on function public.ai_begin(), public.ai_empty(), public.ai_record(text, integer, integer, numeric) to service_role;

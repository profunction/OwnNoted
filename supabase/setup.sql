-- OwnNoted cloud. Paste all of this once into Supabase → SQL Editor → Run. Running it again is safe.
-- An account is free. Keeping the notebook in the cloud needs a plan, bought in the Android app.

create table if not exists public.notebooks (
  user_id uuid primary key references auth.users on delete cascade,
  rev bigint not null default 1,
  data text not null check (octet_length(data) <= 8000000),
  updated_at timestamptz not null default now()
);

-- Written only by the play-purchase function, after Google has confirmed the payment.
create table if not exists public.purchases (
  token text primary key,
  -- Kept without its owner when an account is deleted, so the purchase can be restored in a new account.
  user_id uuid references auth.users on delete set null,
  product text not null check (product in ('plus_monthly', 'plus_lifetime_early', 'plus_lifetime', 'test')),
  active boolean not null default true,
  -- Empty for one payment for good.
  expires_at timestamptz,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists purchases_user on public.purchases (user_id);

alter table public.notebooks enable row level security;
alter table public.purchases enable row level security;
revoke all on public.notebooks, public.purchases from anon, authenticated;
-- Reading your own notebook stays possible after a plan ends.
grant select on public.notebooks to authenticated;
drop policy if exists "own notebook" on public.notebooks;
create policy "own notebook" on public.notebooks for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.has_plan(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.purchases where user_id = person and active and (expires_at is null or expires_at > now()));
$$;

-- Saves only on top of the version that was read, so two devices never overwrite each other.
-- Returns the new version, or null when another device was faster.
create or replace function public.save_notebook(expected bigint, content text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  person uuid := auth.uid();
  saved bigint;
begin
  if person is null then raise exception 'sign_in' using errcode = '42501'; end if;
  if not public.has_plan(person) then raise exception 'no_plan' using errcode = '42501'; end if;
  if expected = 0 then
    insert into public.notebooks (user_id, data) values (person, content) on conflict do nothing returning rev into saved;
  else
    update public.notebooks set data = content, rev = rev + 1, updated_at = now()
      where user_id = person and rev = expected returning rev into saved;
  end if;
  return saved;
end $$;

-- The plan of the person who asks, and how many places are left at the first price.
create or replace function public.plan_status() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'paid', coalesce(public.has_plan(auth.uid()), false),
    'product', best.product, 'until', best.expires_at,
    'early_left', greatest(0, 500 - (select count(*) from public.purchases where product = 'plus_lifetime_early' and active)))
  from (select 1) as always left join lateral (
    select product, expires_at from public.purchases where user_id = auth.uid() and active and (expires_at is null or expires_at > now())
    order by expires_at desc nulls first limit 1) as best on true;
$$;

-- Removes the account and its cloud notebook at once. Notes on the devices stay.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- For trying things out before anything is sold. Only from the SQL Editor:
--   select public.give_test_plan('you@example.com');
create or replace function public.give_test_plan(address text, days integer default 30) returns text
language plpgsql security definer set search_path = '' as $$
declare person uuid;
begin
  select id into person from auth.users where lower(email) = lower(trim(address));
  if person is null then return 'No account with this email. Sign up in the app first.'; end if;
  insert into public.purchases (token, user_id, product, expires_at) values ('test:' || person, person, 'test', now() + make_interval(days => days))
    on conflict (token) do update set active = true, expires_at = excluded.expires_at;
  return 'Plan is on for ' || days || ' days.';
end $$;

revoke all on function public.has_plan(uuid), public.save_notebook(bigint, text), public.plan_status(), public.delete_account(),
  public.give_test_plan(text, integer) from public, anon, authenticated;
grant execute on function public.save_notebook(bigint, text), public.delete_account() to authenticated;
grant execute on function public.plan_status() to anon, authenticated;

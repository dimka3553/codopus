-- Keeping a leaderboard name with a sign-in (Supabase Auth: Google, or a code sent by email), so that a new computer gets the name,
-- and with it Codopus's tank, back by signing in. It is optional: the username stays what a person claims and shows, link codes go
-- on working, and until the ways to sign in are switched on (leaderboard.signin) the app offers none and nothing here is used.
-- Load after leaderboard.sql (and tank.sql); it loads again over itself. Only new tables: the leaderboard's own stay as they are.

-- The name each signed-in account keeps: one name an account, one account a name
create table if not exists leaderboard.kept (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null unique references leaderboard.people(name) on update cascade on delete cascade,
  kept_at timestamptz not null default now()
);
alter table leaderboard.kept enable row level security;
revoke all on leaderboard.kept from public, anon, authenticated;

-- Which ways to sign in the app offers. Both off until they are set up in Supabase (Google's client; the emailed code's template
-- and a mail sender): update leaderboard.signin set google = true, email = true
create table if not exists leaderboard.signin (
  id boolean primary key default true check (id),
  google boolean not null default false,
  email boolean not null default false
);
insert into leaderboard.signin default values on conflict do nothing;
alter table leaderboard.signin enable row level security;
revoke all on leaderboard.signin from public, anon, authenticated;

create or replace function public.lb_signin_ways() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('google', google, 'email', email) from leaderboard.signin),
    jsonb_build_object('google', false, 'email', false))
$$;

-- The name a secret is on, from the account that joined or a linked one; null when it is no one's
create or replace function leaderboard.name_of(p_token text) returns text language sql stable set search_path = '' as $$
  with h as (select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') as h)
  select coalesce((select name from leaderboard.people where token_hash = (select h from h)),
    (select name from leaderboard.parts where token_hash = (select h from h)))
$$;

create or replace function leaderboard.signed_in() returns uuid language plpgsql stable set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '28000'; end if;
  return me;
end $$;

-- The name the signed-in account keeps, with whether it is public; null when it keeps none
create or replace function public.lb_kept() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.name, 'is_public', p.is_public)
  from leaderboard.kept k join leaderboard.people p on p.name = k.name where k.user_id = leaderboard.signed_in()
$$;

-- Keep the name this computer is on with the signed-in account. Refused when the account keeps another name, or another account
-- keeps this one
create or replace function public.lb_keep(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := leaderboard.signed_in(); who text := leaderboard.name_of(p_token); has text;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  select name into has from leaderboard.kept where user_id = me;
  if has = who then return jsonb_build_object('name', who); end if;
  if has is not null then raise exception 'this account keeps another name, %', has using errcode = '23505'; end if;
  if exists (select 1 from leaderboard.kept where name = who) then
    raise exception 'another account keeps this name' using errcode = '23505';
  end if;
  insert into leaderboard.kept(user_id, name) values (me, who);
  return jsonb_build_object('name', who);
end $$;

-- Signed in on a computer not on the board: a new secret of its own for the name the account keeps, as a link code gives one (its
-- figures added, a timeline only while theirs is public). Null when the account keeps no name yet
create or replace function public.lb_signin(p_stats jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := leaderboard.signed_in(); p leaderboard.people; s jsonb := leaderboard.clean(coalesce(p_stats, '{}'::jsonb));
  t text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select pp.* into p from leaderboard.kept k join leaderboard.people pp on pp.name = k.name where k.user_id = me;
  if not found then return null; end if;
  insert into leaderboard.parts(name, token_hash, stats)
    values (p.name, encode(extensions.digest(t, 'sha256'), 'hex'), case when p.timeline_public then s else s - 'timeline' end);
  return jsonb_build_object('name', p.name, 'token', t, 'is_public', p.is_public, 'timeline_public', p.timeline_public);
end $$;

-- This computer signs out of the name the account keeps: its secret stops working, and the name, its figures, its tank and the
-- other computers stay. A linked computer's secret goes with its figures; the computer that joined keeps the row, which gets a
-- secret nobody holds (signing in again on any computer reaches it). Only for the account that keeps the name
create or replace function public.lb_signout(p_token text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := leaderboard.signed_in(); who text := leaderboard.name_of(p_token);
  h text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  if who is null then return false; end if;
  if not exists (select 1 from leaderboard.kept where user_id = me and name = who) then
    raise exception 'only the account that keeps this name signs out of it' using errcode = '42501';
  end if;
  delete from leaderboard.parts where token_hash = h;
  if found then return true; end if;
  update leaderboard.people set token_hash = encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex')
    where token_hash = h;
  return found;
end $$;

-- Stop keeping the name with this account, from a computer still on it (so the name is never left with no way back)
create or replace function public.lb_unkeep(p_token text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := leaderboard.signed_in(); who text := leaderboard.name_of(p_token);
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  delete from leaderboard.kept where user_id = me and name = who;
  return found;
end $$;

revoke all on function public.lb_signin_ways(), public.lb_kept(), public.lb_keep(text), public.lb_signin(jsonb),
  public.lb_signout(text), public.lb_unkeep(text), leaderboard.name_of(text), leaderboard.signed_in() from public;
grant execute on function public.lb_signin_ways() to anon, authenticated;
grant execute on function public.lb_kept(), public.lb_keep(text), public.lb_signin(jsonb), public.lb_signout(text),
  public.lb_unkeep(text) to authenticated;

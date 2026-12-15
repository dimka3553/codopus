-- The leaderboard on codopus.ai: its own Supabase project. Only people who joined from Codopus's Stats are here.
-- The table sits in a schema the API does not serve; the website and the mod reach it only through the lb_* functions below,
-- with the project's publishable key. Joining returns a secret that only that person's Codopus keeps: it sends their figures
-- and takes them off the board. Only its hash is stored.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists leaderboard;
revoke all on schema leaderboard from public, anon, authenticated;

create table if not exists leaderboard.people (
  name text primary key check (name ~ '^[A-Za-z0-9_-]{3,20}$'),
  key text not null unique,
  token_hash text not null unique,
  is_public boolean not null default false,
  timeline_public boolean not null default false,
  stats jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table leaderboard.people add column if not exists timeline_public boolean not null default false;
alter table leaderboard.people enable row level security;
revoke all on leaderboard.people from public, anon, authenticated;

-- A person's other accounts: another Mac, or a Claude account that keeps Claude Code's records apart, each sending its own figures
-- with its own secret, which the board adds to the row of the account that joined. An account links with a one-time code made by
-- one already on the board (lb_link_code, lb_link); leaving from it unlinks only it, leaving from the account that joined removes all
create table if not exists leaderboard.parts (
  id uuid primary key default gen_random_uuid(),
  name text not null references leaderboard.people(name) on update cascade on delete cascade,
  token_hash text not null unique,
  stats jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists parts_name on leaderboard.parts(name);
alter table leaderboard.parts enable row level security;
revoke all on leaderboard.parts from public, anon, authenticated;
-- The codes, by their hash: each links one account, once, within 30 minutes of being made
create table if not exists leaderboard.links (
  code_hash text primary key,
  name text not null references leaderboard.people(name) on update cascade on delete cascade,
  made_at timestamptz not null default now()
);
alter table leaderboard.links enable row level security;
revoke all on leaderboard.links from public, anon, authenticated;

-- A number someone sent, or 0: what a client sends is never trusted to be one, so a bad value can't break the board for everyone
create or replace function leaderboard.num(v jsonb) returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 0 and 1e18 then (v #>> '{}')::numeric else 0 end
$$;

-- One range's headline figures, as the board shows them. talk: the time spent in chat, from each message sent to the end of the
-- reply (a Codopus that sends none reads as 0)
create or replace function leaderboard.f(s jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'work', leaderboard.num(s->'work'), 'talk', leaderboard.num(s->'talk'), 'clock', leaderboard.num(s->'clock'),
    'tokens', leaderboard.num(s->'tokens'), 'input', leaderboard.num(s->'input'),
    'write', leaderboard.num(s->'write'), 'read', leaderboard.num(s->'read'),
    'output', leaderboard.num(s->'output'), 'cost', leaderboard.num(s->'cost'),
    'tasks', leaderboard.num(s->'tasks'), 'messages', leaderboard.num(s->'messages'))
$$;
-- A range's models as [id, tokens, cost], the 12 that used the most tokens, ids cut to 60 characters
create or replace function leaderboard.models_seen(s jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(id, t, c) order by t desc, id), '[]'::jsonb) from (
    select left(m->>0, 60) as id, leaderboard.num(m->1) as t, leaderboard.num(m->2) as c
    from jsonb_array_elements(case when jsonb_typeof(s->'models') = 'array' then s->'models' else '[]'::jsonb end) as e(m) where jsonb_typeof(m) = 'array' and jsonb_typeof(m->0) = 'string'
    order by leaderboard.num(m->1) desc, 1 limit 12) x
$$;
-- A range's figures as everyone may see them: all of leaderboard.f and every model's tokens and cost when the person made their stats
-- public, else only the times the board ranks by (work, talk, clock). Tokens, cost, models, tasks and messages of a private person
-- never leave the database
create or replace function leaderboard.f_seen(s jsonb, pub boolean) returns jsonb language sql immutable set search_path = '' as $$
  select case when pub then leaderboard.f(s) || jsonb_build_object('models', leaderboard.models_seen(s))
    else jsonb_build_object('work', leaderboard.num(s->'work'), 'talk', leaderboard.num(s->'talk'), 'clock', leaderboard.num(s->'clock')) end
$$;

-- A range's figures as one account sent them, empty once out of date: a today not sent within 26 hours is no longer today's
create or replace function leaderboard.range_at(stats jsonb, at timestamptz, r text) returns jsonb language sql stable set search_path = '' as $$
  select case
    when r = 'today' and at < now() - interval '26 hours' then '{}'::jsonb
    when r = 'd7' and at < now() - interval '7 days' then '{}'::jsonb
    when r = 'd30' and at < now() - interval '30 days' then '{}'::jsonb
    else coalesce(stats->r, '{}'::jsonb) end
$$;
-- The range as the account that joined sent it
create or replace function leaderboard.range_of(p leaderboard.people, r text) returns jsonb language sql stable set search_path = '' as $$
  select leaderboard.range_at(p.stats, p.updated_at, r)
$$;

-- The model that used the most tokens in a range, by its id
create or replace function leaderboard.top_model(s jsonb) returns text language sql immutable set search_path = '' as $$
  select left(m->>0, 60) from jsonb_array_elements(case when jsonb_typeof(s->'models') = 'array' then s->'models' else '[]'::jsonb end) as e(m)
  where jsonb_typeof(m) = 'array' and jsonb_typeof(m->0) = 'string' order by leaderboard.num(m->1) desc limit 1
$$;

-- Two accounts' figures for one range added up: every sum added, the most at once the higher, work per task over both, and the
-- models' tokens and cost added by model
create or replace function leaderboard.models_of(s jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(s->'models') = 'array' then s->'models' else '[]'::jsonb end
$$;
create or replace function leaderboard.add(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'work', leaderboard.num(a->'work') + leaderboard.num(b->'work'), 'talk', leaderboard.num(a->'talk') + leaderboard.num(b->'talk'), 'clock', leaderboard.num(a->'clock') + leaderboard.num(b->'clock'),
    'tokens', leaderboard.num(a->'tokens') + leaderboard.num(b->'tokens'), 'input', leaderboard.num(a->'input') + leaderboard.num(b->'input'),
    'write', leaderboard.num(a->'write') + leaderboard.num(b->'write'), 'read', leaderboard.num(a->'read') + leaderboard.num(b->'read'),
    'output', leaderboard.num(a->'output') + leaderboard.num(b->'output'), 'cost', round(leaderboard.num(a->'cost') + leaderboard.num(b->'cost'), 2),
    'tasks', leaderboard.num(a->'tasks') + leaderboard.num(b->'tasks'), 'messages', leaderboard.num(a->'messages') + leaderboard.num(b->'messages'),
    'todos', leaderboard.num(a->'todos') + leaderboard.num(b->'todos'), 'flows', leaderboard.num(a->'flows') + leaderboard.num(b->'flows'),
    'most', greatest(leaderboard.num(a->'most'), leaderboard.num(b->'most')),
    'per_task', case when leaderboard.num(a->'tasks') + leaderboard.num(b->'tasks') > 0
      then round((leaderboard.num(a->'per_task') * leaderboard.num(a->'tasks') + leaderboard.num(b->'per_task') * leaderboard.num(b->'tasks')) / (leaderboard.num(a->'tasks') + leaderboard.num(b->'tasks')))
      else greatest(leaderboard.num(a->'per_task'), leaderboard.num(b->'per_task')) end,
    'models', (select coalesce(jsonb_agg(jsonb_build_array(id, t, c) order by t desc, id), '[]'::jsonb) from (
      select left(m->>0, 60) as id, sum(leaderboard.num(m->1)) as t, round(sum(leaderboard.num(m->2)), 2) as c
      from jsonb_array_elements(leaderboard.models_of(a) || leaderboard.models_of(b)) as e(m)
      where jsonb_typeof(m) = 'array' and jsonb_typeof(m->0) = 'string' group by 1) x))
$$;
-- A person's figures for a range: the account that joined, and every account linked to it, added up. As it was for a person with no other
create or replace function leaderboard.whole(p leaderboard.people, r text) returns jsonb language plpgsql stable set search_path = '' as $$
declare s jsonb := leaderboard.range_of(p, r); x record;
begin
  for x in select stats, updated_at from leaderboard.parts where name = p.name order by joined_at loop
    s := leaderboard.add(s, leaderboard.range_at(x.stats, x.updated_at, r));
  end loop;
  return s;
end $$;
-- When any of a person's accounts last sent
create or replace function leaderboard.sent_at(p leaderboard.people) returns timestamptz language sql stable set search_path = '' as $$
  select greatest(p.updated_at, (select max(updated_at) from leaderboard.parts where name = p.name))
$$;
-- Timelines of several accounts as one: each task's stretches moved onto the earliest base, its model by its number in the models of all,
-- the tasks in the order they started
create or replace function leaderboard.timeline_join(lines jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare base numeric; models jsonb := '[]'::jsonb; pieces jsonb := '[]'::jsonb; line jsonb; piece jsonb; bar jsonb; one jsonb; shift numeric; m text; i int;
begin
  select min(leaderboard.num(l->'base')) into base from jsonb_array_elements(lines) as e(l) where jsonb_typeof(l) = 'object' and jsonb_typeof(l->'pieces') = 'array';
  if base is null then return null; end if;
  for line in select l from jsonb_array_elements(lines) as e(l) where jsonb_typeof(l) = 'object' and jsonb_typeof(l->'pieces') = 'array' loop
    shift := round((leaderboard.num(line->'base') - base) / 60000);
    for piece in select p from jsonb_array_elements(line->'pieces') as e(p) where jsonb_typeof(p) = 'array' loop
      one := '[]'::jsonb;
      for bar in select b from jsonb_array_elements(piece) as e(b) where jsonb_typeof(b) = 'array' loop
        m := coalesce(case when jsonb_typeof(line->'models') = 'array' and jsonb_typeof(bar->2) = 'number' then line->'models'->>((bar->>2)::int) end, '');
        select (o - 1)::int into i from jsonb_array_elements_text(models) with ordinality as e(v, o) where v = m limit 1;
        if i is null then models := models || to_jsonb(m); i := jsonb_array_length(models) - 1; end if;
        one := one || jsonb_build_array(jsonb_build_array(leaderboard.num(bar->0) + shift, leaderboard.num(bar->1), i));
        i := null;
      end loop;
      if jsonb_array_length(one) > 0 then pieces := pieces || jsonb_build_array(one); end if;
    end loop;
  end loop;
  select coalesce(jsonb_agg(p order by leaderboard.num(p->0->0), n), '[]'::jsonb) into pieces from jsonb_array_elements(pieces) with ordinality as e(p, n);
  return jsonb_build_object('base', base, 'models', models, 'pieces', pieces);
end $$;
-- A person's public timeline: theirs as it was when they have no other account, else all their accounts' as one
create or replace function leaderboard.timeline_whole(p leaderboard.people) returns jsonb language sql stable set search_path = '' as $$
  select case
    when not exists (select 1 from leaderboard.parts where name = p.name and jsonb_typeof(stats->'timeline') = 'object')
      then case when jsonb_typeof(p.stats->'timeline') = 'object' then p.stats->'timeline' end
    else leaderboard.timeline_join(jsonb_build_array(p.stats->'timeline') || coalesce((select jsonb_agg(stats->'timeline' order by joined_at) from leaderboard.parts where name = p.name), '[]'::jsonb)) end
$$;

create or replace function leaderboard.score(s jsonb, sort text) returns numeric language sql immutable set search_path = '' as $$
  select case sort
    when 'talk' then leaderboard.num(s->'talk')
    when 'tokens' then leaderboard.num(s->'tokens')
    when 'clock' then leaderboard.num(s->'clock')
    when 'cost' then leaderboard.num(s->'cost')
    when 'efficiency' then case when leaderboard.num(s->'clock') > 0 then leaderboard.num(s->'work') / (s->>'clock')::numeric else 0 end
    else leaderboard.num(s->'work') end
$$;

-- A person's tank as the board shows it, only where tank_public_list shows it (its owner shows it, it isn't hidden and
-- tank.may_show lets it), else null: its level, its stage by number (1 Hatchling to 10 Kraken), its size and the fish its owner
-- has now. tank_xp: its XP, by which the Tank sort ranks, 0 for a tank not shown. In PL/pgSQL, whose queries are planned only
-- when they first run, so this file loads before or after tank.sql (with no tank schema yet: null and 0)
create or replace function leaderboard.tank_xp(who text) returns bigint language plpgsql stable set search_path = '' as $$
begin
  if to_regprocedure('tank.may_show(text)') is null then return 0; end if;
  return coalesce((select xp from tank.players where name = who and shown and not hidden and tank.may_show(name)), 0);
end $$;
create or replace function leaderboard.tank_of(who text) returns jsonb language plpgsql stable set search_path = '' as $$
declare p record; l int;
begin
  if to_regprocedure('tank.may_show(text)') is null then return null; end if;
  select name, xp, tank into p from tank.players where name = who and shown and not hidden and tank.may_show(name);
  if not found then return null; end if;
  l := tank.level_of(p.xp);
  return jsonb_build_object('level', l, 'stage', array_position(array['Hatchling', 'Little one', 'Kid', 'Teen', 'Grown-up', 'Senior',
    'Elder', 'Ancient', 'Leviathan', 'Kraken'], tank.stage(l)), 'size', p.tank, 'fish', tank.fish_count(p.name));
end $$;

-- Only the four ranges and the timeline are kept, and no more than 100,000 characters of them: the timeline Codopus sends is
-- at most 40,000, which the database writes out as up to 60,000. (Until 21 Nov the limit was 64 KB as the database holds numbers
-- in memory, four times their size as text, so a timeline of some 850 tasks was refused, and that person's figures with it)
create or replace function leaderboard.fits(stats jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(stats) = 'object' and length(stats::text) <= 100000
$$;
create or replace function leaderboard.clean(stats jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if leaderboard.fits(stats) is not true then
    raise exception 'bad stats' using errcode = '22023';
  end if;
  return jsonb_strip_nulls(jsonb_build_object('today', stats->'today', 'd7', stats->'d7', 'd30', stats->'d30', 'all', stats->'all', 'timeline', stats->'timeline'));
end $$;

-- Join with a username nobody has in any letter case; returns the secret
create or replace function public.lb_join(p_name text, p_public boolean default false, p_stats jsonb default '{}'::jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if p_name is null or p_name !~ '^[A-Za-z0-9_-]{3,20}$' then raise exception 'bad name' using errcode = '22023'; end if;
  insert into leaderboard.people(name, key, token_hash, is_public, stats)
    values (p_name, lower(p_name), encode(extensions.digest(t, 'sha256'), 'hex'), coalesce(p_public, false), leaderboard.clean(coalesce(p_stats, '{}'::jsonb)));
  return t;
exception when unique_violation then
  raise exception 'taken' using errcode = '23505';
end $$;

-- A desktop saves its random secret before asking for a name. Even if the name is edited after a
-- lost reply, the same secret can only confirm the original join. Older clients still use lb_join.
create or replace function public.lb_join_once(p_name text, p_token text, p_stats jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare h text; joined text;
begin
  if p_name is null or p_name !~ '^[A-Za-z0-9_-]{3,20}$' then raise exception 'bad name' using errcode = '22023'; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'bad token' using errcode = '22023'; end if;
  h := encode(extensions.digest(p_token, 'sha256'), 'hex');
  if exists (select from leaderboard.parts where token_hash = h) then raise exception 'bad token' using errcode = '22023'; end if;
  insert into leaderboard.people(name, key, token_hash, is_public, stats)
    values (p_name, lower(p_name), h, false, leaderboard.clean(coalesce(p_stats, '{}'::jsonb)) - 'timeline')
    on conflict do nothing;
  select name into joined from leaderboard.people where token_hash = h;
  if not found then raise exception 'taken' using errcode = '23505'; end if;
  return joined;
end $$;
revoke all on function public.lb_join_once(text, text, jsonb) from public;
grant execute on function public.lb_join_once(text, text, jsonb) to anon, authenticated;

-- New figures, whether the stats are public, and whether the timeline is (a Codopus before 0.2.261 sends no p_timeline: its
-- timeline goes with its stats); a private timeline is never kept. False when the secret is no one's (they left, or it was never theirs)
drop function if exists public.lb_push(text, boolean, jsonb);
create or replace function public.lb_push(p_token text, p_public boolean, p_stats jsonb, p_timeline boolean default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare shows boolean := coalesce(p_timeline, p_public, false);
begin
  update leaderboard.people set is_public = coalesce(p_public, is_public), timeline_public = shows,
    stats = case when shows then leaderboard.clean(p_stats) else leaderboard.clean(p_stats) - 'timeline' end, updated_at = now()
    where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return found;
end $$;

-- What changed since an account's figures were last sent, on top of what the board holds of them (`old`): null when the board holds
-- something else, so the sender sends everything. See lb_send
create or replace function leaderboard.taken(old jsonb, p_was text, p_now text, p_stats jsonb, keeps_timeline boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare s jsonb; line jsonb := p_stats->'line'; kept jsonb; n bigint;
begin
  if leaderboard.fits(p_stats) is not true then raise exception 'bad stats' using errcode = '22023'; end if;
  if p_was is not null and (old->>'rev') is distinct from p_was then return null; end if;
  s := (case when p_was is null then '{}'::jsonb else old end)
    || jsonb_strip_nulls(jsonb_build_object('today', p_stats->'today', 'd7', p_stats->'d7', 'd30', p_stats->'d30', 'all', p_stats->'all', 'timeline', p_stats->'timeline'));
  if jsonb_typeof(line) = 'object' then
    select coalesce(jsonb_agg(e order by i), '[]'::jsonb), count(*) into kept, n
      from jsonb_array_elements(case when jsonb_typeof(s#>'{timeline,pieces}') = 'array' then s#>'{timeline,pieces}' else '[]'::jsonb end) with ordinality as t(e, i)
      where i > leaderboard.num(line->'drop') and i <= leaderboard.num(line->'drop') + leaderboard.num(line->'keep');
    if n <> leaderboard.num(line->'keep') or jsonb_typeof(line->'add') is distinct from 'array' then return null; end if;
    s := s || jsonb_build_object('timeline', jsonb_build_object('base', line->'base', 'models', line->'models', 'pieces', kept || (line->'add')));
  end if;
  if not coalesce(keeps_timeline, false) then s := s - 'timeline'; end if;
  if leaderboard.fits(s) is not true then raise exception 'bad stats' using errcode = '22023'; end if;
  return s || jsonb_build_object('rev', left(coalesce(p_now, ''), 40));
end $$;

-- Whether new figures would clearly lower an account's all-time AI time or messages. Every Codopus on a computer reads the same
-- records and sends as the same account, so an outdated copy left open sends far smaller sums: totals only go up, and such a send
-- is refused. A small dip passes: a finished task that is taken up again stops counting as finished until it ends again, so its
-- hours and its task leave the sums for a while (tasks are not compared at all)
create or replace function leaderboard.lowers(old jsonb, s jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(old->'all') = 'object' and jsonb_typeof(s->'all') = 'object' and (
    leaderboard.num(s#>'{all,work}') < leaderboard.num(old#>'{all,work}') - greatest(3600000, leaderboard.num(old#>'{all,work}') * 0.02)
    or leaderboard.num(s#>'{all,messages}') < leaderboard.num(old#>'{all,messages}') - greatest(10, leaderboard.num(old#>'{all,messages}') * 0.02))
$$;

-- What changed since an account's figures were last sent (Codopus 0.2.265 on): only the ranges whose figures did, and of the
-- timeline only its end (`line`: of the tasks kept here, `drop` from the start go, the `keep` after them stay, and `add` follow).
-- p_was is the mark the sender believes the board holds for them, p_now the mark it holds once this is taken; null p_was replaces
-- everything. 'ok': taken. 'full': the board holds something else (an older Codopus sent since, or an answer was lost), so the
-- sender sends everything. 'lower': refused, as it would lower the all-time totals (see lowers). 'gone': the secret is no one's.
-- A private timeline is never kept.
-- From a linked account: its own figures, and whether its stats and timeline are public is the person's, set from the account that
-- joined; it answers 'ok private' when the person's timeline is private, so that account stops sending one
create or replace function public.lb_send(p_token text, p_public boolean, p_timeline boolean, p_was text, p_now text, p_stats jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare p leaderboard.people; x leaderboard.parts; s jsonb; h text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  select * into p from leaderboard.people where token_hash = h for update;
  if found then
    s := leaderboard.taken(p.stats, p_was, p_now, p_stats, p_timeline);
    if s is null then return 'full'; end if;
    if leaderboard.lowers(p.stats, s) then return 'lower'; end if;
    update leaderboard.people set is_public = coalesce(p_public, is_public), timeline_public = coalesce(p_timeline, false), stats = s, updated_at = now() where name = p.name;
    return 'ok';
  end if;
  select * into x from leaderboard.parts where token_hash = h for update;
  if not found then return 'gone'; end if;
  select * into p from leaderboard.people where name = x.name;
  s := leaderboard.taken(x.stats, p_was, p_now, p_stats, coalesce(p_timeline, false) and p.timeline_public);
  if s is null then return 'full'; end if;
  if leaderboard.lowers(x.stats, s) then return 'lower'; end if;
  update leaderboard.parts set stats = s, updated_at = now() where id = x.id;
  return case when p.timeline_public then 'ok' else 'ok private' end;
end $$;

-- A code that links another account to this person, for 30 minutes and once; null when the secret is no one's
create or replace function public.lb_link_code(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare h text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex'); who text; c text := '';
  letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(8);
begin
  select name into who from leaderboard.people where token_hash = h;
  if not found then select name into who from leaderboard.parts where token_hash = h; end if;
  if who is null then return null; end if;
  delete from leaderboard.links where made_at < now() - interval '30 minutes' or name = who;
  for i in 0..7 loop c := c || substr(letters, 1 + get_byte(b, i) % 32, 1); end loop;
  insert into leaderboard.links(code_hash, name) values (encode(extensions.digest(c, 'sha256'), 'hex'), who);
  return left(c, 4) || '-' || right(c, 4);
end $$;

-- This account linked to the person whose code it is: its own secret, the person's name and whether their stats and timeline are
-- public, with its figures added (a timeline only while theirs is public). Null for a code that is wrong, used or older than 30 minutes
create or replace function public.lb_link(p_code text, p_stats jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); who text; p leaderboard.people;
  t text := encode(extensions.gen_random_bytes(32), 'hex'); s jsonb := leaderboard.clean(coalesce(p_stats, '{}'::jsonb));
begin
  delete from leaderboard.links where code_hash = encode(extensions.digest(c, 'sha256'), 'hex') and made_at >= now() - interval '30 minutes' returning name into who;
  if who is null then return null; end if;
  select * into p from leaderboard.people where name = who;
  insert into leaderboard.parts(name, token_hash, stats) values (who, encode(extensions.digest(t, 'sha256'), 'hex'), case when p.timeline_public then s else s - 'timeline' end);
  return jsonb_build_object('name', p.name, 'token', t, 'is_public', p.is_public, 'timeline_public', p.timeline_public);
end $$;

-- Leave: the row goes, figures, linked accounts and all; from a linked account, only that account's figures go
create or replace function public.lb_leave(p_token text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  delete from leaderboard.people where token_hash = h;
  if found then return true; end if;
  delete from leaderboard.parts where token_hash = h;
  return found;
end $$;

-- A name as everyone sees it: the board's one rule for slurs, used by every answer that shows a name (as `shown`), so the site,
-- its link previews and the app mask alike while `name` stays the account's own, for links, lookups and knowing whose row is yours.
-- The name is read lower case, without its _ and - and with digits read as letters (0 o, 1 i, 3 e, 4 a, 5 s, 7 t); letters may
-- repeat. `anywhere` words are masked wherever they sit, except inside an ordinary word listed in `ok` (snigger); `whole` words only
-- as a word of their own (between the name's ends, _ or -, a capital after a small letter, or another digit), with a plural s, so
-- Raccoon, Spicer and Pakistan stay. The letters of what matched, and the _ or - between them, become *.
create or replace function leaderboard.shown_name(n text) returns text language plpgsql immutable set search_path = '' as $$
declare
  anywhere text[] := array['nigger', 'nigga', 'niglet', 'faggot', 'retard', 'tranny', 'shemale', 'wetback', 'towelhead', 'raghead',
    'golliwog', 'mongoloid', 'beaner'];
  whole text[] := array['fag', 'coon', 'spic', 'spick', 'kike', 'chink', 'gook', 'paki', 'dyke', 'negro', 'jap', 'wog', 'nig'];
  ok text[] := array['snigger', 'niggard', 'retardant', 'retardation'];
  low text := lower(coalesce(n, '')); s text := ''; at int[] := '{}'; cut boolean[] := '{}';
  safe boolean[]; hide boolean[]; w text; k int; e int; m text; found_any boolean := false; out text := '';
begin
  for i in 1 .. length(low) loop
    continue when substr(low, i, 1) in ('_', '-');
    -- a word starts here: the name's start, a _ or - before it, a capital after a small letter, or a digit read as itself beside it
    cut := cut || (cardinality(at) = 0 or at[cardinality(at)] < i - 1
      or substr(n, i, 1) ~ '[A-Z]' and substr(n, i - 1, 1) ~ '[a-z0-9]'
      or substr(low, i, 1) ~ '[2689]' or substr(low, i - 1, 1) ~ '[2689]');
    s := s || translate(substr(low, i, 1), '013457', 'oieast');
    at := at || i;
  end loop;
  safe := array_fill(false, array[length(s) + 1]); hide := array_fill(false, array[length(low)]);
  foreach w in array ok loop
    k := strpos(s, w);
    while k > 0 loop
      for j in k .. k + length(w) - 1 loop safe[j] := true; end loop;
      k := case when strpos(substr(s, k + 1), w) > 0 then k + strpos(substr(s, k + 1), w) else 0 end;
    end loop;
  end loop;
  for k in 1 .. length(s) loop
    foreach w in array anywhere loop
      m := substring(substr(s, k) from '^(' || regexp_replace(w, '(.)', '\1+', 'g') || ')');
      continue when m is null or not (false = any(safe[k : k + length(m) - 1]));
      for j in at[k] .. at[k + length(m) - 1] loop hide[j] := true; end loop;
      found_any := true;
    end loop;
    continue when not cut[k];
    foreach w in array whole loop
      foreach m in array array[substring(substr(s, k) from '^(' || regexp_replace(w, '(.)', '\1+', 'g') || 'e?s+)'),
        substring(substr(s, k) from '^(' || regexp_replace(w, '(.)', '\1+', 'g') || ')')] loop
        continue when m is null;
        e := k + length(m) - 1;
        continue when e < length(s) and not cut[e + 1];
        for j in at[k] .. at[e] loop hide[j] := true; end loop;
        found_any := true;
        exit;
      end loop;
    end loop;
  end loop;
  if not found_any then return n; end if;
  for i in 1 .. length(low) loop out := out || case when hide[i] then '*' else substr(n, i, 1) end; end loop;
  return out;
end $$;

-- The top 10 of a range by one figure ('work', 'talk', 'tank': the tank's XP, or as before 'clock', 'efficiency', 'tokens', 'cost'),
-- ties by work, with how many are on the board and each one's tank where it shows (else null). A private person's row holds only
-- their times and no favourite model, and ranks as 0 by tokens or cost, so no sort tells their use apart
create or replace function public.lb_board(p_range text default 'd7', p_sort text default 'work') returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select case when p_range in ('today', 'd7', 'd30', 'all') then p_range else 'd7' end as r),
  rows as (select p.name, p.is_public, leaderboard.sent_at(p) as updated_at, leaderboard.whole(p, (select r from r)) as s,
    case when p_sort = 'tank' then leaderboard.tank_xp(p.name) else 0 end as xp from leaderboard.people p),
  ranked as (
    select *, row_number() over (order by case when p_sort = 'tank' then xp else leaderboard.score(leaderboard.f_seen(s, is_public), p_sort) end desc, leaderboard.score(s, 'work') desc, name) as rank,
      count(*) over () as total from rows
  )
  select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'shown', leaderboard.shown_name(name), 'is_public', is_public, 'updated_at', updated_at, 'total', total,
    'model', case when is_public then leaderboard.top_model(s) end, 'f', leaderboard.f_seen(s, is_public), 'tank', leaderboard.tank_of(name)) order by rank), '[]'::jsonb)
  from ranked where rank <= 10
$$;

-- One person, all their accounts added up: their rank by hours of work in each range, their times (talk among them), their tokens,
-- cost, models and the rest only when they made their stats public, and their tank where it shows (else null)
create or replace function public.lb_person(p_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p leaderboard.people; ranks jsonb := '{}'; stats jsonb := '{}'; models jsonb := '{}'; r text; s jsonb; n bigint;
begin
  select * into p from leaderboard.people where key = lower(coalesce(p_name, ''));
  if not found then return null; end if;
  foreach r in array array['today', 'd7', 'd30', 'all'] loop
    s := leaderboard.whole(p, r);
    select 1 + count(*) into n from leaderboard.people o where leaderboard.score(leaderboard.whole(o, r), 'work') > leaderboard.score(s, 'work');
    ranks := ranks || jsonb_build_object(r, n);
    models := models || jsonb_build_object(r, case when p.is_public then leaderboard.top_model(s) end);
    stats := stats || jsonb_build_object(r, case when p.is_public then leaderboard.f_seen(s, true) || jsonb_build_object(
      'todos', leaderboard.num(s->'todos'), 'flows', leaderboard.num(s->'flows'),
      'most', leaderboard.num(s->'most'), 'per_task', leaderboard.num(s->'per_task')) else leaderboard.f_seen(s, false) end);
  end loop;
  return jsonb_build_object('name', p.name, 'shown', leaderboard.shown_name(p.name), 'is_public', p.is_public, 'joined_at', p.joined_at, 'updated_at', leaderboard.sent_at(p),
    'accounts', 1 + (select count(*) from leaderboard.parts where name = p.name),
    'total', (select count(*) from leaderboard.people), 'ranks', ranks, 'stats', stats, 'model', models,
    'timeline_public', p.timeline_public, 'tank', leaderboard.tank_of(p.name),
    'timeline', case when p.timeline_public then leaderboard.timeline_whole(p) end);
end $$;

revoke all on function public.lb_join(text, boolean, jsonb), public.lb_push(text, boolean, jsonb, boolean), public.lb_send(text, boolean, boolean, text, text, jsonb), public.lb_leave(text), public.lb_board(text, text), public.lb_person(text), public.lb_link_code(text), public.lb_link(text, jsonb) from public;
grant execute on function public.lb_join(text, boolean, jsonb), public.lb_push(text, boolean, jsonb, boolean), public.lb_send(text, boolean, boolean, text, text, jsonb), public.lb_leave(text), public.lb_board(text, text), public.lb_person(text), public.lb_link_code(text), public.lb_link(text, jsonb) to anon, authenticated;

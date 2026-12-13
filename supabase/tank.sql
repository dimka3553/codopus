-- Codopus's tank: the pet each person on the leaderboard keeps, in the leaderboard's own Supabase project. Its tables sit in a
-- schema the API does not serve; the app reaches them only through the tank_* functions below, with the person's leaderboard
-- secret, so a linked Mac shares the person's one tank. The leaderboard's tables are only read.
-- Pearls are earned by finishing tasks and spent on food and clothes; every pearl is a row of the ledger, which is never changed.
-- All time is the server's (tank.clock()); a client's clock is never asked.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists tank;
revoke all on schema tank from public, anon, authenticated;

-- The server's clock: every rule reads the time from here. The tests replace it to move time
create or replace function tank.clock() returns timestamptz language sql stable set search_path = '' as $$
  select now()
$$;

-- What can be had, and its price: foods (XP = price) and the wardrobe's five slots, each from a level on; an earned piece is
-- free once its level is reached (none brings the medal yet); the tank and its decorations are not sold. Prices change only here
create table if not exists tank.items (
  id text primary key check (id ~ '^[a-z_]{1,30}$'),
  kind text not null check (kind in ('food', 'hat', 'glasses', 'neck', 'held', 'effect', 'tank', 'decor')),
  price int check (price > 0),
  level int check (level between 1 and 100),
  earned boolean not null default false,
  ord int not null default 0
);
alter table tank.items enable row level security;
revoke all on tank.items from public, anon, authenticated;
insert into tank.items(id, kind, price, level, earned, ord) values
  ('bug_bites', 'food', 30, 1, false, 1), ('beetle', 'food', 120, 10, false, 2), ('bug_bowl', 'food', 640, 30, false, 3), ('golden_bug', 'food', 2400, 60, false, 4),
  ('beanie', 'hat', 1000, 1, false, 10), ('baseball_cap', 'hat', 1500, 1, false, 11), ('bucket_hat', 'hat', 2000, 1, false, 12), ('hard_hat', 'hat', 3000, 1, false, 13),
  ('party_hat', 'hat', 3000, 1, false, 14), ('propeller_beanie', 'hat', 6000, 1, false, 15), ('headphones', 'hat', 8000, 1, false, 16), ('chefs_hat', 'hat', 10000, 1, false, 17),
  ('pirate_tricorn', 'hat', 20000, 1, false, 18), ('top_hat', 'hat', 30000, 1, false, 19), ('wizard_hat', 'hat', 45000, 1, false, 20),
  ('captains_hat', 'hat', null, 45, true, 21), ('crown', 'hat', null, 100, true, 22),
  ('round_glasses', 'glasses', 2000, 1, false, 30), ('sunglasses', 'glasses', 4000, 1, false, 31), ('pixel_shades', 'glasses', 12000, 1, false, 32),
  ('monocle', 'glasses', 15000, 1, false, 33), ('aviators', 'glasses', 25000, 1, false, 34),
  ('necktie', 'neck', 2500, 1, false, 40), ('bow_tie', 'neck', 3500, 1, false, 41), ('bandana', 'neck', 4000, 1, false, 42), ('scarf', 'neck', 5000, 1, false, 43),
  ('gold_chain', 'neck', 80000, 1, false, 44), ('medal', 'neck', null, null, true, 45),
  ('coffee_mug', 'held', 2000, 1, false, 50), ('rubber_duck', 'held', 5000, 1, false, 51), ('tiny_umbrella', 'held', 7000, 1, false, 52), ('trident', 'held', 150000, 1, false, 53),
  ('bubble_trail', 'effect', 10000, 1, false, 60), ('orbiting_pearls', 'effect', 100000, 1, false, 61), ('golden_halo', 'effect', 400000, 1, false, 62),
  ('small', 'tank', null, 1, false, 70), ('starfish', 'decor', null, 1, false, 80), ('pebble_pile', 'decor', null, 1, false, 81)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = excluded.earned, ord = excluded.ord;

-- A hatched pet, one per person: its time zone (the day its limits count by, set at hatching), its XP, the level its head start
-- gave, its tank and what it wears in each slot
create table if not exists tank.players (
  name text primary key references leaderboard.people(name) on update cascade on delete cascade,
  hatched_at timestamptz not null,
  tz text not null check (length(tz) between 1 and 64),
  xp bigint not null default 0 check (xp >= 0),
  head_start_level int not null default 1,
  tank text not null default 'small' references tank.items(id),
  hat text references tank.items(id),
  glasses text references tank.items(id),
  neck text references tank.items(id),
  held text references tank.items(id),
  effect text references tank.items(id)
);
alter table tank.players enable row level security;
revoke all on tank.players from public, anon, authenticated;

-- A task the app runs: when it began by the server's clock, its counts at its last tick, its last paid minute, the minutes paid
-- (halves for helpers), and once marked done, the day it counted in and what it paid
create table if not exists tank.sessions (
  name text not null references tank.players(name) on update cascade on delete cascade,
  task text not null,
  kind text not null,
  started_at timestamptz not null,
  calls int not null default 0,
  words int not null default 0,
  ticked_at timestamptz,
  paid_at timestamptz,
  minutes numeric(8, 1) not null default 0 check (minutes >= 0),
  done_at timestamptz,
  day date,
  counted boolean,
  paid int,
  primary key (name, task)
);
create index if not exists sessions_paid on tank.sessions(name, paid_at);
create index if not exists sessions_day on tank.sessions(name, day);
alter table tank.sessions enable row level security;
revoke all on tank.sessions from public, anon, authenticated;

-- Every pearl earned (a task) and spent (food, a piece of clothing), a row each, on the player's own day; the balance is the sum.
-- Rows are only ever added: changing or removing one is refused, but for a person who left (their rows go with them)
create table if not exists tank.ledger (
  id bigserial primary key,
  name text not null references tank.players(name) on update cascade on delete cascade,
  at timestamptz not null,
  day date not null,
  amount int not null check (amount <> 0),
  what text not null check (what in ('task', 'food', 'item')),
  ref text not null
);
create index if not exists ledger_name_day on tank.ledger(name, day);
alter table tank.ledger enable row level security;
revoke all on tank.ledger from public, anon, authenticated;
create or replace function tank.ledger_kept() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from tank.players where name = old.name) then return old; end if;
  if tg_op = 'UPDATE' and (new.id, new.at, new.day, new.amount, new.what, new.ref) is not distinct from (old.id, old.at, old.day, old.amount, old.what, old.ref) then return new; end if;
  raise exception 'the pearl ledger is append-only' using errcode = '42501';
end $$;
drop trigger if exists ledger_kept on tank.ledger;
create trigger ledger_kept before update or delete on tank.ledger for each row execute function tank.ledger_kept();
create or replace function tank.ledger_whole() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'the pearl ledger is append-only' using errcode = '42501';
end $$;
drop trigger if exists ledger_whole on tank.ledger;
create trigger ledger_whole before truncate on tank.ledger for each statement execute function tank.ledger_whole();

-- What a player owns: the wardrobe's pieces and the tank's decorations
create table if not exists tank.owned (
  name text not null references tank.players(name) on update cascade on delete cascade,
  item text not null references tank.items(id),
  got_at timestamptz not null,
  primary key (name, item)
);
alter table tank.owned enable row level security;
revoke all on tank.owned from public, anon, authenticated;

-- What he ate and when, for the day's eating limit
create table if not exists tank.meals (
  id bigserial primary key,
  name text not null references tank.players(name) on update cascade on delete cascade,
  food text not null references tank.items(id),
  xp int not null,
  at timestamptz not null,
  day date not null
);
create index if not exists meals_name_day on tank.meals(name, day);
alter table tank.meals enable row level security;
revoke all on tank.meals from public, anon, authenticated;

-- ---- The rules ----

-- The XP that reaches a level (1 to 100), the level some XP reaches, and its stage. The curve is set so that the board's average
-- player (its last 30 days replayed, tests/tank_replay.py) is a Kid in about a week and a Kraken in about three and a half years
create or replace function tank.xp_at(l int) returns bigint language sql immutable set search_path = '' as $$
  select round(7 * power(greatest(least(l, 100), 1) - 1, 2.17))::bigint
$$;
create or replace function tank.level_of(xp bigint) returns int language sql immutable set search_path = '' as $$
  select coalesce(max(l), 1) from generate_series(1, 100) as g(l) where tank.xp_at(l) <= xp
$$;
create or replace function tank.stage(l int) returns text language sql immutable set search_path = '' as $$
  select case when l >= 100 then 'Kraken' when l >= 90 then 'Leviathan' when l >= 75 then 'Ancient' when l >= 60 then 'Elder'
    when l >= 45 then 'Senior' when l >= 30 then 'Grown-up' when l >= 20 then 'Teen' when l >= 10 then 'Kid' when l >= 5 then 'Little one'
    else 'Hatchling' end
$$;
-- The XP of food he can eat in a day, growing with his level
create or replace function tank.eat_limit(l int) returns int language sql immutable set search_path = '' as $$
  select 600 + 40 * l
$$;
-- A task's pay before the day's tiers: 10 for finishing and a pearl a paid minute, at most 240; nothing under 2 paid minutes
create or replace function tank.task_pay(minutes numeric) returns int language sql immutable set search_path = '' as $$
  select case when minutes < 2 then 0 else least(240, 10 + floor(minutes)::int) end
$$;
-- The share of that pay the day's nth paid task gets: the first 8 in full, the next 8 half, the rest a quarter
create or replace function tank.tier(n int) returns text language sql immutable set search_path = '' as $$
  select case when n <= 8 then 'full' when n <= 16 then 'half' else 'quarter' end
$$;
create or replace function tank.tier_share(n int) returns numeric language sql immutable set search_path = '' as $$
  select case when n <= 8 then 1 when n <= 16 then 0.5 else 0.25 end
$$;
-- The most pearls tasks pay in a player's day
create or replace function tank.day_cap() returns int language sql immutable set search_path = '' as $$
  select 1200
$$;

-- The person a leaderboard secret is, from the account that joined or a linked one; null when it is no one's
create or replace function tank.who(p_token text) returns text language sql stable set search_path = '' as $$
  with h as (select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') as h where length(coalesce(p_token, '')) between 1 and 200)
  select coalesce((select name from leaderboard.people where token_hash = (select h from h)), (select name from leaderboard.parts where token_hash = (select h from h)))
$$;
-- The player a secret is, locked so that one person's calls take turns; refused when it is no one's or has not hatched
create or replace function tank.player(p_token text) returns tank.players language plpgsql set search_path = '' as $$
declare who text := tank.who(p_token); p tank.players;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  select * into p from tank.players where name = who for update;
  if not found then raise exception 'not hatched yet' using errcode = '55000'; end if;
  return p;
end $$;
-- The player's own day now, in their time zone
create or replace function tank.today(tz text) returns date language sql stable set search_path = '' as $$
  select (tank.clock() at time zone tz)::date
$$;
create or replace function tank.pearls(who text) returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(amount), 0)::bigint from tank.ledger where name = who
$$;
create or replace function tank.task_id(p_task text) returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_task is null or p_task !~ '^[A-Za-z0-9][A-Za-z0-9 _.:/@#+=-]{0,119}$' then raise exception 'bad task id' using errcode = '22023'; end if;
  return p_task;
end $$;
create or replace function tank.item_id(p_id text) returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_id is null or p_id !~ '^[a-z_]{1,30}$' then raise exception 'bad item id' using errcode = '22023'; end if;
  return p_id;
end $$;

-- The foods and the wardrobe, with their prices, the level each comes from, and whether it is earned rather than bought
create or replace function tank.catalogue() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'foods', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', price, 'xp', price, 'level', level) order by ord), '[]'::jsonb) from tank.items where kind = 'food'),
    'wardrobe', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'slot', kind, 'price', price, 'level', level, 'earned', earned) order by ord), '[]'::jsonb)
      from tank.items where kind in ('hat', 'glasses', 'neck', 'held', 'effect')))
$$;

-- Everything the app shows of a person's tank
create or replace function tank.state_of(who text) returns jsonb language plpgsql stable set search_path = '' as $$
declare p tank.players; l int; d date; ate bigint;
begin
  select * into p from tank.players where name = who;
  if not found then
    return jsonb_build_object('joined', true, 'hatched', false, 'catalogue', tank.catalogue(), 'server_now', tank.clock());
  end if;
  l := tank.level_of(p.xp);
  d := tank.today(p.tz);
  ate := coalesce((select sum(xp) from tank.meals where name = who and day = d), 0);
  return jsonb_build_object('joined', true, 'hatched', true, 'hatched_at', p.hatched_at, 'tz', p.tz, 'day', d,
    'pearls', tank.pearls(who), 'xp', p.xp, 'level', l, 'stage', tank.stage(l),
    'level_xp', tank.xp_at(l), 'next_xp', case when l < 100 then tank.xp_at(l + 1) end, 'head_start_level', p.head_start_level,
    'ate_today', ate, 'eat_limit', tank.eat_limit(l), 'eat_left', greatest(0, tank.eat_limit(l) - ate),
    'earned_today', coalesce((select sum(amount) from tank.ledger where name = who and day = d and what = 'task'), 0),
    'tasks_today', (select count(*) from tank.sessions where name = who and day = d and counted),
    'day_cap', tank.day_cap(),
    'owned', (select coalesce(jsonb_agg(o.item order by i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item
      where o.name = who and i.kind in ('hat', 'glasses', 'neck', 'held', 'effect')),
    'wearing', jsonb_build_object('hat', p.hat, 'glasses', p.glasses, 'neck', p.neck, 'held', p.held, 'effect', p.effect),
    'tank', p.tank,
    'decorations', (select coalesce(jsonb_agg(o.item order by i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item where o.name = who and i.kind = 'decor'),
    'catalogue', tank.catalogue(), 'server_now', tank.clock());
end $$;

-- ---- What the app calls ----

-- The tank as it is: {joined: false} for a secret that is no one's
create or replace function public.tank_state(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who text := tank.who(p_token);
begin
  if who is null then return jsonb_build_object('joined', false, 'server_now', tank.clock()); end if;
  return tank.state_of(who);
end $$;

-- Hatch, once, in the person's time zone (kept for good). The head start: their work hours on the board until now, all their
-- accounts' and all time, at 17 XP an hour, up to the start of Kid
create or replace function public.tank_hatch(p_token text, p_tz text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who text := tank.who(p_token); hours numeric; x bigint; n int;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  if p_tz is null or length(p_tz) > 64 or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'bad time zone' using errcode = '22023';
  end if;
  select leaderboard.num(leaderboard.whole(p, 'all')->'work') / 3600000 into hours from leaderboard.people p where p.name = who;
  x := least(tank.xp_at(10), round(coalesce(hours, 0) * 17));
  insert into tank.players(name, hatched_at, tz, xp, head_start_level) values (who, tank.clock(), p_tz, x, tank.level_of(x)) on conflict (name) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return tank.state_of(who) || jsonb_build_object('hatched_now', false); end if;
  insert into tank.owned(name, item, got_at) values (who, 'starfish', tank.clock()), (who, 'pebble_pile', tank.clock());
  return tank.state_of(who) || jsonb_build_object('hatched_now', true, 'head_start_hours', round(coalesce(hours, 0), 1), 'head_start_xp', x);
end $$;

-- A task began (or goes on): its session opens on the server's clock, or stays as it is. A waiting task just stops ticking
create or replace function public.tank_task_start(p_token text, p_task text, p_kind text default 'work') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions;
begin
  if p_kind is null or p_kind !~ '^[a-z]{1,20}$' then raise exception 'bad task kind' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t;
  if found then return tank.state_of(p.name) || jsonb_build_object('task', t, 'started', false, 'done', s.done_at is not null, 'minutes', s.minutes); end if;
  if (select count(*) from tank.sessions where name = p.name and done_at is null and coalesce(ticked_at, started_at) > tank.clock() - interval '1 day') >= 64 then
    raise exception 'too many open tasks' using errcode = '54000';
  end if;
  insert into tank.sessions(name, task, kind, started_at) values (p.name, t, p_kind, tank.clock());
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'started', true, 'done', false, 'minutes', 0);
end $$;

-- A task's minute: its own minute is paid when its tool calls or words went up since its last tick and 50 seconds have passed since
-- its last paid minute; each of its helpers whose counts went up adds half a minute (up to 8). Nothing when its counts went down,
-- when 8 other tasks of the person's were paid in the last 60 seconds, or past the minutes since the task began. `why` says which
create or replace function public.tank_tick(p_token text, p_task text, p_calls int, p_words int, p_helpers int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions; t_now timestamptz := tank.clock(); gain numeric := 0; why text; room numeric;
begin
  if p_calls is null or p_words is null or p_calls < 0 or p_words < 0 then raise exception 'bad counts' using errcode = '22023'; end if;
  if coalesce(p_helpers, 0) not between 0 and 1000 then raise exception 'bad helpers' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t for update;
  if not found then return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', 0, 'minutes', 0, 'why', 'unknown task'); end if;
  if s.done_at is not null then return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', 0, 'minutes', s.minutes, 'why', 'done'); end if;
  if p_calls < s.calls or p_words < s.words then why := 'counts went down';
  else
    gain := case when p_calls > s.calls or p_words > s.words then 1 else 0 end + 0.5 * least(coalesce(p_helpers, 0), 8);
    if gain = 0 then why := 'idle';
    elsif t_now - coalesce(s.paid_at, s.started_at) < interval '50 seconds' then gain := 0; why := 'too soon';
    elsif (select count(*) from tank.sessions where name = p.name and task <> t and paid_at > t_now - interval '60 seconds') >= 8 then gain := 0; why := 'eight at once';
    else
      room := floor(extract(epoch from t_now - s.started_at) / 30) / 2 - s.minutes;
      if room < gain then gain := greatest(room, 0); end if;
      why := case when gain > 0 then 'paid' else 'ahead of the clock' end;
    end if;
  end if;
  update tank.sessions set calls = p_calls, words = p_words, ticked_at = t_now, minutes = minutes + gain,
    paid_at = case when gain > 0 then t_now else paid_at end where name = p.name and task = t;
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', gain, 'minutes', s.minutes + gain, 'why', why);
end $$;

-- Mark a task done: it pays once, 10 and a pearl a paid minute (at most 240, nothing under 2 minutes), by the day's tiers (`tier`:
-- full, half or quarter; `task_no`: its place in the day) and within the day's 1,200. Again: paid 0 and already true
create or replace function public.tank_done(p_token text, p_task text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions; t_now timestamptz := tank.clock(); d date; n int; pay int; earned bigint; tier text;
begin
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t for update;
  if not found then raise exception 'unknown task: start it first' using errcode = '22023'; end if;
  if s.done_at is not null then
    return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', 0, 'minutes', s.minutes, 'already', true, 'tier', null, 'task_no', null, 'capped', false);
  end if;
  d := tank.today(p.tz);
  pay := tank.task_pay(s.minutes);
  if pay > 0 then
    n := 1 + (select count(*) from tank.sessions where name = p.name and day = d and counted);
    tier := tank.tier(n);
    pay := floor(pay * tank.tier_share(n));
    earned := coalesce((select sum(amount) from tank.ledger where name = p.name and day = d and what = 'task'), 0);
    pay := least(pay, greatest(0, tank.day_cap() - earned));
  end if;
  update tank.sessions set done_at = t_now, day = d, counted = s.minutes >= 2, paid = pay where name = p.name and task = t;
  if pay > 0 then insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, d, pay, 'task', t); end if;
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', pay, 'minutes', s.minutes, 'already', false, 'tier', tier, 'task_no', n,
    'capped', n is not null and pay < floor(tank.task_pay(s.minutes) * tank.tier_share(n)));
end $$;

-- Buy one portion of a food and feed it to him: XP as its price, within the day's eating limit
create or replace function public.tank_feed(p_token text, p_food text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f tank.items; p tank.players; l int; d date; ate bigint; has bigint; t_now timestamptz := tank.clock();
begin
  select * into f from tank.items where id = tank.item_id(p_food) and kind = 'food';
  if not found then raise exception 'unknown food' using errcode = '22023'; end if;
  p := tank.player(p_token);
  l := tank.level_of(p.xp);
  if l < f.level then raise exception '% unlocks at level %', f.id, f.level using errcode = '42501'; end if;
  d := tank.today(p.tz);
  ate := coalesce((select sum(xp) from tank.meals where name = p.name and day = d), 0);
  if ate + f.price > tank.eat_limit(l) then
    raise exception 'too full today: he can eat % more XP today, and % is %', greatest(0, tank.eat_limit(l) - ate), f.id, f.price using errcode = '54000';
  end if;
  has := tank.pearls(p.name);
  if has < f.price then raise exception 'not enough pearls: % costs %, you have %', f.id, f.price, has using errcode = '54000'; end if;
  insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, d, -f.price, 'food', f.id);
  insert into tank.meals(name, food, xp, at, day) values (p.name, f.id, f.price, t_now, d);
  update tank.players set xp = xp + f.price where name = p.name;
  return tank.state_of(p.name) || jsonb_build_object('food', f.id, 'spent', f.price, 'xp_gained', f.price,
    'level_before', l, 'levelled_up', tank.level_of(p.xp + f.price) > l);
end $$;

-- Buy a piece of the wardrobe, once; an earned piece is claimed free once its level is reached. Again: bought false, already true
create or replace function public.tank_buy(p_token text, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; l int; has bigint; t_now timestamptz := tank.clock();
begin
  select * into i from tank.items where id = tank.item_id(p_item) and kind in ('hat', 'glasses', 'neck', 'held', 'effect');
  if not found then raise exception 'unknown item' using errcode = '22023'; end if;
  p := tank.player(p_token);
  if exists (select 1 from tank.owned where name = p.name and item = i.id) then
    return tank.state_of(p.name) || jsonb_build_object('item', i.id, 'bought', false, 'already', true, 'spent', 0);
  end if;
  l := tank.level_of(p.xp);
  if i.level is null then raise exception '% cannot be earned yet', i.id using errcode = '42501'; end if;
  if l < i.level then raise exception '% % at level %', i.id, case when i.earned then 'is earned' else 'unlocks' end, i.level using errcode = '42501'; end if;
  if not i.earned then
    has := tank.pearls(p.name);
    if has < i.price then raise exception 'not enough pearls: % costs %, you have %', i.id, i.price, has using errcode = '54000'; end if;
    insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, tank.today(p.tz), -i.price, 'item', i.id);
  end if;
  insert into tank.owned(name, item, got_at) values (p.name, i.id, t_now);
  return tank.state_of(p.name) || jsonb_build_object('item', i.id, 'bought', true, 'already', false, 'spent', coalesce(case when i.earned then 0 else i.price end, 0));
end $$;

-- Wear an owned piece in its slot (hat, glasses, neck, held, effect), or with no piece take the slot off
create or replace function public.tank_wear(p_token text, p_slot text, p_item text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players; slot text := p_slot;
begin
  if slot is null or slot not in ('hat', 'glasses', 'neck', 'held', 'effect') then raise exception 'bad slot' using errcode = '22023'; end if;
  if p_item is not null and not exists (select 1 from tank.items where id = tank.item_id(p_item) and kind = slot) then
    raise exception '% is not worn as %', p_item, slot using errcode = '22023';
  end if;
  p := tank.player(p_token);
  if p_item is not null and not exists (select 1 from tank.owned where name = p.name and item = p_item) then
    raise exception 'not owned: %', p_item using errcode = '42501';
  end if;
  update tank.players set hat = case when slot = 'hat' then p_item else hat end, glasses = case when slot = 'glasses' then p_item else glasses end,
    neck = case when slot = 'neck' then p_item else neck end, held = case when slot = 'held' then p_item else held end,
    effect = case when slot = 'effect' then p_item else effect end where name = p.name;
  return tank.state_of(p.name) || jsonb_build_object('slot', slot, 'item', p_item);
end $$;

revoke all on function public.tank_state(text), public.tank_hatch(text, text), public.tank_task_start(text, text, text), public.tank_tick(text, text, int, int, int), public.tank_done(text, text), public.tank_feed(text, text), public.tank_buy(text, text), public.tank_wear(text, text, text) from public;
grant execute on function public.tank_state(text), public.tank_hatch(text, text), public.tank_task_start(text, text, text), public.tank_tick(text, text, int, int, int), public.tank_done(text, text), public.tank_feed(text, text), public.tank_buy(text, text), public.tank_wear(text, text, text) to anon, authenticated;

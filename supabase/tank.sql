-- Codopus's tank: the pet each person on the leaderboard keeps, in the leaderboard's own Supabase project. Its tables sit in a
-- schema the API does not serve; the app reaches them only through the tank_* functions below, with the person's leaderboard
-- secret, so a linked Mac shares the person's one tank. The leaderboard's tables are only read.
-- Pearls are earned by finishing tasks and spent in the shops; every pearl is a row of the ledger, which is never changed. Codopus
-- grows by the pearls earned by work: his XP is every pearl tasks and rewards paid (and past work, up to Kid), and is never fed.
-- All time is the server's (tank.clock()); a client's clock is never asked.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists tank;
revoke all on schema tank from public, anon, authenticated;

-- The server's clock: every rule reads the time from here. The tests replace it to move time
create or replace function tank.clock() returns timestamptz language sql stable set search_path = '' as $$
  select now()
$$;

-- What can be had, and its price: the wardrobe's five slots, each from a level on; an earned piece is
-- free once its level is reached (the medal once the fish book is full); tanks (the fish each holds and the decorations that stand
-- in it), decorations (three only in their season), breeding coves (the pairs each holds) and fish food. A free one (the bowl, the
-- hatch day cake) has no price. Prices change only here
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
alter table tank.items add column if not exists cap int, add column if not exists slots int, add column if not exists pairs int,
  add column if not exists season text;
-- Codopus is no longer fed (he grows by the pearls earned): what he ate goes, and his foods with it. The ledger keeps their rows
drop table if exists tank.meals;
delete from tank.items where kind = 'food';
alter table tank.items drop constraint if exists items_kind_check;
alter table tank.items add constraint items_kind_check check (kind in ('hat', 'glasses', 'neck', 'held', 'effect', 'tank', 'decor', 'cove', 'fishfood'));
alter table tank.items drop constraint if exists items_season_check;
alter table tank.items add constraint items_season_check check (season in ('autumn', 'winter', 'hatch_day'));
insert into tank.items(id, kind, price, level, earned, ord) values
  ('beanie', 'hat', 350, 1, false, 10), ('baseball_cap', 'hat', 500, 1, false, 11), ('bucket_hat', 'hat', 650, 1, false, 12), ('hard_hat', 'hat', 1000, 1, false, 13),
  ('party_hat', 'hat', 1000, 1, false, 14), ('propeller_beanie', 'hat', 2000, 1, false, 15), ('headphones', 'hat', 2650, 1, false, 16), ('chefs_hat', 'hat', 5000, 1, false, 17),
  ('pirate_tricorn', 'hat', 10000, 1, false, 18), ('top_hat', 'hat', 15000, 1, false, 19), ('wizard_hat', 'hat', 22500, 1, false, 20),
  ('captains_hat', 'hat', null, 45, true, 21), ('crown', 'hat', null, 100, true, 22),
  ('round_glasses', 'glasses', 650, 1, false, 30), ('sunglasses', 'glasses', 1350, 1, false, 31), ('pixel_shades', 'glasses', 6000, 1, false, 32),
  ('monocle', 'glasses', 7500, 1, false, 33), ('aviators', 'glasses', 12500, 1, false, 34),
  ('necktie', 'neck', 850, 1, false, 40), ('bow_tie', 'neck', 1150, 1, false, 41), ('bandana', 'neck', 1350, 1, false, 42), ('scarf', 'neck', 1650, 1, false, 43),
  ('gold_chain', 'neck', 40000, 1, false, 44), ('medal', 'neck', null, null, true, 45),
  ('coffee_mug', 'held', 650, 1, false, 50), ('rubber_duck', 'held', 1650, 1, false, 51), ('tiny_umbrella', 'held', 2350, 1, false, 52), ('trident', 'held', 150000, 1, false, 53),
  ('bubble_trail', 'effect', 5000, 1, false, 60), ('orbiting_pearls', 'effect', 50000, 1, false, 61), ('golden_halo', 'effect', 400000, 1, false, 62)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = excluded.earned, ord = excluded.ord;
insert into tank.items(id, kind, price, level, ord, cap, slots) values
  ('bowl', 'tank', null, 1, 69, 4, 3), ('small', 'tank', 750, 1, 70, 8, 6), ('medium', 'tank', 2500, 1, 71, 12, 8), ('large', 'tank', 8000, 1, 72, 18, 10),
  ('reef', 'tank', 25000, 1, 73, 24, 12), ('lagoon', 'tank', 80000, 1, 74, 32, 14), ('trench', 'tank', 750000, 1, 75, 40, 16)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = false, ord = excluded.ord, cap = excluded.cap, slots = excluded.slots;
insert into tank.items(id, kind, price, level, ord, season) values
  ('starfish', 'decor', 200, 1, 80, null), ('pebble_pile', 'decor', 150, 1, 81, null),
  ('tall_seaweed', 'decor', 50, 1, 101, null), ('sea_grass', 'decor', 100, 1, 102, null), ('seaweed_bunch', 'decor', 100, 1, 103, null),
  ('small_rock', 'decor', 150, 1, 105, null), ('shells_and_sand_dollar', 'decor', 150, 1, 106, null), ('beach_ball', 'decor', 350, 1, 108, null),
  ('sea_anemone', 'decor', 400, 1, 109, null), ('brain_coral', 'decor', 500, 1, 110, null), ('branch_coral', 'decor', 600, 1, 111, null),
  ('fan_coral', 'decor', 650, 1, 112, null), ('tube_coral', 'decor', 650, 1, 113, null), ('bubble_stone', 'decor', 850, 1, 114, null),
  ('rock_arch', 'decor', 1650, 1, 115, null), ('anchor', 'decor', 2000, 1, 116, null), ('lantern', 'decor', 2650, 1, 117, null),
  ('treasure_chest', 'decor', 6000, 1, 118, null), ('cable_kelp', 'decor', 7500, 1, 119, null), ('floppy_disk_reef', 'decor', 9000, 1, 120, null),
  ('keycap_stepping_stones', 'decor', 10000, 1, 121, null), ('git_branch_coral', 'decor', 12500, 1, 122, null), ('terminal_cave', 'decor', 17500, 1, 123, null),
  ('shipwreck', 'decor', 20000, 1, 124, null), ('diving_helmet', 'decor', 22500, 1, 125, null), ('auto_feeder', 'decor', 10000, 1, 126, null),
  ('bioluminescent_cave', 'decor', 45000, 1, 127, null), ('sunken_satellite', 'decor', 120000, 1, 128, null), ('crystal_geode', 'decor', 180000, 1, 129, null),
  ('server_castle', 'decor', 250000, 1, 130, null), ('volcano_vent', 'decor', 300000, 1, 131, null), ('data_centre_ruins', 'decor', 500000, 1, 132, null),
  ('golden_codopus_statue', 'decor', 1000000, 1, 133, null), ('golden_data_temple', 'decor', 1500000, 1, 134, null),
  ('pumpkin_coral', 'decor', 5000, 1, 140, 'autumn'), ('winter_coral', 'decor', 5000, 1, 141, 'winter'), ('hatch_day_cake', 'decor', null, 1, 142, 'hatch_day')
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = false, ord = excluded.ord, season = excluded.season;
insert into tank.items(id, kind, price, level, ord, pairs) values ('cove_small', 'cove', 8000, 1, 90, 1), ('cove_big', 'cove', 300000, 1, 91, 3)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = false, ord = excluded.ord, pairs = excluded.pairs;
insert into tank.items(id, kind, price, level, ord) values ('flakes_tub', 'fishfood', 2, 1, 95), ('pellets', 'fishfood', 25, 1, 96),
  ('shrimp_cube', 'fishfood', 150, 1, 97), ('deluxe_tin', 'fishfood', 1000, 1, 98)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, level = excluded.level, earned = false, ord = excluded.ord;
-- The smallest tank a decoration or a breeding cove fits in, from its art at its true size (null: any tank, the bowl too). The
-- 192-unit pieces stand over 250 units tall or 280 wide, more than the small tank's water (608 x 290) has room for; the 288-unit
-- ones are 430 to 500 wide, over half the medium tank's sand. Each cove is about 300 wide and 180 tall
alter table tank.items add column if not exists min_tank text references tank.items(id);
update tank.items i set min_tank = v.t from (values
  ('rock_arch', 'medium'), ('cable_kelp', 'medium'), ('floppy_disk_reef', 'medium'), ('keycap_stepping_stones', 'medium'), ('git_branch_coral', 'medium'),
  ('sunken_satellite', 'medium'), ('crystal_geode', 'medium'), ('server_castle', 'medium'), ('volcano_vent', 'medium'), ('golden_codopus_statue', 'medium'),
  ('cove_small', 'medium'), ('cove_big', 'medium'),
  ('terminal_cave', 'large'), ('shipwreck', 'large'), ('bioluminescent_cave', 'large'), ('data_centre_ruins', 'large'), ('golden_data_temple', 'large')
) as v(id, t) where i.id = v.id and i.min_tank is distinct from v.t;

-- A hatched pet, one per person: its time zone (the day its limits count by, set at hatching), its XP (the pearls earned, kept by
-- tank.earned below), the level it hatched at (what its past work grew it to, tank_hatch), its tank and what it wears in each slot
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
-- Its helpers' minutes apart from its own (halves, past its own wall clock, and its delegated tasks' work when it is marked done);
-- what its Mark as done presses settled so far (own and helper minutes, and the parts paid for them before the day's tiers: own
-- 10 + a pearl a minute, helpers a pearl a minute, each at most 240 over its life), so work after a press pays only what is new;
-- and when work after a press began, with its own minutes then, as its wall clock starts again there
alter table tank.sessions add column if not exists helper_minutes numeric not null default 0 check (helper_minutes >= 0),
  add column if not exists done_minutes numeric not null default 0, add column if not exists done_helper_minutes numeric not null default 0,
  add column if not exists done_own_part int not null default 0, add column if not exists done_helper_part int not null default 0,
  add column if not exists resumed_at timestamptz, add column if not exists resumed_minutes numeric not null default 0;
-- How many presses paid the least, 1, for under 2 minutes of work on each of a player's days: at most 40 a day
create table if not exists tank.tiny_paid (
  name text not null references tank.players(name) on update cascade on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (name, day)
);
alter table tank.tiny_paid enable row level security;
revoke all on tank.tiny_paid from public, anon, authenticated;
-- Tasks paid before helpers were kept apart settled all their minutes
update tank.sessions set done_minutes = minutes, done_own_part = least(240, 10 + floor(minutes))::int
  where done_at is not null and counted and done_own_part = 0;

-- Every pearl earned (a task, a fish sold to the trader, the past work paid once at hatching) and spent (food, clothes, fish, fish food, tanks, decorations), a row each, on the player's own day; the balance is the sum.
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
-- Phase 2's kinds: fish food, and what the trader pays for a fish (fish, tanks, decorations and coves are items); and head_start,
-- the one row of pearls for past work that hatching pays. Only task rows count toward the trader's half of the day's
-- task pearls, earned_today and the unusual-earning checks. And bonus: a one-time reward (tank_bonus), its ref the reward's key
alter table tank.ledger drop constraint if exists ledger_what_check;
alter table tank.ledger add constraint ledger_what_check check (what in ('task', 'food', 'item', 'fishfood', 'trade', 'head_start', 'bonus'));
create index if not exists ledger_name_day on tank.ledger(name, day);
-- A reward pays a player once whatever is sent, or sent twice at once: the ledger itself takes no second bonus row with its key
create unique index if not exists ledger_bonus_once on tank.ledger(name, ref) where what = 'bonus';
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

-- ---- Phases 2 to 4: fish, tanks, breeding and public tanks ----

-- The fish: the shop's 13 (its price, the days a fed fish takes to grow, its food) and the 25 secret ones, each hatched only from
-- its two parents' species (no price: its value is its parents' prices together, its days and food the larger of theirs)
create table if not exists tank.species (
  id text primary key check (id ~ '^[a-z_]{1,30}$'),
  rarity text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  price int check (price > 0),
  days int not null check (days > 0),
  food text not null references tank.items(id),
  a text references tank.species(id),
  b text references tank.species(id),
  ord int not null default 0,
  check ((price is null) = (a is not null and b is not null))
);
create unique index if not exists species_pair on tank.species(least(a, b), greatest(a, b)) where a is not null;
alter table tank.species enable row level security;
revoke all on tank.species from public, anon, authenticated;
insert into tank.species(id, rarity, price, days, food, ord) values
  ('byte_minnow', 'common', 40, 1, 'flakes_tub', 1), ('pixel_tetra', 'common', 150, 2, 'flakes_tub', 2), ('null_guppy', 'common', 400, 2, 'flakes_tub', 3),
  ('lint_puffer', 'common', 900, 3, 'flakes_tub', 4), ('cache_clownfish', 'uncommon', 2500, 4, 'pellets', 5), ('regex_eel', 'uncommon', 5000, 5, 'pellets', 6),
  ('merge_carp', 'uncommon', 9000, 6, 'pellets', 7), ('lambda_angelfish', 'rare', 18000, 7, 'shrimp_cube', 8), ('async_betta', 'rare', 30000, 8, 'shrimp_cube', 9),
  ('kernel_koi', 'rare', 50000, 10, 'shrimp_cube', 10), ('hotfix_lionfish', 'epic', 120000, 14, 'deluxe_tin', 11),
  ('firewall_arowana', 'epic', 250000, 21, 'deluxe_tin', 12), ('legacy_coelacanth', 'legendary', 400000, 30, 'deluxe_tin', 13)
on conflict (id) do update set rarity = excluded.rarity, price = excluded.price, days = excluded.days, food = excluded.food, a = null, b = null, ord = excluded.ord;
insert into tank.species(id, rarity, price, days, food, a, b, ord)
select v.id, v.rarity, null, greatest(pa.days, pb.days), case when fa.price >= fb.price then pa.food else pb.food end, v.a, v.b, v.ord
from (values
  ('void_minnow', 'null_guppy', 'byte_minnow', 'common', 21), ('bitmap_minnow', 'byte_minnow', 'pixel_tetra', 'common', 22),
  ('nullable_puffer', 'null_guppy', 'lint_puffer', 'common', 23), ('prettier_tetra', 'pixel_tetra', 'lint_puffer', 'common', 24),
  ('sprite_clownfish', 'pixel_tetra', 'cache_clownfish', 'uncommon', 25), ('cache_miss_minnow', 'byte_minnow', 'cache_clownfish', 'uncommon', 26),
  ('parser_puffer', 'regex_eel', 'lint_puffer', 'uncommon', 27), ('compiled_eel', 'cache_clownfish', 'regex_eel', 'uncommon', 28),
  ('conflict_guppy', 'merge_carp', 'null_guppy', 'uncommon', 29), ('diff_eel', 'merge_carp', 'regex_eel', 'uncommon', 30),
  ('promise_betta', 'lambda_angelfish', 'async_betta', 'rare', 31), ('monorepo_koi', 'merge_carp', 'kernel_koi', 'rare', 32),
  ('undefined_betta', 'async_betta', 'null_guppy', 'rare', 33), ('microkernel_minnow', 'kernel_koi', 'byte_minnow', 'rare', 34),
  ('closure_eel', 'lambda_angelfish', 'regex_eel', 'rare', 35), ('panic_puffer', 'kernel_koi', 'lint_puffer', 'rare', 36),
  ('prefetch_clownfish', 'async_betta', 'cache_clownfish', 'rare', 37), ('shader_angelfish', 'lambda_angelfish', 'pixel_tetra', 'rare', 38),
  ('cherry_pick_carp', 'hotfix_lionfish', 'merge_carp', 'epic', 39), ('rootkit_arowana', 'firewall_arowana', 'kernel_koi', 'epic', 40),
  ('monkeypatch_angelfish', 'hotfix_lionfish', 'lambda_angelfish', 'epic', 41), ('captcha_tetra', 'firewall_arowana', 'pixel_tetra', 'epic', 42),
  ('bitflip_lionfish', 'hotfix_lionfish', 'byte_minnow', 'epic', 43), ('rate_limit_betta', 'firewall_arowana', 'async_betta', 'epic', 44),
  ('zero_day_dragonfish', 'hotfix_lionfish', 'firewall_arowana', 'legendary', 45)
) as v(id, a, b, rarity, ord)
join tank.species pa on pa.id = v.a join tank.species pb on pb.id = v.b join tank.items fa on fa.id = pa.food join tank.items fb on fb.id = pb.food
on conflict (id) do update set rarity = excluded.rarity, price = null, days = excluded.days, food = excluded.food, a = excluded.a, b = excluded.b, ord = excluded.ord;

-- What the server keeps for public tanks: while the game is not open to all, only the allowed names may show theirs
create table if not exists tank.settings (
  one boolean primary key default true check (one),
  open_to_all boolean not null default false,
  allowed text[] not null default '{dima}'
);
alter table tank.settings enable row level security;
revoke all on tank.settings from public, anon, authenticated;
insert into tank.settings(one) values (true) on conflict do nothing;

-- A player's own: when he last levelled up (the treasure chest stands open a day), and whether his tank is shown on the board,
-- hidden after unusual earning (why and when) until someone looked at it
alter table tank.players add column if not exists level_up_at timestamptz, add column if not exists shown boolean not null default false,
  add column if not exists hidden boolean not null default false, add column if not exists hidden_reason text,
  add column if not exists hidden_at timestamptz, add column if not exists looked_at timestamptz;
-- A tank is public from its hatch (tank_hatch sets it); one already there keeps what its owner chose
alter table tank.players alter column shown set default true;

-- A decoration stands in the tank from placed_at, or is put away (null). The first time this runs, the phase 1 starters stand
-- where they were; every player owns the bowl and the tank they live in
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'tank' and table_name = 'owned' and column_name = 'placed_at') then
    alter table tank.owned add column placed_at timestamptz;
    update tank.owned o set placed_at = o.got_at from tank.items i where i.id = o.item and i.kind = 'decor';
  end if;
end $$;
insert into tank.owned(name, item, got_at) select p.name, t.id, p.hatched_at from tank.players p cross join lateral (values ('bowl'), (p.tank)) as t(id)
on conflict do nothing;
-- A new pet starts in the bowl
alter table tank.players alter column tank set default 'bowl';
-- Where he moved a placed decoration to (null: it stands where the app lays it out by itself): x is a share of the sand's width
-- from the left, depth from the back (0) to the front (1), so it maps to any tank. away_by_tank: put away by a move into a tank
-- that has no room for it (or it does not fit), so it comes back in one that has
alter table tank.owned add column if not exists at_x numeric(5, 4) check (at_x between 0 and 1),
  add column if not exists at_depth numeric(5, 4) check (at_depth between 0 and 1),
  add column if not exists away_by_tank boolean not null default false;
-- When his breeding cove was put away by a move into a tank it does not fit: breeding waits (no eggs, no pairing, no opening) until
-- he moves into one it fits, and each pair's egg time moves on by the time it waited
alter table tank.players add column if not exists cove_paused_at timestamptz;

-- Each fish a player bought or hatched: when (and his day then), when it was grown, and once sold, when, on which of his days and
-- for how much (sold fish stay, for the day's limits). Its hunger is the food in its system: at `fed_at` it had `food_s` seconds
-- of food (a day at most, 100% full: tank.stomach) and had grown `grown_s` seconds; the food then runs down second by second, and it grows only
-- while some is left. Empty, it is hungry and stops growing. Each flake it eats adds 1.2 h (5%), up to full, at any time it has
-- room. A new fish (bought or hatched) comes half full: 12 h of food. `eaten` counts the flakes it ate, for its cost. (Fish from before
-- fullness had a whole meal, 12 h, at their fed_at: the default food_s, so they go on exactly as they were.)
create table if not exists tank.fish (
  id bigserial primary key,
  name text not null references tank.players(name) on update cascade on delete cascade,
  species text not null references tank.species(id),
  golden boolean not null default false,
  bred boolean not null default false,
  born_at timestamptz not null,
  day date not null,
  fed_at timestamptz not null,
  grown_s numeric not null default 0 check (grown_s >= -43200),
  grown_at timestamptz,
  sold_at timestamptz,
  sold_day date,
  sold_for int
);
create index if not exists fish_name on tank.fish(name, day);
-- (a tank made before new fish came hungry: its check allowed no grown_s below 0)
alter table tank.fish drop constraint if exists fish_grown_s_check;
alter table tank.fish add constraint fish_grown_s_check check (grown_s >= -43200);
alter table tank.fish add column if not exists food_s numeric not null default 43200 check (food_s between 0 and 43200);
-- A fish holds a day of food (20 flakes), so someone who looks in once a day keeps it growing; a new one comes half full, 12 h
alter table tank.fish drop constraint if exists fish_food_s_check;
alter table tank.fish add constraint fish_food_s_check check (food_s between 0 and 86400);
create or replace function tank.stomach() returns int language sql immutable set search_path = '' as $$
  select 86400
$$;
-- (the flakes each fish ate: for fish from before, the meals their growth shows, 10 flakes each)
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'tank' and table_name = 'fish' and column_name = 'eaten') then
    alter table tank.fish add column eaten int not null default 0 check (eaten >= 0);
    update tank.fish f set eaten = 10 * case when f.grown_at is not null then 2 * s.days else greatest(0, floor(f.grown_s / 43200) + 1) end
    from tank.species s where s.id = f.species;
  end if;
end $$;
-- (a sprinkle's bites toward a whole meal, before fullness: a fish now eats each flake at once)
alter table tank.fish drop column if exists bites;
-- A new fish's fed_at starts at acquisition. An incomplete old record with no reliable meal
-- time gets one clock start here, never a guessed death or a new week on every read.
alter table tank.fish add column if not exists fed_at timestamptz, add column if not exists died_at timestamptz;
update tank.fish set fed_at = case when eaten = 0 then coalesce(born_at, tank.clock()) else tank.clock() end
  where fed_at is null;
alter table tank.fish alter column fed_at set not null;
create index if not exists fish_living on tank.fish(name, id) where sold_at is null and died_at is null;
create index if not exists fish_losses on tank.fish(name, died_at desc, id desc) where died_at is not null;
-- A sprinkle or a top-up the app sent with its own key is done once: sent again (a retry, a double click, a queue sent twice) it
-- answers as it did, and nothing is taken twice
create table if not exists tank.once (
  name text not null references tank.players(name) on update cascade on delete cascade,
  key text not null check (length(key) between 8 and 80),
  at timestamptz not null,
  result jsonb,
  primary key (name, key)
);
alter table tank.once enable row level security;
revoke all on tank.once from public, anon, authenticated;
alter table tank.fish enable row level security;
revoke all on tank.fish from public, anon, authenticated;

-- The fish food a player holds, by kind, in flakes: bought 10 to a meal (tank_food_buy), one used for each flake he sprinkles in
-- the tank (tank_food_drop)
create table if not exists tank.food_stock (
  name text not null references tank.players(name) on update cascade on delete cascade,
  food text not null references tank.items(id),
  flakes int not null default 0 check (flakes >= 0),
  primary key (name, food)
);
-- (a supply kept in servings before food came in flakes: each serving is 10 flakes)
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'tank' and table_name = 'food_stock' and column_name = 'servings') then
    alter table tank.food_stock rename column servings to flakes;
    alter table tank.food_stock rename constraint food_stock_servings_check to food_stock_flakes_check;
    update tank.food_stock set flakes = flakes * 10;
  end if;
end $$;
-- A refill cannot supply meals from before the flakes were bought.
alter table tank.food_stock add column if not exists stocked_at timestamptz;
alter table tank.food_stock enable row level security;
revoke all on tank.food_stock from public, anon, authenticated;

-- The fish book: every species a player ever owned, bought or hatched
create table if not exists tank.book (
  name text not null references tank.players(name) on update cascade on delete cascade,
  species text not null references tank.species(id),
  seen_at timestamptz not null,
  primary key (name, species)
);
alter table tank.book enable row level security;
revoke all on tank.book from public, anon, authenticated;

-- Two grown fish paired in the breeding cove. next_egg_at, drawn when the pair is made or its egg opened, is never sent; it is
-- null while the pair's egg waits to be opened. laid_at: its last egg. ended_at: unpaired
create table if not exists tank.pairs (
  id bigserial primary key,
  name text not null references tank.players(name) on update cascade on delete cascade,
  a bigint not null references tank.fish(id) on delete cascade,
  b bigint not null references tank.fish(id) on delete cascade,
  made_at timestamptz not null,
  next_egg_at timestamptz,
  laid_at timestamptz,
  ended_at timestamptz,
  check (a <> b)
);
create index if not exists pairs_name on tank.pairs(name) where ended_at is null;
alter table tank.pairs enable row level security;
revoke all on tank.pairs from public, anon, authenticated;

-- An egg: its child, decided when it was laid (only its rarity and goldenness are sent until it is opened), and the fish it became
create table if not exists tank.eggs (
  id bigserial primary key,
  name text not null references tank.players(name) on update cascade on delete cascade,
  pair_id bigint not null references tank.pairs(id) on delete cascade,
  species text not null references tank.species(id),
  golden boolean not null,
  laid_at timestamptz not null,
  ready_at timestamptz not null,
  opened_at timestamptz,
  fish_id bigint references tank.fish(id) on delete set null
);
create index if not exists eggs_name on tank.eggs(name) where opened_at is null;
alter table tank.eggs enable row level security;
revoke all on tank.eggs from public, anon, authenticated;

-- ---- The rules ----

-- The XP (pearls earned) that reaches a level (1 to 100), the level some XP reaches, and its stage. A first task (25, the day's first
-- 50 more, a pearl a minute) reaches level 2, and level 1 needs 40; then a few short tasks a week make a Little one within a week or
-- two and a Kid within about two months, and the end is steep, so a Kraken stays a goal of years even at the day's most: level 2 at
-- 40 pearls, 5 at 440, 10 at 2,700, 20 at 16,306, 50 at 169,540, 100 at 978,157
create or replace function tank.xp_at(l int) returns bigint language sql immutable set search_path = '' as $$
  select round(30 * (greatest(least(l, 100), 1) - 1) + 10 * power(greatest(least(l, 100), 1) - 1, 2.5))::bigint
$$;
create or replace function tank.level_of(xp bigint) returns int language sql immutable set search_path = '' as $$
  select coalesce(max(l), 1) from generate_series(1, 100) as g(l) where tank.xp_at(l) <= xp
$$;
create or replace function tank.stage(l int) returns text language sql immutable set search_path = '' as $$
  select case when l >= 100 then 'Kraken' when l >= 90 then 'Leviathan' when l >= 75 then 'Ancient' when l >= 60 then 'Elder'
    when l >= 45 then 'Senior' when l >= 30 then 'Grown-up' when l >= 20 then 'Teen' when l >= 10 then 'Kid' when l >= 5 then 'Little one'
    else 'Hatchling' end
$$;
drop function if exists tank.eat_limit(int);
-- The XP a row of the ledger adds: what work earned. A task's pay and a one-time reward count; past work paid at hatching counts up
-- to level 10 (a Kid), so a long history starts him there at most. Spending adds nothing, nor the welcome pearls, nor what the
-- trader pays: a fish's sale is pearls already earned coming back, and counting it would let buying and selling fish raise his
-- level. Each row is added once and never changed, and a reward takes one row (ledger_bonus_once), so nothing sent again or
-- replayed grows him twice
create or replace function tank.xp_gain(p_what text, p_ref text, p_amount int) returns bigint language sql immutable set search_path = '' as $$
  select (case when p_amount <= 0 then 0 when p_what in ('task', 'bonus') then p_amount
    when p_what = 'head_start' and p_ref = 'past work' then least(p_amount, tank.xp_at(10)) else 0 end)::bigint
$$;
-- He grew by the pearls spent until 15 Dec 2026. Moving to the pearls earned keeps every tank's level and its way through it: once,
-- as xp_kept first arrives, each is given the XP that puts him where he stood on the curve before (level and share of it, on the
-- old curve, 5 x (level - 1)^2.45 pearls spent, fish not counted) beyond what his earnings already give. Pearls are untouched
create or replace function tank.old_xp_at(l int) returns numeric language sql immutable set search_path = '' as $$
  select round(5 * power(greatest(least(l, 100), 1) - 1, 2.45))
$$;
drop function if exists tank.keep_levels();
-- (`p_names` only these players, for the tests; null all)
create or replace function tank.keep_levels(p_names text[] default null) returns void language plpgsql set search_path = '' as $$
begin
  update tank.players p set xp_kept = greatest(0, ceil(w.at) - w.earned)::bigint
  from (select p2.name,
      case when o.l >= 100 then tank.xp_at(100)
        else tank.xp_at(o.l) + (tank.xp_at(o.l + 1) - tank.xp_at(o.l)) * (p2.xp - tank.old_xp_at(o.l)) / (tank.old_xp_at(o.l + 1) - tank.old_xp_at(o.l)) end as at,
      coalesce((select sum(tank.xp_gain(x.what, x.ref, x.amount)) from tank.ledger x where x.name = p2.name), 0) as earned
    from tank.players p2, lateral (select coalesce(max(g.l), 1) as l from generate_series(1, 100) g(l) where tank.old_xp_at(g.l) <= p2.xp) o) w
  where w.name = p.name and (p_names is null or p.name = any(p_names));
end $$;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'tank' and table_name = 'players' and column_name = 'xp_kept') then return; end if;
  alter table tank.players add column xp_kept bigint not null default 0 check (xp_kept >= 0);
  perform tank.keep_levels();
end $$;
-- His XP grows with each row that earns, with no limit a day beyond the day's pay itself, and one that takes him past a level stamps
-- when (level_up_at: the treasure chest opens). The ledger is only added to, so the XP is always what it earned and what was kept;
-- each load of this file sets it so again
drop trigger if exists spent on tank.ledger;
drop function if exists tank.spent();
drop function if exists tank.counts_xp(text, text);
create or replace function tank.earned() returns trigger language plpgsql set search_path = '' as $$
declare g bigint := tank.xp_gain(new.what, new.ref, new.amount);
begin
  if g = 0 then return null; end if;
  update tank.players set xp = xp + g,
    level_up_at = case when tank.level_of(xp + g) > tank.level_of(xp) then new.at else level_up_at end
  where name = new.name;
  return null;
end $$;
drop trigger if exists earned on tank.ledger;
create trigger earned after insert on tank.ledger for each row when (new.amount > 0) execute function tank.earned();
update tank.players p set xp = s.xp from (select p2.name, p2.xp_kept + coalesce((select sum(tank.xp_gain(l.what, l.ref, l.amount)) from tank.ledger l
  where l.name = p2.name), 0)::bigint as xp from tank.players p2) s where s.name = p.name and p.xp <> s.xp;
drop function if exists tank.task_pay(numeric);
-- The share of a task's pay the day's nth paid task gets: every task in full, however many came before it that day (there were
-- tiers: the first 12 in full, the next 12 half, the rest a quarter)
create or replace function tank.tier(n int) returns text language sql immutable set search_path = '' as $$
  select 'full'::text
$$;
create or replace function tank.tier_share(n int) returns numeric language sql immutable set search_path = '' as $$
  select 1::numeric
$$;
-- What finishing a task pays beside its minutes, and what the day's first finished task pays on top: most for someone who works a
-- little each day. (A task settled when finishing paid 10 pays the 15 more once, on a later press after more work)
create or replace function tank.finish_pay() returns int language sql immutable set search_path = '' as $$
  select 25
$$;
create or replace function tank.first_of_day() returns int language sql immutable set search_path = '' as $$
  select 50
$$;
-- Tasks pay with no daily limit (there was one of 1,200 a day)
drop function if exists tank.day_cap();
-- What each one-time reward pays, by its key (tank_bonus): set here, as the app only names the reward and never its pearls. Null
-- for a key that is no reward
create or replace function tank.bonus_pay(p_key text) returns int language sql immutable set search_path = '' as $$
  select case p_key when 'first_drawing' then 50 when 'first_intro' then 50 end
$$;
-- What marking a task done pays now, its delegated tasks' work already in its helper minutes (tank_done pays it, tank_preview shows
-- it). Its own part is 25 for finishing (tank.finish_pay) and a pearl a minute, at most 240; its helpers' part a pearl a minute, at
-- most 240; each over the task's whole life, so a press after more work pays only the minutes not yet paid, with no second 25. The
-- day's first task that takes a place in its tiers pays 50 more (tank.first_of_day). A press pays at
-- least 1: its first, and any after new paid work; one with under 2 minutes since the last press (own and helper) pays just that 1
-- and takes no place in the day's tiers, at most 40 such a day (`tiny`; past them it pays 0, `reason` tiny_limit). The first press with 2 minutes or more takes its place (`counts`, `n`, `tier`); a later one
-- pays in full, with no daily limit. A press with no new work pays that least 1 too, once its last press is 10 minutes old (so a
-- task that comes back with a new result always has a pearl to give); within 10 minutes it pays nothing (`payable` false)
create or replace function tank.due(s tank.sessions, d date, out payable boolean, out pay int, out helpers_paid int, out tier text, out n int,
  out capped boolean, out counts boolean, out tiny boolean, out reason text) language plpgsql stable set search_path = '' as $$
declare fresh numeric := (s.minutes - s.done_minutes) + (s.helper_minutes - s.done_helper_minutes); share numeric := 1; own_due int := 1; help_due int := 0;
begin
  payable := s.done_at is null or fresh > 0 or s.done_at <= tank.clock() - interval '10 minutes';
  pay := 0; helpers_paid := 0; capped := false; counts := false; tiny := fresh < 2;
  if not payable then return; end if;
  if tiny and coalesce((select x.n from tank.tiny_paid x where x.name = s.name and x.day = d), 0) >= 40 then
    reason := 'tiny_limit';
    return;
  end if;
  if not tiny then
    counts := not coalesce(s.counted, false);
    if counts then
      n := 1 + (select count(*) from tank.sessions where name = s.name and day = d and counted);
      tier := tank.tier(n);
      share := tank.tier_share(n);
    end if;
    own_due := floor((least(240, tank.finish_pay() + floor(s.minutes))::int - s.done_own_part) * share) + case when n = 1 then tank.first_of_day() else 0 end;
    help_due := floor((least(240, floor(s.helper_minutes))::int - s.done_helper_part) * share);
    if own_due + help_due < 1 then own_due := 1; end if;
  end if;
  helpers_paid := help_due;
  pay := own_due + help_due;
end $$;
-- What a task's delegated tasks add to its helper minutes: each one's own and helper minutes not yet settled, halved
create or replace function tank.children_minutes(who text, parent text, kids text[]) returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum((minutes - done_minutes) + (helper_minutes - done_helper_minutes)), 0) * 0.5 from tank.sessions
  where name = who and task <> parent and task = any(kids)
$$;

-- The person a leaderboard secret is, from the account that joined or a linked one; null when it is no one's
create or replace function tank.who(p_token text) returns text language sql stable set search_path = '' as $$
  with h as (select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') as h where length(coalesce(p_token, '')) between 1 and 200)
  select coalesce((select name from leaderboard.people where token_hash = (select h from h)), (select name from leaderboard.parts where token_hash = (select h from h)))
$$;
-- The player a secret is, locked so that one person's calls take turns, his tank brought up to the clock (tank.wake, whose auto
-- feeder may spend: so he is read again after); refused when it is no one's or has not hatched
create or replace function tank.player(p_token text) returns tank.players language plpgsql set search_path = '' as $$
declare who text := tank.who(p_token); p tank.players;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  select * into p from tank.players where name = who for update;
  if not found then raise exception 'not hatched yet' using errcode = '55000'; end if;
  perform tank.wake(p.name);
  select * into p from tank.players where name = who;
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

-- ---- The rules of the fish, the tanks and the cove ----

-- What the trader pays for a fish, grown `p_growth` of the way (0 to 1). Grown, a bought fish is worth its full cost (its price and
-- two meals of its food a day it takes to grow, a meal at the food's price) and a margin, 2% a day it takes to grow, at least 10%; a fish hatched from an
-- egg (or a secret one) is worth its food cost and the margin, and a quarter of its book value (its price, or a secret fish's
-- parents' prices together), as its egg cost nothing. Smaller, he pays from half its cost (just born) to all of it, the margin
-- growing in with it, so a fish sold young sells at a clear loss. A golden one is worth twice
drop function if exists tank.value(text, boolean);
create or replace function tank.value(p_species text, p_golden boolean, p_bred boolean default false, p_growth numeric default 1)
returns int language sql stable set search_path = '' as $$
  select round((b.cost * (0.5 + 0.5 * g.g) + b.earns * m.m * g.g) * case when p_golden then 2 else 1 end)::int
  from tank.species s join tank.items f on f.id = s.food left join tank.species pa on pa.id = s.a left join tank.species pb on pb.id = s.b,
    lateral (select greatest(0.10, 0.02 * s.days) as m) m,
    lateral (select least(1, greatest(0, coalesce(p_growth, 1))) as g) g,
    -- what it costs, and the part of it the margin is paid on (all of a bought fish's; a bred one's food)
    lateral (select case when p_bred or s.price is null then 2 * s.days * f.price + 0.25 * coalesce(s.price, pa.price + pb.price)
        else s.price + 2 * s.days * f.price end as cost,
      case when p_bred or s.price is null then 2 * s.days * f.price else s.price + 2 * s.days * f.price end as earns) b
  where s.id = p_species
$$;
-- The seconds a fish has grown since its fed_at: as long as its food lasted, up to now
create or replace function tank.ran(f tank.fish) returns numeric language sql stable set search_path = '' as $$
  select greatest(0, least(f.food_s, extract(epoch from tank.clock() - f.fed_at)))
$$;
-- The seconds of food left in its system now (24 h is full; 0 is hungry)
create or replace function tank.food_left(f tank.fish) returns numeric language sql stable set search_path = '' as $$
  select f.food_s - tank.ran(f)
$$;
-- The flakes it has room for now: each is 1.2 h of food, and it eats only whole ones that fit
create or replace function tank.room(f tank.fish) returns int language sql stable set search_path = '' as $$
  select floor((tank.stomach() - tank.food_left(f)) / 4320)::int
$$;
-- How far a fish has grown, 0 to 1: the seconds it grew while it had food in it, over its days
create or replace function tank.growth(f tank.fish) returns numeric language sql stable set search_path = '' as $$
  select case when f.grown_at is not null then 1::numeric
    else least(1, (f.grown_s + tank.ran(f)) / (s.days * 86400.0)) end
  from tank.species s where s.id = f.species
$$;
-- The season of a day (by the player's own day): spring March to May, summer June to August, autumn September to November
create or replace function tank.season(d date) returns text language sql immutable set search_path = '' as $$
  select case when extract(month from d) between 3 and 5 then 'spring' when extract(month from d) between 6 and 8 then 'summer'
    when extract(month from d) between 9 and 11 then 'autumn' else 'winter' end
$$;
-- Whether today, in his time zone, is the month and day he hatched (one hatched on 29 February has it on the 28th in other years)
create or replace function tank.hatch_day(p_hatched timestamptz, p_tz text) returns boolean language sql stable set search_path = '' as $$
  select coalesce(to_char(h, 'MM-DD') = to_char(d, 'MM-DD')
    or (to_char(h, 'MM-DD') = '02-29' and to_char(d, 'MM-DD') = '02-28' and extract(day from make_date(extract(year from d)::int, 3, 1) - 1) = 28), false)
  from (select (p_hatched at time zone p_tz)::date as h, tank.today(p_tz) as d) x
$$;
-- Whether a decoration of a season is sold now, to a player in that time zone who hatched then
create or replace function tank.on_sale(p_season text, p_tz text, p_hatched timestamptz) returns boolean language sql stable set search_path = '' as $$
  select case p_season when 'autumn' then tank.season(tank.today(p_tz)) = 'autumn' when 'winter' then tank.season(tank.today(p_tz)) = 'winter'
    when 'hatch_day' then tank.hatch_day(p_hatched, p_tz) else true end
$$;
create or replace function tank.decor_list(p_tz text, p_hatched timestamptz) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', coalesce(price, 0), 'season', season, 'on_sale_now', tank.on_sale(season, p_tz, p_hatched),
    'min_tank', min_tank) order by ord), '[]'::jsonb) from tank.items where kind = 'decor'
$$;
-- The last instant a fish can still eat. This is elapsed time, independent of the player's
-- days, the amount it ate and the compatibility fed_at in its app view.
create or replace function tank.starves_at(f tank.fish) returns timestamptz language sql stable set search_path = '' as $$
  select greatest(f.fed_at, f.born_at) + interval '168 hours'
$$;

-- The feeder serves a whole meal as each fish empties. Share a finite supply in time order,
-- even after a long absence, so visiting more often never changes who gets to eat.
create or replace function tank.auto_meals(who text) returns table(fid bigint, first_at timestamptz, meals int)
language plpgsql stable set search_path = '' as $$
declare placed timestamptz; t_now timestamptz := tank.clock();
begin
  select placed_at into placed from tank.owned where name = who and item = 'auto_feeder';
  if placed is null then return; end if;
  return query
    with due as (
      select f.id, s.food, st.flakes / 10 as supply, tank.starves_at(f) as deadline,
        greatest(f.fed_at + f.food_s * interval '1 second', placed, st.stocked_at) as starts
      from tank.fish f join tank.species s on s.id = f.species
        join tank.food_stock st on st.name = f.name and st.food = s.food
      where f.name = who and f.sold_at is null and f.died_at is null and st.flakes >= 10
    ), scheduled as (
      select d.id, d.starts, d.supply, row_number() over (partition by d.food order by meal, d.id) as turn
      from due d cross join lateral generate_series(d.starts,
        least(t_now, d.starts + (d.supply - 1) * interval '12 hours'), interval '12 hours') meal
      where d.starts <= d.deadline
    )
    select id, starts, count(*)::int from scheduled where turn <= supply group by id, starts;
end $$;

-- The owner saves this result under the player lock. Public reads and the board use the very
-- same calculation without spending flakes, recording deaths or needing the owner to be online.
create or replace function tank.fish_now(who text) returns setof tank.fish language plpgsql stable set search_path = '' as $$
declare t_now timestamptz := tank.clock(); r record; f tank.fish; remaining numeric;
begin
  for r in select x as fish, s.days * 86400 as total, a.first_at, a.meals
    from tank.fish x join tank.species s on s.id = x.species left join tank.auto_meals(who) a on a.fid = x.id
    where x.name = who and x.sold_at is null and x.died_at is null loop
    f := r.fish;
    if f.grown_at is null then
      remaining := r.total - f.grown_s;
      if remaining <= tank.ran(f) then
        f.grown_at := f.fed_at + remaining * interval '1 second';
      elsif r.meals > 0 and remaining - f.food_s <= least(r.meals * 43200.0, extract(epoch from t_now - r.first_at)) then
        f.grown_at := r.first_at + (remaining - f.food_s) * interval '1 second';
      end if;
      if f.grown_at is not null then f.grown_s := r.total;
      elsif r.meals > 0 then f.grown_s := f.grown_s + f.food_s + (r.meals - 1) * 43200.0;
      end if;
    end if;
    if r.meals > 0 then
      f.fed_at := r.first_at + (r.meals - 1) * interval '12 hours';
      f.food_s := 43200;
      f.eaten := f.eaten + r.meals * 10;
    end if;
    if t_now > tank.starves_at(f) then f.died_at := tank.starves_at(f) + interval '1 microsecond'; end if;
    return next f;
  end loop;
end $$;

-- His living fish (the cove's too), the fish his tank holds, the decorations standing in it (in the order they were placed) and
-- the slots it has for them, and his cove's size: 'big' once he owns the big one, 'small', or null
create or replace function tank.fish_count(who text) returns int language sql stable set search_path = '' as $$
  select count(*)::int from tank.fish_now(who) where died_at is null
$$;
create or replace function tank.cap(p_tank text) returns int language sql stable set search_path = '' as $$
  select cap from tank.items where id = p_tank and kind = 'tank'
$$;
create or replace function tank.slots(p_tank text) returns int language sql stable set search_path = '' as $$
  select slots from tank.items where id = p_tank and kind = 'tank'
$$;
-- Whether a decoration or a cove fits in a tank: the tank is its smallest one or bigger (tanks go up by their order)
create or replace function tank.fits(p_item text, p_tank text) returns boolean language sql stable set search_path = '' as $$
  select coalesce((select m.ord <= t.ord from tank.items i join tank.items m on m.id = i.min_tank, tank.items t where i.id = p_item and t.id = p_tank), true)
$$;
create or replace function tank.too_big(p_item text) returns text language sql stable set search_path = '' as $$
  select format('%s needs a %s tank or bigger', i.id, i.min_tank) from tank.items i where i.id = p_item
$$;
-- Where he moved each placed decoration: {id: {x, depth}}
create or replace function tank.decor_at(who text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(item, jsonb_build_object('x', at_x, 'depth', at_depth)), '{}'::jsonb) from tank.owned
  where name = who and placed_at is not null and at_x is not null and at_depth is not null
$$;
create or replace function tank.placed(who text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(o.item order by o.placed_at, i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item
  where o.name = who and i.kind = 'decor' and o.placed_at is not null
$$;
create or replace function tank.cove_of(who text) returns text language sql stable set search_path = '' as $$
  select case when exists (select 1 from tank.owned where name = who and item = 'cove_big') then 'big'
    when exists (select 1 from tank.owned where name = who and item = 'cove_small') then 'small' end
$$;
create or replace function tank.may_show(who text) returns boolean language sql stable set search_path = '' as $$
  select coalesce((select open_to_all or who = any(allowed) from tank.settings), false)
$$;

-- A fish as the app sees it (full) or a visitor (not): growth is the seconds it grew while it had food in it, over its days;
-- grown at 1. All fish need food. `fullness` falls from 1 (a day, `full_s`) to 0 at `full_until`.
-- A fish is then hungry and growth pauses. It `can_feed` while it has room for a flake (95% full or less),
-- and `room` is how many. (`fed_at` is when it would have had a whole meal to be as full: what older apps count 12 h from.)
-- `value` is what the trader pays now, `value_grown` once grown, and `cost` what it took: its price (none for a bred one) and
-- each flake it ate, a tenth of a meal's price
create or replace function tank.fish_view(f tank.fish, p_full boolean) returns jsonb language sql stable set search_path = '' as $$
  select case when p_full then jsonb_build_object('id', f.id, 'species', f.species, 'golden', f.golden, 'bred', f.bred, 'grown', g.grown,
      'growth', g.growth, 'hungry', g.left_s <= 0, 'fullness', g.fullness,
      'can_feed', g.room > 0, 'room', g.room, 'starves_at', tank.starves_at(f),
      'full_until', g.until, 'full_s', tank.stomach(), 'fed_at', g.until - interval '12 hours', 'grown_at', f.grown_at,
      'value', tank.value(f.species, f.golden, f.bred, tank.growth(f)), 'value_grown', tank.value(f.species, f.golden, f.bred),
      'cost', case when f.bred then 0 else g.price end + round(g.food * f.eaten / 10.0)::int,
      'pair_id', (select id from tank.pairs where ended_at is null and f.id in (a, b)))
    else jsonb_build_object('species', f.species, 'golden', f.golden, 'grown', g.grown,
      'growth', g.growth, 'hungry', g.left_s <= 0, 'fullness', g.fullness) end
  from (select s.days, coalesce(s.price, 0) as price, i.price as food, l.left_s, tank.room(f) as room,
      f.fed_at + f.food_s * interval '1 second' as until,
      round(l.left_s / tank.stomach(), 4)::float8 as fullness,
      case when k.grown then 1 else round((f.grown_s + tank.ran(f)) / (s.days * 86400.0), 4)::float8 end as growth, k.grown
    from tank.species s join tank.items i on i.id = s.food,
      lateral (select tank.food_left(f) as left_s) l,
      lateral (select f.grown_at is not null or f.grown_s + tank.ran(f) >= s.days * 86400 as grown) k
    where s.id = f.species) g
$$;
drop function if exists tank.ripen(text);
-- What the trader did today: he buys any fish, as many as you sell
create or replace function tank.trader(who text, d date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('sold_today', (select count(*) from tank.fish where name = who and sold_day = d)::int)
$$;
-- The time from a pair's last moment (made, or its egg opened and its rest over) to its next egg: 12 h to 7 days, drawn by the server
create or replace function tank.egg_wait() returns interval language sql volatile set search_path = '' as $$
  select interval '12 hours' + random() * (interval '7 days' - interval '12 hours')
$$;
-- An egg's child: a secret pair's own fish, always; else one of the parents' species, half and half, golden one time in 100 (a
-- shop species only)
create or replace function tank.child(sa text, sb text, out kid text, out golden boolean) language plpgsql volatile set search_path = '' as $$
declare g boolean;
begin
  select id into kid from tank.species where (a = sa and b = sb) or (a = sb and b = sa);
  if kid is not null then golden := false; return; end if;
  kid := case when random() < 0.5 then sa else sb end;
  g := random() < 0.01;
  golden := g and exists (select 1 from tank.species where id = kid and price is not null);
end $$;

-- Apply elapsed time once, even if another device or a background task wakes the tank first.
create or replace function tank.wake(who text) returns void language plpgsql set search_path = '' as $$
declare t_now timestamptz := tank.clock(); fed jsonb := '[]'; r record; f tank.fish; pr tank.pairs; c record; paused timestamptz;
begin
  select cove_paused_at into paused from tank.players where name = who for update;
  if not found then return; end if;
  for r in select x as fish, s.food, x.eaten - old.eaten as used
    from tank.fish_now(who) x join tank.fish old on old.id = x.id join tank.species s on s.id = x.species
    where x.died_at is not null or x.eaten <> old.eaten or x.grown_at is distinct from old.grown_at order by x.id loop
    f := r.fish;
    update tank.fish set grown_at = f.grown_at, grown_s = f.grown_s, fed_at = f.fed_at, food_s = f.food_s,
      eaten = f.eaten, died_at = f.died_at where id = f.id;
    if r.used > 0 then
      update tank.food_stock set flakes = flakes - r.used where name = who and food = r.food;
      if f.died_at is null then fed := fed || to_jsonb(f.id); end if;
    end if;
  end loop;
  -- A pair can have laid an egg before either parent died during the absence. Already laid eggs stay.
  for pr in select * from tank.pairs p where p.name = who and p.ended_at is null and p.next_egg_at <= t_now and paused is null
    and not exists (select 1 from tank.fish x where x.id in (p.a, p.b) and x.died_at <= p.next_egg_at)
    order by p.next_egg_at, p.id for update loop
    select * into c from tank.child((select species from tank.fish where id = pr.a), (select species from tank.fish where id = pr.b));
    insert into tank.eggs(name, pair_id, species, golden, laid_at, ready_at) values (who, pr.id, c.kid, c.golden, pr.next_egg_at, pr.next_egg_at + interval '12 hours');
    update tank.pairs set laid_at = pr.next_egg_at, next_egg_at = null where id = pr.id;
  end loop;
  update tank.pairs p set ended_at = least(a.died_at, b.died_at), next_egg_at = null
    from tank.fish a, tank.fish b where p.name = who and p.ended_at is null and a.id = p.a and b.id = p.b
    and (a.died_at is not null or b.died_at is not null);
  perform set_config('tank.auto_fed', jsonb_build_object('name', who, 'fed', fed)::text, true);
end $$;

-- Unusual earning, checked when a task pays, hides a tank until someone looks at it (tank.look): more than 40 paid tasks in a day, or more than 20 paid hours in a day. Only what came after the last look counts
create or replace function tank.watch(who text, d date) returns void language plpgsql set search_path = '' as $$
declare p tank.players; since timestamptz; why text;
begin
  select * into p from tank.players where name = who;
  if not found or p.hidden then return; end if;
  since := coalesce(p.looked_at, '-infinity');
  if (select count(*) from tank.sessions where name = who and day = d and counted and paid > 0 and done_at > since) > 40 then why := 'more than 40 paid tasks in a day';
  elsif (select coalesce(sum(minutes), 0) from tank.sessions where name = who and day = d and counted and done_at > since) > 20 * 60 then
    why := 'more than 20 paid hours in a day';
  end if;
  if why is not null then update tank.players set hidden = true, hidden_reason = why, hidden_at = tank.clock() where name = who; end if;
end $$;

-- No foods (kept empty for older apps); the wardrobe, with its prices, the level each comes from, and whether it is earned rather than bought; the fish
-- (with what the trader pays for each), fish food, tanks, decorations (on sale now by UTC here; by the player's own day in his
-- state) and coves
create or replace function tank.catalogue() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'foods', '[]'::jsonb,
    'wardrobe', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'slot', kind, 'price', price, 'level', level, 'earned', earned) order by ord), '[]'::jsonb)
      from tank.items where kind in ('hat', 'glasses', 'neck', 'held', 'effect')),
    'fish', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rarity', rarity, 'price', price, 'days', days, 'food', food, 'value', tank.value(id, false), 'value_bred', tank.value(id, false, true))
      order by ord), '[]'::jsonb) from tank.species where price is not null),
    'secret', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rarity', rarity, 'value', tank.value(id, false), 'days', days, 'food', food)
      order by ord), '[]'::jsonb) from tank.species where price is null),
    'fish_foods', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', price) order by ord), '[]'::jsonb) from tank.items where kind = 'fishfood'),
    'tanks', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', coalesce(price, 0), 'cap', cap, 'slots', slots) order by ord), '[]'::jsonb)
      from tank.items where kind = 'tank'),
    'decor', tank.decor_list('UTC', null),
    'coves', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', price, 'pairs', pairs, 'min_tank', min_tank) order by ord), '[]'::jsonb)
      from tank.items where kind = 'cove'))
$$;

-- Everything the app shows of a person's tank
create or replace function tank.state_of(who text) returns jsonb language plpgsql stable set search_path = '' as $$
declare p tank.players; l int; d date; cove text; fed jsonb := nullif(current_setting('tank.auto_fed', true), '')::jsonb;
begin
  select * into p from tank.players where name = who;
  if not found then
    return jsonb_build_object('joined', true, 'hatched', false, 'catalogue', tank.catalogue(), 'server_now', tank.clock());
  end if;
  l := tank.level_of(p.xp);
  d := tank.today(p.tz);
  cove := tank.cove_of(who);
  return jsonb_build_object('joined', true, 'hatched', true, 'hatched_at', p.hatched_at, 'tz', p.tz, 'day', d,
    'pearls', tank.pearls(who), 'xp', p.xp, 'level', l, 'stage', tank.stage(l),
    'level_xp', tank.xp_at(l), 'next_xp', case when l < 100 then tank.xp_at(l + 1) end, 'head_start_level', p.head_start_level,
    'head_start_pearls', coalesce((select sum(amount) from tank.ledger where name = who and what = 'head_start'), 0),
    'to_next', case when l < 100 then tank.xp_at(l + 1) - p.xp end,
    'earned_today', coalesce((select sum(amount) from tank.ledger where name = who and day = d and what = 'task'), 0),
    'tasks_today', (select count(*) from tank.sessions where name = who and day = d and counted),
    'owned', (select coalesce(jsonb_agg(o.item order by i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item
      where o.name = who and i.kind in ('hat', 'glasses', 'neck', 'held', 'effect')),
    'wearing', jsonb_build_object('hat', p.hat, 'glasses', p.glasses, 'neck', p.neck, 'held', p.held, 'effect', p.effect),
    'tank', p.tank,
    'decorations', tank.placed(who),
    'catalogue', jsonb_set(tank.catalogue(), '{decor}', tank.decor_list(p.tz, p.hatched_at)), 'server_now', tank.clock())
  || jsonb_build_object(
    'tanks_owned', (select coalesce(jsonb_agg(o.item order by i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item where o.name = who and i.kind = 'tank'),
    'tank_cap', tank.cap(p.tank), 'decor_slots', tank.slots(p.tank),
    'decor_owned', (select coalesce(jsonb_agg(o.item order by i.ord), '[]'::jsonb) from tank.owned o join tank.items i on i.id = o.item where o.name = who and i.kind = 'decor'),
    'fish', (select coalesce(jsonb_agg(tank.fish_view(f, true) order by f.id), '[]'::jsonb) from tank.fish f where f.name = who and f.sold_at is null and f.died_at is null),
    -- Keep the latest tankful for the owner's devices, even when a background tick saw the loss first.
    'fish_losses', (select coalesce(jsonb_agg(loss order by loss.died_at desc, loss.id desc), '[]'::jsonb) from
      (select id, species, golden, died_at from tank.fish where name = who and died_at is not null order by died_at desc, id desc limit 40) loss),
    -- the flakes he holds, and (for older apps, which count servings) the whole meals they make
    'food_flakes', (select coalesce(jsonb_object_agg(i.id, coalesce(f.flakes, 0)), '{}'::jsonb) from tank.items i
      left join tank.food_stock f on f.food = i.id and f.name = who where i.kind = 'fishfood'),
    'food_stock', (select coalesce(jsonb_object_agg(i.id, coalesce(f.flakes, 0) / 10), '{}'::jsonb) from tank.items i
      left join tank.food_stock f on f.food = i.id and f.name = who where i.kind = 'fishfood'),
    'trader', tank.trader(who, d),
    'decor_at', tank.decor_at(who),
    'cove', case when cove is not null then jsonb_build_object('size', cove, 'fits', p.cove_paused_at is null,
      'pairs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'a', a, 'b', b,
          'resting', next_egg_at is null or coalesce(tank.clock() < laid_at + interval '24 hours', false)) order by id), '[]'::jsonb)
        from tank.pairs where name = who and ended_at is null),
      'eggs', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'pair_id', e.pair_id, 'rarity', s.rarity, 'golden', e.golden, 'laid_at', e.laid_at,
          'ready_at', e.ready_at, 'ready', tank.clock() >= e.ready_at) order by e.id), '[]'::jsonb)
        from tank.eggs e join tank.species s on s.id = e.species where e.name = who and e.opened_at is null)) end,
    'auto_fed', case when fed->>'name' = who then fed->'fed' else '[]'::jsonb end,
    'book', jsonb_build_object(
      'seen', (select coalesce(jsonb_agg(b.species order by s.ord), '[]'::jsonb) from tank.book b join tank.species s on s.id = b.species where b.name = who),
      'total', (select count(*) from tank.species),
      'pairs', (select coalesce(jsonb_object_agg(s.id, jsonb_build_array(s.a, s.b)), '{}'::jsonb) from tank.book b join tank.species s on s.id = b.species
        where b.name = who and s.a is not null)),
    'season', tank.season(d), 'hatch_day', tank.hatch_day(p.hatched_at, p.tz), 'level_up_at', p.level_up_at,
    'public', jsonb_build_object('shown', p.shown, 'hidden', p.hidden, 'may_show', tank.may_show(who)));
end $$;

-- ---- What the app calls ----

-- The tank as it is, brought up to the clock first (fish grown, the auto feeder, eggs laid: so it may write, and is safe to call any
-- time): {joined: false} for a secret that is no one's
create or replace function public.tank_state(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare who text := tank.who(p_token);
begin
  if who is null then return jsonb_build_object('joined', false, 'server_now', tank.clock()); end if;
  perform tank.wake(who);
  return tank.state_of(who);
end $$;

-- Hatch, once, in the person's time zone (kept for good). He hatches at the level his past work earned (its pearls up to level 10,
-- tank.xp_gain; the welcome adds none), level 1 with none. Past work pays pearls: their work on the board until now, all their accounts' and all time, a pearl a minute, at most 10,000 (a long
-- history gives a good start without buying the early game outright), one head_start row in the ledger on his first day (not a task's: it counts toward no day's limits). Everyone also gets
-- 100 welcome pearls, a second head_start row, enough for a first fish and its flakes. Hatching again pays nothing. He starts in
-- the bowl, owning nothing else: every tank and decoration after it is bought
create or replace function public.tank_hatch(p_token text, p_tz text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who text := tank.who(p_token); ms numeric; pay int; n int;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  if p_tz is null or length(p_tz) > 64 or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'bad time zone' using errcode = '22023';
  end if;
  select leaderboard.num(leaderboard.whole(p, 'all')->'work') into ms from leaderboard.people p where p.name = who;
  ms := coalesce(ms, 0);
  pay := least(10000, floor(ms / 60000))::int;
  insert into tank.players(name, hatched_at, tz, xp, head_start_level, tank, shown) values (who, tank.clock(), p_tz, 0, 1, 'bowl', true) on conflict (name) do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    perform tank.wake(who);
    return tank.state_of(who) || jsonb_build_object('hatched_now', false);
  end if;
  insert into tank.owned(name, item, got_at, placed_at) values (who, 'bowl', tank.clock(), null);
  if pay > 0 then
    insert into tank.ledger(name, at, day, amount, what, ref) values (who, tank.clock(), tank.today(p_tz), pay, 'head_start', 'past work');
  end if;
  insert into tank.ledger(name, at, day, amount, what, ref) values (who, tank.clock(), tank.today(p_tz), 100, 'head_start', 'welcome');
  update tank.players set head_start_level = tank.level_of(xp), level_up_at = null where name = who;
  return tank.state_of(who) || jsonb_build_object('hatched_now', true, 'head_start_hours', round(ms / 3600000, 1), 'head_start_pearls', pay + 100);
end $$;

-- A task began (or goes on): its session opens on the server's clock, or stays as it is. A waiting task just stops ticking. A task
-- marked done that works again goes on from here: its wall clock starts again now
create or replace function public.tank_task_start(p_token text, p_task text, p_kind text default 'work') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions;
begin
  if p_kind is null or p_kind !~ '^[a-z]{1,20}$' then raise exception 'bad task kind' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t for update;
  if found then
    perform tank.resume(s);
    return tank.state_of(p.name) || jsonb_build_object('task', t, 'started', false, 'done', s.done_at is not null, 'minutes', s.minutes);
  end if;
  if (select count(*) from tank.sessions where name = p.name and done_at is null and coalesce(ticked_at, started_at) > tank.clock() - interval '1 day') >= 64 then
    raise exception 'too many open tasks' using errcode = '54000';
  end if;
  insert into tank.sessions(name, task, kind, started_at) values (p.name, t, p_kind, tank.clock());
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'started', true, 'done', false, 'minutes', 0);
end $$;

-- Work on a task after it was marked done: the first call since the press stamps when it resumed and its own minutes then
create or replace function tank.resume(s tank.sessions) returns tank.sessions language plpgsql set search_path = '' as $$
begin
  if s.done_at is not null and (s.resumed_at is null or s.resumed_at < s.done_at) then
    update tank.sessions set resumed_at = tank.clock(), resumed_minutes = minutes where name = s.name and task = s.task returning * into s;
  end if;
  return s;
end $$;

-- A task's minute: its own minute is paid when its tool calls or words went up since its last tick, within the minutes since it
-- began (or since it worked again after Mark as done); each of its helpers whose counts went up adds half a helper minute (up to 8),
-- which its own wall clock does not limit, as helpers work side by side. Nothing when its counts went down, before 50 seconds have
-- passed since its last paid tick, or when 8 other tasks of the person's were paid in the last 60 seconds. `why` says which
create or replace function public.tank_tick(p_token text, p_task text, p_calls int, p_words int, p_helpers int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions; t_now timestamptz := tank.clock(); own numeric := 0; help numeric := 0;
  why text; room numeric;
begin
  if p_calls is null or p_words is null or p_calls < 0 or p_words < 0 then raise exception 'bad counts' using errcode = '22023'; end if;
  if coalesce(p_helpers, 0) not between 0 and 1000 then raise exception 'bad helpers' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t for update;
  if not found then return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', 0, 'minutes', 0, 'helper_minutes', 0, 'why', 'unknown task'); end if;
  s := tank.resume(s);
  if p_calls < s.calls or p_words < s.words then why := 'counts went down';
  else
    own := case when p_calls > s.calls or p_words > s.words then 1 else 0 end;
    help := 0.5 * least(coalesce(p_helpers, 0), 8);
    if own + help = 0 then why := 'idle';
    elsif t_now - coalesce(s.paid_at, s.started_at) < interval '50 seconds' then own := 0; help := 0; why := 'too soon';
    elsif (select count(*) from tank.sessions where name = p.name and task <> t and paid_at > t_now - interval '60 seconds') >= 8 then
      own := 0; help := 0; why := 'eight at once';
    else
      room := case when s.done_at is null then floor(extract(epoch from t_now - s.started_at) / 30) / 2 - s.minutes
        else floor(extract(epoch from t_now - s.resumed_at) / 30) / 2 - (s.minutes - s.resumed_minutes) end;
      if room < own then own := greatest(room, 0); end if;
      why := case when own + help > 0 then 'paid' else 'ahead of the clock' end;
    end if;
  end if;
  update tank.sessions set calls = p_calls, words = p_words, ticked_at = t_now, minutes = minutes + own, helper_minutes = helper_minutes + help,
    paid_at = case when own + help > 0 then t_now else paid_at end where name = p.name and task = t;
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', own + help, 'minutes', s.minutes + own, 'helper_minutes', s.helper_minutes + help,
    'why', why);
end $$;

-- Mark a task done: it pays what tank.due says (`tier`: full, half or quarter, `task_no`: its place in the day, when it takes one;
-- `helpers_paid`: the pearls from its helpers; `minutes` and `helper_minutes`: the work this press paid for). `p_children`, the
-- tasks it delegated, add their work not yet paid to its helper minutes, halved, and are marked done with it, paying nothing
-- themselves and taking no place in the day's tiers (one unknown or with nothing new adds nothing). A press with no new work:
-- paid 0 and already true
drop function if exists public.tank_done(text, text);
create or replace function public.tank_done(p_token text, p_task text, p_children text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := tank.task_id(p_task); p tank.players; s tank.sessions; t_now timestamptz := tank.clock(); d date; r record; kids text[];
begin
  if coalesce(cardinality(p_children), 0) > 200 then raise exception 'too many delegated tasks: at most 200' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into s from tank.sessions where name = p.name and task = t for update;
  if not found then raise exception 'unknown task: start it first' using errcode = '22023'; end if;
  d := tank.today(p.tz);
  kids := array(select k from unnest(coalesce(p_children, '{}')) k where k is not null and k <> t);
  perform 1 from tank.sessions where name = p.name and task = any(kids) order by task for update;
  s.helper_minutes := s.helper_minutes + tank.children_minutes(p.name, t, kids);
  update tank.sessions set done_at = t_now, day = coalesce(day, d), counted = coalesce(counted, false), paid = coalesce(paid, 0),
    done_minutes = minutes, done_helper_minutes = helper_minutes, done_own_part = least(240, tank.finish_pay() + floor(minutes))::int,
    done_helper_part = least(240, floor(helper_minutes))::int
    where name = p.name and task = any(kids) and (done_at is null or minutes > done_minutes or helper_minutes > done_helper_minutes);
  select * into r from tank.due(s, d);
  if not r.payable then
    return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', 0, 'minutes', 0, 'helper_minutes', 0, 'helpers_paid', 0, 'already', true,
      'tier', null, 'task_no', null, 'capped', false, 'reason', null);
  end if;
  update tank.sessions set done_at = t_now, day = case when r.counts or day is null then d else day end, counted = coalesce(counted, false) or r.counts,
    paid = coalesce(paid, 0) + r.pay, helper_minutes = s.helper_minutes, done_minutes = minutes, done_helper_minutes = s.helper_minutes,
    done_own_part = least(240, tank.finish_pay() + floor(minutes))::int, done_helper_part = least(240, floor(s.helper_minutes))::int
    where name = p.name and task = t;
  if r.pay > 0 then
    insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, d, r.pay, 'task', t);
    if r.tiny then
      insert into tank.tiny_paid as x (name, day, n) values (p.name, d, 1) on conflict (name, day) do update set n = x.n + 1;
    end if;
    perform tank.watch(p.name, d);
  end if;
  return tank.state_of(p.name) || jsonb_build_object('task', t, 'paid', r.pay, 'minutes', s.minutes - s.done_minutes,
    'helper_minutes', s.helper_minutes - s.done_helper_minutes, 'helpers_paid', r.helpers_paid, 'already', false, 'tier', r.tier, 'task_no', r.n,
    'capped', r.capped, 'reason', r.reason);
end $$;

-- A one-time reward for a first step in the app (`p_key`: tank.bonus_pay holds each and what it pays): one bonus row in the ledger,
-- on his day, which its index lets in once, so it is safe to send again after a lost answer. Not a task's: it counts toward no
-- day's limits and no unusual earning, and is spent like any pearl. Again: paid 0 and already true
create or replace function public.tank_bonus(p_token text, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pay int := tank.bonus_pay(p_key); p tank.players; n int;
begin
  if pay is null then raise exception 'unknown bonus' using errcode = '22023'; end if;
  p := tank.player(p_token);
  insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, tank.clock(), tank.today(p.tz), pay, 'bonus', p_key)
  on conflict (name, ref) where what = 'bonus' do nothing;
  get diagnostics n = row_count;
  return tank.state_of(p.name) || jsonb_build_object('bonus', p_key, 'paid', pay * n, 'already', n = 0);
end $$;

-- Codopus is not fed: he grows by the pearls spent. Kept so an older app is told so
create or replace function public.tank_feed(p_token text, p_food text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'Codopus isn''t fed any more: he grows with every pearl you earn' using errcode = '42501';
end $$;

-- Buy a piece of the wardrobe, a tank, a decoration or a breeding cove, once; an earned piece is claimed free once its level is
-- reached (the medal once the fish book holds every fish). A bigger tank is moved into; a decoration stands in the tank if it has
-- room, else is put away; a seasonal one is sold only in its season. A decoration or a cove too big for the tank he is in is
-- refused (tank.fits). Moving into a bigger tank brings back what an earlier move put away (tank.move_into). Again: bought false,
-- already true
create or replace function public.tank_buy(p_token text, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; l int; has bigint; t_now timestamptz := tank.clock(); cost int; moved boolean := false; placed boolean := false;
  went jsonb := '{}';
begin
  select * into i from tank.items where id = tank.item_id(p_item) and kind in ('hat', 'glasses', 'neck', 'held', 'effect', 'tank', 'decor', 'cove');
  if not found then raise exception 'unknown item' using errcode = '22023'; end if;
  p := tank.player(p_token);
  if exists (select 1 from tank.owned where name = p.name and item = i.id)
    or (i.id = 'cove_small' and exists (select 1 from tank.owned where name = p.name and item = 'cove_big')) then
    return tank.state_of(p.name) || jsonb_build_object('item', i.id, 'bought', false, 'already', true, 'spent', 0);
  end if;
  if i.kind in ('hat', 'glasses', 'neck', 'held', 'effect') then
    l := tank.level_of(p.xp);
    if i.id = 'medal' then
      if (select count(*) from tank.book where name = p.name) < (select count(*) from tank.species) then
        raise exception '% cannot be earned yet', i.id using errcode = '42501';
      end if;
    elsif i.level is null then raise exception '% cannot be earned yet', i.id using errcode = '42501';
    elsif l < i.level then raise exception '% % at level %', i.id, case when i.earned then 'is earned' else 'unlocks' end, i.level using errcode = '42501';
    end if;
  elsif i.kind = 'decor' and not tank.on_sale(i.season, p.tz, p.hatched_at) then
    raise exception '% is sold only %', i.id, case i.season when 'autumn' then 'in autumn (September to November)' when 'winter' then 'in winter (December to February)'
      else 'on his hatch day' end using errcode = '42501';
  end if;
  if i.kind in ('decor', 'cove') and not tank.fits(i.id, p.tank) then
    raise exception '%', tank.too_big(i.id) using errcode = '42501';
  end if;
  cost := case when i.earned then 0 else coalesce(i.price, 0) end;
  if cost > 0 then
    has := tank.pearls(p.name);
    if has < cost then raise exception 'not enough pearls: % costs %, you have %', i.id, cost, has using errcode = '54000'; end if;
    insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, tank.today(p.tz), -cost, 'item', i.id);
  end if;
  placed := i.kind = 'decor' and jsonb_array_length(tank.placed(p.name)) < tank.slots(p.tank);
  insert into tank.owned(name, item, got_at, placed_at) values (p.name, i.id, t_now, case when placed then t_now end);
  if i.kind = 'tank' and i.cap > tank.cap(p.tank) then
    went := tank.move_into(p.name, i.id);
    moved := true;
  elsif placed and i.id = 'auto_feeder' then
    perform tank.wake(p.name);
  end if;
  return tank.state_of(p.name) || went || jsonb_build_object('item', i.id, 'bought', true, 'already', false, 'spent', cost, 'moved', moved, 'placed', placed);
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

-- What each task would pay if marked done now, exactly as tank_done would (tank.due, with the work of the tasks it delegated, given
-- in `p_children` as {task id: [delegated task ids]}): {task id: pearls}, 0 for one with no new work. One the server has not seen
-- yet shows what it pays once the app starts it and marks it done (the least, 1). Reads only
drop function if exists public.tank_preview(text, text[]);
create or replace function public.tank_preview(p_token text, p_tasks text[], p_children jsonb default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who text := tank.who(p_token); p tank.players; d date; out jsonb := '{}'; t text; s tank.sessions; kids text[]; pay int;
begin
  if who is null then raise exception 'not joined: this secret is no one''s on the leaderboard' using errcode = '28000'; end if;
  if coalesce(cardinality(p_tasks), 0) > 64 then raise exception 'too many tasks: at most 64' using errcode = '22023'; end if;
  if p_children is not null and (jsonb_typeof(p_children) <> 'object' or exists (select 1 from jsonb_each(p_children) e
      where case when jsonb_typeof(e.value) = 'array' then jsonb_array_length(e.value) > 200 else true end)) then
    raise exception 'bad delegated tasks: {task: [task ids]}, at most 200 each' using errcode = '22023';
  end if;
  select * into p from tank.players where name = who;
  if found then d := tank.today(p.tz); end if;
  foreach t in array coalesce(p_tasks, '{}') loop
    continue when t is null;
    pay := 0;
    if p.name is not null then
      select * into s from tank.sessions where name = who and task = t;
      if not found then
        s := null;
        s.name := who; s.task := t; s.minutes := 0; s.helper_minutes := 0; s.done_minutes := 0; s.done_helper_minutes := 0; s.done_own_part := 0;
        s.done_helper_part := 0;
      end if;
      kids := array(select k from jsonb_array_elements_text(coalesce(p_children -> t, '[]')) k where k is not null);
      s.helper_minutes := s.helper_minutes + tank.children_minutes(who, t, kids);
      pay := (tank.due(s, d)).pay;
    end if;
    out := out || jsonb_build_object(t, pay);
  end loop;
  return out;
end $$;

-- ---- What the app calls: fish ----

-- Buy a fish from the shop, as many as his tank holds: it arrives full (12 h of food in it), and goes in the fish book
create or replace function public.tank_fish_buy(p_token text, p_species text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s tank.species; p tank.players; d date; has bigint; t_now timestamptz := tank.clock(); fid bigint; new_one int;
begin
  select * into s from tank.species where id = tank.item_id(p_species) and price is not null;
  if not found then raise exception 'unknown fish' using errcode = '22023'; end if;
  p := tank.player(p_token);
  d := tank.today(p.tz);
  if tank.fish_count(p.name) >= tank.cap(p.tank) then
    raise exception 'the tank is full: the % holds % fish', p.tank, tank.cap(p.tank) using errcode = '42501';
  end if;
  has := tank.pearls(p.name);
  if has < s.price then raise exception 'not enough pearls: % costs %, you have %', s.id, s.price, has using errcode = '42501'; end if;
  insert into tank.fish(name, species, born_at, day, fed_at, grown_s, food_s) values (p.name, s.id, t_now, d, t_now, 0, 43200) returning id into fid;
  insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, d, -s.price, 'item', s.id);
  insert into tank.book(name, species, seen_at) values (p.name, s.id, t_now) on conflict do nothing;
  get diagnostics new_one = row_count;
  return tank.state_of(p.name) || jsonb_build_object('fish_id', fid, 'spent', s.price, 'discovered', new_one > 0);
end $$;

-- Fish are no longer fed one by one for pearls: food is dropped from his supply (tank_food_drop). Kept, refusing, for older apps
create or replace function public.tank_fish_feed(p_token text, p_fish bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform tank.player(p_token);
  raise exception 'fish are fed by dropping food from the Food tab' using errcode = '42501';
end $$;

-- A call the app sent with its own key, done once: tank.once_seen gives what it answered the first time (the call then returns
-- that, taking nothing again), or null when it is new and now claimed (a second copy sent at once waits for the first to end);
-- tank.once_keep saves the answer. With no key every call is new
create or replace function tank.once_seen(who text, p_key text) returns jsonb language plpgsql set search_path = '' as $$
declare n int;
begin
  if p_key is null then return null; end if;
  if length(p_key) not between 8 and 80 then raise exception 'a request key is 8 to 80 characters' using errcode = '22023'; end if;
  delete from tank.once where name = who and at < tank.clock() - interval '7 days';
  insert into tank.once(name, key, at) values (who, p_key, tank.clock()) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 1 then return null; end if;
  return coalesce((select result from tank.once where name = who and key = p_key), '{}'::jsonb) || jsonb_build_object('repeat', true);
end $$;
create or replace function tank.once_keep(who text, p_key text, p_result jsonb) returns jsonb language plpgsql set search_path = '' as $$
begin
  if p_key is not null then update tank.once set result = p_result where name = who and key = p_key; end if;
  return p_result;
end $$;

-- Top up a fish food: `p_count` meals of 10 flakes (1 to 100; the Food tab's pack is 10 meals, 100 flakes) at its price a
-- meal, into his supply. Spending, so it adds to his XP. `servings` (whole meals held) is for older apps. With `p_key`, done once
drop function if exists public.tank_food_buy(text, text, int);
create or replace function public.tank_food_buy(p_token text, p_food text, p_count int default 10, p_key text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; has bigint; cost bigint; left_now int; seen jsonb;
begin
  select * into i from tank.items where id = tank.item_id(p_food) and kind = 'fishfood';
  if not found then raise exception 'unknown fish food' using errcode = '22023'; end if;
  if p_count is null or p_count not between 1 and 100 then raise exception 'buy 10 to 1000 flakes, 10 at a time' using errcode = '22023'; end if;
  p := tank.player(p_token);
  seen := tank.once_seen(p.name, p_key);
  if seen is not null then return tank.state_of(p.name) || seen; end if;
  cost := i.price::bigint * p_count;
  has := tank.pearls(p.name);
  if has < cost then raise exception 'not enough pearls: % flakes of % cost %, you have %', p_count * 10, i.id, cost, has using errcode = '54000'; end if;
  insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, tank.clock(), tank.today(p.tz), -cost, 'fishfood', i.id || ':x' || p_count);
  insert into tank.food_stock as f (name, food, flakes, stocked_at) values (p.name, i.id, p_count * 10, tank.clock())
  on conflict (name, food) do update set flakes = f.flakes + p_count * 10, stocked_at = excluded.stocked_at returning flakes into left_now;
  -- An empty feeder can serve a hungry fish now, never back when the food ran out.
  if exists (select 1 from tank.auto_meals(p.name)) then
    perform tank.wake(p.name);
    select flakes into left_now from tank.food_stock where name = p.name and food = i.id;
  end if;
  return tank.state_of(p.name) || tank.once_keep(p.name, p_key,
    jsonb_build_object('food', i.id, 'bought', p_count * 10, 'spent', cost, 'flakes', left_now, 'servings', left_now / 10));
end $$;

-- Sprinkle `p_flakes` flakes of a fish food in the tank (1 to 100, as many as he holds), each one from his supply. They go to the
-- fish that eat it and have room (95% full or less), the emptiest first (of the empty, the one empty longest),
-- each as many as fit: every flake is 1.2 h
-- more food in it (5% fuller), at once, and it grows while that lasts. Flakes no fish had room for are wasted. `ate` says which
-- fish ate how many, how full each is now and whether it is `full` (no room for another), `fed` the fish that ate, `wanted` the
-- flakes all of them had room for before. Refused, nothing taken, with none left or no fish with room. Older apps drop a serving
-- at a time: with no count it is 10 flakes. With `p_key`, done once: sent again it answers as it did and takes nothing
drop function if exists public.tank_food_drop(text, text);
drop function if exists public.tank_food_drop(text, text, int);
create or replace function public.tank_food_drop(p_token text, p_food text, p_flakes int default 10, p_key text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; t_now timestamptz := tank.clock(); has int; n int; rest int; wanted int; left_now int; r record; give int;
  ate jsonb := '[]'; fed jsonb := '[]'; seen jsonb; food_now numeric;
begin
  select * into i from tank.items where id = tank.item_id(p_food) and kind = 'fishfood';
  if not found then raise exception 'unknown fish food' using errcode = '22023'; end if;
  if p_flakes is null or p_flakes not between 1 and 100 then raise exception 'sprinkle 1 to 100 flakes' using errcode = '22023'; end if;
  p := tank.player(p_token);
  seen := tank.once_seen(p.name, p_key);
  if seen is not null then return tank.state_of(p.name) || seen; end if;
  has := coalesce((select flakes from tank.food_stock where name = p.name and food = i.id for update), 0);
  if has < 1 then raise exception 'no % left: top it up first', i.id using errcode = '54000'; end if;
  n := least(p_flakes, has);
  rest := n;
  wanted := 0;
  for r in select x.id, tank.food_left(x) as left_s, tank.ran(x) as ran, tank.room(x) as room from tank.fish x join tank.species s on s.id = x.species
    where x.name = p.name and x.sold_at is null and x.died_at is null and s.food = i.id and tank.room(x) > 0
    order by tank.food_left(x), x.fed_at + x.food_s * interval '1 second', x.id for update of x loop
    wanted := wanted + r.room;
    give := least(rest, r.room);
    continue when give = 0;
    food_now := least(tank.stomach(), r.left_s + give * 4320);
    update tank.fish set grown_s = case when grown_at is null then grown_s + r.ran else grown_s end, food_s = food_now, fed_at = t_now, eaten = eaten + give where id = r.id;
    fed := fed || to_jsonb(r.id);
    ate := ate || jsonb_build_object('fish', r.id, 'bites', give, 'fullness', round(food_now / tank.stomach(), 4)::float8, 'full', r.room = give);
    rest := rest - give;
  end loop;
  if wanted = 0 then raise exception 'no fish wants % now: no fish has room for this food', i.id using errcode = '42501'; end if;
  update tank.food_stock set flakes = flakes - n where name = p.name and food = i.id returning flakes into left_now;
  return tank.state_of(p.name) || tank.once_keep(p.name, p_key, jsonb_build_object('ate', ate, 'fed', fed, 'wanted', wanted, 'food', i.id,
    'dropped', n, 'wasted', rest, 'flakes', left_now, 'servings', left_now / 10));
end $$;

-- Sell a fish, not in the cove, to the trader, at any size: he pays its value as grown so far (tank.value), as many as you sell
create or replace function public.tank_fish_sell(p_token text, p_fish bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players; d date; t_now timestamptz := tank.clock(); f tank.fish; v int;
begin
  p := tank.player(p_token);
  d := tank.today(p.tz);
  select * into f from tank.fish where id = p_fish and name = p.name and sold_at is null and died_at is null for update;
  if not found then raise exception 'no such fish' using errcode = '22023'; end if;
  if exists (select 1 from tank.pairs where ended_at is null and f.id in (a, b)) then
    raise exception 'fish % is in the breeding cove: unpair it first', f.id using errcode = '42501';
  end if;
  v := tank.value(f.species, f.golden, f.bred, tank.growth(f));
  update tank.fish set sold_at = t_now, sold_day = d, sold_for = v where id = f.id;
  insert into tank.ledger(name, at, day, amount, what, ref) values (p.name, t_now, d, v, 'trade', 'fish:' || f.id);
  return tank.state_of(p.name) || jsonb_build_object('sold', f.id, 'species', f.species, 'paid', v);
end $$;

-- ---- What the app calls: tanks and decorations ----

-- Into a tank (bought or owned): the decorations that do not fit in it, then those past its slots, are put away (put_away), and
-- those an earlier move put away come back while it has room and they fit (brought_back), in the shop's order. A cove that does
-- not fit is put away too, and breeding waits; in a tank it fits, it goes on, each pair's egg time moved on by the wait
create or replace function tank.move_into(who text, p_tank text) returns jsonb language plpgsql set search_path = '' as $$
declare t_now timestamptz := tank.clock(); room int; away jsonb; back jsonb := '[]'; cove text := tank.cove_of(who); paused timestamptz;
begin
  update tank.players set tank = p_tank where name = who returning cove_paused_at into paused;
  with misfit as (
    select o.item from tank.owned o join tank.items i on i.id = o.item
    where o.name = who and i.kind = 'decor' and o.placed_at is not null and not tank.fits(o.item, p_tank)),
  extra as (
    select o.item from tank.owned o join tank.items i on i.id = o.item
    where o.name = who and i.kind = 'decor' and o.placed_at is not null and tank.fits(o.item, p_tank)
    order by o.placed_at, i.ord offset tank.slots(p_tank)),
  done as (update tank.owned o set placed_at = null, away_by_tank = true where o.name = who and o.item in (select item from misfit union all select item from extra)
    returning o.item)
  select coalesce(jsonb_agg(item order by item), '[]'::jsonb) into away from done;
  room := tank.slots(p_tank) - jsonb_array_length(tank.placed(who));
  if room > 0 then
    with comes as (
      select o.item from tank.owned o join tank.items i on i.id = o.item
      where o.name = who and i.kind = 'decor' and o.placed_at is null and o.away_by_tank and tank.fits(o.item, p_tank) order by i.ord limit room),
    done as (update tank.owned o set placed_at = t_now, away_by_tank = false from comes where o.name = who and o.item = comes.item returning o.item)
    select coalesce(jsonb_agg(item order by item), '[]'::jsonb) into back from done;
  end if;
  if cove is not null and not tank.fits('cove_' || cove, p_tank) then
    if paused is null then update tank.players set cove_paused_at = t_now where name = who; end if;
  elsif paused is not null then
    update tank.pairs set next_egg_at = next_egg_at + (t_now - paused) where name = who and ended_at is null and next_egg_at is not null;
    update tank.players set cove_paused_at = null where name = who;
  end if;
  if back ? 'auto_feeder' then perform tank.wake(who); end if;
  return jsonb_build_object('put_away', away, 'brought_back', back);
end $$;

-- Move into an owned tank: refused when his fish (the cove's too) do not fit (tank.move_into says what else moves)
create or replace function public.tank_use(p_token text, p_tank text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; n int; went jsonb;
begin
  select * into i from tank.items where id = tank.item_id(p_tank) and kind = 'tank';
  if not found then raise exception 'unknown tank' using errcode = '22023'; end if;
  p := tank.player(p_token);
  if not exists (select 1 from tank.owned where name = p.name and item = i.id) then raise exception 'not owned: %', i.id using errcode = '42501'; end if;
  n := tank.fish_count(p.name);
  if n > i.cap then raise exception 'your % fish do not fit: the % holds %', n, i.id, i.cap using errcode = '42501'; end if;
  went := tank.move_into(p.name, i.id);
  return tank.state_of(p.name) || went || jsonb_build_object('tank', i.id);
end $$;

-- Place an owned decoration in the tank (refused when its slots are full or it is too big for this tank) or put it away; either
-- way it stays as he left it when he moves into another tank
create or replace function public.tank_place(p_token text, p_item text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; o tank.owned;
begin
  select * into i from tank.items where id = tank.item_id(p_item) and kind = 'decor';
  if not found then raise exception 'unknown decoration' using errcode = '22023'; end if;
  if p_on is null then raise exception 'place or put away: on must be true or false' using errcode = '22023'; end if;
  p := tank.player(p_token);
  select * into o from tank.owned where name = p.name and item = i.id;
  if not found then raise exception 'not owned: %', i.id using errcode = '42501'; end if;
  if p_on and o.placed_at is null then
    if not tank.fits(i.id, p.tank) then raise exception '%', tank.too_big(i.id) using errcode = '42501'; end if;
    if jsonb_array_length(tank.placed(p.name)) >= tank.slots(p.tank) then
      raise exception 'the % has room for % decorations: put one away first', p.tank, tank.slots(p.tank) using errcode = '42501';
    end if;
    update tank.owned set placed_at = tank.clock(), away_by_tank = false where name = p.name and item = i.id;
    if i.id = 'auto_feeder' then perform tank.wake(p.name); end if;
  elsif not p_on then
    update tank.owned set placed_at = null, away_by_tank = false where name = p.name and item = i.id;
  end if;
  return tank.state_of(p.name) || jsonb_build_object('item', i.id, 'placed', p_on);
end $$;

-- Move a placed decoration to another spot on the sand: x a share of the sand's width from the left, depth from the back (0) to
-- the front (1), each 0 to 1, kept to 4 places. The app keeps it clear of the cove and the other pieces as it draws it
create or replace function public.tank_move(p_token text, p_item text, p_x numeric, p_depth numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i tank.items; p tank.players; o tank.owned; x numeric := round(p_x, 4); depth numeric := round(p_depth, 4);
begin
  select * into i from tank.items where id = tank.item_id(p_item) and kind = 'decor';
  if not found then raise exception 'unknown decoration' using errcode = '22023'; end if;
  if x is null or depth is null or not (x between 0 and 1) or not (depth between 0 and 1) then
    raise exception 'bad place: x and depth each go from 0 to 1' using errcode = '22023';
  end if;
  p := tank.player(p_token);
  select * into o from tank.owned where name = p.name and item = i.id;
  if not found then raise exception 'not owned: %', i.id using errcode = '42501'; end if;
  if o.placed_at is null then raise exception '% is put away: place it first', i.id using errcode = '42501'; end if;
  update tank.owned set at_x = x, at_depth = depth where name = p.name and item = i.id;
  return tank.state_of(p.name) || jsonb_build_object('item', i.id, 'x', x, 'depth', depth);
end $$;

-- ---- What the app calls: the breeding cove ----

-- Pair two grown fish in the cove (1 pair in the small one, 3 in the big): the server draws its first egg time, and keeps it
create or replace function public.tank_pair(p_token text, p_a bigint, p_b bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players; cove text; f tank.fish; pid bigint; t_now timestamptz := tank.clock();
begin
  if p_a is null or p_b is null or p_a = p_b then raise exception 'pair two different fish' using errcode = '22023'; end if;
  p := tank.player(p_token);
  cove := tank.cove_of(p.name);
  if cove is null then raise exception 'no breeding cove: buy one first' using errcode = '42501'; end if;
  if p.cove_paused_at is not null then
    raise exception 'the breeding cove is put away: it needs a % tank or bigger', (select min_tank from tank.items where id = 'cove_' || cove) using errcode = '42501';
  end if;
  for f in select * from tank.fish where id in (p_a, p_b) and name = p.name and sold_at is null and died_at is null loop
    if f.grown_at is null then raise exception 'fish % is not grown: only grown fish pair', f.id using errcode = '42501'; end if;
    if exists (select 1 from tank.pairs where ended_at is null and f.id in (a, b)) then raise exception 'fish % is already paired', f.id using errcode = '42501'; end if;
  end loop;
  if (select count(*) from tank.fish where id in (p_a, p_b) and name = p.name and sold_at is null and died_at is null) < 2 then raise exception 'no such fish' using errcode = '22023'; end if;
  if (select count(*) from tank.pairs where name = p.name and ended_at is null) >= (select pairs from tank.items where id = 'cove_' || cove) then
    raise exception 'the cove holds % pair%: unpair one first', (select pairs from tank.items where id = 'cove_' || cove), case when cove = 'big' then 's' else '' end
      using errcode = '42501';
  end if;
  insert into tank.pairs(name, a, b, made_at, next_egg_at) values (p.name, p_a, p_b, t_now, t_now + tank.egg_wait()) returning id into pid;
  return tank.state_of(p.name) || jsonb_build_object('pair_id', pid);
end $$;

-- Unpair: the pair's unlaid egg is dropped; an egg it laid stays
create or replace function public.tank_unpair(p_token text, p_pair bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players;
begin
  p := tank.player(p_token);
  update tank.pairs set ended_at = tank.clock(), next_egg_at = null where id = p_pair and name = p.name and ended_at is null;
  if not found then raise exception 'no such pair' using errcode = '22023'; end if;
  return tank.state_of(p.name) || jsonb_build_object('pair_id', p_pair);
end $$;

-- Open a ready egg (12 h after it was laid) when the tank has room: a young fish, full as a bought one, into the book. Its pair, still paired, lays
-- again after its rest (24 h from the laying) at a time the server draws
create or replace function public.tank_egg_open(p_token text, p_egg bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players; e tank.eggs; t_now timestamptz := tank.clock(); fid bigint; new_one int;
begin
  p := tank.player(p_token);
  select * into e from tank.eggs where id = p_egg and name = p.name and opened_at is null for update;
  if not found then raise exception 'no such egg' using errcode = '22023'; end if;
  if t_now < e.ready_at then raise exception 'the egg is not ready: it opens at %', e.ready_at using errcode = '42501'; end if;
  if p.cove_paused_at is not null then
    raise exception 'the breeding cove is put away: it needs a % tank or bigger, and the egg waits', (select min_tank from tank.items where id = 'cove_' || tank.cove_of(p.name))
      using errcode = '42501';
  end if;
  if tank.fish_count(p.name) >= tank.cap(p.tank) then
    raise exception 'the tank is full: the % holds % fish, and the egg waits', p.tank, tank.cap(p.tank) using errcode = '42501';
  end if;
  insert into tank.fish(name, species, golden, bred, born_at, day, fed_at, grown_s, food_s)
  values (p.name, e.species, e.golden, true, t_now, tank.today(p.tz), t_now, 0, 43200) returning id into fid;
  update tank.eggs set opened_at = t_now, fish_id = fid where id = e.id;
  insert into tank.book(name, species, seen_at) values (p.name, e.species, t_now) on conflict do nothing;
  get diagnostics new_one = row_count;
  update tank.pairs set next_egg_at = greatest(t_now, e.laid_at + interval '24 hours') + tank.egg_wait()
  where id = e.pair_id and ended_at is null and next_egg_at is null;
  return tank.state_of(p.name) || jsonb_build_object('fish_id', fid, 'species', e.species, 'golden', e.golden, 'discovered', new_one > 0);
end $$;

-- ---- Public tanks ----

-- Show the tank on the board, or take it off: showing is refused but for the allowed names while the game is not open to all
create or replace function public.tank_show(p_token text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p tank.players;
begin
  if p_on is null then raise exception 'on must be true or false' using errcode = '22023'; end if;
  p := tank.player(p_token);
  if p_on and not tank.may_show(p.name) then raise exception 'tanks cannot be shown yet: the game is not open to everyone' using errcode = '42501'; end if;
  update tank.players set shown = p_on where name = p.name;
  return tank.state_of(p.name) || jsonb_build_object('shown', p_on);
end $$;

-- A tank a visitor sees, when shown and not hidden (else null): nothing of pearls, tasks or the ledger. Night: 20:00 to 07:00 by
-- the owner's clock; the cove's pairs as a count, its eggs by rarity and goldenness only
create or replace function tank.public_of(p tank.players) returns jsonb language plpgsql stable set search_path = '' as $$
declare l int := tank.level_of(p.xp); cove text := tank.cove_of(p.name); h int := extract(hour from tank.clock() at time zone p.tz);
  fish jsonb; living bigint[];
begin
  select coalesce(jsonb_agg(tank.fish_view(f, false) order by f.id), '[]'::jsonb), array_agg(f.id) into fish, living
    from tank.fish_now(p.name) f where f.died_at is null;
  return jsonb_build_object('name', p.name, 'shown', leaderboard.shown_name(p.name), 'level', l, 'stage', tank.stage(l), 'tank', p.tank, 'night', h >= 20 or h < 7,
    'wearing', jsonb_build_object('hat', p.hat, 'glasses', p.glasses, 'neck', p.neck, 'held', p.held, 'effect', p.effect),
    'decorations', tank.placed(p.name), 'decor_at', tank.decor_at(p.name),
    'fish', fish,
    'cove', case when cove is not null then jsonb_build_object('size', cove, 'fits', p.cove_paused_at is null,
      'pairs', (select count(*) from tank.pairs where name = p.name and ended_at is null and a = any(living) and b = any(living)),
      'eggs', (select coalesce(jsonb_agg(jsonb_build_object('rarity', s.rarity, 'golden', e.golden) order by e.id), '[]'::jsonb)
        from tank.eggs e join tank.species s on s.id = e.species where e.name = p.name and e.opened_at is null)) end,
    'hatch_day', tank.hatch_day(p.hatched_at, p.tz), 'level_up_at', p.level_up_at);
end $$;
create or replace function public.tank_public(p_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p tank.players;
begin
  select * into p from tank.players where name = p_name and shown and not hidden;
  if not found or not tank.may_show(p.name) then return null; end if;
  return tank.public_of(p);
end $$;
-- The shown tanks, for the board: name, level, stage and tank size
create or replace function public.tank_public_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'shown', leaderboard.shown_name(name), 'level', tank.level_of(xp), 'stage', tank.stage(tank.level_of(xp)), 'tank', tank)
    order by xp desc, name), '[]'::jsonb)
  from tank.players where shown and not hidden and tank.may_show(name)
$$;
-- Someone looked at a hidden tank (the database's own admin only, never the API's keys): it shows again, and only patterns after
-- this look hide it again
create or replace function tank.look(p_name text) returns jsonb language plpgsql set search_path = '' as $$
begin
  update tank.players set hidden = false, looked_at = tank.clock() where name = p_name;
  if not found then raise exception 'no such tank' using errcode = '22023'; end if;
  return (select jsonb_build_object('name', name, 'hidden', hidden, 'looked_at', looked_at, 'hidden_reason', hidden_reason) from tank.players where name = p_name);
end $$;
revoke all on function tank.look(text) from public, anon, authenticated;

revoke all on function public.tank_state(text), public.tank_hatch(text, text), public.tank_task_start(text, text, text), public.tank_tick(text, text, int, int, int), public.tank_done(text, text, text[]), public.tank_feed(text, text), public.tank_buy(text, text), public.tank_wear(text, text, text) from public;
grant execute on function public.tank_state(text), public.tank_hatch(text, text), public.tank_task_start(text, text, text), public.tank_tick(text, text, int, int, int), public.tank_done(text, text, text[]), public.tank_feed(text, text), public.tank_buy(text, text), public.tank_wear(text, text, text) to anon, authenticated;
revoke all on function public.tank_preview(text, text[], jsonb), public.tank_fish_buy(text, text), public.tank_fish_feed(text, bigint), public.tank_fish_sell(text, bigint),
  public.tank_food_buy(text, text, int, text), public.tank_food_drop(text, text, int, text),
  public.tank_use(text, text), public.tank_place(text, text, boolean), public.tank_move(text, text, numeric, numeric), public.tank_pair(text, bigint, bigint),
  public.tank_unpair(text, bigint), public.tank_egg_open(text, bigint), public.tank_show(text, boolean), public.tank_public(text), public.tank_public_list() from public;
grant execute on function public.tank_preview(text, text[], jsonb), public.tank_fish_buy(text, text), public.tank_fish_feed(text, bigint), public.tank_fish_sell(text, bigint),
  public.tank_food_buy(text, text, int, text), public.tank_food_drop(text, text, int, text),
  public.tank_use(text, text), public.tank_place(text, text, boolean), public.tank_move(text, text, numeric, numeric), public.tank_pair(text, bigint, bigint),
  public.tank_unpair(text, bigint), public.tank_egg_open(text, bigint), public.tank_show(text, boolean), public.tank_public(text), public.tank_public_list() to anon, authenticated;
revoke all on function public.tank_bonus(text, text) from public;
grant execute on function public.tank_bonus(text, text) to anon, authenticated;

-- Sizes came after some placed pieces and coves: what is too big for the tank its owner is in now is put away, to come back when he
-- moves into one it fits, and a cove too big waits put away (each run finds nothing more to do)
update tank.owned o set placed_at = null, away_by_tank = true from tank.players p
  where p.name = o.name and o.placed_at is not null and not tank.fits(o.item, p.tank);
update tank.players p set cove_paused_at = tank.clock()
  where p.cove_paused_at is null and tank.cove_of(p.name) is not null and not tank.fits('cove_' || tank.cove_of(p.name), p.tank);

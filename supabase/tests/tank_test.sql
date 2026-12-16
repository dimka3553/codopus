-- The tank's rules, walked through made-up days on a moved clock (run by tank_test.sh after leaderboard.sql and tank.sql).
-- Every check counts in t.passed; the first that fails stops the run with what it got and what it wanted.
set client_min_messages = warning;
\o /dev/null
create schema t;
create table t.passed(n int); insert into t.passed values (0);
create table t.tok(name text primary key, token text);
-- A check passed: counted, and every 25th says how far the run is (on stderr, as the rest is quiet)
create function t.passed() returns void language plpgsql as $$
declare n int;
begin
  update t.passed set n = t.passed.n + 1 returning t.passed.n into n;
  if n % 25 = 0 then raise warning 'progress: % checks', n; end if;
end $$;

create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  perform t.passed();
end $$;
-- An answer that holds these keys with these values (says what it got for them when it does not)
create function t.has(label text, got jsonb, want jsonb) returns void language sql as $$
  select t.eq(label, (select jsonb_object_agg(k, coalesce(got -> k, 'null')) from jsonb_object_keys(want) k), want)
$$;
-- A statement that must be refused, with a message like `pattern`
create function t.err(label text, q text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm not ilike pattern then raise exception 'FAIL %: refused with "%", want %', label, sqlerrm, pattern; end if;
    perform t.passed();
    return;
  end;
  raise exception 'FAIL %: not refused', label;
end $$;

-- The clock the tests move
create or replace function tank.clock() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('t.now', true), ''), now()::text)::timestamptz
$$;
create function t.at(ts timestamptz) returns void language sql as $$ select set_config('t.now', ts::text, false) $$;

-- A person on the board with some hours of work all time (null: a new account that sent nothing)
create function t.join(who text, hours numeric) returns text language plpgsql as $$
declare tok text := public.lb_join(who, false, case when hours is null then '{}'::jsonb else jsonb_build_object('all', jsonb_build_object('work', hours * 3600000)) end);
begin
  insert into t.tok values (who, tok);
  return tok;
end $$;
create function t.k(who text) returns text language sql as $$ select token from t.tok where name = who $$;
-- Hatched, then given what pets were given before they started in the bare bowl (the small tank, with the starfish and the pebble
-- pile standing in it), which the tests of tanks and decorations count on. 'fresh' and 'angler' hatch bare, to test the real start
create function t.hatch(who text, hours numeric, tz text default 'UTC') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform t.join(who, hours);
  r := public.tank_hatch(t.k(who), tz);
  insert into tank.owned(name, item, got_at, placed_at) values (who, 'starfish', tank.clock(), tank.clock()), (who, 'pebble_pile', tank.clock(), tank.clock()),
    (who, 'small', tank.clock(), null) on conflict do nothing;
  update tank.players set tank = 'small' where name = who;
  return r;
end $$;

-- One task: started at `start`, ticked `ticks` times `gap` seconds apart (its counts rising or not, with `helpers` rising), then done
create function t.task(who text, task text, start timestamptz, ticks int, gap int default 60, rising boolean default true, helpers int default 0) returns jsonb language plpgsql as $$
declare c int := 0;
begin
  perform t.at(start);
  perform public.tank_task_start(t.k(who), task, 'work');
  for i in 1..ticks loop
    perform t.at(start + make_interval(secs => i * gap));
    if rising then c := c + 1; end if;
    perform public.tank_tick(t.k(who), task, c, c * 10, helpers);
  end loop;
  return public.tank_done(t.k(who), task);
end $$;
-- n tasks at once from `start`, each ticked every minute with rising counts, all done after `ticks` minutes: what each paid
create function t.many(who text, prefix text, n int, start timestamptz, ticks int) returns jsonb language plpgsql as $$
declare out jsonb := '[]';
begin
  perform t.at(start);
  for j in 1..n loop perform public.tank_task_start(t.k(who), prefix || j, 'work'); end loop;
  for i in 1..ticks loop
    perform t.at(start + make_interval(secs => i * 60));
    for j in 1..n loop perform public.tank_tick(t.k(who), prefix || j, i, i, 0); end loop;
  end loop;
  for j in 1..n loop out := out || jsonb_build_array((public.tank_done(t.k(who), prefix || j)->>'paid')::int); end loop;
  return out;
end $$;
create function t.state(who text) returns jsonb language sql as $$ select public.tank_state(t.k(who)) $$;

-- ---- Joining and hatching ----
select t.at('2026-12-01 08:00+00');
select t.eq('unknown token', public.tank_state('nope'), jsonb_build_object('joined', false, 'server_now', '2026-12-01 08:00+00'::timestamptz));
select t.err('hatch with an unknown token', $$select public.tank_hatch('nope', 'UTC')$$, 'not joined%');
insert into t.tok values ('fresh', repeat('a', 64));
select t.eq('join with the secret saved on this computer', public.lb_join_once('fresh', t.k('fresh'), '{}'), 'fresh');
select t.eq('reply lost: same owner, original spelling', public.lb_join_once('FRESH', t.k('fresh'), '{"all":{"work":600000}}'), 'fresh');
select t.err('another computer cannot claim it', $$select public.lb_join_once('Fresh', repeat('b',64), '{}')$$, 'taken');
select t.eq('a changed name after a lost reply recovers the first claim', public.lb_join_once('again', t.k('fresh'), '{}'), 'fresh');
select t.eq('one secret cannot claim a second name', (select count(*) from leaderboard.people where name='again'), 0::bigint);
select t.err('missing proof', $$select public.lb_join_once('again', null, '{}')$$, 'bad token');
select t.err('short proof', $$select public.lb_join_once('again', 'abc', '{}')$$, 'bad token');
select t.eq('joined, not hatched', (t.state('fresh')->>'hatched')::boolean, false);
select t.eq('catalogue before hatching', jsonb_array_length(t.state('fresh')#>'{catalogue,wardrobe}'), 38);
select t.err('a task before hatching', $$select public.tank_task_start(t.k('fresh'), 'x')$$, 'not hatched%');
select t.err('a bad time zone', $$select public.tank_hatch(t.k('fresh'), 'Mars/Olympus')$$, 'bad time zone');
-- Everyone starts with 100 welcome pearls, a head_start row of their own: enough for a first fish and its flakes
select t.has('fresh account hatches with the 100 welcome pearls', public.tank_hatch(t.k('fresh'), 'Europe/Berlin'),
  '{"hatched_now": true, "head_start_hours": 0, "head_start_pearls": 100, "pearls": 100, "head_start_xp": null}'::jsonb);
select t.eq('fresh: xp', (t.state('fresh')->>'xp')::int, 0);
select t.eq('fresh: level 1', (t.state('fresh')->>'level')::int, 1);
select t.eq('fresh: Hatchling', t.state('fresh')->>'stage', 'Hatchling');
select t.eq('fresh: head start level', (t.state('fresh')->>'head_start_level')::int, 1);
select t.eq('fresh: the 100 welcome pearls', (t.state('fresh')->>'pearls')::int, 100);
select t.eq('fresh: the welcome is his head start pearls', (t.state('fresh')->>'head_start_pearls')::int, 100);
select t.eq('fresh: one row, the welcome, a head_start one on his first day', (select array_agg(array[amount::text, what, day::text, ref]) from tank.ledger where name = 'fresh'),
  array[array['100', 'head_start', '2026-12-01', 'welcome']]);
select t.has('fresh: the welcome counts toward no day''s limits', t.state('fresh'), '{"earned_today": 0, "tasks_today": 0}');
select t.eq('fresh: starts in the bowl', t.state('fresh')->>'tank', 'bowl');
select t.eq('fresh: owns only the bowl', t.state('fresh')->'tanks_owned', '["bowl"]'::jsonb);
select t.eq('fresh: no decorations', jsonb_build_array(t.state('fresh')->'decorations', t.state('fresh')->'decor_owned'), '[[], []]'::jsonb);
select t.eq('fresh: owns no clothes', t.state('fresh')->'owned', '[]'::jsonb);
select t.eq('hatching again changes nothing', (public.tank_hatch(t.k('fresh'), 'UTC')->>'hatched_now')::boolean, false);
select t.eq('the time zone stays', t.state('fresh')->>'tz', 'Europe/Berlin');
select t.eq('hatching again pays no second welcome', jsonb_build_array(t.state('fresh')->'pearls', (select count(*) from tank.ledger where name = 'fresh')), '[100, 1]'::jsonb);
-- The welcome buys a first fish, a byte_minnow (40), and tops up its flakes once (a pack of 100 flakes, 10 meals at 2), with 40 to spare
select t.has('the welcome buys a first fish', public.tank_fish_buy(t.k('fresh'), 'byte_minnow'), '{"spent": 40, "pearls": 60}');
select t.has('and tops up its flakes once', public.tank_food_buy(t.k('fresh'), 'flakes_tub'), '{"food": "flakes_tub", "bought": 100, "spent": 20, "flakes": 100, "pearls": 40}');
-- Past work pays pearls, and grows him up to a Kid: 100 hours on the board are 6,000 minutes, 6,000 pearls and the 100 welcome,
-- and he hatches at level 10, its 2,700 pearls of XP (the welcome adds none), with no level up stamped
select t.at('2026-12-01 23:30+00');
select t.has('veteran hatches', t.hatch('veteran', 100, 'Europe/Berlin'),
  '{"hatched_now": true, "head_start_hours": 100.0, "head_start_pearls": 6100, "pearls": 6100, "xp": 2700, "level": 10, "stage": "Kid",
    "head_start_level": 10, "earned_today": 0, "head_start_xp": null, "level_up_at": null}'::jsonb);
select t.has('veteran: his state', t.state('veteran'),
  '{"xp": 2700, "level": 10, "stage": "Kid", "head_start_level": 10, "head_start_pearls": 6100, "pearls": 6100, "earned_today": 0, "tasks_today": 0}'::jsonb);
-- Two head_start rows, past work and the welcome, on his own first day (already 2 December in Berlin)
select t.eq('veteran: past work and the welcome on his first day', (select array_agg(array[amount::text, what, day::text, ref] order by id) from tank.ledger where name = 'veteran'),
  array[array['6000', 'head_start', '2026-12-02', 'past work'], array['100', 'head_start', '2026-12-02', 'welcome']]);
-- Hatching again pays nothing more, even with more work on the board since
update leaderboard.people set stats = jsonb_build_object('all', jsonb_build_object('work', 900 * 3600000::bigint)) where name = 'veteran';
select t.has('veteran hatches again', public.tank_hatch(t.k('veteran'), 'UTC'), '{"hatched_now": false, "pearls": 6100, "head_start_pearls": 6100}'::jsonb);
select t.eq('veteran: still his two ledger rows, no second welcome', (select count(*) from tank.ledger where name = 'veteran'), 2::bigint);
-- The head start and the welcome count toward no day's limits: his first day's task cap, nor its first task's 50 (30 minutes: 25 + 30 + 50)
select t.has('veteran: a task on his first day pays as on any day', t.task('veteran', 'v1', '2026-12-02 08:00+00', 30),
  '{"paid": 105, "capped": false, "earned_today": 105, "pearls": 6205}'::jsonb);
-- 2,000 hours, a huge one: 120,000 minutes, capped at 10,000 pearls (and the welcome), and still a Kid at most
select t.at('2026-12-01 08:00+00');
select t.has('huge: capped at 10,000', t.hatch('huge', 2000), '{"head_start_hours": 2000.0, "head_start_pearls": 10100, "pearls": 10100, "xp": 2700, "level": 10}'::jsonb);
select t.eq('huge: one past work row of 10,000', (select array_agg(amount::bigint order by id) from tank.ledger where name = 'huge'), array[10000, 100]::bigint[]);
-- Four big days of head start rows leave the tank visible.
insert into tank.ledger(name, at, day, amount, what, ref) select 'huge', d + interval '12 hours', d, 1200, 'head_start', 'test' from generate_series('2026-11-27'::date, '2026-11-30', '1 day') d;
select t.has('huge: a task pays in full', t.task('huge', 'h1', '2026-12-01 09:00+00', 30), '{"paid": 105, "earned_today": 105}'::jsonb);
select t.eq('huge: not hidden', (select hidden from tank.players where name = 'huge'), false);
-- No daily limit: past 1,190 task pearls on his first day, the next task (worth 105) still pays in full
select t.at('2026-12-01 08:00+00');
select t.hatch('welcomed', 0);
insert into tank.ledger(name, at, day, amount, what, ref) values ('welcomed', tank.clock(), '2026-12-01', 1190, 'task', 'test');
select t.has('welcomed: no daily limit', t.task('welcomed', 'w1', '2026-12-01 09:00+00', 30),
  '{"paid": 105, "capped": false, "earned_today": 1295, "pearls": 1395, "head_start_pearls": 100}');
select t.at('2026-12-01 08:00+00');
-- 10 hours and 30 seconds: 600 whole minutes, and the welcome
select t.has('10 hours: 600 pearls', t.hatch('middling', 10 + 30 / 3600.0), '{"head_start_pearls": 700, "pearls": 700, "xp": 600, "level": 5, "head_start_level": 5}'::jsonb);
-- A linked Mac: its hours count, and it shares the one tank (3 hours and 2 hours: 300 pearls, and the welcome)
select t.join('linked', 3);
insert into t.tok select 'linked-mac', (public.lb_link(public.lb_link_code(t.k('linked')), '{"all": {"work": 7200000}}'::jsonb))->>'token';
select t.has('hatched from the linked Mac', public.tank_hatch(t.k('linked-mac'), 'UTC'), '{"head_start_hours": 5.0, "head_start_pearls": 400, "pearls": 400, "xp": 300}'::jsonb);
select t.eq('the same tank from either', t.state('linked')->'pearls', t.state('linked-mac')->'pearls');
select t.eq('already hatched from the other', (public.tank_hatch(t.k('linked'), 'Asia/Tokyo')->>'hatched_now')::boolean, false);
select t.eq('linked: its two head start rows, one welcome', (select count(*) from tank.ledger where name = 'linked'), 2::bigint);
select t.at('2026-12-01 08:00+00');

-- ---- 1. One long task: four hours of rising counts pay the most its own part pays, 240 (25 + 240 minutes, capped), and the day's first 50 on top ----
select t.hatch('longone', 0);
select t.eq('4 hours: paid', (t.task('longone', 'long', '2026-12-01 09:00+00', 240)->>'paid')::int, 240 + 50);
select t.eq('4 hours: minutes, beside the welcome', (t.state('longone')->>'pearls')::int, 100 + 240 + 50);
select t.eq('4 hours: the session counted 240 minutes', (select minutes from tank.sessions where name = 'longone' and task = 'long'), 240.0);

-- ---- 30 real minutes pay 55 (25 for finishing and a pearl a minute), and as the day's first task 50 more ----
select t.hatch('thirty', 0);
select t.at('2026-12-01 09:00+00');
select t.eq('30 minutes', t.task('thirty', 't30', '2026-12-01 09:00+00', 30) - 'catalogue' - 'server_now' - 'owned' - 'decorations' - 'wearing' - 'hatched_at' - 'level_xp' - 'next_xp' - 'to_next'
  - array['tanks_owned', 'tank_cap', 'decor_slots', 'decor_owned', 'decor_at', 'fish', 'fish_losses', 'food_flakes', 'food_stock', 'trader', 'cove', 'auto_fed', 'book', 'season', 'hatch_day', 'level_up_at', 'public'],
  '{"joined": true, "hatched": true, "tz": "UTC", "day": "2026-12-01", "pearls": 205, "xp": 105, "level": 2, "stage": "Hatchling", "head_start_level": 1, "head_start_pearls": 100,
    "earned_today": 105, "tasks_today": 1, "tank": "small", "task": "t30", "paid": 105, "minutes": 30.0, "already": false, "tier": "full", "task_no": 1, "capped": false,
    "helper_minutes": 0.0, "helpers_paid": 0, "reason": null}'::jsonb);
-- ---- 5. The same task marked done twice: the second pays nothing ----
select t.eq('done twice: paid', (public.tank_done(t.k('thirty'), 't30')->>'paid')::int, 0);
select t.eq('done twice: already', (public.tank_done(t.k('thirty'), 't30')->>'already')::boolean, true);
select t.eq('done twice: one ledger row', (select count(*) from tank.ledger where name = 'thirty' and ref = 't30'), 1::bigint);
select t.at('2026-12-01 09:40+00');
select t.eq('a tick after done works again, its clock starting now', public.tank_tick(t.k('thirty'), 't30', 99, 999)->>'why', 'ahead of the clock');
select t.eq('a tick for an unknown task', (public.tank_tick(t.k('thirty'), 'nothing', 5, 5)->>'paid')::numeric, 0::numeric);
select t.err('done for an unknown task', $$select public.tank_done(t.k('thirty'), 'nothing')$$, 'unknown task%');
-- A waiting task (counts not rising) adds nothing
select t.eq('waiting 20 minutes pays the least, 1', (t.task('thirty', 'wait', '2026-12-01 10:00+00', 20, 60, false)->>'paid')::int, 1);
-- 10 minutes working, 10 waiting, 10 working: 20 paid minutes and 25 for finishing (the day's second task: no 50)
select t.at('2026-12-01 11:00+00');
select public.tank_task_start(t.k('thirty'), 'mixed', 'work');
do $$ declare c int := 0; begin
  for i in 1..30 loop
    perform t.at('2026-12-01 11:00+00'::timestamptz + make_interval(mins => i));
    if i <= 10 or i > 20 then c := c + 3; end if;
    perform public.tank_tick(t.k('thirty'), 'mixed', c, 0);
  end loop;
end $$;
select t.eq('a task that waited a while', (public.tank_done(t.k('thirty'), 'mixed')->>'paid')::int, 45);
-- Counts going down pay nothing
select t.at('2026-12-01 12:00+00');
select public.tank_task_start(t.k('thirty'), 'down', 'work');
select t.at('2026-12-01 12:01+00');
select t.eq('first tick pays', (public.tank_tick(t.k('thirty'), 'down', 10, 100)->>'paid')::numeric, 1::numeric);
select t.at('2026-12-01 12:02+00');
select t.eq('counts down: why', public.tank_tick(t.k('thirty'), 'down', 5, 200)->>'why', 'counts went down');
select t.eq('counts down: minutes', (select minutes from tank.sessions where name = 'thirty' and task = 'down'), 1.0);
-- Starting again leaves a running task as it was
select t.eq('start again', (public.tank_task_start(t.k('thirty'), 'down', 'work')->>'started')::boolean, false);
select t.eq('start again keeps its minutes', (select minutes from tank.sessions where name = 'thirty' and task = 'down'), 1.0);

-- ---- 2. 30 tasks in a day: under 2 minutes pays nothing, then the tiers, with no daily limit ----
select t.hatch('busy', 0);
do $$ begin for i in 1..5 loop perform t.task('busy', 'tiny' || i, '2026-12-01 08:00+00'::timestamptz + make_interval(mins => i * 5), 1); end loop; end $$;
select t.eq('under 2 minutes pays the least, 1', (select sum(paid) from tank.sessions where name = 'busy'), 5::bigint);
select t.eq('and takes no place in the tiers', (t.state('busy')->>'tasks_today')::int, 0);
-- (8 at a time, as only 8 are paid each minute.) 50 minutes pay 25 + 50 = 75; the first to take a place, not the tiny ones before
-- it, has the day's 50 more
select t.eq('tasks 1-12 in full: 1-8, the first with the day''s 50', t.many('busy', 'big', 8, '2026-12-01 10:00+00', 50), '[125, 75, 75, 75, 75, 75, 75, 75]'::jsonb);
select t.eq('tasks 1-12 in full: 9-12', t.many('busy', 'big2_', 4, '2026-12-01 11:00+00', 50), '[75, 75, 75, 75]'::jsonb);
-- 2 minutes: 25 + 2, 27 each, in full however many came before (there were tiers)
select t.eq('tasks 13-24 in full', t.many('busy', 'mid', 8, '2026-12-01 13:00+00', 2) || t.many('busy', 'mid2_', 4, '2026-12-01 13:10+00', 2),
  '[27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27]'::jsonb);
-- 5 + 125 + 11 * 75 + 12 * 27 = 1,279 so far: tasks 25+ in full too, 240 each
select t.eq('tasks 25+ in full', t.many('busy', 'q', 2, '2026-12-01 14:00+00', 230), '[240, 240]'::jsonb);
-- 1,759 so far, and past 1,200 they still pay: 25 + 2, 27 each
select t.eq('past 1,200 still paid', t.many('busy', 'z', 7, '2026-12-01 18:30+00', 2), '[27, 27, 27, 27, 27, 27, 27]'::jsonb);
select t.eq('38 tasks', (select count(*) from tank.sessions where name = 'busy'), 38::bigint);
select t.eq('earned today', (t.state('busy')->>'earned_today')::int, 1948);
select t.eq('tasks today', (t.state('busy')->>'tasks_today')::int, 33);
select t.eq('pearls: the day''s 1,948 and the welcome', (t.state('busy')->>'pearls')::int, 2048);
select t.eq('the day''s 50 paid once', (select count(*) from tank.sessions where name = 'busy' and paid = 125), 1::bigint);
select t.eq('a task done again within 10 minutes pays nothing', (public.tank_done(t.k('busy'), 'z7')->>'already')::boolean, true);
-- one done 42 minutes ago with no new work still has its least pearl to give
select t.eq('a task done long ago would pay 1 again', public.tank_preview(t.k('busy'), array['q2', 'z7']), '{"q2": 1, "z7": 0}'::jsonb);
-- ---- 4. A new day by the server's clock: the tiers and the day's 50 start again ----
select t.eq('next day pays in full', t.task('busy', 'morning', '2026-12-02 09:00+00', 30) @> '{"paid": 105, "tier": "full", "task_no": 1, "earned_today": 105, "tasks_today": 1, "pearls": 2153}', true);

-- ---- 3. Nine tasks at once: only 8 are paid each minute ----
select t.hatch('nine', 0);
select t.eq('nine at once', t.many('nine', 'n', 9, '2026-12-01 09:00+00', 10), '[85, 35, 35, 35, 35, 35, 35, 35, 1]'::jsonb);
select t.eq('the ninth got no minutes', (select minutes from tank.sessions where name = 'nine' and task = 'n9'), 0.0);

-- ---- 4. The clock: ticks faster than every 50 s pay nothing extra, and no client claims time ----
select t.hatch('fast', 0);
select t.eq('ticks every 10 s for 10 minutes (and the day''s 50)', (t.task('fast', 'f', '2026-12-01 09:00+00', 60, 10)->>'paid')::int, 35 + 50);
select t.at('2026-12-01 10:00+00');
select public.tank_task_start(t.k('fast'), 'burst', 'work');
select t.at('2026-12-01 10:05+00');
do $$ begin for i in 1..100 loop perform public.tank_tick(t.k('fast'), 'burst', i, i); end loop; end $$;
select t.eq('100 ticks at once pay one minute', (select minutes from tank.sessions where name = 'fast' and task = 'burst'), 1.0);
select t.eq('the next too soon', public.tank_tick(t.k('fast'), 'burst', 200, 200)->>'why', 'too soon');
-- A task that waited, then ticks every 10 s: its minutes come no faster than one each 50 s, though the clock would allow more
select t.at('2026-12-01 14:00+00');
select public.tank_task_start(t.k('fast'), 'gate', 'work');
do $$ begin for i in 1..12 loop
  perform t.at('2026-12-01 14:10+00'::timestamptz + make_interval(secs => i * 10));
  perform public.tank_tick(t.k('fast'), 'gate', i, i);
end loop; end $$;
select t.eq('ticks every 10 s after a wait', (select minutes from tank.sessions where name = 'fast' and task = 'gate'), 3.0);
-- Helpers add half a helper minute each (up to 8 a tick), apart from its own minutes: as they work side by side, past its own clock
select t.has('a waiting task with one helper at work', t.task('fast', 'helped', '2026-12-01 11:00+00', 10, 60, false, 1), '{"minutes": 0, "helper_minutes": 5.0, "paid": 30, "helpers_paid": 5}');
select t.has('eight helpers beside its own: 10 minutes and 40 helper minutes pay 35 + 40', t.task('fast', 'crowd', '2026-12-01 12:00+00', 10, 60, true, 8), '{"minutes": 10.0, "helper_minutes": 40.0, "paid": 75, "helpers_paid": 40, "tier": "full"}');
select t.has('a thousand helpers count as 8', t.task('fast', 'crowd2', '2026-12-01 13:00+00', 3, 60, false, 1000), '{"minutes": 0, "helper_minutes": 12.0}');
select t.eq('helpers too wait 50 s between ticks', (select helper_minutes from tank.sessions where name = 'fast' and task = 'f'), 0::numeric);
-- Its own part and its helpers' each at most 240: a task pays at most 480, and the day's first 50 more
select t.hatch('caps', 0);
select t.has('5 hours with 8 helpers: 240 + 240, and the day''s 50', t.task('caps', 'huge', '2026-12-01 09:00+00', 300, 60, true, 8), '{"paid": 530, "helpers_paid": 240, "minutes": 300.0, "helper_minutes": 1200.0}');
select t.eq('helpers alone: 25 and their 240, and 50 as the next day''s first (it ends after midnight)', (t.task('caps', 'crew', '2026-12-01 15:00+00', 600, 60, false, 8)->>'paid')::int, 315);
-- A player's day is in their own time zone: 23:52 in Tokyo is still the first; 00:02 is the next day's first task
select t.hatch('tokyo', 0, 'Asia/Tokyo');
select t.eq('Tokyo: 12 in full', t.many('tokyo', 'tk', 8, '2026-12-01 14:00+00', 2) || t.many('tokyo', 'tl', 4, '2026-12-01 14:10+00', 2),
  '[77, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27]'::jsonb);
select t.eq('Tokyo: 23:52 is the 13th, in full', t.task('tokyo', 'late', '2026-12-01 14:50+00', 2) @> '{"paid": 27, "tier": "full", "task_no": 13, "day": "2026-12-01"}', true);
select t.eq('Tokyo: 00:02 is the next day''s first, with its 50', t.task('tokyo', 'next', '2026-12-01 15:00+00', 2) @> '{"paid": 77, "tier": "full", "task_no": 1, "day": "2026-12-02"}', true);

-- ---- He grows by the pearls earned by work, with no limit a day beyond the day's pay; spending adds nothing; he is never fed ----
select t.at('2026-12-02 12:00+00');
select t.err('he is not fed', $$select public.tank_feed(t.k('busy'), 'bug_bites')$$, 'Codopus isn''t fed any more: he grows with every pearl you earn');
select t.eq('no foods sold', t.state('busy')#>'{catalogue,foods}', '[]'::jsonb);
select t.eq('no eating limits sent', t.state('busy') ?| array['ate_today', 'eat_limit', 'eat_left'], false);
select t.eq('his foods are gone', (select count(*) from tank.items where kind = 'food'), 0::bigint);
select t.has('his tasks'' 2,053 pearls are his XP (the welcome adds none)', t.state('busy'), '{"pearls": 2153, "xp": 2053, "level": 9, "level_xp": 2050, "next_xp": 2700, "to_next": 647}');
select t.eq('a task''s level up stamps when', (t.state('busy')->>'level_up_at')::timestamptz is not null, true);
select t.has('a fish, 40, adds no XP', public.tank_fish_buy(t.k('busy'), 'byte_minnow'), '{"pearls": 2113, "xp": 2053, "level": 9}');
select t.has('nor its food', public.tank_food_buy(t.k('busy'), 'flakes_tub'), '{"pearls": 2093, "xp": 2053, "level": 9}');
select t.has('nor a decoration', public.tank_buy(t.k('busy'), 'tall_seaweed'), '{"pearls": 2043, "xp": 2053}');
select t.has('nor a beanie', public.tank_buy(t.k('busy'), 'beanie'), '{"pearls": 1693, "xp": 2053, "level": 9, "stage": "Little one"}');
select t.eq('his XP is his tasks'' pearls', array[(select sum(amount) from tank.ledger where name = 'busy' and what = 'task'), (t.state('busy')->>'xp')::bigint], array[2053, 2053]::bigint[]);
-- Buying a fish and selling it again grows him none: the trader's pearls are pearls already earned coming back
select t.at('2026-12-02 12:20+00');
update tank.players set level_up_at = null where name = 'busy';
insert into tank.ledger(name, at, day, amount, what, ref) values ('busy', tank.clock(), '2026-12-02', 500, 'trade', 'fish:0');
select t.eq('the trader''s pay adds no XP', (t.state('busy')->>'xp')::int, 2053);
-- Past work counts up to level 10's 2,700 a row; one that passes a level stamps when
insert into tank.ledger(name, at, day, amount, what, ref) values ('busy', tank.clock(), '2026-12-02', 700, 'head_start', 'past work');
select t.has('past work grows him: level 10', t.state('busy'), '{"xp": 2753, "level": 10, "to_next": 709}');
select t.eq('a level up stamps when', (t.state('busy')->>'level_up_at')::timestamptz, '2026-12-02 12:20+00'::timestamptz);
select t.at('2026-12-02 12:30+00');
insert into tank.ledger(name, at, day, amount, what, ref) values ('busy', tank.clock(), '2026-12-02', 50, 'task', 'test');
select t.has('a task within his level: XP', t.state('busy'), '{"xp": 2803, "level": 10, "to_next": 659}');
select t.eq('and no level up', (t.state('busy')->>'level_up_at')::timestamptz, '2026-12-02 12:20+00'::timestamptz);
-- A tank that grew by the pearls spent keeps its level and its way through it when growing by the pearls earned starts, his
-- pearls untouched: level 39 and a third (old curve: 37,106 to 39,544 spent) with 9,000 earned (past work counted to 2,700) is
-- level 39 and a third of the new curve, 90,154 to 96,156; level 1 with 150 earned keeps nothing and is level 3
select t.hatch('old39', 0);
select t.hatch('old1', 0);
insert into tank.ledger(name, at, day, amount, what, ref) values ('old39', '2026-11-30', '2026-11-30', 6300, 'task', 'test'), ('old39', '2026-11-30', '2026-11-30', 50000, 'head_start', 'past work'),
  ('old1', '2026-11-30', '2026-11-30', 150, 'task', 'test');
update tank.players set xp = 37106 + 813 where name = 'old39';
update tank.players set xp = 0 where name = 'old1';
select tank.keep_levels(array['old39', 'old1']);
update tank.players p set xp = s.xp from (select p2.name, p2.xp_kept + coalesce((select sum(tank.xp_gain(l.what, l.ref, l.amount)) from tank.ledger l
  where l.name = p2.name), 0)::bigint as xp from tank.players p2) s where s.name = p.name and p.xp <> s.xp;
select t.has('kept: level 39, a third through it', t.state('old39'), jsonb_build_object('level', 39, 'xp', 90154 + 2002, 'pearls', 100 + 6300 + 50000));
select t.eq('kept: what work earned beyond it', (select xp_kept from tank.players where name = 'old39'), 90154 + 2002 - 9000::bigint);
select t.has('nothing kept below his earnings: level 3', t.state('old1'), '{"level": 3, "xp": 150}');
select t.eq('kept: then every pearl earned grows him', (select (r->>'xp')::int - (r->>'paid')::int from t.task('old39', 'o1', '2026-12-02 13:00+00', 30) r), 90154 + 2002);
-- Loaded again, the XP is what the ledger earned and nothing more
update tank.players set xp = 0 where name = 'busy';
update tank.players p set xp = s.xp from (select p2.name, p2.xp_kept + coalesce((select sum(tank.xp_gain(l.what, l.ref, l.amount)) from tank.ledger l
  where l.name = p2.name), 0)::bigint as xp from tank.players p2) s where s.name = p.name and p.xp <> s.xp;
select t.eq('his XP from the ledger again', (t.state('busy')->>'xp')::int, 2803);

-- ---- The wardrobe ----
select t.hatch('rich', 0);
insert into tank.ledger(name, at, day, amount, what, ref) values ('rich', '2026-11-30', '2026-11-30', 10000, 'task', 'test');
select t.eq('buy a beanie', public.tank_buy(t.k('rich'), 'beanie') @> '{"bought": true, "spent": 350, "pearls": 9750}', true);
select t.eq('buy it again', public.tank_buy(t.k('rich'), 'beanie') @> '{"bought": false, "already": true, "spent": 0, "pearls": 9750}', true);
select public.tank_buy(t.k('rich'), 'round_glasses'), public.tank_buy(t.k('rich'), 'necktie'), public.tank_buy(t.k('rich'), 'coffee_mug'), public.tank_buy(t.k('rich'), 'bubble_trail');
select t.eq('five bought', (t.state('rich')->>'pearls')::int, 100 + 10000 - 350 - 650 - 850 - 650 - 5000);
select t.err('unaffordable', $$select public.tank_buy(t.k('rich'), 'wizard_hat')$$, 'not enough pearls: wizard_hat costs 22500, you have 2600');
select t.err('earned, level not reached', $$select public.tank_buy(t.k('rich'), 'captains_hat')$$, 'captains_hat is earned at level 45');
select t.err('not earnable yet', $$select public.tank_buy(t.k('rich'), 'medal')$$, 'medal cannot be earned yet');
select t.err('not sold here', $$select public.tank_buy(t.k('rich'), 'bug_bites')$$, 'unknown item');
select t.err('a bad id', $$select public.tank_buy(t.k('rich'), 'Beanie; drop')$$, 'bad item id');
select public.tank_wear(t.k('rich'), 'hat', 'beanie'), public.tank_wear(t.k('rich'), 'glasses', 'round_glasses'), public.tank_wear(t.k('rich'), 'neck', 'necktie'),
  public.tank_wear(t.k('rich'), 'held', 'coffee_mug');
select t.eq('all five worn', public.tank_wear(t.k('rich'), 'effect', 'bubble_trail')->'wearing',
  '{"hat": "beanie", "glasses": "round_glasses", "neck": "necktie", "held": "coffee_mug", "effect": "bubble_trail"}'::jsonb);
select t.err('not owned', $$select public.tank_wear(t.k('rich'), 'glasses', 'sunglasses')$$, 'not owned: sunglasses');
select t.err('wrong slot', $$select public.tank_wear(t.k('rich'), 'glasses', 'beanie')$$, 'beanie is not worn as glasses');
select t.err('bad slot', $$select public.tank_wear(t.k('rich'), 'tail', 'beanie')$$, 'bad slot');
select t.eq('hat off', public.tank_wear(t.k('rich'), 'hat', null)->'wearing',
  '{"hat": null, "glasses": "round_glasses", "neck": "necktie", "held": "coffee_mug", "effect": "bubble_trail"}'::jsonb);
update tank.players set xp = tank.xp_at(45) where name = 'rich';
-- (10,000 task pearls made him only level 16)
select t.eq('earned at 45: free', public.tank_buy(t.k('rich'), 'captains_hat') @> '{"bought": true, "spent": 0, "pearls": 2600, "level": 45, "stage": "Senior"}', true);
select t.eq('earned: no ledger row', (select count(*) from tank.ledger where name = 'rich'), 7::bigint);
select t.eq('owned', t.state('rich')->'owned', '["beanie", "captains_hat", "round_glasses", "necktie", "coffee_mug", "bubble_trail"]'::jsonb);

-- Wear the new pieces together, switch dresses and remove just the dress. Nothing else should be displaced.
select t.hatch('outfit', 0);
insert into tank.ledger(name, at, day, amount, what, ref) values ('outfit', tank.clock(), tank.today('UTC'), 12000, 'task', 'outfit');
do $$
declare piece record;
begin
  for piece in select * from (values
    ('flower_crown', 'hat'), ('pearl_tiara', 'hat'), ('satin_bow', 'hat'), ('heart_glasses', 'glasses'),
    ('pearl_collar', 'neck'), ('star_dress', 'neck'), ('petal_dress', 'neck')
  ) as pieces(id, slot) loop
    perform public.tank_buy(t.k('outfit'), piece.id);
    perform t.eq('wear ' || piece.id, public.tank_wear(t.k('outfit'), piece.slot, piece.id)->'wearing'->>piece.slot, piece.id);
  end loop;
end $$;
select t.has('outfit kept', t.state('outfit')->'wearing', '{"hat":"satin_bow","glasses":"heart_glasses","neck":"petal_dress"}');
select t.has('take off dress', public.tank_wear(t.k('outfit'), 'neck', null)->'wearing', '{"hat":"satin_bow","glasses":"heart_glasses","neck":null}');

-- ---- Bad input ----
select t.err('a bad task id', $$select public.tank_task_start(t.k('rich'), '')$$, 'bad task id');
select t.err('a task id too long', format('select public.tank_task_start(t.k(%L), %L)', 'rich', repeat('a', 121)), 'bad task id');
select t.err('a bad kind', $$select public.tank_task_start(t.k('rich'), 'x', 'Work!')$$, 'bad task kind');
select t.err('negative counts', $$select public.tank_tick(t.k('rich'), 'x', -1, 0)$$, 'bad counts');
select t.err('no counts', $$select public.tank_tick(t.k('rich'), 'x', null, 0)$$, 'bad counts');
select t.err('too many helpers', $$select public.tank_tick(t.k('rich'), 'x', 1, 1, 5000)$$, 'bad helpers');

-- ---- The ledger is never changed ----
select t.err('update a ledger row', $$update tank.ledger set amount = 99999 where name = 'rich'$$, 'the pearl ledger is append-only');
select t.err('delete a ledger row', $$delete from tank.ledger where name = 'rich'$$, 'the pearl ledger is append-only');
select t.err('empty the ledger', $$truncate tank.ledger$$, 'the pearl ledger is append-only');
-- but leaving the board takes the tank with it
select t.eq('leave', public.lb_leave(t.k('thirty')), true);
select t.eq('left: no tank', (select count(*) from tank.players where name = 'thirty'), 0::bigint);
select t.eq('left: no pearls', (select count(*) from tank.ledger where name = 'thirty'), 0::bigint);

-- ======== Phases 2 to 4: fish, tanks, the cove, public tanks ========
set timezone = 'UTC';
-- Task pearls earned now, on the player's own day (as a paid task would); a fish that is grown already (bought days ago); a fish
-- of a player's tank as his state shows it; some keys of an answer
create function t.pay(who text, amount int) returns void language sql as $$
  insert into tank.ledger(name, at, day, amount, what, ref) select name, tank.clock(), tank.today(tz), amount, 'task', 'test' from tank.players where name = who
$$;
create function t.grown(who text, sp text, gold boolean default false) returns bigint language sql as $$
  insert into tank.fish(name, species, golden, born_at, day, fed_at, grown_s, grown_at)
  select p.name, s.id, gold, tank.clock() - make_interval(days => s.days), tank.today(p.tz) - s.days, tank.clock(), s.days * 86400, tank.clock()
  from tank.players p, tank.species s where p.name = who and s.id = sp returning id
$$;
-- A stocked feeder keeps parents alive through the long stretches in the breeding checks.
create function t.stock_feeder(who text) returns void language sql as $$
  insert into tank.owned(name, item, got_at, placed_at) values (who, 'auto_feeder', tank.clock(), tank.clock());
  insert into tank.food_stock(name, food, flakes, stocked_at) select who, id, 1000000, tank.clock() from tank.items where kind = 'fishfood'
$$;
create function t.fish(who text, fid bigint) returns jsonb language sql as $$
  select f from jsonb_array_elements(public.tank_state(t.k(who))->'fish') f where (f->>'id')::bigint = fid
$$;
create function t.pick(j jsonb, keys text[]) returns jsonb language sql as $$
  select coalesce(jsonb_object_agg(k, j->k), '{}'::jsonb) from unnest(keys) k
$$;
create function t.id(j jsonb, key text) returns bigint language sql as $$ select (j->>key)::bigint $$;

-- ---- What a hatched player has: the bowl and nothing in it, an empty book ----
select t.at('2026-12-05 10:00+00');
select t.join('angler', 0);
select public.tank_hatch(t.k('angler'), 'UTC');
select t.eq('new: tanks, slots and decorations', t.pick(t.state('angler'), array['tank', 'tanks_owned', 'tank_cap', 'decor_slots', 'decorations', 'decor_owned',
  'fish', 'trader', 'cove', 'auto_fed', 'season', 'hatch_day', 'public']),
  '{"tank": "bowl", "tanks_owned": ["bowl"], "tank_cap": 4, "decor_slots": 3, "decorations": [],
    "decor_owned": [], "fish": [], "trader": {"sold_today": 0}, "cove": null,
    "auto_fed": [], "season": "winter", "hatch_day": true, "public": {"shown": true, "hidden": false, "may_show": false}}'::jsonb);
select t.eq('new: an empty fish book of 38', t.state('angler')->'book', '{"seen": [], "total": 38, "pairs": {}}'::jsonb);
select t.eq('catalogue: 13 shop fish, 25 secret, 7 tanks, 37 decorations, 2 coves, 4 fish foods',
  array[jsonb_array_length(c->'fish'), jsonb_array_length(c->'secret'), jsonb_array_length(c->'tanks'), jsonb_array_length(c->'decor'), jsonb_array_length(c->'coves'),
    jsonb_array_length(c->'fish_foods')], array[13, 25, 7, 37, 2, 4]) from (select t.state('angler')->'catalogue' as c) x;
select t.eq('catalogue: byte_minnow', t.state('angler')#>'{catalogue,fish,0}',
  '{"id": "byte_minnow", "rarity": "common", "price": 40, "days": 1, "food": "flakes_tub", "value": 48, "value_bred": 14}'::jsonb);
select t.eq('catalogue: a secret fish is worth its food, the margin and a quarter of its parents together', t.state('angler')#>'{catalogue,secret,24}',
  '{"id": "zero_day_dragonfish", "rarity": "legendary", "value": 152140, "days": 21, "food": "deluxe_tin"}'::jsonb);
-- What a grown fish is worth: its full cost and 2% a day it grows (at least 10%); hatched from an egg, its food and a quarter of its book value
select t.eq('fish values', array[tank.value('byte_minnow', false), tank.value('lint_puffer', false), tank.value('hotfix_lionfish', false),
    tank.value('legacy_coelacanth', false), tank.value('byte_minnow', true), tank.value('byte_minnow', false, true), tank.value('closure_eel', false, true),
    tank.value('zero_day_dragonfish', true, true)],
  array[48, 1003, 189440, 736000, 97, 14, 8144, 304280]);
select t.eq('smaller, the trader pays from half its cost (just born) to all of it and the margin (grown)', array[tank.value('byte_minnow', false, false, 0),
    tank.value('pixel_tetra', false, false, 0.25), tank.value('legacy_coelacanth', false, false, 0), tank.value('legacy_coelacanth', false, false, 0.5),
    tank.value('zero_day_dragonfish', false, true, 0)], array[22, 103, 230000, 483000, 67250]);
select t.eq('catalogue: the bowl and the trench', array[t.state('angler')#>'{catalogue,tanks,0}', t.state('angler')#>'{catalogue,tanks,6}'],
  array['{"id": "bowl", "price": 0, "cap": 4, "slots": 3}'::jsonb, '{"id": "trench", "price": 750000, "cap": 40, "slots": 16}'::jsonb]);
select t.eq('catalogue: coves and fish food', t.pick(t.state('angler')->'catalogue', array['coves', 'fish_foods']),
  '{"coves": [{"id": "cove_small", "price": 8000, "pairs": 1, "min_tank": "medium"}, {"id": "cove_big", "price": 300000, "pairs": 3, "min_tank": "medium"}],
    "fish_foods": [{"id": "flakes_tub", "price": 2}, {"id": "pellets", "price": 25}, {"id": "shrimp_cube", "price": 150}, {"id": "deluxe_tin", "price": 1000}]}'::jsonb);

-- ---- A fish bought, fed and sold pays a little more than it cost ----
select t.pay('angler', 1000);
create table t.ids(k text primary key, id bigint);
insert into t.ids select 'minnow', t.id(public.tank_fish_buy(t.k('angler'), 'byte_minnow'), 'fish_id');
select t.eq('bought: 40 pearls, in the book', t.pick(t.state('angler'), array['pearls']) || jsonb_build_object('seen', t.state('angler')#>'{book,seen}'),
  '{"pearls": 1060, "seen": ["byte_minnow"]}'::jsonb);
select t.eq('a new fish arrives half full: 12 h of food in a stomach of a day, so it grows at once and has room for 10 flakes', t.fish('angler', (select id from t.ids where k = 'minnow')) - 'id',
  '{"species": "byte_minnow", "golden": false, "bred": false, "grown": false, "growth": 0, "hungry": false, "fullness": 0.5, "can_feed": true, "room": 10,
    "full_until": "2026-12-05T22:00:00+00:00", "full_s": 86400, "fed_at": "2026-12-05T10:00:00+00:00", "starves_at": "2026-12-12T10:00:00+00:00", "grown_at": null, "value": 22, "value_grown": 48, "cost": 40, "pair_id": null}'::jsonb);
select public.tank_food_buy(t.k('angler'), 'flakes_tub', 2);
select t.eq('an older app''s drop (no count: 10 flakes) fills it: each flake 1.2 h, 5%, and 20 a day of food',
  t.pick(public.tank_food_drop(t.k('angler'), 'flakes_tub'), array['ate', 'fed', 'wanted', 'wasted', 'flakes', 'servings']),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'minnow'), 'bites', 10, 'fullness', 1, 'full', true)),
    'fed', jsonb_build_array((select id from t.ids where k = 'minnow')), 'wanted', 10, 'wasted', 0, 'flakes', 10, 'servings', 1));
select t.eq('full: its food lasts 24 h from now, and older apps count 12 h from fed_at', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['fullness', 'full_until', 'fed_at', 'can_feed', 'room']),
  '{"fullness": 1, "full_until": "2026-12-06T10:00:00+00:00", "fed_at": "2026-12-05T22:00:00+00:00", "can_feed": false, "room": 0}'::jsonb);
select t.err('a drop refused while its fish is full', $$select public.tank_food_drop(t.k('angler'), 'flakes_tub')$$, 'no fish wants flakes_tub now%');
select t.at('2026-12-05 16:00+00');
select t.eq('6 h on: three quarters full, a quarter grown, room for 5 flakes', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['fullness', 'growth', 'hungry', 'can_feed', 'room', 'full_until']),
  '{"fullness": 0.75, "growth": 0.25, "hungry": false, "can_feed": true, "room": 5, "full_until": "2026-12-06T10:00:00+00:00"}'::jsonb);
select t.eq('a drop of 10 tops it up: it eats the 5 it has room for, the rest wasted',
  t.pick(public.tank_food_drop(t.k('angler'), 'flakes_tub', 10), array['ate', 'fed', 'wanted', 'wasted', 'flakes', 'servings']),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'minnow'), 'bites', 5, 'fullness', 1, 'full', true)),
    'fed', jsonb_build_array((select id from t.ids where k = 'minnow')), 'wanted', 5, 'wasted', 5, 'flakes', 0, 'servings', 0));
select t.eq('full again: its food lasts 24 h from now', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['fullness', 'full_until', 'fed_at', 'can_feed']),
  '{"fullness": 1, "full_until": "2026-12-06T16:00:00+00:00", "fed_at": "2026-12-06T04:00:00+00:00", "can_feed": false}'::jsonb);
select t.at('2026-12-06 04:00+00');
select t.eq('12 h on, half its food is left: not hungry, 18 h grown', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['fullness', 'growth', 'hungry', 'can_feed', 'room']),
  '{"fullness": 0.5, "growth": 0.75, "hungry": false, "can_feed": true, "room": 10}'::jsonb);
select t.at('2026-12-06 09:00+00');
select t.eq('23 h of growth', (t.fish('angler', (select id from t.ids where k = 'minnow'))->>'growth')::numeric, round(23 / 24.0, 4));
select t.at('2026-12-06 10:00+00');
select t.eq('grown after 24 h with food in it: a day''s food grows a byte_minnow', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['grown', 'growth', 'hungry', 'fullness', 'can_feed', 'room', 'grown_at']),
  '{"grown": true, "growth": 1, "hungry": false, "fullness": 0.25, "can_feed": true, "room": 15, "grown_at": "2026-12-06T10:00:00+00:00"}'::jsonb);
select t.err('fish are no longer fed one by one', format('select public.tank_fish_feed(t.k(%L), %s)', 'angler', (select id from t.ids where k = 'minnow')),
  'fish are fed by dropping food from the Food tab');
select t.err('fish are no longer fed all at once', $$select public.tank_fish_feed(t.k('angler'))$$, 'fish are fed by dropping food from the Food tab');
select t.eq('grown: worth its full value, and it took its price and the 15 flakes it ate', t.pick(t.fish('angler', (select id from t.ids where k = 'minnow')), array['value', 'value_grown', 'cost']),
  '{"value": 48, "value_grown": 48, "cost": 43}'::jsonb);
select t.pay('angler', 1000);
insert into t.ids select 'sale', t.id(public.tank_fish_sell(t.k('angler'), (select id from t.ids where k = 'minnow')), 'sold');
select t.eq('a fish bought, fed and sold pays a little more than it cost (byte_minnow: 40 + food, trader pays 48)',
  array[(select sum(-amount) from tank.ledger where name = 'angler' and what in ('item', 'fishfood')), (select amount from tank.ledger where name = 'angler' and what = 'trade')]::bigint[],
  array[44, 48]::bigint[]);
select t.eq('sold: gone from the tank, paid as trade, not as task pearls', t.pick(t.state('angler'), array['fish', 'pearls', 'earned_today', 'trader']),
  '{"fish": [], "pearls": 2104, "earned_today": 1000, "trader": {"sold_today": 1}}'::jsonb);
select t.err('a sold fish is not sold again', format('select public.tank_fish_sell(t.k(%L), %s)', 'angler', (select id from t.ids where k = 'minnow')), 'no such fish');
select t.eq('every shop fish, fed 10 flakes a meal at a tenth of a meal''s price each, still sells grown for more than it cost',
  (select count(*) from tank.species s join tank.items f on f.id = s.food where s.price is not null and tank.value(s.id, false) <= s.price + 2 * s.days * 10 * (f.price / 10.0)), 0::bigint);
-- the answer of a sale
select t.hatch('sale_answer', 0);
select t.pay('sale_answer', 1000);
select t.eq('a sale says what it paid', public.tank_fish_sell(t.k('sale_answer'), t.grown('sale_answer', 'byte_minnow')) - 'sold'
  @> '{"species": "byte_minnow", "paid": 48, "pearls": 1148}', true);

-- ---- Fish food he holds, in flakes, topped up 100 at a time; each flake a fish eats is 5% fuller (1.2 h of a day's food), emptiest first ----
select t.at('2026-12-10 08:00+00');
select t.hatch('dropper', 0);
select t.pay('dropper', 1000);
select t.eq('no fish food at first', t.state('dropper')->'food_flakes', '{"flakes_tub": 0, "pellets": 0, "shrimp_cube": 0, "deluxe_tin": 0}'::jsonb);
select t.err('nothing to drop', $$select public.tank_food_drop(t.k('dropper'), 'flakes_tub', 4)$$, 'no flakes_tub left: top it up first');
select t.has('a top-up is a pack of 100 flakes, at the price of 10 meals', public.tank_food_buy(t.k('dropper'), 'flakes_tub'),
  '{"food": "flakes_tub", "bought": 100, "spent": 20, "flakes": 100, "pearls": 1080, "xp": 1000, "food_flakes": {"flakes_tub": 100, "pellets": 0, "shrimp_cube": 0, "deluxe_tin": 0},
    "food_stock": {"flakes_tub": 10, "pellets": 0, "shrimp_cube": 0, "deluxe_tin": 0}}');
select t.err('a top-up of 0', $$select public.tank_food_buy(t.k('dropper'), 'pellets', 0)$$, 'buy 10 to 1000 flakes, 10 at a time');
select t.err('his old food is no fish food', $$select public.tank_food_buy(t.k('dropper'), 'bug_bites')$$, 'unknown fish food');
select t.err('a top-up he can''t pay', $$select public.tank_food_buy(t.k('dropper'), 'deluxe_tin', 5)$$, 'not enough pearls: 50 flakes of deluxe_tin cost 5000, you have 1080');
insert into t.ids select 'd_minnow', t.id(public.tank_fish_buy(t.k('dropper'), 'byte_minnow'), 'fish_id');
select t.eq('just bought, half full: room for 10', t.pick(t.fish('dropper', (select id from t.ids where k = 'd_minnow')), array['fullness', 'room']), '{"fullness": 0.5, "room": 10}'::jsonb);
select t.at('2026-12-10 10:00+00');
insert into t.ids select 'd_tetra', t.id(public.tank_fish_buy(t.k('dropper'), 'pixel_tetra'), 'fish_id');
select t.err('a sprinkle of 0 flakes', $$select public.tank_food_drop(t.k('dropper'), 'flakes_tub', 0)$$, 'sprinkle 1 to 100 flakes');
select t.at('2026-12-10 14:00+00');
-- the minnow has 6 h left (room for 15), the tetra 8 h (room for 13)
select t.has('a pinch of 4: the emptier fish (a quarter full) eats all 4, part of a meal', public.tank_food_drop(t.k('dropper'), 'flakes_tub', 4),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'd_minnow'), 'bites', 4, 'fullness', 0.45, 'full', false)),
    'fed', jsonb_build_array((select id from t.ids where k = 'd_minnow')), 'wanted', 28, 'dropped', 4, 'wasted', 0, 'flakes', 96));
select t.eq('45% full: room for 11 more, and its growth so far is kept', t.pick(t.fish('dropper', (select id from t.ids where k = 'd_minnow')), array['fullness', 'room', 'hungry', 'can_feed', 'growth', 'full_until']),
  '{"fullness": 0.45, "room": 11, "hungry": false, "can_feed": true, "growth": 0.25, "full_until": "2026-12-11T00:48:00+00:00"}'::jsonb);
select t.has('the next sprinkle: the emptier one (a third full) first, each up to full', public.tank_food_drop(t.k('dropper'), 'flakes_tub', 25),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'd_tetra'), 'bites', 13, 'fullness', 0.9833, 'full', true),
    jsonb_build_object('fish', (select id from t.ids where k = 'd_minnow'), 'bites', 11, 'fullness', 1, 'full', true)), 'wanted', 24, 'wasted', 1, 'flakes', 71));
select t.err('then neither has room for a flake', $$select public.tank_food_drop(t.k('dropper'), 'flakes_tub', 20)$$, 'no fish wants flakes_tub now%');
select t.eq('a refused sprinkle keeps its flakes', (t.state('dropper')#>>'{food_flakes,flakes_tub}')::int, 71);
select t.at('2026-12-11 15:00+00');
-- the minnow had 6 h grown and a day of food: it grew up 18 h on, at 08:00; the tetra's 23.6 h ran out at 13:36
select t.eq('a day''s food grew the minnow up', t.pick(t.fish('dropper', (select id from t.ids where k = 'd_minnow')), array['grown', 'grown_at']),
  '{"grown": true, "grown_at": "2026-12-11T08:00:00+00:00"}'::jsonb);
select t.eq('the other ran out at 13:36: hungry, grown only while it had food', t.pick(t.fish('dropper', (select id from t.ids where k = 'd_tetra')), array['fullness', 'hungry', 'growth', 'room', 'full_until']),
  '{"fullness": 0, "hungry": true, "growth": 0.575, "room": 20, "full_until": "2026-12-11T13:36:00+00:00"}'::jsonb);
select t.at('2026-12-11 18:00+00');
select t.eq('3 h hungry: no growth', (t.fish('dropper', (select id from t.ids where k = 'd_tetra'))->>'growth')::numeric, 0.575);
select t.has('30 flakes: the empty fish eats 20 to full, the grown one eats the other 10', public.tank_food_drop(t.k('dropper'), 'flakes_tub', 30),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'd_tetra'), 'bites', 20, 'fullness', 1, 'full', true),
    jsonb_build_object('fish', (select id from t.ids where k = 'd_minnow'), 'bites', 10, 'fullness', 0.5, 'full', false)),
    'wanted', 40, 'dropped', 30, 'wasted', 0, 'flakes', 41));
select t.eq('the minnow ate 25 flakes in all: two and a half meals in its cost', (t.fish('dropper', (select id from t.ids where k = 'd_minnow'))->>'cost')::int, 45);
-- a sprinkle or top-up the app sends with its own key is done once, however often it is sent
select t.at('2026-12-12 06:00+00');
select t.has('a sprinkle with a key', public.tank_food_drop(t.k('dropper'), 'flakes_tub', 4, 'pinch-0001'),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'd_minnow'), 'bites', 4, 'fullness', 0.2, 'full', false)), 'flakes', 37));
select t.at('2026-12-12 07:30+00');
select t.has('sent again, it answers as before and takes nothing', public.tank_food_drop(t.k('dropper'), 'flakes_tub', 4, 'pinch-0001'),
  jsonb_build_object('ate', jsonb_build_array(jsonb_build_object('fish', (select id from t.ids where k = 'd_minnow'), 'bites', 4, 'fullness', 0.2, 'full', false)),
    'flakes', 37, 'repeat', true, 'food_flakes', '{"flakes_tub": 37, "pellets": 0, "shrimp_cube": 0, "deluxe_tin": 0}'::jsonb));
select t.eq('and fed no one again', t.pick(t.fish('dropper', (select id from t.ids where k = 'd_minnow')), array['fullness', 'room', 'starves_at']),
  '{"fullness": 0.1375, "room": 17, "starves_at": "2026-12-19T06:00:00+00:00"}'::jsonb);
select t.err('a key too short', $$select public.tank_food_drop(t.k('dropper'), 'flakes_tub', 4, 'x')$$, 'a request key is 8 to 80 characters');
select t.eq('only the sprinkle that went through keeps its key', (select count(*) from tank.once where name = 'dropper'), 1::bigint);
select t.eq('a top-up with a key, sent twice, is bought once', array[(public.tank_food_buy(t.k('dropper'), 'flakes_tub', 1, 'buy-0001')->>'flakes')::int,
    (public.tank_food_buy(t.k('dropper'), 'flakes_tub', 1, 'buy-0001')->>'flakes')::int, (t.state('dropper')#>>'{food_flakes,flakes_tub}')::int], array[47, 47, 47]);
select public.tank_food_buy(t.k('dropper'), 'pellets', 1);
select t.err('no fish eats pellets', $$select public.tank_food_drop(t.k('dropper'), 'pellets', 4)$$, 'no fish wants pellets now%');
-- pearls: 1,100 less 20 + 2 + 25 of food and 40 + 150 of fish; XP the 1,000 earned alone
select t.has('spending adds no XP, sprinkles cost nothing more; older apps read whole meals', t.state('dropper'),
  '{"pearls": 863, "xp": 1000, "food_flakes": {"flakes_tub": 47, "pellets": 10, "shrimp_cube": 0, "deluxe_tin": 0},
    "food_stock": {"flakes_tub": 4, "pellets": 1, "shrimp_cube": 0, "deluxe_tin": 0}}');
select t.eq('a top-up is one ledger row, a sprinkle none', (select count(*) from tank.ledger where name = 'dropper' and what = 'fishfood'), 3::bigint);
-- fewer flakes than the fish want: the ones empty longest eat first, the rest wait for the next
select t.at('2026-12-10 08:00+00');
select t.hatch('few', 0);
select t.pay('few', 1000);
insert into t.ids select 'f1', t.id(public.tank_fish_buy(t.k('few'), 'byte_minnow'), 'fish_id');
select t.at('2026-12-10 10:00+00');
insert into t.ids select 'f2', t.id(public.tank_fish_buy(t.k('few'), 'pixel_tetra'), 'fish_id');
select t.at('2026-12-10 09:00+00');
insert into t.ids select 'f3', t.id(public.tank_fish_buy(t.k('few'), 'null_guppy'), 'fish_id');
select public.tank_food_buy(t.k('few'), 'flakes_tub', 4);
select t.at('2026-12-10 22:00+00');
select t.has('40 flakes, asked for 50, fill the 2 empty longest of 3 fish (20 each)', public.tank_food_drop(t.k('few'), 'flakes_tub', 50),
  jsonb_build_object('fed', jsonb_build_array((select id from t.ids where k = 'f1'), (select id from t.ids where k = 'f3')), 'wanted', 60, 'dropped', 40, 'flakes', 0));
select t.eq('the third still wants food', t.pick(t.fish('few', (select id from t.ids where k = 'f2')), array['can_feed', 'hungry', 'full_until']),
  '{"can_feed": true, "hungry": true, "full_until": "2026-12-10T22:00:00+00:00"}'::jsonb);
select t.err('then none left', $$select public.tank_food_drop(t.k('few'), 'flakes_tub')$$, 'no flakes_tub left: top it up first');
select t.at('2026-12-06 13:00+00');

-- ---- Hunger pauses growth until a meal or death ----
select public.tank_food_buy(t.k('angler'), 'flakes_tub', 3);
insert into t.ids select 'tetra', t.id(public.tank_fish_buy(t.k('angler'), 'pixel_tetra'), 'fish_id');
select t.at('2026-12-07 13:00+00');
select t.eq('hungry only stops growth: a day after it came half full', t.pick(t.fish('angler', (select id from t.ids where k = 'tetra')), array['growth', 'hungry', 'grown']),
  '{"growth": 0.25, "hungry": true, "grown": false}'::jsonb);
select t.at('2026-12-09 13:00+00');
select t.eq('hungry only stops growth: three days unfed, nothing lost', t.pick(t.fish('angler', (select id from t.ids where k = 'tetra')), array['growth', 'hungry', 'grown']),
  '{"growth": 0.25, "hungry": true, "grown": false}'::jsonb);
select t.eq('a drop feeds the fish that can eat, 20 flakes to full', t.pick(public.tank_food_drop(t.k('angler'), 'flakes_tub', 20), array['fed', 'wanted']),
  jsonb_build_object('fed', jsonb_build_array((select id from t.ids where k = 'tetra')), 'wanted', 20));
select t.at('2026-12-09 13:30+00');
select t.err('half an hour on, no room for a flake yet', $$select public.tank_food_drop(t.k('angler'), 'flakes_tub')$$, 'no fish wants flakes_tub now%');
select t.eq('and keeps its flakes', (t.state('angler')#>>'{food_flakes,flakes_tub}')::int, 10);
select t.at('2026-12-09 19:00+00');
select t.eq('fed again, it grows on', (t.fish('angler', (select id from t.ids where k = 'tetra'))->>'growth')::numeric, 0.375);
select t.hatch('poor', 0);
-- his welcome spent: a byte_minnow (40) and 300 flakes (60)
insert into t.ids select 'poor', t.id(public.tank_fish_buy(t.k('poor'), 'byte_minnow'), 'fish_id');
select public.tank_food_buy(t.k('poor'), 'flakes_tub', 30);
select t.err('a fish on no pearls', $$select public.tank_fish_buy(t.k('poor'), 'pixel_tetra')$$, 'not enough pearls: pixel_tetra costs 150, you have 0');
select t.at('2026-12-09 22:00+00');
select t.err('a top-up refused when pearls are short', $$select public.tank_food_buy(t.k('poor'), 'flakes_tub', 1)$$, 'not enough pearls: 10 flakes of flakes_tub cost 2, you have 0');
select t.err('an unknown fish', $$select public.tank_fish_buy(t.k('poor'), 'goldfish')$$, 'unknown fish');
select t.err('a secret fish is not sold', $$select public.tank_fish_buy(t.k('poor'), 'void_minnow')$$, 'unknown fish');

-- ---- A full tank refuses another fish ----
select t.at('2026-12-05 10:00+00');
select t.hatch('bowlie', 0);
select t.pay('bowlie', 10000);
select t.eq('into the bowl', t.pick(public.tank_use(t.k('bowlie'), 'bowl'), array['tank', 'tank_cap', 'decor_slots', 'put_away']),
  '{"tank": "bowl", "tank_cap": 4, "decor_slots": 3, "put_away": []}'::jsonb);
select public.tank_fish_buy(t.k('bowlie'), 'byte_minnow'), public.tank_fish_buy(t.k('bowlie'), 'pixel_tetra'), public.tank_fish_buy(t.k('bowlie'), 'null_guppy'),
  public.tank_fish_buy(t.k('bowlie'), 'lint_puffer');
select t.err('a full tank refuses another fish (bowl with 4 fish)', $$select public.tank_fish_buy(t.k('bowlie'), 'cache_clownfish')$$, 'the tank is full: the bowl holds 4 fish');
select t.eq('refused: nothing spent', (t.state('bowlie')->>'pearls')::int, 100 + 10000 - 40 - 150 - 400 - 900);
-- decorations: placed while the tank has room, else put away; moving down puts away what does not fit
select t.eq('a decoration bought is placed', public.tank_buy(t.k('bowlie'), 'tall_seaweed') @> '{"bought": true, "spent": 50, "placed": true, "decorations": ["starfish", "pebble_pile", "tall_seaweed"]}', true);
select t.eq('no room: kept put away', public.tank_buy(t.k('bowlie'), 'sea_grass') @> '{"placed": false, "decorations": ["starfish", "pebble_pile", "tall_seaweed"]}', true);
select t.err('placing past the slots', $$select public.tank_place(t.k('bowlie'), 'sea_grass', true)$$, 'the bowl has room for 3 decorations: put one away first');
select t.err('placing what is not owned', $$select public.tank_place(t.k('bowlie'), 'anchor', true)$$, 'not owned: anchor');
select t.eq('back to the small tank', public.tank_use(t.k('bowlie'), 'small')->>'tank', 'small');
select t.eq('room for it there', public.tank_place(t.k('bowlie'), 'sea_grass', true)->'decorations', '["starfish", "pebble_pile", "tall_seaweed", "sea_grass"]'::jsonb);
select t.eq('moving down puts away the extra', t.pick(public.tank_use(t.k('bowlie'), 'bowl'), array['put_away', 'decorations', 'decor_owned']),
  '{"put_away": ["sea_grass"], "decorations": ["starfish", "pebble_pile", "tall_seaweed"], "decor_owned": ["starfish", "pebble_pile", "tall_seaweed", "sea_grass"]}'::jsonb);
select t.eq('put away', public.tank_place(t.k('bowlie'), 'starfish', false)->'decorations', '["pebble_pile", "tall_seaweed"]'::jsonb);
select t.err('a tank not owned', $$select public.tank_use(t.k('bowlie'), 'reef')$$, 'not owned: reef');
select t.hatch('mover', 0);
select t.pay('mover', 20000);
select public.tank_fish_buy(t.k('mover'), x) from unnest(array['byte_minnow', 'pixel_tetra', 'null_guppy', 'lint_puffer', 'cache_clownfish']) x;
select t.err('moving down refused when fish don''t fit', $$select public.tank_use(t.k('mover'), 'bowl')$$, 'your 5 fish do not fit: the bowl holds 4');
select t.eq('buying a bigger tank moves into it', public.tank_buy(t.k('mover'), 'medium') @> '{"bought": true, "spent": 2500, "moved": true, "tank": "medium", "tank_cap": 12, "decor_slots": 8, "tanks_owned": ["bowl", "small", "medium"]}', true);

-- ---- The trader buys any fish, at any size, as many as you sell ----
select t.at('2026-12-05 10:00+00');
select t.hatch('seller', 0);
create table t.sold(n int, r jsonb);
insert into t.sold select n, public.tank_fish_sell(t.k('seller'), t.grown('seller', 'byte_minnow')) from generate_series(1, 5) n;
select t.eq('5 grown sold in a day, with no task pearls earned, 48 each', array[(t.state('seller')#>>'{trader,sold_today}')::int, (t.state('seller')->>'pearls')::int,
  (select sum((r->>'paid')::int) from t.sold)::int], array[5, 100 + 240, 240]);
select t.pay('seller', 100);
insert into t.ids select 'young', t.id(public.tank_fish_buy(t.k('seller'), 'pixel_tetra'), 'fish_id');
select t.eq('just bought: he pays about half its price', (t.fish('seller', (select id from t.ids where k = 'young'))->>'value')::int, 79);
select t.at('2026-12-05 22:00+00');
select t.eq('a quarter grown on the food it came with: still a loss', (public.tank_fish_sell(t.k('seller'), (select id from t.ids where k = 'young'))->>'paid')::int, 103);
select t.eq('sold young: a loss of 47', (select sum(amount) from tank.ledger where name = 'seller' and ref in ('pixel_tetra', 'fish:' || (select id from t.ids where k = 'young'))), -47::bigint);
select t.eq('a golden fish is worth twice', (t.fish('seller', t.grown('seller', 'byte_minnow', true))->>'value')::int, 97);


-- ---- The auto feeder: when a fish's food runs out, a meal of 10 flakes (12 h, half full) from his fish food, and each 12 h after while flakes last ----
select t.at('2026-12-10 00:00+00');
select t.hatch('feeder', 0);
select t.pay('feeder', 100000);
select t.eq('the feeder bought and placed', public.tank_buy(t.k('feeder'), 'auto_feeder') @> '{"bought": true, "placed": true, "spent": 10000}', true);
insert into t.ids select 'clown', t.id(public.tank_fish_buy(t.k('feeder'), 'cache_clownfish'), 'fish_id');
select public.tank_food_buy(t.k('feeder'), 'pellets', 10);
select t.at('2026-12-13 01:00+00');
-- tank_preview reads only: the hungry fish is not fed by it
select public.tank_preview(t.k('feeder'), array['x']);
select t.eq('a preview runs no lazy work', (select flakes from tank.food_stock where name = 'feeder' and food = 'pellets'), 100);
select t.eq('the auto feeder fed it each time its food ran out, as if on time', t.pick(t.state('feeder'), array['auto_fed', 'pearls']) || t.pick(t.fish('feeder', (select id from t.ids where k = 'clown')), array['growth', 'hungry', 'fullness', 'full_until']),
  jsonb_build_object('auto_fed', jsonb_build_array((select id from t.ids where k = 'clown')), 'pearls', 100 + 100000 - 10000 - 2500 - 10 * 25,
    'growth', round(73 / 96.0, 4), 'hungry', false, 'fullness', round(11 / 24.0, 4), 'full_until', '2026-12-13T12:00:00+00:00'));
select t.eq('once only', t.state('feeder')->'auto_fed', '[]'::jsonb);
select t.eq('its 6 meals came from his pellets, 10 flakes each, not his pearls', (t.state('feeder')#>>'{food_flakes,pellets}')::int, 40);
select t.eq('the top-up is the one fish food row in the ledger', (select array_agg(amount order by id) from tank.ledger where name = 'feeder' and what = 'fishfood'), array[-250]);
select t.at('2026-12-14 01:00+00');
select t.eq('the auto feeder: grown when it would have been, fed on time', t.pick(t.fish('feeder', (select id from t.ids where k = 'clown')), array['grown', 'grown_at']),
  '{"grown": true, "grown_at": "2026-12-14T00:00:00+00:00"}'::jsonb);
select t.eq('the auto feeder: the eighth meal is for the grown fish', (t.state('feeder')#>>'{food_flakes,pellets}')::int, 20);
select t.at('2026-12-10 00:00+00');
select t.hatch('feeder2', 0);
select t.pay('feeder2', 10000 + 2500 + 75 - 100);
select public.tank_buy(t.k('feeder2'), 'auto_feeder');
insert into t.ids select 'clown2', t.id(public.tank_fish_buy(t.k('feeder2'), 'cache_clownfish'), 'fish_id');
select public.tank_food_buy(t.k('feeder2'), 'pellets', 3);
select t.at('2026-12-13 01:00+00');
select t.eq('the auto feeder: while flakes last', t.pick(t.state('feeder2'), array['pearls', 'food_flakes']) || t.pick(t.fish('feeder2', (select id from t.ids where k = 'clown2')), array['growth', 'hungry', 'full_until']),
  '{"pearls": 0, "food_flakes": {"flakes_tub": 0, "pellets": 0, "shrimp_cube": 0, "deluxe_tin": 0}, "growth": 0.5, "hungry": true, "full_until": "2026-12-12T00:00:00+00:00"}'::jsonb);
select t.pay('feeder2', 1000);
select t.at('2026-12-13 13:00+00');
select t.eq('the auto feeder with no pellets feeds nothing', t.pick(t.state('feeder2'), array['pearls', 'auto_fed']), '{"pearls": 1000, "auto_fed": []}'::jsonb);
select public.tank_place(t.k('feeder2'), 'auto_feeder', false);
select public.tank_food_buy(t.k('feeder2'), 'pellets', 10);
select t.at('2026-12-14 01:00+00');
select t.eq('the auto feeder put away feeds nothing', t.pick(t.state('feeder2'), array['auto_fed']) || jsonb_build_object('pellets', t.state('feeder2')#>'{food_flakes,pellets}'),
  '{"auto_fed": [], "pellets": 100}'::jsonb);
-- a fish with food left is not fed by the feeder: it waits until that runs out, and then a meal
select t.at('2026-12-10 00:00+00');
select t.hatch('feeder3', 0);
select t.pay('feeder3', 100000);
insert into t.ids select 'clown3', t.id(public.tank_fish_buy(t.k('feeder3'), 'cache_clownfish'), 'fish_id');
select public.tank_food_buy(t.k('feeder3'), 'pellets', 2);
select public.tank_buy(t.k('feeder3'), 'auto_feeder');
select t.at('2026-12-10 06:00+00');
select t.eq('a quarter full: the feeder waits', t.pick(t.state('feeder3'), array['auto_fed']) || jsonb_build_object('pellets', t.state('feeder3')#>'{food_flakes,pellets}')
  || t.pick(t.fish('feeder3', (select id from t.ids where k = 'clown3')), array['fullness']), '{"auto_fed": [], "pellets": 20, "fullness": 0.25}'::jsonb);
select public.tank_food_drop(t.k('feeder3'), 'pellets', 4);
select t.at('2026-12-10 17:00+00');
select t.eq('its food ran out at 16:48: the feeder fed a meal, 12 h, then', t.pick(t.state('feeder3'), array['auto_fed']) || jsonb_build_object('pellets', t.state('feeder3')#>'{food_flakes,pellets}')
  || t.pick(t.fish('feeder3', (select id from t.ids where k = 'clown3')), array['hungry', 'fullness', 'full_until', 'growth']),
  jsonb_build_object('auto_fed', jsonb_build_array((select id from t.ids where k = 'clown3')), 'pellets', 6, 'hungry', false, 'fullness', round((43200 - 720) / 86400.0, 4),
    'full_until', '2026-12-11T04:48:00+00:00', 'growth', round(17 / 96.0, 4)));
select t.at('2026-12-12 13:00+00');
select t.eq('and with fewer flakes than a meal, nothing', t.pick(t.fish('feeder3', (select id from t.ids where k = 'clown3')), array['hungry', 'full_until', 'growth']),
  jsonb_build_object('hungry', true, 'full_until', '2026-12-11T04:48:00+00:00', 'growth', 0.3));

select t.at('2027-01-10 13:00+00');
select t.has('too few flakes for a meal cannot save it', t.state('feeder3'), '{"fish": [], "auto_fed": []}');

-- A week means 168 elapsed hours. Both the visitor and the board can see the loss before a player wakes the tank.
select t.at('2027-03-10 10:00+00');
select t.hatch('weekfish', 0, 'America/New_York');
insert into t.tok select 'other-mac', public.lb_link(public.lb_link_code(t.k('weekfish')), '{}')->>'token';
update tank.settings set open_to_all = true;
insert into t.ids select 'unfed', t.id(public.tank_fish_buy(t.k('weekfish'), 'byte_minnow'), 'fish_id');
select public.tank_food_buy(t.k('other-mac'), 'flakes_tub', 1);
select t.at('2027-03-17 10:00+00');
select t.eq('exactly a week since purchase is still in time', t.pick(t.state('other-mac')->'fish'->0, array['can_feed', 'starves_at']),
  '{"can_feed": true, "starves_at": "2027-03-17T10:00:00+00:00"}'::jsonb);
select t.at(tank.clock() + interval '1 microsecond');
select t.eq('the public tank and board agree before the owner returns', jsonb_build_array(public.tank_public('weekfish')->'fish',
  public.lb_person('weekfish')#>'{tank,fish}', public.tank_public('weekfish') ? 'fish_losses'), '[[], 0, false]'::jsonb);
select t.eq('a visitor changed nothing', (select died_at is null from tank.fish where name = 'weekfish'), true);
select t.err('too late to save it', $$select public.tank_food_drop(t.k('other-mac'), 'flakes_tub', 1)$$, 'no fish wants%');
select t.err('too late to sell it', format('select public.tank_fish_sell(t.k(%L), %s)', 'weekfish', (select id from t.ids where k = 'unfed')), 'no such fish');
select t.has('it leaves no sale and keeps its discovery and unused food', t.state('other-mac'),
  '{"fish": [], "pearls": 58, "trader": {"sold_today": 0}}');
select t.eq('both devices see the same death across reads', t.state('weekfish')->'fish_losses', t.state('other-mac')->'fish_losses');
select t.eq('one loss after a week even with no meals', t.state('weekfish')->'fish_losses',
  jsonb_build_array(jsonb_build_object('id', (select id from t.ids where k = 'unfed'), 'species', 'byte_minnow', 'golden', false, 'died_at', tank.clock())));
select t.eq('the book and stock survive the loss', jsonb_build_array(t.state('weekfish')#>'{book,seen}', t.state('weekfish')#>'{food_flakes,flakes_tub}'),
  '[["byte_minnow"], 10]'::jsonb);

-- One bite at the last instant saves just the fish that ate. A cove never creates an egg after either parent dies.
select t.pay('weekfish', 1000000);
select public.tank_buy(t.k('weekfish'), 'medium'), public.tank_buy(t.k('weekfish'), 'cove_big');
insert into t.ids select 'saved', t.grown('weekfish', 'byte_minnow');
insert into t.ids select 'pair-before', t.id(public.tank_pair(t.k('weekfish'), (select id from t.ids where k = 'saved'), t.grown('weekfish', 'pixel_tetra')), 'pair_id');
insert into t.ids select 'pair-after', t.id(public.tank_pair(t.k('weekfish'), t.grown('weekfish', 'lint_puffer'), t.grown('weekfish', 'null_guppy')), 'pair_id');
update tank.pairs set next_egg_at = tank.clock() + interval '167 hours' where id = (select id from t.ids where k = 'pair-before');
update tank.pairs set next_egg_at = tank.clock() + interval '169 hours' where id = (select id from t.ids where k = 'pair-after');
select t.at(tank.clock() + interval '168 hours');
select t.eq('a grown fish in the cove eats one flake at the deadline', public.tank_food_drop(t.k('other-mac'), 'flakes_tub', 1)->'fed',
  jsonb_build_array((select id from t.ids where k = 'saved')));
select t.at(tank.clock() + interval '2 hours');
select t.eq('one adult survived, neither pair did', jsonb_build_array(public.lb_person('weekfish')#>'{tank,fish}', public.tank_public('weekfish')#>'{cove,pairs}'), '[1, 0]'::jsonb);
select t.eq('the other device sees the new deadline and no lost growth', t.pick(t.state('weekfish')->'fish'->0, array['growth', 'hungry', 'pair_id', 'starves_at']),
  jsonb_build_object('growth', 1, 'hungry', true, 'pair_id', null, 'starves_at', tank.clock() + interval '166 hours'));
select t.eq('only the egg laid in time remains', jsonb_array_length(t.state('weekfish')#>'{cove,eggs}'), 1);
select t.at(tank.clock() + interval '12 hours');
select t.eq('an orphaned egg still hatches and gets its own full week',
  (public.tank_egg_open(t.k('weekfish'), (t.state('weekfish')#>>'{cove,eggs,0,id}')::bigint)#>>'{fish,1,starves_at}')::timestamptz, tank.clock() + interval '168 hours');
select t.at(tank.clock() + interval '154 hours 1 microsecond');
select t.eq('one bite gave the adult exactly one more week', t.state('other-mac')->'fish'->0->>'bred', 'true');
select t.eq('just the child remains', tank.fish_count('weekfish'), 1);

-- Both hungry adults get their turn before the feeder repeats, even when the owner is away.
select t.hatch('weekauto', 0);
select t.pay('weekauto', 20000);
select public.tank_buy(t.k('weekauto'), 'auto_feeder');
select t.grown('weekauto', 'byte_minnow'), t.grown('weekauto', 'pixel_tetra');
select public.tank_food_buy(t.k('weekauto'), 'flakes_tub', 2);
select t.at(tank.clock() + interval '178 hours');
select t.eq('a visitor counts both meals without taking them', jsonb_build_array(jsonb_array_length(public.tank_public('weekauto')->'fish'),
  public.lb_person('weekauto')#>'{tank,fish}', (select flakes from tank.food_stock where name = 'weekauto')), '[2, 2, 20]'::jsonb);
select t.eq('the owner gets the same fish, with stock spent once', jsonb_array_length(t.state('weekauto')->'fish'), 2);
select t.eq('no flakes left after both ate', t.state('weekauto')#>'{food_flakes,flakes_tub}', '0'::jsonb);
select t.at(tank.clock() + interval '2 hours 1 microsecond');
select t.eq('the feeder cannot feed them after it ran out', t.state('weekauto')->'fish', '[]'::jsonb);
select t.grown('weekauto', 'byte_minnow');
select t.at(tank.clock() + interval '168 hours');
select t.eq('refilling at the cutoff feeds now, in the purchase answer',
  t.pick(public.tank_food_buy(t.k('weekauto'), 'flakes_tub', 1), array['flakes', 'servings']) ||
  t.pick(t.state('weekauto')->'fish'->0, array['starves_at', 'hungry']),
  jsonb_build_object('flakes', 0, 'servings', 0, 'starves_at', tank.clock() + interval '168 hours', 'hungry', false));
select public.tank_place(t.k('weekauto'), 'auto_feeder', false);
select public.tank_food_buy(t.k('weekauto'), 'flakes_tub', 1);
select t.at(tank.clock() + interval '167 hours');
select t.eq('putting the feeder back serves this meal at placement',
  (public.tank_place(t.k('weekauto'), 'auto_feeder', true)#>>'{fish,0,starves_at}')::timestamptz, tank.clock() + interval '168 hours');
select t.at(tank.clock() + interval '168 hours 1 microsecond');
select t.has('buying food too late cannot bring a fish back', public.tank_food_buy(t.k('weekauto'), 'flakes_tub', 1), '{"fish": [], "flakes": 10}');
select public.lb_leave(t.k('weekauto'));
select public.lb_leave(t.k('weekfish'));
update tank.settings set open_to_all = false;

-- ---- The cove: pairing ----
select t.at('2027-01-01 10:00+00');
select t.hatch('breeder', 0);
select t.stock_feeder('breeder');
select t.pay('breeder', 2000000);
insert into t.ids select 'b1', t.grown('breeder', 'null_guppy');
insert into t.ids select 'b2', t.grown('breeder', 'lint_puffer');
insert into t.ids select 'b3', t.grown('breeder', 'byte_minnow');
insert into t.ids select 'b4', t.grown('breeder', 'lint_puffer');
select t.err('no cove', format('select public.tank_pair(t.k(%L), %s, %s)', 'breeder', (select id from t.ids where k = 'b1'), (select id from t.ids where k = 'b2')), 'no breeding cove: buy one first');
select t.err('a cove needs a medium tank', $$select public.tank_buy(t.k('breeder'), 'cove_small')$$, 'cove_small needs a medium tank or bigger');
select public.tank_buy(t.k('breeder'), 'medium');
select t.eq('the small cove', public.tank_buy(t.k('breeder'), 'cove_small')->'cove', '{"size": "small", "fits": true, "pairs": [], "eggs": []}'::jsonb);
select t.err('a fish with itself', format('select public.tank_pair(t.k(%L), %s, %s)', 'breeder', (select id from t.ids where k = 'b1'), (select id from t.ids where k = 'b1')), 'pair two different fish');
select t.err('a young fish', format('select public.tank_pair(t.k(%L), %s, %s)', 'breeder', (select id from t.ids where k = 'b1'),
  t.id(public.tank_fish_buy(t.k('breeder'), 'byte_minnow'), 'fish_id')), 'fish % is not grown: only grown fish pair');
insert into t.ids select 'p1', t.id(public.tank_pair(t.k('breeder'), (select id from t.ids where k = 'b3'), (select id from t.ids where k = 'b2')), 'pair_id');
select t.eq('paired', t.state('breeder')#>'{cove,pairs}', jsonb_build_array(jsonb_build_object('id', (select id from t.ids where k = 'p1'), 'a', (select id from t.ids where k = 'b3'),
  'b', (select id from t.ids where k = 'b2'), 'resting', false)));
select t.eq('a paired fish says its pair', (t.fish('breeder', (select id from t.ids where k = 'b3'))->>'pair_id')::bigint, (select id from t.ids where k = 'p1'));
select t.err('already paired', format('select public.tank_pair(t.k(%L), %s, %s)', 'breeder', (select id from t.ids where k = 'b2'), (select id from t.ids where k = 'b4')), 'fish % is already paired');
select t.err('the small cove holds 1 pair', format('select public.tank_pair(t.k(%L), %s, %s)', 'breeder', (select id from t.ids where k = 'b1'), (select id from t.ids where k = 'b4')), 'the cove holds 1 pair: unpair one first');
select t.pay('breeder', 0 + 1000);
select t.err('the trader does not buy from the cove', format('select public.tank_fish_sell(t.k(%L), %s)', 'breeder', (select id from t.ids where k = 'b3')), 'fish % is in the breeding cove: unpair it first');
select t.eq('the big cove', public.tank_buy(t.k('breeder'), 'cove_big')#>'{cove,size}', '"big"'::jsonb);
select t.eq('the small one is not sold again', public.tank_buy(t.k('breeder'), 'cove_small') @> '{"bought": false, "already": true}', true);

-- ---- The server's clock alone decides when ----
create table t.egg(made timestamptz, at timestamptz);
insert into t.egg select made_at, next_egg_at from tank.pairs where id = (select id from t.ids where k = 'p1');
select t.eq('the egg time is drawn 12 h to 7 days on', (select at between made + interval '12 hours' and made + interval '7 days' from t.egg), true);
select t.at((select at - interval '1 second' from t.egg));
create table t.answers(r jsonb);
insert into t.answers select t.state('breeder') from generate_series(1, 3);
-- (seeded: the egg's one-in-100 golden roll must not come up here by chance)
select setseed(0.5);
insert into t.answers select public.tank_pair(t.k('breeder'), (select id from t.ids where k = 'b1'), (select id from t.ids where k = 'b4'));
select t.eq('no egg before tank.clock() passes the hidden egg time', (select bool_and(jsonb_array_length(r#>'{cove,eggs}') = 0) from t.answers), true);
select t.eq('the egg time is never in any answer', (select bool_or(strpos(r::text, to_jsonb(at)#>>'{}') > 0 or strpos(r::text, 'next_egg') > 0) from t.answers, t.egg), false);
select t.eq('no function takes a time from the app', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(p.proargtypes::oid[]) a
  where n.nspname = 'public' and p.proname like 'tank\_%' and a in ('timestamptz'::regtype, 'timestamp'::regtype, 'date'::regtype, 'interval'::regtype)), 0::bigint);
select t.at((select at + interval '1 second' from t.egg));
select t.eq('moving the clock is the only way it comes: laid at the egg time', (select jsonb_agg(e - 'id') from jsonb_array_elements(t.state('breeder')#>'{cove,eggs}') e
  where (e->>'pair_id')::bigint = (select id from t.ids where k = 'p1')),
  (select jsonb_build_array(jsonb_build_object('pair_id', (select id from t.ids where k = 'p1'), 'rarity', 'common', 'golden', false, 'laid_at', at, 'ready_at', at + interval '12 hours',
    'ready', false)) from t.egg));
insert into t.ids select 'e1', (select id from tank.eggs where pair_id = (select id from t.ids where k = 'p1'));
select t.eq('the pair rests', (select r->>'resting' from jsonb_array_elements(t.state('breeder')#>'{cove,pairs}') r where (r->>'id')::bigint = (select id from t.ids where k = 'p1')), 'true');
select t.err('an egg can''t be opened before ready', format('select public.tank_egg_open(t.k(%L), %s)', 'breeder', (select id from t.ids where k = 'e1')), 'the egg is not ready: it opens at%');
select t.at((select at + interval '12 hours' from t.egg));
create table t.opened(r jsonb);
insert into t.opened select public.tank_egg_open(t.k('breeder'), (select id from t.ids where k = 'e1'));
select t.eq('a non-secret pair hatches one of its parents'' species', (select r->>'species' in ('byte_minnow', 'lint_puffer') and (r->>'discovered')::boolean = (r->>'species' = 'lint_puffer') from t.opened), true);
select t.eq('the child is young, half full with room for 10 flakes as a bought fish, bred', (select t.pick(f, array['bred', 'grown', 'growth', 'hungry', 'fullness', 'room', 'cost']) from t.opened, jsonb_array_elements(r->'fish') f where f->>'id' = r->>'fish_id'),
  '{"bred": true, "grown": false, "growth": 0, "hungry": false, "fullness": 0.5, "room": 10, "cost": 0}'::jsonb);
select t.eq('opened once', (select count(*) from jsonb_array_elements(t.state('breeder')#>'{cove,eggs}') e where (e->>'id')::bigint = (select id from t.ids where k = 'e1')), 0::bigint);
select t.eq('its next egg: after the rest, 12 h to 7 days on', (select next_egg_at between at + interval '36 hours' and at + interval '8 days' from tank.pairs, t.egg where id = (select id from t.ids where k = 'p1')), true);
-- unpairing drops the unlaid egg time; a laid egg stays
select t.at((select next_egg_at from tank.pairs where id = (select id from t.ids where k = 'p1')));
select t.state('breeder');
select public.tank_unpair(t.k('breeder'), (select id from t.ids where k = 'p1'));
select t.eq('unpaired: the laid egg stays', (select count(*) from jsonb_array_elements(t.state('breeder')#>'{cove,eggs}') e where (e->>'pair_id')::bigint = (select id from t.ids where k = 'p1')), 1::bigint);
select t.eq('unpaired: no more egg times', (select next_egg_at is null and ended_at is not null from tank.pairs where id = (select id from t.ids where k = 'p1')), true);
select t.err('unpair twice', format('select public.tank_unpair(t.k(%L), %s)', 'breeder', (select id from t.ids where k = 'p1')), 'no such pair');
-- opening needs room in the tank: refused when full, and the egg waits
select t.at('2027-01-01 10:00+00');
select t.hatch('nest', 0);
select t.stock_feeder('nest');
select t.pay('nest', 30000);
select public.tank_buy(t.k('nest'), 'medium'), public.tank_buy(t.k('nest'), 'cove_small');
insert into t.ids select 'n1', t.grown('nest', 'pixel_tetra');
insert into t.ids select 'n2', t.grown('nest', 'null_guppy');
select t.grown('nest', 'byte_minnow') from generate_series(1, 10);
select public.tank_pair(t.k('nest'), (select id from t.ids where k = 'n1'), (select id from t.ids where k = 'n2'));
select t.at('2027-01-09 10:00+00');
insert into t.ids select 'ne', t.id(t.state('nest')#>'{cove,eggs,0}', 'id');
select t.err('a full tank: the egg waits', format('select public.tank_egg_open(t.k(%L), %s)', 'nest', (select id from t.ids where k = 'ne')), 'the tank is full: the medium holds 12 fish, and the egg waits');
update tank.fish set sold_at = tank.clock() where id = (select max(id) from tank.fish where name = 'nest');
select t.eq('room: it opens', (public.tank_egg_open(t.k('nest'), (select id from t.ids where k = 'ne'))->>'species') in ('pixel_tetra', 'null_guppy'), true);

-- ---- Sizes: each decoration and cove has the smallest tank it fits in ----
select t.at('2027-01-01 10:00+00');
select t.hatch('roomy', 0);
select t.pay('roomy', 100000);
select t.eq('sizes: in the catalogue', (select jsonb_object_agg(d->>'id', d->'min_tank') from jsonb_array_elements(t.state('roomy')#>'{catalogue,decor}') d
  where d->>'id' in ('starfish', 'auto_feeder', 'rock_arch', 'cable_kelp', 'shipwreck', 'golden_data_temple')),
  '{"starfish": null, "auto_feeder": null, "rock_arch": "medium", "cable_kelp": "medium", "shipwreck": "large", "golden_data_temple": "large"}'::jsonb);
select t.err('too big for the small tank: refused', $$select public.tank_buy(t.k('roomy'), 'rock_arch')$$, 'rock_arch needs a medium tank or bigger');
select t.eq('refused: nothing spent', (t.state('roomy')->>'pearls')::int, 100 + 100000);
select public.tank_buy(t.k('roomy'), 'medium');
select t.err('too big for the medium tank', $$select public.tank_buy(t.k('roomy'), 'shipwreck')$$, 'shipwreck needs a large tank or bigger');
select t.eq('fits the medium tank: bought and placed', public.tank_buy(t.k('roomy'), 'rock_arch') @> '{"bought": true, "placed": true}', true);
select public.tank_buy(t.k('roomy'), 'cable_kelp'), public.tank_buy(t.k('roomy'), 'sea_grass');
select t.eq('into a tank they do not fit: put away, kept', t.pick(public.tank_use(t.k('roomy'), 'small'), array['put_away', 'brought_back', 'decorations', 'decor_owned']),
  '{"put_away": ["cable_kelp", "rock_arch"], "brought_back": [], "decorations": ["starfish", "pebble_pile", "sea_grass"],
    "decor_owned": ["starfish", "pebble_pile", "sea_grass", "rock_arch", "cable_kelp"]}'::jsonb);
select t.err('placing what does not fit', $$select public.tank_place(t.k('roomy'), 'rock_arch', true)$$, 'rock_arch needs a medium tank or bigger');
select public.tank_place(t.k('roomy'), 'sea_grass', false);
select t.eq('back in a tank they fit: they come back (what he put away himself stays away)',
  t.pick(public.tank_use(t.k('roomy'), 'medium'), array['put_away', 'brought_back', 'decorations']),
  '{"put_away": [], "brought_back": ["cable_kelp", "rock_arch"], "decorations": ["starfish", "pebble_pile", "rock_arch", "cable_kelp"]}'::jsonb);
-- moving down to a tank with fewer slots, then up again by buying one: the extra come back too
select public.tank_place(t.k('roomy'), x, true) from unnest(array['sea_grass']) x;
select public.tank_buy(t.k('roomy'), y) from unnest(array['tall_seaweed', 'seaweed_bunch', 'small_rock']) y;
select t.eq('the bowl: what does not fit, then what has no room', t.pick(public.tank_use(t.k('roomy'), 'bowl'), array['put_away', 'decorations']),
  '{"put_away": ["cable_kelp", "rock_arch", "sea_grass", "seaweed_bunch", "small_rock"], "decorations": ["starfish", "pebble_pile", "tall_seaweed"]}'::jsonb);
select t.eq('buying a bigger tank brings them back', t.pick(public.tank_buy(t.k('roomy'), 'large'), array['moved', 'put_away', 'brought_back', 'decorations']),
  '{"moved": true, "put_away": [], "brought_back": ["cable_kelp", "rock_arch", "sea_grass", "seaweed_bunch", "small_rock"],
    "decorations": ["starfish", "pebble_pile", "tall_seaweed", "sea_grass", "seaweed_bunch", "small_rock", "rock_arch", "cable_kelp"]}'::jsonb);

-- ---- Moving a decoration about the sand: where it stands, a share of the sand's width and a depth, kept per decoration ----
select t.eq('never moved: nowhere said', t.state('roomy')->'decor_at', '{}'::jsonb);
select t.eq('moved', t.pick(public.tank_move(t.k('roomy'), 'rock_arch', 0.25, 0.1), array['item', 'x', 'depth', 'decor_at']),
  '{"item": "rock_arch", "x": 0.25, "depth": 0.1, "decor_at": {"rock_arch": {"x": 0.25, "depth": 0.1}}}'::jsonb);
select t.eq('moved again, kept to 4 places', public.tank_move(t.k('roomy'), 'starfish', 0.123456, 1)->'decor_at',
  '{"rock_arch": {"x": 0.25, "depth": 0.1}, "starfish": {"x": 0.1235, "depth": 1}}'::jsonb);
select t.err('x past the sand', $$select public.tank_move(t.k('roomy'), 'rock_arch', 1.5, 0.5)$$, 'bad place: x and depth each go from 0 to 1');
select t.err('depth past the sand', $$select public.tank_move(t.k('roomy'), 'rock_arch', 0.5, -0.1)$$, 'bad place: x and depth each go from 0 to 1');
select t.err('no place', $$select public.tank_move(t.k('roomy'), 'rock_arch', null, 0.5)$$, 'bad place: x and depth each go from 0 to 1');
select t.err('not a number', $$select public.tank_move(t.k('roomy'), 'rock_arch', 'NaN', 0.5)$$, 'bad place: x and depth each go from 0 to 1');
select t.err('not a decoration', $$select public.tank_move(t.k('roomy'), 'beanie', 0.5, 0.5)$$, 'unknown decoration');
select t.err('not owned', $$select public.tank_move(t.k('roomy'), 'anchor', 0.5, 0.5)$$, 'not owned: anchor');
select public.tank_buy(t.k('roomy'), 'beach_ball'), public.tank_place(t.k('roomy'), 'beach_ball', false);
select t.err('put away: place it first', $$select public.tank_move(t.k('roomy'), 'beach_ball', 0.5, 0.5)$$, 'beach_ball is put away: place it first');
select t.err('another''s decoration', $$select public.tank_move(t.k('nest'), 'rock_arch', 0.5, 0.5)$$, 'not owned: rock_arch');
select t.eq('its place goes with it into another tank, and is kept while it is put away',
  jsonb_build_array(public.tank_use(t.k('roomy'), 'small')->'decor_at', public.tank_use(t.k('roomy'), 'large')->'decor_at'),
  '[{"starfish": {"x": 0.1235, "depth": 1}}, {"rock_arch": {"x": 0.25, "depth": 0.1}, "starfish": {"x": 0.1235, "depth": 1}}]'::jsonb);

-- ---- A cove in a tank it does not fit: put away, and breeding waits, its time moved on by the wait ----
select t.at('2027-03-01 10:00+00');
select t.hatch('snug', 0);
select t.stock_feeder('snug');
select t.pay('snug', 40000);
select public.tank_buy(t.k('snug'), 'medium'), public.tank_buy(t.k('snug'), 'cove_small');
insert into t.ids select 's1', t.grown('snug', 'byte_minnow');
insert into t.ids select 's2', t.grown('snug', 'lint_puffer');
insert into t.ids select 's3', t.grown('snug', 'pixel_tetra');
insert into t.ids select 'sp', t.id(public.tank_pair(t.k('snug'), (select id from t.ids where k = 's1'), (select id from t.ids where k = 's2')), 'pair_id');
select t.at((select next_egg_at + interval '12 hours' from tank.pairs where id = (select id from t.ids where k = 'sp')));
insert into t.ids select 'se', t.id(t.state('snug')#>'{cove,eggs,0}', 'id');
select public.tank_egg_open(t.k('snug'), (select id from t.ids where k = 'se'));
create table t.snug(at timestamptz, next timestamptz);
insert into t.snug select tank.clock(), next_egg_at from tank.pairs where id = (select id from t.ids where k = 'sp');
select t.eq('into the small tank: the cove is put away', public.tank_use(t.k('snug'), 'small')#>'{cove,fits}', 'false'::jsonb);
insert into t.ids select 's4', t.grown('snug', 'null_guppy');
select t.err('no pairing while it waits', format('select public.tank_pair(t.k(%L), %s, %s)', 'snug', (select id from t.ids where k = 's3'), (select id from t.ids where k = 's4')),
  'the breeding cove is put away: it needs a medium tank or bigger');
select t.at((select next + interval '3 days' from t.snug));
select t.eq('no egg while it waits', jsonb_array_length(t.state('snug')#>'{cove,eggs}'), 0);
select t.eq('back in a tank it fits: it goes on', public.tank_use(t.k('snug'), 'medium')#>'{cove,fits}', 'true'::jsonb);
select t.eq('its egg time moved on by the wait', (select next_egg_at from tank.pairs where id = (select id from t.ids where k = 'sp')),
  (select next + (tank.clock() - at) from t.snug));
select t.at((select next_egg_at + interval '12 hours' from tank.pairs where id = (select id from t.ids where k = 'sp')));
insert into t.ids select 'se2', t.id(t.state('snug')#>'{cove,eggs,0}', 'id');
select public.tank_use(t.k('snug'), 'small');
select t.err('a laid egg waits while the cove is put away', format('select public.tank_egg_open(t.k(%L), %s)', 'snug', (select id from t.ids where k = 'se2')),
  'the breeding cove is put away: it needs a medium tank or bigger, and the egg waits');
select t.eq('unpairing still can', public.tank_unpair(t.k('snug'), (select id from t.ids where k = 'sp')) ? 'cove', true);
select public.tank_use(t.k('snug'), 'medium');
select t.eq('back: the egg opens', public.tank_egg_open(t.k('snug'), (select id from t.ids where k = 'se2')) ? 'fish_id', true);

-- ---- Each of the 25 secret pairs hatches its own fish ----
select t.at('2027-02-01 10:00+00');
select t.hatch('secrets', 0);
select t.stock_feeder('secrets');
select t.pay('secrets', 29000);
select public.tank_buy(t.k('secrets'), 'medium'), public.tank_buy(t.k('secrets'), 'cove_small');
do $$ declare r record; fa bigint; fb bigint; pid bigint; e jsonb; o jsonb; begin
  for r in select id, a, b, rarity from tank.species where a is not null order by ord loop
    fa := t.grown('secrets', r.a);
    fb := t.grown('secrets', r.b);
    pid := (public.tank_pair(t.k('secrets'), fa, fb)->>'pair_id')::bigint;
    perform t.at(tank.clock() + interval '7 days 1 second');
    select x into e from jsonb_array_elements(public.tank_state(t.k('secrets'))#>'{cove,eggs}') x where (x->>'pair_id')::bigint = pid;
    perform t.eq('secret pair ' || r.id || ': the egg shows its rarity, not its fish', jsonb_build_object('rarity', e->'rarity', 'golden', e->'golden', 'species', e ? 'species'),
      jsonb_build_object('rarity', r.rarity, 'golden', false, 'species', false));
    perform t.at(tank.clock() + interval '12 hours');
    o := public.tank_egg_open(t.k('secrets'), (e->>'id')::bigint);
    perform t.eq('secret pair ' || r.a || ' + ' || r.b || ' hatches its own fish', t.pick(o, array['species', 'golden', 'discovered']),
      jsonb_build_object('species', r.id, 'golden', false, 'discovered', true));
    perform public.tank_unpair(t.k('secrets'), pid);
    update tank.fish set sold_at = tank.clock() where id in (fa, fb, (o->>'fish_id')::bigint);
  end loop;
end $$;
select t.eq('the book: 25 secret fish, each with its pair', (select jsonb_build_array(jsonb_array_length(b->'seen'), (select count(*) from jsonb_object_keys(b->'pairs')), b#>'{pairs,zero_day_dragonfish}')
  from (select t.state('secrets')->'book' as b) x), '[25, 25, ["hotfix_lionfish", "firewall_arowana"]]'::jsonb);

-- ---- The fish book fills and the medal is then claimed free ----
select t.pay('secrets', 900000);
do $$ declare sp text; fid bigint; begin
  for sp in select id from tank.species where price is not null and id <> 'legacy_coelacanth' order by ord loop
    perform t.at(tank.clock() + interval '1 minute');
    fid := (public.tank_fish_buy(t.k('secrets'), sp)->>'fish_id')::bigint;
    update tank.fish set sold_at = tank.clock() where id = fid;
  end loop;
end $$;
select t.err('37 of 38: no medal yet', $$select public.tank_buy(t.k('secrets'), 'medal')$$, 'medal cannot be earned yet');
select t.eq('the last fish fills the book', public.tank_fish_buy(t.k('secrets'), 'legacy_coelacanth') @> '{"discovered": true, "book": {"total": 38}}', true);
select t.eq('the fish book fills and the medal is then claimed free', t.pick(public.tank_buy(t.k('secrets'), 'medal'), array['bought', 'spent', 'pearls'])
  || jsonb_build_object('seen', jsonb_array_length(t.state('secrets')#>'{book,seen}'), 'owned', t.state('secrets')->'owned' ? 'medal'),
  jsonb_build_object('bought', true, 'spent', 0, 'pearls', (select sum(amount) from tank.ledger where name = 'secrets'), 'seen', 38, 'owned', true));
select t.eq('a fish bought again is not new to the book', public.tank_fish_buy(t.k('angler'), 'pixel_tetra') @> '{"discovered": false}', true);

-- ---- Golden happens about 1 in 100 and never on a secret fish ----
select t.at('2028-01-01 10:00+00');
select t.hatch('golden', 0);
select t.stock_feeder('golden');
select t.pay('golden', 29000);
select public.tank_buy(t.k('golden'), 'medium'), public.tank_buy(t.k('golden'), 'cove_small');
insert into t.ids select 'g', t.id(public.tank_pair(t.k('golden'), t.grown('golden', 'byte_minnow'), t.grown('golden', 'lint_puffer')), 'pair_id');
select setseed(0.25);
create table t.eggs(species text, golden boolean, shown boolean);
do $$ declare e jsonb; o jsonb; begin
  for i in 1..2000 loop
    perform t.at((select next_egg_at from tank.pairs where id = (select id from t.ids where k = 'g')));
    e := public.tank_state(t.k('golden'))#>'{cove,eggs,0}';
    perform t.at(tank.clock() + interval '12 hours');
    o := public.tank_egg_open(t.k('golden'), (e->>'id')::bigint);
    insert into t.eggs values (o->>'species', (o->>'golden')::boolean, (e->>'golden')::boolean);
    update tank.fish set sold_at = tank.clock() where id = (o->>'fish_id')::bigint;
  end loop;
end $$;
select t.eq('golden happens about 1 in 100 (2,000 eggs)', (select count(*) filter (where golden) between 10 and 35 from t.eggs), true);
select t.eq('the egg shows it golden before it opens', (select bool_and(golden = shown) from t.eggs), true);
select t.eq('a non-secret pair hatches one of its parents'' species, half and half', (select count(*) filter (where species = 'byte_minnow') between 900 and 1100
  and bool_and(species in ('byte_minnow', 'lint_puffer')) from t.eggs), true);
select t.eq('golden about 1 in 100 (20,000 children drawn)', (select count(*) filter (where (tank.child('byte_minnow', 'lint_puffer')).golden) between 160 and 240
  from generate_series(1, 20000)), true);
select t.eq('golden never on a secret fish (5,000 secret eggs drawn)', (select count(*) filter (where c.golden) || ' ' || count(*) filter (where c.kid = 'microkernel_minnow')
  from generate_series(1, 5000), lateral tank.child('kernel_koi', 'byte_minnow') c), '0 5000');
-- a golden egg opens a golden fish, worth twice
select t.at((select next_egg_at from tank.pairs where id = (select id from t.ids where k = 'g')));
select t.state('golden');
update tank.eggs set golden = true where name = 'golden' and opened_at is null;
select t.eq('a golden egg shows golden', (t.state('golden')#>'{cove,eggs,0,golden}')::boolean, true);
select t.at(tank.clock() + interval '12 hours');
select t.eq('a golden fish, worth twice', (select t.pick(f, array['golden', 'value']) from jsonb_array_elements(o->'fish') f where f->>'id' = o->>'fish_id')
  || jsonb_build_object('golden', o->'golden'), jsonb_build_object('golden', true, 'value', tank.value(o->>'species', true, true, 0)))
  from (select public.tank_egg_open(t.k('golden'), (select id from tank.eggs where name = 'golden' and opened_at is null)) as o) x;

-- ---- The shop: as many of a kind as the tank holds ----
select t.at('2026-12-10 12:00+00');
select t.hatch('nyc', 0, 'America/New_York');
select t.pay('nyc', 1000);
update tank.players set tank = 'bowl' where name = 'nyc';
select public.tank_fish_buy(t.k('nyc'), 'byte_minnow');
select public.tank_fish_buy(t.k('nyc'), 'byte_minnow');
select public.tank_fish_buy(t.k('nyc'), 'byte_minnow');
select public.tank_fish_buy(t.k('nyc'), 'byte_minnow');
select t.eq('the same kind again and again', (select count(*) from tank.fish where name = 'nyc' and species = 'byte_minnow'), 4::bigint);
select t.err('until the tank is full', $$select public.tank_fish_buy(t.k('nyc'), 'byte_minnow')$$, 'the tank is full: the bowl holds 4 fish');

-- ---- Seasons: pumpkin_coral only Sep-Nov, winter_coral only Dec-Feb, hatch_day_cake free only on his hatch day ----
select t.at('2026-03-15 12:00+00');
select t.hatch('seasons', 0);
select t.pay('seasons', 100000);
select t.at('2026-11-30 16:00+00');
select t.hatch('kyoto', 0, 'Asia/Tokyo');
create function t.on_sale(who text) returns jsonb language sql as $$
  select jsonb_object_agg(d->>'id', d->'on_sale_now') from jsonb_array_elements(public.tank_state(t.k(who))#>'{catalogue,decor}') d
  where d->>'season' is not null
$$;
select t.eq('seasons by his own clock: still autumn in UTC', t.on_sale('seasons'), '{"pumpkin_coral": true, "winter_coral": false, "hatch_day_cake": false}'::jsonb);
select t.eq('seasons by his own clock: winter in Tokyo', t.on_sale('kyoto') || jsonb_build_object('season', t.state('kyoto')->'season'),
  '{"pumpkin_coral": false, "winter_coral": true, "hatch_day_cake": true, "season": "winter"}'::jsonb);
select t.at('2026-12-14 12:00+00');
select t.err('seasons: pumpkin_coral only Sep-Nov', $$select public.tank_buy(t.k('seasons'), 'pumpkin_coral')$$, 'pumpkin_coral is sold only in autumn (September to November)');
select t.eq('seasons: winter_coral in December', public.tank_buy(t.k('seasons'), 'winter_coral') @> '{"bought": true, "spent": 5000, "season": "winter"}', true);
select t.err('seasons: hatch_day_cake only on his hatch day', $$select public.tank_buy(t.k('seasons'), 'hatch_day_cake')$$, 'hatch_day_cake is sold only on his hatch day');
select t.at('2027-03-14 23:59+00');
select t.eq('the day before his hatch day', (t.state('seasons')->>'hatch_day')::boolean, false);
select t.at('2027-03-15 08:00+00');
select t.eq('seasons: hatch_day_cake free on his hatch day', t.pick(public.tank_buy(t.k('seasons'), 'hatch_day_cake'), array['bought', 'spent', 'pearls', 'hatch_day', 'season']),
  '{"bought": true, "spent": 0, "pearls": 95100, "hatch_day": true, "season": "spring"}'::jsonb);
select t.at('2027-06-01 08:00+00');
select t.eq('summer', t.state('seasons')->>'season', 'summer');
select t.at('2027-09-01 08:00+00');
select t.eq('seasons: pumpkin_coral in September', public.tank_buy(t.k('seasons'), 'pumpkin_coral') @> '{"bought": true, "spent": 5000, "season": "autumn"}', true);
select t.eq('owned ones stay forever', t.state('seasons')->'decor_owned', '["starfish", "pebble_pile", "pumpkin_coral", "winter_coral", "hatch_day_cake"]'::jsonb);
select t.at('2027-12-01 08:00+00');
select t.hatch('late', 0);
select t.pay('late', 20000);
select t.err('seasons: pumpkin_coral not in December', $$select public.tank_buy(t.k('late'), 'pumpkin_coral')$$, 'pumpkin_coral is sold only in autumn%');
select t.at('2028-03-01 08:00+00');
select t.err('seasons: winter_coral not in March', $$select public.tank_buy(t.k('late'), 'winter_coral')$$, 'winter_coral is sold only in winter (December to February)');

-- ---- He levelled up: when ----
select t.eq('level_up_at: the last earning that raised his level', (t.state('busy')->>'level_up_at')::timestamptz, '2026-12-02 12:20+00'::timestamptz);

-- ---- tank_preview: what Mark as done would pay now, always what tank_done then pays, changing nothing ----
select t.at('2026-12-21 09:00+00');
select t.hatch('previewer', 0);
create function t.preview_then_done(who text, task text) returns int[] language sql as $$
  select array[(public.tank_preview(t.k(who), array[task])->>task)::int, (public.tank_done(t.k(who), task)->>'paid')::int]
$$;
create function t.tables() returns text language sql as $$
  select md5(string_agg(x, '|' order by x)) from (select s::text as x from tank.sessions s union all select l::text from tank.ledger l union all select f::text from tank.fish f
    union all select p::text from tank.players p union all select o::text from tank.owned o union all select e::text from tank.eggs e union all select r::text from tank.pairs r) z
$$;
select public.tank_task_start(t.k('previewer'), 'p1', 'work');
do $$ begin for i in 1..30 loop perform t.at('2026-12-21 09:00+00'::timestamptz + make_interval(mins => i)); perform public.tank_tick(t.k('previewer'), 'p1', i, i); end loop; end $$;
select public.tank_task_start(t.k('previewer'), 'tiny', 'work');
create table t.before(h text);
insert into t.before select t.tables();
-- p1: 25 + 30 minutes and the day's first 50; tiny would pay 1, and no 50
select t.eq('a preview of several', public.tank_preview(t.k('previewer'), array['p1', 'tiny', 'nothing']), '{"p1": 105, "tiny": 1, "nothing": 1}'::jsonb);
select t.eq('a preview changes nothing', t.tables(), (select h from t.before));
select t.eq('preview = done: the first task, with the day''s 50', t.preview_then_done('previewer', 'p1'), array[105, 105]);
select t.eq('preview of a task done: 0', public.tank_preview(t.k('previewer'), array['p1']), '{"p1": 0}'::jsonb);
-- tasks 2-12 (8 at a time), 2 minutes: 27 each
select t.many('previewer', 'm', 7, '2026-12-21 10:00+00', 2), t.many('previewer', 'mm', 4, '2026-12-21 10:10+00', 2);
select public.tank_task_start(t.k('previewer'), 'p9', 'work');
do $$ begin for i in 1..30 loop perform t.at('2026-12-21 11:00+00'::timestamptz + make_interval(mins => i)); perform public.tank_tick(t.k('previewer'), 'p9', i, i); end loop; end $$;
select t.eq('preview = done for the 13th, in full', t.preview_then_done('previewer', 'p9'), array[55, 55]);
select public.tank_task_start(t.k('previewer'), 'p10', 'work');
do $$ begin for i in 1..30 loop perform t.at('2026-12-21 12:00+00'::timestamptz + make_interval(mins => i)); perform public.tank_tick(t.k('previewer'), 'p10', i, i); end loop; end $$;
select t.eq('preview = done for the 14th', t.preview_then_done('previewer', 'p10'), array[55, 55]);
select t.eq('preview = done for a task worth nothing yet: the least, 1', t.preview_then_done('previewer', 'tiny'), array[1, 1]);
select public.tank_task_start(t.k('previewer'), 'p11', 'work');
do $$ begin for i in 1..30 loop perform t.at('2026-12-21 13:00+00'::timestamptz + make_interval(mins => i)); perform public.tank_tick(t.k('previewer'), 'p11', i, i); end loop; end $$;
select t.eq('preview = done for the 15th', t.preview_then_done('previewer', 'p11'), array[55, 55]);
select t.err('a preview of too many', $$select public.tank_preview(t.k('previewer'), array_fill('x'::text, array[65]))$$, 'too many tasks: at most 64');
select t.err('a preview on an unknown token', $$select public.tank_preview('nope', array['x'])$$, 'not joined%');

-- ---- Delegated tasks: their work counts for the task that delegated them, once, when it is marked done ----
-- Ticks for some tasks each minute, their counts rising (from the clock, so they always go up)
create function t.work(who text, tasks text[], start timestamptz, mins int, helpers int default 0) returns void language plpgsql as $$
declare c int;
begin
  for i in 1..mins loop
    perform t.at(start + make_interval(mins => i));
    c := extract(epoch from tank.clock())::int;
    for j in 1..cardinality(tasks) loop perform public.tank_tick(t.k(who), tasks[j], c, c, helpers); end loop;
  end loop;
end $$;
select t.at('2026-12-22 09:00+00');
select t.hatch('boss', 0);
select public.tank_task_start(t.k('boss'), x, 'work') from unnest(array['main', 'kid1', 'kid2', 'kid3']) x;
select t.work('boss', array['main', 'kid1'], '2026-12-22 09:00+00', 30);
select t.work('boss', array['kid2'], '2026-12-22 09:00+00', 30, 2);
-- main: 30 minutes (25 + 30, and the day's first 50); its helpers: (kid1's 30 + kid2's 30 and 30 helper minutes) / 2 = 45; kid3 did
-- nothing; nope is no task
select t.eq('a preview with delegated tasks', public.tank_preview(t.k('boss'), array['main', 'kid1'], '{"main": ["kid1", "kid2", "kid3", "nope", "main"]}'), '{"main": 150, "kid1": 105}'::jsonb);
select t.eq('a preview without them, as before', public.tank_preview(t.k('boss'), array['main']), '{"main": 105}'::jsonb);
select t.eq('preview = done with delegated tasks', array[(public.tank_preview(t.k('boss'), array['main'], '{"main": ["kid1", "kid2", "kid3", "nope", "main"]}')->>'main')::int,
  (public.tank_done(t.k('boss'), 'main', array['kid1', 'kid2', 'kid3', 'nope', 'main'])->>'paid')::int], array[150, 150]);
select t.eq('the answer says what the helpers paid', (select jsonb_build_object('h', helper_minutes, 'p', paid) from tank.sessions where name = 'boss' and task = 'main'), '{"h": 45.0, "p": 150}'::jsonb);
select t.eq('delegated tasks are marked done with it, paying nothing', (select jsonb_agg(jsonb_build_array(task, done_at is not null, paid, counted) order by task) from tank.sessions
  where name = 'boss' and task like 'kid%'), '[["kid1", true, 0, false], ["kid2", true, 0, false], ["kid3", true, 0, false]]'::jsonb);
select t.eq('and take no place in the day''s tiers', (t.state('boss')->>'tasks_today')::int, 1);
select t.eq('one task row in the ledger: the task''s', (select count(*) from tank.ledger where name = 'boss' and what = 'task'), 1::bigint);
select t.has('a delegated task marked done on its own pays nothing again', public.tank_done(t.k('boss'), 'kid2'), '{"paid": 0, "already": true}');
select t.has('the task again with them: paid once only', public.tank_done(t.k('boss'), 'main', array['kid1', 'kid2']), '{"paid": 0, "already": true}');
-- A delegated task that works on after the press adds only its new work, the next time the task is marked done
select t.work('boss', array['kid1'], '2026-12-22 10:00+00', 6);
select t.has('its new work only: (6 - 1 at its clock''s start) / 2 = 2.5 helper minutes, 2 pearls', public.tank_done(t.k('boss'), 'main', array['kid1', 'kid2']), '{"paid": 2, "helpers_paid": 2, "minutes": 0, "helper_minutes": 2.5, "already": false}');
select t.err('too many delegated tasks', $$select public.tank_done(t.k('boss'), 'main', array_fill('x'::text, array[201]))$$, 'too many delegated tasks%');
select t.err('a preview with bad delegated tasks', $$select public.tank_preview(t.k('boss'), array['main'], '["kid1"]')$$, 'bad delegated tasks%');

-- ---- Work after Mark as done: the next press pays only its new minutes, with no second 25, no second 50 and no new place in the tiers ----
select t.at('2026-12-23 09:00+00');
select t.hatch('again', 0);
select t.has('first press', t.task('again', 'r', '2026-12-23 09:00+00', 30), '{"paid": 105, "tier": "full", "task_no": 1}');
select t.has('a second press with no new work', public.tank_done(t.k('again'), 'r'), '{"paid": 0, "already": true}');
-- It works again at 10:00: its clock starts again then, a minute each
select t.at('2026-12-23 10:00+00');
select t.has('working again: the session goes on', public.tank_task_start(t.k('again'), 'r', 'work'), '{"started": false, "done": true}');
select t.work('again', array['r'], '2026-12-23 10:00+00', 10);
select t.eq('its own minutes ran on its new clock', (select minutes from tank.sessions where name = 'again' and task = 'r'), 40.0);
select t.eq('the preview shows only the new work', public.tank_preview(t.k('again'), array['r']), '{"r": 10}'::jsonb);
select t.has('the second press pays the 10 new minutes, no 25 for finishing nor the day''s 50 again, in full and no tier place', public.tank_done(t.k('again'), 'r'), '{"paid": 10, "minutes": 10.0, "already": false, "tier": null, "task_no": null, "tasks_today": 1, "earned_today": 115}');
select t.has('and a third with nothing new: already', public.tank_done(t.k('again'), 'r'), '{"paid": 0, "already": true}');
-- Under 2 new minutes pays the least, 1, once there is new paid work (a tick, its first since the press, starts its clock again)
select t.work('again', array['r'], '2026-12-23 11:00+00', 2);
select t.has('1 new minute pays 1', public.tank_done(t.k('again'), 'r'), '{"paid": 1, "minutes": 1.0, "already": false}');
select t.has('then nothing new pays 0', public.tank_done(t.k('again'), 'r'), '{"paid": 0, "already": true}');
select t.work('again', array['r'], '2026-12-23 11:02+00', 2);
select t.eq('and 1 more minute 1, its clock starting again at its first tick after the press', (public.tank_done(t.k('again'), 'r')->>'paid')::int, 1);
-- A press after more work pays in full even past the day's 24th task
select t.many('again', 'm', 8, '2026-12-23 12:00+00', 2), t.many('again', 'n', 8, '2026-12-23 12:10+00', 2), t.many('again', 'o', 8, '2026-12-23 12:20+00', 2);
select t.work('again', array['r'], '2026-12-23 13:00+00', 11);
select t.has('past the day''s 24th task the new work pays in full', public.tank_done(t.k('again'), 'r'), '{"paid": 10, "tier": null, "tasks_today": 25}');
-- No daily limit: past 1,200 task pearls, its next 10 minutes pay 10
select t.pay('again', 1200);
select t.work('again', array['r'], '2026-12-23 14:00+00', 11);
select t.has('no daily limit', public.tank_done(t.k('again'), 'r'), '{"paid": 10, "capped": false}');
-- Over its whole life its own part stays at most 240
select t.at('2026-12-24 09:00+00');
select t.eq('a long task pays 240, and the day''s 50', (t.task('again', 'long', '2026-12-24 09:00+00', 235)->>'paid')::int, 240 + 50);
select t.work('again', array['long'], '2026-12-24 14:00+00', 21);
select t.has('then more work pays only the least, 1, past 240', public.tank_done(t.k('again'), 'long'), '{"paid": 1, "minutes": 20.0, "already": false}');
-- A task the app starts and marks done at once pays the least, 1, as its preview says, and takes no place in the tiers
select public.tank_task_start(t.k('again'), 'blip', 'work');
select t.eq('preview = done for a task with no minutes: 1', t.preview_then_done('again', 'blip'), array[1, 1]);
select t.eq('a task under 2 minutes takes no tier place', (t.state('again')->>'tasks_today')::int, 1);
-- At most 40 such presses pay 1 a day: past them 0, saying why; the next day they pay again
do $$ begin for i in 2..40 loop perform public.tank_task_start(t.k('again'), 'blip' || i, 'work'); perform public.tank_done(t.k('again'), 'blip' || i); end loop; end $$;
select t.eq('40 tiny presses paid 1 each', (select count(*) from tank.ledger where name = 'again' and ref like 'blip%' and amount = 1), 40::bigint);
select public.tank_task_start(t.k('again'), 'blip41', 'work');
select t.eq('the 41st previews 0', public.tank_preview(t.k('again'), array['blip41']), '{"blip41": 0}'::jsonb);
select t.has('the 41st pays 0: tiny_limit', public.tank_done(t.k('again'), 'blip41'), '{"paid": 0, "reason": "tiny_limit", "already": false}');
select t.has('real work still pays that day', t.task('again', 'real', '2026-12-24 20:00+00', 3), '{"paid": 28, "reason": null}');
select t.at('2026-12-25 09:00+00');
select public.tank_task_start(t.k('again'), 'blip42', 'work');
select t.has('the next day a tiny press pays 1 again, and not the day''s 50', public.tank_done(t.k('again'), 'blip42'), '{"paid": 1}');

-- ---- Public tanks: the owner can make a tank private, and only allowed names can share while the game is not open ----
select t.at('2026-12-20 12:00+00');
select t.hatch('dima', 0);
select t.hatch('eve', 0);
select t.eq('a new tank is public: its link and the list show it, but only for the allowed while the game is not open',
  jsonb_build_array(public.tank_public('dima')->>'name', public.tank_public('eve'), public.tank_public_list()->0->>'name', jsonb_array_length(public.tank_public_list())), '["dima", null, "dima", 1]'::jsonb);
select t.eq('may show: the allowed name only', jsonb_build_array(t.state('dima')->'public', t.state('eve')->'public'),
  '[{"shown": true, "hidden": false, "may_show": true}, {"shown": true, "hidden": false, "may_show": false}]'::jsonb);
select t.eq('made private', public.tank_show(t.k('dima'), false)->'public', '{"shown": false, "hidden": false, "may_show": true}'::jsonb);
select t.eq('a private tank stays private', jsonb_build_array(public.tank_public('dima'), public.tank_public_list()), '[null, []]'::jsonb);
select t.eq('hatching again keeps it private', jsonb_build_array((public.tank_hatch(t.k('dima'), 'UTC')->>'hatched_now')::boolean, public.tank_public('dima')), '[false, null]'::jsonb);
select t.err('only allowed names may show while the game is not open', $$select public.tank_show(t.k('eve'), true)$$, 'tanks cannot be shown yet: the game is not open to everyone');
select t.eq('shown', public.tank_show(t.k('dima'), true)->'public', '{"shown": true, "hidden": false, "may_show": true}'::jsonb);
select t.eq('in the public list', public.tank_public_list(), '[{"name": "dima", "shown": "dima", "level": 1, "stage": "Hatchling", "tank": "small"}]'::jsonb);
insert into tank.ledger(name, at, day, amount, what, ref) values ('dima', '2026-12-01 12:00+00', '2026-12-01', 1000, 'task', 'test');
select public.tank_fish_buy(t.k('dima'), 'byte_minnow'), public.tank_food_buy(t.k('dima'), 'flakes_tub');
select t.eq('a visitor sees the tank, nothing of pearls, tasks or the ledger (the 1,000 a task paid took him to level 6; what he spent adds none)', public.tank_public('dima'),
  '{"name": "dima", "shown": "dima", "level": 6, "stage": "Little one", "tank": "small", "night": false, "wearing": {"hat": null, "glasses": null, "neck": null, "held": null, "effect": null},
    "decorations": ["starfish", "pebble_pile"], "decor_at": {}, "fish": [{"species": "byte_minnow", "golden": false, "grown": false, "growth": 0, "hungry": false, "fullness": 0.5}], "cove": null,
    "hatch_day": true, "level_up_at": "2026-12-01T12:00:00+00:00"}'::jsonb);
create table t.night(h text, n boolean);
do $$ declare h text; begin foreach h in array array['06:59', '07:00', '19:59', '20:00'] loop
  perform t.at(('2026-12-20 ' || h || '+00')::timestamptz);
  insert into t.night values (h, (public.tank_public('dima')->>'night')::boolean);
end loop; end $$;
select t.eq('night by his clock: 20:00 to 07:00', (select array_agg(n order by h) from t.night), array[true, false, false, true]);
select t.at('2026-12-20 12:00+00');
insert into tank.ledger(name, at, day, amount, what, ref) values ('dima', '2026-12-01 12:00+00', '2026-12-01', 29000, 'task', 'test');
select public.tank_buy(t.k('dima'), 'medium'), public.tank_buy(t.k('dima'), 'cove_small');
insert into t.ids select 'dp', t.id(public.tank_pair(t.k('dima'), t.grown('dima', 'byte_minnow'), t.grown('dima', 'lint_puffer')), 'pair_id');
update tank.pairs set next_egg_at = tank.clock() - interval '1 hour' where id = (select id from t.ids where k = 'dp');
select t.state('dima');
update tank.eggs set species = 'lint_puffer', golden = true where pair_id = (select id from t.ids where k = 'dp');
select t.eq('a public cove: pairs counted, eggs by rarity and goldenness only', public.tank_public('dima')->'cove', '{"size": "small", "fits": true, "pairs": 1, "eggs": [{"rarity": "common", "golden": true}]}'::jsonb);
update tank.players set level_up_at = '2026-12-20 11:00+00' where name = 'dima';
select t.eq('public: when he last levelled up', public.tank_public('dima')->>'level_up_at', '2026-12-20T11:00:00+00:00');
select t.eq('the public list: name, shown name, level, stage, tank', (select jsonb_agg(distinct k) from jsonb_array_elements(public.tank_public_list()) e, jsonb_object_keys(e) k),
  '["level", "name", "shown", "stage", "tank"]'::jsonb);
update tank.settings set open_to_all = true;
select t.eq('a game open to all lets anyone show', public.tank_show(t.k('eve'), true)->'public', '{"shown": true, "hidden": false, "may_show": true}'::jsonb);
update tank.settings set open_to_all = false;
select t.eq('closed again: shown only for the allowed', public.tank_public_list()->0->>'name' || ' ' || jsonb_array_length(public.tank_public_list()) || ' ' || coalesce(public.tank_public('eve')::text, 'null'), 'dima 1 null');
select public.tank_show(t.k('eve'), false);
select public.tank_show(t.k('dima'), false);
select t.eq('off takes it off', jsonb_build_array(public.tank_public('dima'), public.tank_public_list()), '[null, []]'::jsonb);
select public.tank_show(t.k('dima'), true);
-- A tank stays visible even after reaching the former day cap of 1,200 on 5 of the last 7 days.
insert into tank.ledger(name, at, day, amount, what, ref) select 'dima', d + interval '12 hours', d, 1200, 'task', 'test' from generate_series('2026-12-16'::date, '2026-12-19', '1 day') d;
select t.task('dima', 'cap4', '2026-12-20 13:00+00', 3);
select t.eq('4 big days of the last 7: still shown', jsonb_array_length(public.tank_public_list()), 1);
insert into tank.ledger(name, at, day, amount, what, ref) values ('dima', '2026-12-13 12:00+00', '2026-12-13', 1200, 'task', 'test');
select t.task('dima', 'cap5a', '2026-12-20 13:10+00', 3);
select t.eq('a big day 7 days ago: still shown', jsonb_array_length(public.tank_public_list()), 1);
insert into tank.ledger(name, at, day, amount, what, ref) values ('dima', '2026-12-15 12:00+00', '2026-12-15', 1200, 'task', 'test');
select t.task('dima', 'cap5', '2026-12-20 13:20+00', 3);
select t.eq('5 big days of the last 7: still shown', jsonb_build_array(public.tank_public('dima')->>'name', t.state('dima')#>'{public,hidden}'), '["dima", false]'::jsonb);
-- The board: a tank shows only as tank_public_list shows it, ranks the Tank sort by its XP (others as none, ties by work), and
-- every row keeps what older apps read
create function t.row(rg text, by text, who text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.lb_board(rg, by)) e where e->>'name' = who $$;
select t.eq('a shown tank on the board: level, stage by number, size, fish', t.row('all', 'tank', 'dima')->'tank',
  '{"level": 27, "stage": 4, "size": "medium", "fish": 3}'::jsonb);
select t.eq('the board, his public tank and his own app agree on his level', jsonb_build_array(t.row('all', 'tank', 'dima')#>'{tank,level}', public.tank_public('dima')->'level',
  (select e->'level' from jsonb_array_elements(public.tank_public_list()) e where e->>'name' = 'dima'), t.state('dima')->'level'), '[27, 27, 27, 27]'::jsonb);
select t.eq('stage 4 is a Teen, and 3 fish are his unsold ones', (select tank.stage(tank.level_of(xp)) from tank.players where name = 'dima') || ' ' ||
  (select count(*) from tank.fish where name = 'dima' and sold_at is null), 'Teen 3');
select t.eq('the Tank sort: the shown tank first', public.lb_board('all', 'tank')->0->>'name', 'dima');
select t.eq('a tank not shown: none on the board', jsonb_build_array(t.row('all', 'tank', 'eve')->'tank', public.lb_person('eve')->'tank'), '[null, null]'::jsonb);
select t.eq('the rest of the Tank sort goes by work', (select bool_and(leaderboard.num(a->'f'->'work') >= leaderboard.num(b->'f'->'work'))
  from jsonb_array_elements(public.lb_board('all', 'tank')) with ordinality x(a, i) join jsonb_array_elements(public.lb_board('all', 'tank')) with ordinality y(b, j) on j = i + 1 where i > 1), true);
select t.eq('every row keeps its keys', (select jsonb_agg(distinct k order by k) from jsonb_array_elements(public.lb_board('all', 'tank')) e, jsonb_object_keys(e) k),
  '["f", "is_public", "model", "name", "rank", "shown", "tank", "total", "updated_at"]'::jsonb);
-- A name as everyone sees it: slurs masked however they are cased, spaced or spelt, ordinary names that hold the same letters kept
select t.eq('masked: ' || n, leaderboard.shown_name(n), want) from (values ('nigger', '******'), ('NiGgEr_99', '******_99'),
  ('n_i_g_g_e_r', '***********'), ('n1gg3r', '******'), ('niggggerKing', '********King'), ('f4gg0t', '******'), ('R3TARD', '******'),
  ('Big-Fag', 'Big-***'), ('coon99', '****99'), ('BigCoon', 'Big****'), ('c00ns', '*****'), ('spic-lover', '****-lover'),
  ('kike_x', '****_x'), ('PAKI-bob', '****-bob'), ('t_r_a_n_n_y', '***********'),
  ('Raccoon', 'Raccoon'), ('tycoon42', 'tycoon42'), ('Cocoon', 'Cocoon'), ('Spicer', 'Spicer'), ('spicy_dev', 'spicy_dev'),
  ('Pakistan_dev', 'Pakistan_dev'), ('Sniggers', 'Sniggers'), ('niggardly', 'niggardly'), ('fireretardant', 'fireretardant'),
  ('Nigeria', 'Nigeria'), ('Nigel', 'Nigel'), ('Montenegro', 'Montenegro'), ('Japan_fan', 'Japan_fan'), ('Fagin', 'Fagin'),
  ('vandyke', 'vandyke'), ('Scunthorpe', 'Scunthorpe'), ('dima', 'dima'), ('mira_k', 'mira_k')) f(n, want);
select t.join('Big_Coon', 1e9);
select t.eq('the board and the person show the masked name and keep the account''s own',
  jsonb_build_array(t.row('all', 'work', 'Big_Coon')->>'shown', public.lb_person('big_coon')->>'name', public.lb_person('big_coon')->>'shown'),
  '["Big_****", "Big_Coon", "Big_****"]'::jsonb);
select public.lb_leave(t.k('Big_Coon'));
select t.eq('the person: the same tank', public.lb_person('dima')->'tank', t.row('all', 'tank', 'dima')->'tank');
update tank.players set hidden = true where name = 'dima';
select t.eq('hidden: no tank, and no place by it', jsonb_build_array(public.lb_person('dima')->'tank', leaderboard.tank_xp('dima'), t.row('all', 'work', 'dima')->'tank'), '[null, 0, null]'::jsonb);
select t.eq('tank.look shows it again', tank.look('dima') @> '{"hidden": false}', true);
select t.eq('looked: public again', public.tank_public('dima')->>'name', 'dima');
update tank.settings set allowed = '{}';
select t.eq('not allowed to show: no tank', jsonb_build_array(public.lb_person('dima')->'tank', leaderboard.tank_xp('dima')), '[null, 0]'::jsonb);
update tank.settings set allowed = '{dima}';
-- talk: the time in chat, added over a person's accounts like work, its own sort, and 0 from a Codopus that sends none
select t.join('talker', null);
update leaderboard.people set stats = '{"all": {"work": 60000, "talk": 18000000}, "d7": {"work": 60000, "talk": 18000000}}' where name = 'talker';
insert into t.tok select 'talker-2', (public.lb_link(public.lb_link_code(t.k('talker')), '{"all": {"talk": 7200000}}'::jsonb))->>'token';
select t.eq('talk added over accounts, first by talk', public.lb_board('all', 'talk')->0->>'name' || ' ' || (public.lb_board('all', 'talk')->0->'f'->>'talk'), 'talker 25200000');
select t.eq('the person: talk in each range', jsonb_build_array(public.lb_person('talker')#>'{stats,all,talk}', public.lb_person('talker')#>'{stats,d7,talk}', public.lb_person('talker')#>'{stats,today,talk}'),
  '[25200000, 18000000, 0]'::jsonb);
select t.eq('none sent reads as 0', jsonb_build_array(public.lb_board('all', 'talk')->1->'f'->'talk', public.lb_person('dima')#>'{stats,all,talk}'), '[0, 0]'::jsonb);
select t.eq('leaderboard.add and score carry talk', leaderboard.score(leaderboard.add('{"talk": 5}', '{"talk": 7, "work": 100}'), 'talk'), 12::numeric);
select public.lb_leave(t.k('talker'));
-- efficiency: work over clock (the time anything was working), its own sort, with clock in every row's figures; no clock is 0
select t.join('sideby', null);
update leaderboard.people set stats = '{"all": {"work": 9000000, "clock": 3600000}}' where name = 'sideby';
select t.eq('the Efficiency sort: work over clock first, its clock in its figures', (select e->>'name' || ' ' || (e#>>'{f,clock}') || ' ' || round(leaderboard.score(e->'f', 'efficiency'), 1)
  from jsonb_array_elements(public.lb_board('all', 'efficiency')) e where (e->>'rank')::int = 1), 'sideby 3600000 2.5');
select t.eq('the person: clock in each range', public.lb_person('sideby')#>'{stats,all,clock}', '3600000'::jsonb);
select t.eq('no clock: efficiency 0', leaderboard.score('{"work": 5}', 'efficiency'), 0::numeric);
select public.lb_leave(t.k('sideby'));
-- Tokens, cost and models: shown only for a person whose stats are public; a private one's row and page hold their times alone, rank
-- as 0 by tokens or cost, and name no model. An older record that sent no usage reads as 0 and no models
select t.join('opener', null), t.join('closer', null), t.join('oldie', null);
update leaderboard.people set is_public = true, stats = '{"all": {"work": 3.6e11, "clock": 1.8e11, "tokens": 5000, "read": 4000, "output": 1000, "cost": 1.5, "tasks": 2, "messages": 9,
  "models": [["gpt-5.5-codex", 1000, 0.3], ["claude-opus-5-5", 4000, 1.2], "not a model"]}}' where name = 'opener';
update leaderboard.people set stats = '{"all": {"work": 7.2e11, "talk": 60000, "clock": 3.6e11, "tokens": 9e15, "cost": 9e9, "tasks": 4, "messages": 30,
  "models": [["claude-fable-5-2", 9e15, 9e9]]}}' where name = 'closer';
update leaderboard.people set is_public = true, stats = '{"all": {"work": 6e10}}' where name = 'oldie';
select t.eq('public: the model, tokens and cost on the board', jsonb_build_array(t.row('all', 'work', 'opener')->>'model', t.row('all', 'work', 'opener')#>'{f,tokens}',
  t.row('all', 'work', 'opener')#>'{f,cost}', t.row('all', 'work', 'opener')#>'{f,messages}'), '["claude-opus-5-5", 5000, 1.5, 9]'::jsonb);
select t.eq('public: every model on the page, most tokens first, none in the board''s rows', jsonb_build_array(t.row('all', 'work', 'opener')#>'{f,models}', public.lb_person('opener')#>'{stats,all,models}'),
  '[null, [["claude-opus-5-5", 4000, 1.2], ["gpt-5.5-codex", 1000, 0.3]]]'::jsonb);
select t.eq('private: times alone on the board, no model', jsonb_build_array(t.row('all', 'work', 'closer')->'f', t.row('all', 'work', 'closer')->'model'),
  '[{"work": 720000000000, "talk": 60000, "clock": 360000000000}, null]'::jsonb);
select t.eq('private: times alone on the page, no model', jsonb_build_array(public.lb_person('closer')#>'{stats,all}', public.lb_person('closer')#>'{model,all}'),
  '[{"work": 720000000000, "talk": 60000, "clock": 360000000000}, null]'::jsonb);
select t.eq('private: nothing of their use anywhere in either answer', (public.lb_board('all', 'work')::text || public.lb_person('closer')::text) ~ '(fable|9000000000)', false);
select t.eq('private: last by tokens and by cost, though they used the most', jsonb_build_array(
  (select e->>'name' from jsonb_array_elements(public.lb_board('all', 'tokens')) e where (e->>'rank')::int = 1),
  (select e->>'name' from jsonb_array_elements(public.lb_board('all', 'cost')) e where (e->>'rank')::int = 1)), '["opener", "opener"]'::jsonb);
select t.eq('an older record with no usage: 0 and no models', jsonb_build_array(t.row('all', 'work', 'oldie')#>'{f,tokens}', t.row('all', 'work', 'oldie')->'model',
  public.lb_person('oldie')#>'{stats,all,models}', public.lb_person('oldie')#>'{stats,all,cost}'), '[0, null, [], 0]'::jsonb);
select public.lb_leave(t.k('opener')), public.lb_leave(t.k('closer')), public.lb_leave(t.k('oldie'));
-- Crossing either former activity threshold keeps the tank on the board and open to visitors.
do $$ begin for i in 1..40 loop perform t.task('dima', 'small' || i, '2026-12-21 15:00+00'::timestamptz + make_interval(mins => i * 4), 3); end loop; end $$;
select t.eq('40 paid tasks today: still shown', jsonb_build_array(t.state('dima')->'tasks_today', public.tank_public('dima')->>'name'), '[40, "dima"]'::jsonb);
select t.has('the 41st task pays and stays public', t.task('dima', 'small41', '2026-12-21 18:00+00', 3),
  '{"paid": 28, "tasks_today": 41, "public": {"shown": true, "hidden": false, "may_show": true}}');
select t.eq('41 paid tasks: board, profile, visit and list', jsonb_build_array(t.row('all', 'tank', 'dima')#>>'{tank,size}',
  public.lb_person('dima')#>>'{tank,size}', public.tank_public('dima')->>'name', public.tank_public_list() @> '[{"name":"dima"}]'),
  '["medium", "medium", "dima", true]'::jsonb);
-- Over 20 paid hours, in fewer than 40 tasks: 24 short tasks and 8 of 150 minutes.
update tank.settings set allowed = '{dima,eve}';
select public.tank_show(t.k('eve'), true);
select t.many('eve', 'a', 8, '2026-12-20 12:10+00', 2), t.many('eve', 'b', 4, '2026-12-20 12:20+00', 2), t.many('eve', 'c', 8, '2026-12-20 12:30+00', 2),
  t.many('eve', 'd', 4, '2026-12-20 12:40+00', 2);
select t.eq('eve: tasks 25-32 in full, all paid', t.many('eve', 'h', 8, '2026-12-20 13:00+00', 150), '[175, 175, 175, 175, 175, 175, 175, 175]'::jsonb);
select t.eq('over 20 paid hours: still public', jsonb_build_array(
  (select sum(minutes) from tank.sessions where name = 'eve' and counted and day = '2026-12-20'),
  public.tank_public('eve')->>'name', public.lb_person('eve')#>>'{tank,size}', t.state('eve')#>'{public,hidden}'), '[1248, "eve", "small", false]'::jsonb);
select public.tank_show(t.k('eve'), false);
update tank.settings set allowed = '{dima}';

-- ---- A visitor can look but change nothing ----
create table t.counts(h text);
insert into t.counts select t.tables();
select t.err('no token, no change: ' || x, format('select public.%s', x), 'not joined%') from unnest(array[
  'tank_task_start(''nope'', ''x'')', 'tank_tick(''nope'', ''x'', 1, 1)', 'tank_done(''nope'', ''x'')', 'tank_buy(''nope'', ''beanie'')',
  'tank_wear(''nope'', ''hat'', null)', 'tank_hatch(''nope'', ''UTC'')', 'tank_fish_buy(''nope'', ''byte_minnow'')', 'tank_fish_feed(''nope'', null)', 'tank_fish_sell(''nope'', 1)',
  'tank_food_buy(''nope'', ''flakes_tub'')', 'tank_food_drop(''nope'', ''flakes_tub'')',
  'tank_use(''nope'', ''bowl'')', 'tank_place(''nope'', ''starfish'', true)', 'tank_move(''nope'', ''starfish'', 0.5, 0.5)', 'tank_pair(''nope'', 1, 2)', 'tank_unpair(''nope'', 1)', 'tank_egg_open(''nope'', 1)',
  'tank_show(''nope'', true)', 'tank_preview(''nope'', array[''x''])', 'tank_bonus(''nope'', ''first_drawing'')']) x;
select t.eq('bad tokens changed nothing', t.tables(), (select h from t.counts));
select t.eq('every public tank_* function is granted to anon (24)', (select count(*) filter (where has_function_privilege('anon', p.oid, 'execute')) || ' of ' || count(*)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'tank\_%'), '24 of 24');
select t.eq('no anon-granted function changes state without a token: all but the two public reads take the token first, and those only read',
  (select jsonb_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'tank\_%'
    and has_function_privilege('anon', p.oid, 'execute') and coalesce(p.proargnames[1], '') <> 'p_token'),
  (select jsonb_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'tank\_%'
    and p.provolatile = 's' and p.proname in ('tank_public', 'tank_public_list')));
select t.eq('no public function takes a name but the public read', (select jsonb_agg(p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'tank\_%' and 'p_name' = any(p.proargnames)), '["tank_public"]'::jsonb);
select t.eq('tank.look is not callable by anon', array[has_function_privilege('anon', 'tank.look(text)', 'execute'), has_function_privilege('authenticated', 'tank.look(text)', 'execute'),
  has_function_privilege('anon', 'public.tank_public(text)', 'execute'), has_function_privilege('anon', 'public.tank_public_list()', 'execute')], array[false, false, true, true]);

-- ---- One-time rewards: a first step in the app pays its pearls once, whatever is sent again ----
select t.at('2027-03-10 09:00+00');
select t.join('newcomer', null);
select t.err('a reward for a secret that is no one''s', $$select public.tank_bonus('nope', 'first_drawing')$$, 'not joined%');
select t.err('a reward before hatching', $$select public.tank_bonus(t.k('newcomer'), 'first_drawing')$$, 'not hatched%');
select public.tank_hatch(t.k('newcomer'), 'UTC');
select t.err('an unknown reward', $$select public.tank_bonus(t.k('newcomer'), 'first_million')$$, 'unknown bonus');
select t.err('no reward named', $$select public.tank_bonus(t.k('newcomer'), null)$$, 'unknown bonus');
select t.eq('refused rewards paid nothing', (t.state('newcomer')->>'pearls')::int, 100);
select t.has('the first drawing pays 50', public.tank_bonus(t.k('newcomer'), 'first_drawing'), '{"bonus": "first_drawing", "paid": 50, "already": false, "pearls": 150}');
select t.has('sent again: already, nothing more', public.tank_bonus(t.k('newcomer'), 'first_drawing'), '{"bonus": "first_drawing", "paid": 0, "already": true, "pearls": 150}');
select t.has('each reward by itself: the first intro pays its 50', public.tank_bonus(t.k('newcomer'), 'first_intro'), '{"bonus": "first_intro", "paid": 50, "already": false, "pearls": 200}');
select t.has('and it too only once', public.tank_bonus(t.k('newcomer'), 'first_intro'), '{"paid": 0, "already": true, "pearls": 200}');
select t.eq('one bonus row for each, on his day, its ref the key', (select array_agg(array[amount::text, what, day::text, ref] order by id) from tank.ledger where name = 'newcomer' and what = 'bonus'),
  array[array['50', 'bonus', '2027-03-10', 'first_drawing'], array['50', 'bonus', '2027-03-10', 'first_intro']]);
select t.err('the ledger itself takes no second row for a key', $$insert into tank.ledger(name, at, day, amount, what, ref) values ('newcomer', tank.clock(), '2027-03-10', 50, 'bonus', 'first_intro')$$,
  '%ledger_bonus_once%');
-- A linked Mac shares the one tank: a reward paid from one is already paid from the other
insert into t.tok select 'newcomer-mac', (public.lb_link(public.lb_link_code(t.k('newcomer')), '{}'::jsonb))->>'token';
select t.has('already paid from his other Mac', public.tank_bonus(t.k('newcomer-mac'), 'first_drawing'), '{"paid": 0, "already": true, "pearls": 200}');
-- Not a task's: no day's limits and no head start, but XP like a task's
select t.has('a reward counts toward no day''s limits', t.state('newcomer'), '{"earned_today": 0, "tasks_today": 0, "head_start_pearls": 100, "xp": 100, "level": 2}');
-- Spent like any pearl: shrimp cubes at 150 are more than the 100 welcome pearls alone buy
select t.has('a reward is spent like any pearl', public.tank_food_buy(t.k('newcomer'), 'shrimp_cube', 1), '{"food": "shrimp_cube", "spent": 150, "pearls": 50, "xp": 100}');
-- Rewards do not count towards today's task pearls: 1,200 a day on the four days before, and 1,190 task pearls today, still
-- leave the next task paid in full
insert into tank.ledger(name, at, day, amount, what, ref) select 'newcomer', d + interval '12 hours', d, 1200, 'bonus', 'test ' || d from generate_series('2027-03-06'::date, '2027-03-09', '1 day') d;
insert into tank.ledger(name, at, day, amount, what, ref) values ('newcomer', tank.clock(), '2027-03-10', 1190, 'task', 'test');
select t.has('a reward is no task pearl', t.task('newcomer', 'nb1', '2027-03-10 10:00+00', 30), '{"paid": 105, "capped": false, "earned_today": 1295, "tasks_today": 1}');
select t.eq('rewards leave the tank visible', (select hidden from tank.players where name = 'newcomer'), false);

-- ---- tank.sql loaded again over a tank set before sizes: what is too big for the tank he is in is put away, to come back, and
-- his cove waits ----
select t.at('2027-04-01 10:00+00');
select t.hatch('older', 0);
insert into tank.owned(name, item, got_at, placed_at) values ('older', 'shipwreck', tank.clock(), tank.clock()), ('older', 'cove_small', tank.clock(), null);
-- Loading the rules restores the real clock. Pin it for an upgrade with missing meal dates.
begin;
alter table tank.fish alter column fed_at drop not null;
insert into tank.fish(name, species, born_at, day, fed_at, eaten) values
  ('older', 'byte_minnow', now() - interval '50 days', current_date - 50, null, 10),
  ('older', 'pixel_tetra', now() - interval '2 days', current_date - 2, null, 0);
-- Simulate an older installation with three kinds of automatic hold, an unrelated restriction and a reviewed hold
-- whose reason was left behind. Eve opted out of sharing. Only the first three holds should be lifted.
create function tank.watch(who text, d date) returns void language plpgsql as $$ begin return; end $$;
update tank.players p set hidden = true, hidden_reason = v.reason, hidden_at = now(),
  looked_at = case when v.name = 'welcomed' then now() end
from (values ('dima', 'more than 40 paid tasks in a day'), ('eve', 'more than 20 paid hours in a day'),
  ('older', 'the day cap reached on 5 of the last 7 days'), ('rich', 'manual'), ('welcomed', 'more than 40 paid tasks in a day')
) v(name, reason) where p.name = v.name;
\ir ../tank.sql
select t.eq('upgrade retires the activity rule', to_regprocedure('tank.watch(text,date)') is null, true);
select t.eq('upgrade lifts only automatic holds and keeps sharing choices',
  (select jsonb_object_agg(name, jsonb_build_array(shown, hidden)) from tank.players where name in ('dima','eve','older','rich','welcomed')),
  '{"dima":[true,false], "eve":[false,false], "older":[true,false], "rich":[true,true], "welcomed":[true,true]}'::jsonb);
update tank.settings set allowed = '{dima,eve,rich,welcomed}';
select t.eq('after upgrade only the shared, eligible, unrestricted tank opens',
  jsonb_build_array(public.tank_public('dima')->>'name', public.tank_public('eve'), public.tank_public('older'),
    public.tank_public('rich'), public.tank_public('welcomed'), jsonb_array_length(public.tank_public_list())),
  '["dima", null, null, null, null, 1]'::jsonb);
update tank.settings set allowed = '{dima}';
select t.eq('a missing last meal is not proof of starvation', (select tank.starves_at(f) from tank.fish_now('older') f
  where f.species = 'byte_minnow' and f.died_at is null), now() + interval '168 hours');
select t.eq('a fish known never to have eaten keeps its acquisition time', (select tank.starves_at(f) from tank.fish_now('older') f
  where f.species = 'pixel_tetra'), now() + interval '120 hours');
commit;
create or replace function tank.clock() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('t.now', true), ''), now()::text)::timestamptz
$$;
select t.eq('loaded again: too big for the small tank', t.pick(t.state('older'), array['decorations', 'decor_owned']) || jsonb_build_object('cove', t.state('older')#>'{cove,fits}'),
  '{"decorations": ["starfish", "pebble_pile"], "decor_owned": ["starfish", "pebble_pile", "shipwreck"], "cove": false}'::jsonb);
select t.pay('older', 30000);
select t.eq('a large tank brings them back', t.pick(public.tank_buy(t.k('older'), 'large'), array['brought_back']) || jsonb_build_object('cove', t.state('older')#>'{cove,fits}'),
  '{"brought_back": ["shipwreck"], "cove": true}'::jsonb);

-- ---- The API's roles reach only the functions ----
grant usage on schema t to anon;
grant select, update on t.passed to anon;
grant select on t.tok to anon;
set role anon;
select t.err('anon reads the ledger', $$select * from tank.ledger$$, 'permission denied for schema tank');
select t.err('anon reads the players', $$select * from tank.players$$, 'permission denied for schema tank');
select t.err('anon calls an inner function', $$select tank.pearls('rich')$$, 'permission denied for schema tank');
select t.eq('anon calls tank_state', (public.tank_state(t.k('rich'))->>'pearls')::int, 2600);
select t.eq('anon reads a public tank', public.tank_public('dima')->>'name', 'dima');
select t.err('anon calls tank.look', $$select tank.look('dima')$$, 'permission denied%');
reset role;

\o
select format('tank tests: %s passed', n) as result from t.passed;

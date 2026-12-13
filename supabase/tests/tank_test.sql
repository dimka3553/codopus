-- The tank's rules, walked through made-up days on a moved clock (run by tank_test.sh after leaderboard.sql and tank.sql).
-- Every check counts in t.passed; the first that fails stops the run with what it got and what it wanted.
set client_min_messages = warning;
\o /dev/null
create schema t;
create table t.passed(n int); insert into t.passed values (0);
create table t.tok(name text primary key, token text);

create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  update t.passed set n = n + 1;
end $$;
-- A statement that must be refused, with a message like `pattern`
create function t.err(label text, q text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm not ilike pattern then raise exception 'FAIL %: refused with "%", want %', label, sqlerrm, pattern; end if;
    update t.passed set n = n + 1;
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
create function t.hatch(who text, hours numeric, tz text default 'UTC') returns jsonb language sql as $$
  select t.join(who, hours); select public.tank_hatch(t.k(who), tz)
$$;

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
select t.join('fresh', null);
select t.eq('joined, not hatched', (t.state('fresh')->>'hatched')::boolean, false);
select t.eq('catalogue before hatching', jsonb_array_length(t.state('fresh')#>'{catalogue,wardrobe}'), 31);
select t.err('a task before hatching', $$select public.tank_task_start(t.k('fresh'), 'x')$$, 'not hatched%');
select t.err('a bad time zone', $$select public.tank_hatch(t.k('fresh'), 'Mars/Olympus')$$, 'bad time zone');
select t.eq('fresh account hatches', (public.tank_hatch(t.k('fresh'), 'Europe/Berlin')->>'hatched_now')::boolean, true);
select t.eq('fresh: xp', (t.state('fresh')->>'xp')::int, 0);
select t.eq('fresh: level 1', (t.state('fresh')->>'level')::int, 1);
select t.eq('fresh: Hatchling', t.state('fresh')->>'stage', 'Hatchling');
select t.eq('fresh: head start level', (t.state('fresh')->>'head_start_level')::int, 1);
select t.eq('fresh: no pearls', (t.state('fresh')->>'pearls')::int, 0);
select t.eq('fresh: starter tank', t.state('fresh')->>'tank', 'small');
select t.eq('fresh: decorations', t.state('fresh')->'decorations', '["starfish", "pebble_pile"]'::jsonb);
select t.eq('fresh: owns no clothes', t.state('fresh')->'owned', '[]'::jsonb);
select t.eq('hatching again changes nothing', (public.tank_hatch(t.k('fresh'), 'UTC')->>'hatched_now')::boolean, false);
select t.eq('the time zone stays', t.state('fresh')->>'tz', 'Europe/Berlin');
-- 500 hours would be far past Kid: the head start stops at its start
select t.hatch('veteran', 500);
select t.eq('veteran: xp capped at Kid', (t.state('veteran')->>'xp')::bigint, tank.xp_at(10));
select t.eq('veteran: level 10', (t.state('veteran')->>'level')::int, 10);
select t.eq('veteran: Kid', t.state('veteran')->>'stage', 'Kid');
select t.eq('veteran: head start level', (t.state('veteran')->>'head_start_level')::int, 10);
-- 10 hours: 170 XP
select t.hatch('middling', 10);
select t.eq('10 hours: 170 xp', (t.state('middling')->>'xp')::int, 170);
select t.eq('10 hours: its level', (t.state('middling')->>'level')::int, tank.level_of(170));
-- A linked Mac: its hours count, and it shares the one tank
select t.join('linked', 3);
insert into t.tok select 'linked-mac', (public.lb_link(public.lb_link_code(t.k('linked')), '{"all": {"work": 7200000}}'::jsonb))->>'token';
select t.eq('hatched from the linked Mac', (public.tank_hatch(t.k('linked-mac'), 'UTC')->>'head_start_xp')::int, 85);
select t.eq('the same tank from either', t.state('linked')->'xp', t.state('linked-mac')->'xp');
select t.eq('already hatched from the other', (public.tank_hatch(t.k('linked'), 'Asia/Tokyo')->>'hatched_now')::boolean, false);

-- ---- 1. One long task: four hours of rising counts pay the most a task pays ----
select t.hatch('longone', 0);
select t.eq('4 hours: paid', (t.task('longone', 'long', '2026-12-01 09:00+00', 240)->>'paid')::int, 240);
select t.eq('4 hours: minutes', (t.state('longone')->>'pearls')::int, 240);
select t.eq('4 hours: the session counted 240 minutes', (select minutes from tank.sessions where name = 'longone' and task = 'long'), 240.0);

-- ---- 30 real minutes pay 40 ----
select t.hatch('thirty', 0);
select t.at('2026-12-01 09:00+00');
select t.eq('30 minutes', t.task('thirty', 't30', '2026-12-01 09:00+00', 30) - 'catalogue' - 'server_now' - 'owned' - 'decorations' - 'wearing' - 'hatched_at' - 'level_xp' - 'next_xp' - 'eat_limit' - 'eat_left',
  '{"joined": true, "hatched": true, "tz": "UTC", "day": "2026-12-01", "pearls": 40, "xp": 0, "level": 1, "stage": "Hatchling", "head_start_level": 1, "ate_today": 0,
    "earned_today": 40, "tasks_today": 1, "day_cap": 1200, "tank": "small", "task": "t30", "paid": 40, "minutes": 30.0, "already": false, "tier": "full", "task_no": 1, "capped": false}'::jsonb);
-- ---- 5. The same task marked done twice: the second pays nothing ----
select t.eq('done twice: paid', (public.tank_done(t.k('thirty'), 't30')->>'paid')::int, 0);
select t.eq('done twice: already', (public.tank_done(t.k('thirty'), 't30')->>'already')::boolean, true);
select t.eq('done twice: one ledger row', (select count(*) from tank.ledger where name = 'thirty' and ref = 't30'), 1::bigint);
select t.eq('a tick after done', public.tank_tick(t.k('thirty'), 't30', 99, 99)->>'why', 'done');
select t.eq('a tick for an unknown task', (public.tank_tick(t.k('thirty'), 'nothing', 5, 5)->>'paid')::numeric, 0::numeric);
select t.err('done for an unknown task', $$select public.tank_done(t.k('thirty'), 'nothing')$$, 'unknown task%');
-- A waiting task (counts not rising) adds nothing
select t.eq('waiting 20 minutes', (t.task('thirty', 'wait', '2026-12-01 10:00+00', 20, 60, false)->>'paid')::int, 0);
-- 10 minutes working, 10 waiting, 10 working: 20 paid minutes
select t.at('2026-12-01 11:00+00');
select public.tank_task_start(t.k('thirty'), 'mixed', 'work');
do $$ declare c int := 0; begin
  for i in 1..30 loop
    perform t.at('2026-12-01 11:00+00'::timestamptz + make_interval(mins => i));
    if i <= 10 or i > 20 then c := c + 3; end if;
    perform public.tank_tick(t.k('thirty'), 'mixed', c, 0);
  end loop;
end $$;
select t.eq('a task that waited a while', (public.tank_done(t.k('thirty'), 'mixed')->>'paid')::int, 30);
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

-- ---- 2. 30 tasks in a day: under 2 minutes pays nothing, then the tiers and the day's 1,200 ----
select t.hatch('busy', 0);
do $$ begin for i in 1..5 loop perform t.task('busy', 'tiny' || i, '2026-12-01 08:00+00'::timestamptz + make_interval(mins => i * 5), 1); end loop; end $$;
select t.eq('under 2 minutes pays nothing', (select sum(paid) from tank.sessions where name = 'busy'), 0::bigint);
select t.eq('and does not count', (t.state('busy')->>'tasks_today')::int, 0);
select t.eq('tasks 1-8 in full', t.many('busy', 'big', 8, '2026-12-01 10:00+00', 120), '[130, 130, 130, 130, 130, 130, 130, 130]'::jsonb);
select t.eq('tasks 9-16 at half', t.many('busy', 'mid', 8, '2026-12-01 13:00+00', 2), '[6, 6, 6, 6, 6, 6, 6, 6]'::jsonb);
select t.eq('tasks 17+ at a quarter, to the day''s 1,200', t.many('busy', 'q', 2, '2026-12-01 14:00+00', 230), '[60, 52]'::jsonb);
select t.eq('past 1,200 nothing', t.many('busy', 'z', 7, '2026-12-01 18:30+00', 2), '[0, 0, 0, 0, 0, 0, 0]'::jsonb);
select t.eq('30 tasks', (select count(*) from tank.sessions where name = 'busy'), 30::bigint);
select t.eq('earned today', (t.state('busy')->>'earned_today')::int, 1200);
select t.eq('tasks today', (t.state('busy')->>'tasks_today')::int, 25);
select t.eq('pearls', (t.state('busy')->>'pearls')::int, 1200);
select t.eq('a capped task done again', (public.tank_done(t.k('busy'), 'q2')->>'already')::boolean, true);
-- ---- 4. A new day by the server's clock: the tiers and the cap start again ----
select t.eq('next day pays in full', t.task('busy', 'morning', '2026-12-02 09:00+00', 30) @> '{"paid": 40, "tier": "full", "task_no": 1, "earned_today": 40, "tasks_today": 1, "pearls": 1240}', true);

-- ---- 3. Nine tasks at once: only 8 are paid each minute ----
select t.hatch('nine', 0);
select t.eq('nine at once', t.many('nine', 'n', 9, '2026-12-01 09:00+00', 10), '[20, 20, 20, 20, 20, 20, 20, 20, 0]'::jsonb);
select t.eq('the ninth got no minutes', (select minutes from tank.sessions where name = 'nine' and task = 'n9'), 0.0);

-- ---- 4. The clock: ticks faster than every 50 s pay nothing extra, and no client claims time ----
select t.hatch('fast', 0);
select t.eq('ticks every 10 s for 10 minutes', (t.task('fast', 'f', '2026-12-01 09:00+00', 60, 10)->>'paid')::int, 20);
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
-- Helpers add half a minute each, but never past the minutes since the task began
select t.eq('a waiting task with one helper at work', (t.task('fast', 'helped', '2026-12-01 11:00+00', 10, 60, false, 1)->>'minutes')::numeric, 5.0);
select t.eq('eight helpers on top of its own', (t.task('fast', 'crowd', '2026-12-01 12:00+00', 10, 60, true, 8)->>'minutes')::numeric, 10.0);
select t.eq('helpers far past the clock', (t.task('fast', 'crowd2', '2026-12-01 13:00+00', 3, 60, false, 1000)->>'minutes')::numeric, 3.0);
-- A player's day is in their own time zone: 23:52 in Tokyo is still the first; 00:02 is the next day's first task
select t.hatch('tokyo', 0, 'Asia/Tokyo');
select t.eq('Tokyo: 8 in full', t.many('tokyo', 'tk', 8, '2026-12-01 14:00+00', 2), '[12, 12, 12, 12, 12, 12, 12, 12]'::jsonb);
select t.eq('Tokyo: 23:52 is the 9th', t.task('tokyo', 'late', '2026-12-01 14:50+00', 2) @> '{"paid": 6, "tier": "half", "task_no": 9, "day": "2026-12-01"}', true);
select t.eq('Tokyo: 00:02 is the next day''s first', t.task('tokyo', 'next', '2026-12-01 15:00+00', 2) @> '{"paid": 12, "tier": "full", "task_no": 1, "day": "2026-12-02"}', true);

-- ---- Feeding: up to the day's limit and no further; level 5 is Little one ----
select t.at('2026-12-02 12:00+00');
select t.err('a locked food', $$select public.tank_feed(t.k('busy'), 'beetle')$$, 'beetle unlocks at level 10');
select t.err('an unknown food', $$select public.tank_feed(t.k('busy'), 'pizza')$$, 'unknown food');
select t.err('food on no pearls', $$select public.tank_feed(t.k('fresh'), 'bug_bites')$$, 'not enough pearls: bug_bites costs 30, you have 0');
create table t.meals(n int, r jsonb);
do $$ declare r jsonb; n int := 0; begin
  loop
    begin r := public.tank_feed(t.k('busy'), 'bug_bites'); exception when others then
      if sqlerrm not like 'too full today%' then raise; end if; exit; end;
    n := n + 1; insert into t.meals values (n, r);
  end loop;
end $$;
select t.eq('each meal 30 xp', (select bool_and((r->>'xp_gained')::int = 30) from t.meals), true);
select t.eq('meals until full', (select count(*) from t.meals), 33::bigint);
select t.eq('ate today', (t.state('busy')->>'ate_today')::int, 990);
select t.eq('the limit at his level', (t.state('busy')->>'eat_limit')::int, 1000);
select t.eq('pearls after eating', (t.state('busy')->>'pearls')::int, 1240 - 990);
select t.eq('level after eating', (t.state('busy')->>'level')::int, 10);
select t.eq('the meal that reached level 5', (select min(n) from t.meals where (r->>'level')::int = 5), 5);
select t.eq('it levelled up', (select r->>'levelled_up' from t.meals where n = 5), 'true');
select t.eq('Little one at 5', (select r->>'stage' from t.meals where n = 5), 'Little one');
select t.eq('Hatchling at 4', (select r->>'stage' from t.meals where n = 4), 'Hatchling');
select t.err('past the limit', $$select public.tank_feed(t.k('busy'), 'bug_bites')$$, 'too full today: he can eat 10 more XP today, and bug_bites is 30');
select t.eq('refused meals cost nothing', (t.state('busy')->>'pearls')::int, 250);
select t.at('2026-12-03 00:00:01+00');
select t.eq('a new day: hungry again', (public.tank_feed(t.k('busy'), 'bug_bites')->>'ate_today')::int, 30);

-- ---- The wardrobe ----
select t.hatch('rich', 0);
insert into tank.ledger(name, at, day, amount, what, ref) values ('rich', '2026-11-30', '2026-11-30', 20000, 'task', 'test');
select t.eq('buy a beanie', public.tank_buy(t.k('rich'), 'beanie') @> '{"bought": true, "spent": 1000, "pearls": 19000}', true);
select t.eq('buy it again', public.tank_buy(t.k('rich'), 'beanie') @> '{"bought": false, "already": true, "spent": 0, "pearls": 19000}', true);
select public.tank_buy(t.k('rich'), 'round_glasses'), public.tank_buy(t.k('rich'), 'necktie'), public.tank_buy(t.k('rich'), 'coffee_mug'), public.tank_buy(t.k('rich'), 'bubble_trail');
select t.eq('five bought', (t.state('rich')->>'pearls')::int, 20000 - 1000 - 2000 - 2500 - 2000 - 10000);
select t.err('unaffordable', $$select public.tank_buy(t.k('rich'), 'wizard_hat')$$, 'not enough pearls: wizard_hat costs 45000, you have 2500');
select t.err('earned, level not reached', $$select public.tank_buy(t.k('rich'), 'captains_hat')$$, 'captains_hat is earned at level 45');
select t.err('not earnable yet', $$select public.tank_buy(t.k('rich'), 'medal')$$, 'medal cannot be earned yet');
select t.err('not clothes', $$select public.tank_buy(t.k('rich'), 'starfish')$$, 'unknown item');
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
select t.eq('earned at 45: free', public.tank_buy(t.k('rich'), 'captains_hat') @> '{"bought": true, "spent": 0, "pearls": 2500, "level": 45, "stage": "Senior"}', true);
select t.eq('earned: no ledger row', (select count(*) from tank.ledger where name = 'rich'), 6::bigint);
select t.eq('owned', t.state('rich')->'owned', '["beanie", "captains_hat", "round_glasses", "necktie", "coffee_mug", "bubble_trail"]'::jsonb);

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

-- ---- The API's roles reach only the functions ----
grant usage on schema t to anon;
grant select, update on t.passed to anon;
grant select on t.tok to anon;
set role anon;
select t.err('anon reads the ledger', $$select * from tank.ledger$$, 'permission denied for schema tank');
select t.err('anon reads the players', $$select * from tank.players$$, 'permission denied for schema tank');
select t.err('anon calls an inner function', $$select tank.pearls('rich')$$, 'permission denied for schema tank');
select t.eq('anon calls tank_state', (public.tank_state(t.k('rich'))->>'pearls')::int, 2500);
reset role;

\o
select format('tank tests: %s passed', n) as result from t.passed;

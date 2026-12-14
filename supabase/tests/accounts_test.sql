-- Keeping a name with a sign-in (accounts.sql): signing in on another computer brings back the same name and the same tank, signing
-- out of one computer leaves the rest, and the link code goes on working beside it. Run by tank_test.sh after tank_test.sql, with its
-- helpers (t.eq, t.err, t.join, t.k) and a stand-in for Supabase Auth: auth.uid() is whoever request.jwt.claim.sub names.
set client_min_messages = warning;
\o /dev/null
create table t.accounts_passed(n int); insert into t.accounts_passed select n from t.passed;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
create function t.as(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case who when 'a' then '00000000-0000-0000-0000-00000000000a'
    when 'b' then '00000000-0000-0000-0000-00000000000b' else '' end, false)
$$;
create function t.tank(tok text) returns jsonb language sql as $$
  select jsonb_build_object('joined', s->'joined', 'hatched', s->'hatched', 'pearls', s->'pearls') from public.tank_state(tok) s
$$;

-- Off until set up
select t.eq('sign-in is off until switched on', public.lb_signin_ways(), '{"google": false, "email": false}'::jsonb);

-- Mia joins and hatches on her first computer, past work paying her pearls
select t.join('mia', 10);
select t.eq('mia hatched', (public.tank_hatch(t.k('mia'), 'UTC')->>'head_start_pearls')::int, 600 + 100);
select t.as('');
select t.err('keeping needs a sign-in', $$select public.lb_keep(t.k('mia'))$$, 'not signed in');
select t.as('a');
select t.eq('nothing kept yet', public.lb_kept(), null::jsonb);
select t.eq('a computer with no kept name gets none', public.lb_signin('{}'), null::jsonb);
select t.eq('mia keeps her name with account a', public.lb_keep(t.k('mia')), '{"name": "mia"}'::jsonb);
select t.eq('keeping again says the same', public.lb_keep(t.k('mia')), '{"name": "mia"}'::jsonb);
select t.eq('account a keeps mia', public.lb_kept()->>'name', 'mia');

-- Another account cannot take her name; account a cannot keep a second name
select t.join('sam', 1);
select t.as('b');
select t.err('another account keeps mia', $$select public.lb_keep(t.k('mia'))$$, 'another account keeps this name');
select t.as('a');
select t.err('one name an account', $$select public.lb_keep(t.k('sam'))$$, 'this account keeps another name%');

-- A second computer signs in: the same name, the same tank and pearls, and hatching there hatches nothing new
select t.as('a');
insert into t.tok select 'mia-2', public.lb_signin('{}')->>'token';
select t.eq('the second computer is on mia', leaderboard.name_of(t.k('mia-2')), 'mia');
select t.eq('the same tank on the second computer', t.tank(t.k('mia-2')), t.tank(t.k('mia')));
select t.eq('hatching again there hatches nothing', public.tank_hatch(t.k('mia-2'), 'UTC')->>'hatched_now', 'false');
select t.eq('still one pet', (select count(*) from tank.players where name = 'mia')::int, 1);

-- Signing out of the first computer (the one that joined): its secret stops, the name, tank and second computer stay
select t.as('b');
select t.err('only the keeping account signs out', $$select public.lb_signout(t.k('mia'))$$, 'only the account that keeps%');
select t.as('a');
select t.eq('the first computer signs out', public.lb_signout(t.k('mia')), true);
select t.eq('its secret is no one''s now', public.tank_state(t.k('mia'))->>'joined', 'false');
select t.eq('the second computer still has the tank', t.tank(t.k('mia-2')), '{"joined": true, "hatched": true, "pearls": 700}'::jsonb);
select t.eq('the name is still on the board', (select count(*) from leaderboard.people where name = 'mia')::int, 1);
select t.eq('and still kept', public.lb_kept()->>'name', 'mia');

-- Signing in again on the first computer brings the same tank back
insert into t.tok select 'mia-3', public.lb_signin('{}')->>'token';
select t.eq('signed in again: the same tank', t.tank(t.k('mia-3')), t.tank(t.k('mia-2')));

-- The link code still works beside it, from a signed-in computer
insert into t.tok select 'mia-4', public.lb_link(public.lb_link_code(t.k('mia-3')), '{}')->>'token';
select t.eq('a link code gives the same tank too', t.tank(t.k('mia-4')), t.tank(t.k('mia-3')));

-- A linked computer signing out goes alone
select t.eq('a linked computer signs out', public.lb_signout(t.k('mia-4')), true);
select t.eq('its secret is gone', leaderboard.name_of(t.k('mia-4')), null::text);
select t.eq('the others stay', leaderboard.name_of(t.k('mia-3')), 'mia');

-- Stop keeping: only from a computer still on the name; then signing in brings nothing back
select t.err('unkeep from a signed-out computer', $$select public.lb_unkeep(t.k('mia'))$$, 'not joined%');
select t.eq('mia stops keeping her name', public.lb_unkeep(t.k('mia-3')), true);
select t.eq('signing in now finds no name', public.lb_signin('{}'), null::jsonb);
select t.eq('keep it again', public.lb_keep(t.k('mia-3')), '{"name": "mia"}'::jsonb);

-- Leaving the board from a computer removes the kept name with the row (lb_leave as before)
select t.as('b');
select t.eq('sam keeps his name with account b', public.lb_keep(t.k('sam')), '{"name": "sam"}'::jsonb);
select t.eq('sam leaves', public.lb_leave(t.k('sam')), true);
select t.eq('his kept name went with him', public.lb_kept(), null::jsonb);

-- Switched on, the app offers them
update leaderboard.signin set google = true, email = true;
select t.eq('switched on', public.lb_signin_ways(), '{"google": true, "email": true}'::jsonb);
update leaderboard.signin set google = false, email = false;

-- Totals only go up: an outdated Codopus that sends smaller all-time sums is refused, and the figures stay as they were
select t.join('steady', 10);
select t.eq('a full send is taken', public.lb_send(t.k('steady'), false, false, null, 'r1',
  '{"d7": {"work": 7200000}, "all": {"work": 36000000, "tasks": 5, "messages": 900}}'), 'ok');
select t.eq('fewer hours are refused', public.lb_send(t.k('steady'), false, false, null, 'r2',
  '{"d7": {"work": 60000}, "all": {"work": 3600000, "tasks": 5, "messages": 900}}'), 'lower');
select t.eq('far fewer messages are refused', public.lb_send(t.k('steady'), false, false, 'r1', 'r3',
  '{"all": {"work": 36000000, "tasks": 5, "messages": 0}}'), 'lower');
select t.eq('the week is kept', (select stats#>>'{d7,work}' from leaderboard.people where name = 'steady'), '7200000');
select t.eq('a task taken up again, a little less for a while, is taken', public.lb_send(t.k('steady'), false, false, 'r1', 'r5',
  '{"all": {"work": 35000000, "tasks": 4, "messages": 900}}'), 'ok');
select t.eq('more is taken', public.lb_send(t.k('steady'), false, false, 'r5', 'r4',
  '{"d7": {"work": 60000}, "all": {"work": 36060000, "tasks": 6, "messages": 900}}'), 'ok');
insert into t.tok select 'steady-mac', (public.lb_link(public.lb_link_code(t.k('steady')), '{"all": {"work": 7200000}}'::jsonb))->>'token';
select t.eq('a linked computer''s totals only go up too', public.lb_send(t.k('steady-mac'), false, false, null, 'm1',
  '{"all": {"work": 60000}}'), 'lower');

-- The API's roles reach only the functions; anon reaches only which ways are on
grant usage on schema t to authenticated;
grant select, update on t.passed to anon, authenticated;
set role anon;
select t.eq('anon reads the ways to sign in', public.lb_signin_ways()->>'google', 'false');
select t.err('anon cannot keep', $$select public.lb_keep('x')$$, 'permission denied%');
select t.err('anon reads the kept names', $$select * from leaderboard.kept$$, 'permission denied%');
reset role;
set role authenticated;
select t.err('a signed-in user reads the kept names', $$select * from leaderboard.kept$$, 'permission denied%');
reset role;

\o
select format('account tests: %s passed', (select n from t.passed) - (select n from t.accounts_passed)) as result;

#!/bin/sh
# The tank's tests on a throwaway Postgres: a stand-in for Supabase (its roles, the extensions schema and Auth's users and uid()),
# then leaderboard.sql, tank.sql and accounts.sql twice each (they must load again over themselves), tank_test.sql and
# accounts_test.sql. Needs initdb, pg_ctl and psql on the PATH.
#   sh supabase/tests/tank_test.sh [folder for the database] [port]
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
dir=${1:-$(mktemp -d)}
port=${2:-55432}
rm -rf "$dir/db" && mkdir -p "$dir"
initdb -D "$dir/db" -U postgres -A trust >/dev/null
pg_ctl -D "$dir/db" -o "-p $port -k $dir -c listen_addresses=''" -l "$dir/log" -w start >/dev/null
trap 'pg_ctl -D "$dir/db" -m fast stop >/dev/null' EXIT
run() { PGOPTIONS="-c client_min_messages=warning" psql -h "$dir" -p "$port" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
run -c "create role anon nologin; create role authenticated nologin; create schema extensions;
  create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as \$\$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid \$\$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;"
run -f "$here/leaderboard.sql" -f "$here/tank.sql" -f "$here/tank.sql" -f "$here/accounts.sql" -f "$here/accounts.sql"
run -At -f "$here/tests/tank_test.sql" -f "$here/tests/accounts_test.sql"

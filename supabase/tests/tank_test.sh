#!/bin/sh
# The tank's tests on a throwaway Postgres: a stand-in for Supabase (its roles and the extensions schema), then leaderboard.sql,
# tank.sql twice (it must load again over itself) and tank_test.sql. Needs initdb, pg_ctl and psql on the PATH.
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
run -c "create role anon nologin; create role authenticated nologin; create schema extensions;"
run -f "$here/leaderboard.sql" -f "$here/tank.sql" -f "$here/tank.sql"
run -At -f "$here/tests/tank_test.sql"

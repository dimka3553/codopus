#!/bin/bash
# Tests bin/turn for real with harmless commands, its turn in a folder of its own:
#   bash mods/codopus/bin/turn.test.sh
set -u
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/codopus-turn-test.XXXXXX") && tmp=$(cd "$tmp" && pwd) || exit 1
trap 'pkill -f "$tmp/" 2>/dev/null; rm -rf "$tmp"' EXIT
turn=$here/turn
fails=0
ok() { printf 'ok   %s\n' "$1"; }
no() { printf 'FAIL %s\n' "$1"; fails=$((fails + 1)); }
within() { local n=0; while ! eval "$1"; do sleep 0.2; n=$((n + 1)); [ "$n" -ge $(($2 * 5)) ] && return 1; done; return 0; }
# Never busy here, so only the turn itself makes a command wait
export TURN_LOCKS=$tmp/locks TURN_BUSY=101 TURN_SLOTS=1
unset CODOPUS_TURN CODOPUS_TEST_PROCS MAKEFLAGS CODOPUS_SECRET_NAMES CODOPUS_CLOUD_CONFIG CODOPUS_CLOUD_SSH CODOPUS_CLOUD_RSYNC

# Its queue is in the memory folder of whoever ships it: the copy the app ships (its FROM beside the runners) in Codopus's own,
# the plugin's in the plugin's, never one in the other's
mkdir -p "$tmp/app/bin" "$tmp/home" && cp "$turn" "$tmp/app/bin/turn" && echo version=0 >"$tmp/app/FROM"
(unset TURN_LOCKS; HOME=$tmp/home "$tmp/app/bin/turn" true && HOME=$tmp/home "$turn" true) >/dev/null 2>&1
[ -d "$tmp/home/.codopus/memory/locks/turn" ] && [ -d "$tmp/home/.claude/codopus/locks/turn" ] && [ ! -e "$tmp/home/.claude/codopus/locks/turn/held" ] &&
  [ "$(ls -A "$tmp/home/.codopus/memory/locks/turn/queue" 2>/dev/null)" = "" ] &&
  ok "the app's copy queues in Codopus's memory folder, the plugin's in its own" ||
  no "the app's copy and the plugin's queue apart: $(cd "$tmp/home" && find . -maxdepth 4 | tr '\n' ' ')"

# A command runs as written, with few workers and its exit code
out=$("$turn" 'echo "procs=$CODOPUS_TEST_PROCS make=$MAKEFLAGS"; echo "it'"'"'s; quoted"; exit 3'); rc=$?
[ $rc = 3 ] && ok "its exit is the command's" || no "its exit is the command's (got $rc)"
grep -Eq '^procs=[23] make=-j[23]$' <<<"$out" && ok "its test processes and build jobs are few" || no "its test processes and build jobs are few: $out"
grep -qx "it's; quoted" <<<"$out" && ok "the command runs as written, quotes and all" || no "the command runs as written: $out"
"$turn" sh -c 'exit 0' >/dev/null && ok "a program and its words run as given" || no "a program and its words run as given"

# Two at once: the second starts only once the first has ended, and says it waits
"$turn" "echo start-a >>$tmp/order; sleep 3; echo end-a >>$tmp/order" >"$tmp/a.log" 2>&1 &
within "[ -s $tmp/order ]" 10 || no "the first starts"
"$turn" "echo start-b >>$tmp/order" >"$tmp/b.log" 2>&1 &
wait
[ "$(tr '\n' ' ' <"$tmp/order")" = 'start-a end-a start-b ' ] && ok "one heavy command at a time, first come first served" || no "one heavy command at a time: $(tr '\n' ' ' <"$tmp/order")"
grep -q 'Waiting for its turn on this computer: 1 heavy command of other tasks first' "$tmp/b.log" && ok "the one that waits says what it waits for" || no "the one that waits says so: $(cat "$tmp/b.log")"
[ ! -e "$TURN_LOCKS/turn/held" ] && [ -z "$(ls "$TURN_LOCKS/turn/queue")" ] && ok "the turn is let go as each ends" || no "the turn is let go as each ends"

# A turn whose holder is gone is taken back; a command that runs turn again runs in the turn it holds
mkdir -p "$TURN_LOCKS/turn/held" && echo 999999 >"$TURN_LOCKS/turn/held/pid"
out=$("$turn" "'$turn' 'echo inner'"); rc=$?
[ $rc = 0 ] && [ "$(grep -c . <<<"$out")" -ge 1 ] && grep -qx inner <<<"$out" && ok "a turn left by a runner that is gone is taken back, and a turn within a turn runs at once" || no "a gone runner's turn and a turn within a turn: $out"

# Stopped while it runs, it stops what it started and lets go of the turn
"$turn" "sleep 30; echo late >$tmp/late" >/dev/null 2>&1 &
r=$!
within "[ -d $TURN_LOCKS/turn/held ]" 10
sleep 0.5
kill -TERM $r; wait $r 2>/dev/null
sleep 0.5
[ ! -e "$TURN_LOCKS/turn/held" ] && ! pgrep -f "sleep 30; echo late" >/dev/null && ok "stopped, it stops its command and lets go of the turn" || no "stopped, it stops its command and lets go of the turn"

# Where ps lists processes by group (not on Windows): a command that hangs gives up its place, one that works keeps it
if ps -A -o pgid= -o time= >/dev/null 2>&1; then
# A command that hangs, printing nothing and using no processor, lets go of the turn and keeps running, and says so
TURN_IDLE=3 TURN_CHECK=1 "$turn" "sleep 30; echo late >$tmp/late3" >"$tmp/hung.log" 2>&1 &
r=$!
within "[ -d $TURN_LOCKS/turn/held ]" 10
out=$("$turn" --heavy 'echo next')
[ "$out" != "${out%next}" ] && [ ! -e "$tmp/late3" ] && kill -0 $r 2>/dev/null && grep -q 'lets go of its turn' "$tmp/hung.log" && ok "a hung command lets go of the turn and keeps running" || no "a hung command lets go of the turn: $out / $(cat "$tmp/hung.log")"
kill -TERM $r; wait $r 2>/dev/null

# One that keeps printing, or keeps the processor busy, keeps its turn
: >"$tmp/order3"
for held in "for i in 1 2 3 4 5 6 7 8; do echo tick; sleep 0.5; done" "perl -e '1 while times < 4'"; do
  TURN_IDLE=2 TURN_CHECK=1 "$turn" "$held; echo end >>$tmp/order3" >"$tmp/kept.log" 2>&1 &
  within "[ -d $TURN_LOCKS/turn/held ]" 10
  "$turn" --heavy "echo next >>$tmp/order3" >/dev/null 2>&1
  wait
done
[ "$(tr '\n' ' ' <"$tmp/order3")" = 'end next end next ' ] && ok "a command that prints or works keeps its turn" || no "a working command keeps its turn: $(tr '\n' ' ' <"$tmp/order3")"
fi

# With places for two, two run at once and a third waits for one of them
: >"$tmp/order4"
for x in a b; do TURN_SLOTS=2 "$turn" "echo start-$x >>$tmp/order4; sleep 3; echo end-$x >>$tmp/order4" >/dev/null 2>&1 & done
within "[ \$(grep -c start $tmp/order4) = 2 ]" 10
TURN_SLOTS=2 "$turn" "echo start-c >>$tmp/order4" >"$tmp/c.log" 2>&1
wait
[ "$(head -n 2 "$tmp/order4" | grep -c start)" = 2 ] && [ "$(sed -n 3p "$tmp/order4")" != start-c ] && grep -q 'Waiting for its turn on this computer: 2 heavy commands' "$tmp/c.log" && [ -z "$(ls "$TURN_LOCKS/turn" | grep held)" ] && ok "several run at once up to their places, the next waits, and every place is let go" || no "several at once: $(tr '\n' ' ' <"$tmp/order4") / $(cat "$tmp/c.log")"

# A whole project's check (tsc, a build, a lint) runs one at a time in each folder, though places are free; in another folder, beside it
mkdir -p "$tmp/p1" "$tmp/p2" && : >"$tmp/order5"
(cd "$tmp/p1" && TURN_SLOTS=3 "$turn" "echo start-a >>$tmp/order5; sleep 3; : tsc; echo end-a >>$tmp/order5" >/dev/null 2>&1) &
within "[ -s $tmp/order5 ]" 10
(cd "$tmp/p2" && TURN_SLOTS=3 "$turn" "echo other >>$tmp/order5; : tsc --noEmit" >/dev/null 2>&1)
(cd "$tmp/p1" && TURN_SLOTS=3 "$turn" ": tsc -p .; echo start-b >>$tmp/order5" >"$tmp/same.log" 2>&1)
wait
[ "$(tr '\n' ' ' <"$tmp/order5")" = 'start-a other end-a start-b ' ] && grep -q 'Waiting for a check of this whole folder' "$tmp/same.log" && [ -z "$(ls "$TURN_LOCKS/turn/folders")" ] && ok "a whole project's check waits for the one running in its folder, and one in another folder runs beside it" || no "one whole check a folder: $(tr '\n' ' ' <"$tmp/order5") / $(cat "$tmp/same.log")"

# A place beyond the count, taken while there were more (before the Mac went on battery), holds while its command runs
sleep 3 & held=$!
mkdir -p "$TURN_LOCKS/turn/held.2" && echo $held >"$TURN_LOCKS/turn/held.2/pid"
out=$("$turn" 'echo ran')
wait $held
grep -q 'Waiting for its turn on this computer: 1 heavy command' <<<"$out" && grep -qx ran <<<"$out" && [ ! -e "$TURN_LOCKS/turn/held.2" ] && ok "a place taken beyond the count holds until its command ends" || no "a place beyond the count holds: $out"

# A package install in a task's copy of a project that Spotlight indexes is turned back with the move that fixes it; one in a copy
# under a .noindex folder runs
mkdir -p "$tmp/gits/app" && git -C "$tmp/gits/app" init -q && git -C "$tmp/gits/app" commit -q --allow-empty -m one
git -C "$tmp/gits/app" worktree add -q "$tmp/gits/app-task" 2>/dev/null
git -C "$tmp/gits/app" worktree add -q "$tmp/gits/worktrees.noindex/app-other" 2>/dev/null
out=$(cd "$tmp/gits/app-task" && "$turn" ": npm ci; echo installed" 2>&1); rc=$?
out2=$(cd "$tmp/gits/worktrees.noindex/app-other" && "$turn" ": npm ci; echo installed" 2>&1)
[ $rc = 2 ] && ! grep -q installed <<<"$out" && grep -q "worktree move" <<<"$out" && grep -q installed <<<"$out2" && ok "an install in a copy Spotlight indexes is turned back with the move that fixes it, and runs in a .noindex folder" || no "an install in an indexed copy: $rc $out / $out2"

# Light commands have a lane of their own: --light runs at once beside a heavy command that holds its turn, and says so
: >"$tmp/order2"
"$turn" "echo start-heavy >>$tmp/order2; sleep 4; echo end-heavy >>$tmp/order2" >/dev/null 2>&1 &
within "[ -s $tmp/order2 ]" 10 || no "the heavy one starts"
"$turn" --light "echo light >>$tmp/order2" >"$tmp/light.log" 2>&1
wait
[ "$(tr '\n' ' ' <"$tmp/order2")" = 'start-heavy light end-heavy ' ] && grep -q 'light lane' "$tmp/light.log" && ok "a light command runs beside a heavy one, and says it runs in the light lane" || no "a light command runs beside a heavy one: $(tr '\n' ' ' <"$tmp/order2") $(cat "$tmp/light.log")"
"$turn" "sleep 3" >/dev/null 2>&1 &
within "[ -d $TURN_LOCKS/turn/held ]" 10
"$turn" --heavy "echo heavy" >"$tmp/heavy.log" 2>&1
wait
grep -q 'Waiting for its turn' "$tmp/heavy.log" && grep -q 'heavy lane' "$tmp/heavy.log" && ok "--heavy waits for the heavy lane" || no "--heavy waits for the heavy lane: $(cat "$tmp/heavy.log")"

# Each run is noted: a command that mostly waits goes to the light lane once seen, one that keeps the processor busy stays heavy, and
# one never seen is heavy. The notes keep no command's words
mkdir -p "$tmp/w" && cd "$tmp/w"
out1=$(TURN_LIGHT_SECONDS=1 "$turn" 'sleep 2; echo waited-on-the-network')
out2=$(TURN_LIGHT_SECONDS=1 "$turn" 'sleep 2; echo waited-on-the-network')
grep -q 'heavy lane' <<<"$out1" && grep -q 'light lane' <<<"$out2" && ok "a command seen to mostly wait runs in the light lane from then on" || no "a command seen to mostly wait runs in the light lane: $out1 / $out2"
busy="perl -e '1 while times < 2.5'; echo kept-busy"
TURN_LIGHT_SECONDS=1 "$turn" "$busy" >/dev/null
out=$(TURN_LIGHT_SECONDS=1 "$turn" "$busy")
grep -q 'heavy lane' <<<"$out" && ok "a command seen to keep the processor busy for long stays in the heavy lane" || no "a busy command stays heavy: $out"
! grep -rq 'waited-on-the-network\|kept-busy' "$TURN_LOCKS/turn/seen" && ok "the notes keep no command's words" || no "the notes keep no command's words"
cd "$here"

# A key secret gives never shows in a command line while the command runs, though the caller's shell wrote its value into turn's
# words (as `secret KEY here 'turn "... $KEY ..."'` does), here or on the cloud machine, and the command still gets it
key=codopus-test-key-$RANDOM$RANDOM$RANDOM
looks() { : >"$2"; while [ ! -e "$1" ]; do ps -A -o args= >"$tmp/ps"; grep -F -- "$key" "$tmp/ps" >>"$2"; sleep 0.1; done; }
looks "$tmp/done1" "$tmp/seen1" &
out=$(export TEST_KEY=$key CODOPUS_SECRET_NAMES=TEST_KEY; sh -c '"$0" "v=$TEST_KEY; sleep 2; echo length=\${#v}"' "$turn")
: >"$tmp/done1"; wait
[ ! -s "$tmp/seen1" ] && ok "a key in turn's words is in no command line while it runs" || no "a key in turn's words shows in ps: $(head -c 300 "$tmp/seen1")"
grep -qx "length=${#key}" <<<"$out" && ok "the command still gets the key" || no "the command gets the key: $out"

# The cloud machine: with none set up, --cloud says how to set one up and runs nothing
out=$(CODOPUS_CLOUD_CONFIG=$tmp/none.json "$turn" --cloud "echo ran >$tmp/ran"); rc=$?
[ $rc = 2 ] && [ ! -e "$tmp/ran" ] && grep -q 'No cloud machine is set up' <<<"$out" && grep -q 'cloud setup' <<<"$out" && ok "--cloud with no cloud machine says how to set one up and runs nothing" || no "--cloud with no cloud machine: $rc $out"

# A cloud machine stood in for by this one: ssh runs the command here with a home of its own, and rsync copies nothing, as the
# folder is the same one
mkdir -p "$tmp/remote" "$tmp/fake"
cat >"$tmp/fake/ssh" <<'FAKE'
#!/bin/bash
while [ $# -gt 0 ]; do case $1 in -o | -i) shift 2 ;; -*) shift ;; *) break ;; esac; done
shift
HOME=$FAKE_HOME exec bash -c "$*"
FAKE
chmod +x "$tmp/fake/ssh"
echo '{"host": "machine", "user": "me", "group": "g", "vm": "v"}' >"$tmp/cloud.json"
export CODOPUS_CLOUD_CONFIG=$tmp/cloud.json CODOPUS_CLOUD_SSH=$tmp/fake/ssh CODOPUS_CLOUD_RSYNC=true FAKE_HOME=$tmp/remote
mkdir -p "$tmp/proj" && cd "$tmp/proj" && proj=$(pwd -P)
out=$("$turn" --cloud 'echo "from the cloud in $PWD"; exit 4'); rc=$?
[ $rc = 4 ] && grep -qx 'state: starting' <<<"$out" && grep -qx 'state: running' <<<"$out" && grep -qx "from the cloud in $proj" <<<"$out" && ok "--cloud runs it in the same folder there, says how it stands, and ends with its exit" || no "--cloud runs it there: $rc $out"
looks "$tmp/done2" "$tmp/seen2" &
out=$(export TEST_KEY=$key CODOPUS_SECRET_NAMES=TEST_KEY; sh -c '"$0" --cloud "v=$TEST_KEY; sleep 2; echo length=\${#v}"' "$turn")
: >"$tmp/done2"; wait
[ ! -s "$tmp/seen2" ] && grep -qx "length=${#key}" <<<"$out" && ok "on the cloud machine the command gets the key, and no command line holds it" || no "the key on the cloud machine: $(head -c 300 "$tmp/seen2") / $out"
! grep -rqF -- "$key" "$tmp/remote" && ok "the cloud machine keeps the key in no file" || no "the cloud machine keeps the key in a file"
"$turn" --cloud "echo begun; sleep 20; echo late >$tmp/late2" >"$tmp/cloud.log" 2>&1 &
r=$!
within "grep -q begun $tmp/cloud.log" 15
kill -TERM $r; wait $r 2>/dev/null
sleep 1
[ ! -e "$tmp/late2" ] && ! pgrep -f "sleep 20; echo late" >/dev/null && grep -q 'Stopped the command on the cloud machine' "$tmp/cloud.log" && ok "stopped here, it stops the command on the cloud machine" || no "stopped here, it stops the command there: $(cat "$tmp/cloud.log")"

# A test run seen to take long here goes to the cloud machine by itself once one is set up, and --heavy keeps it here
mkdir -p "$tmp/repo" && cd "$tmp/repo" && git init -q && echo '{"scripts": {"test": "perl -e \"1 while times < 1.5\""}}' >package.json
TURN_CLOUD_SECONDS=1 TURN_LIGHT_SECONDS=0 "$turn" 'npm test' >/dev/null 2>&1
out=$(TURN_CLOUD_SECONDS=1 TURN_LIGHT_SECONDS=0 "$turn" 'npm test' 2>&1)
out2=$(TURN_CLOUD_SECONDS=1 TURN_LIGHT_SECONDS=0 "$turn" --heavy 'npm test' 2>&1)
grep -q 'Runs on the cloud machine' <<<"$out" && grep -qx 'state: running' <<<"$out" && grep -q 'heavy lane' <<<"$out2" && ! grep -q 'state:' <<<"$out2" && ok "a test run seen to be long goes to the cloud machine by itself, and --heavy keeps it here" || no "a long test run goes to the cloud machine: $out / $out2"
cd "$here"

[ $fails = 0 ] && echo "every turn test passed" || echo "$fails turn tests failed"
exit $fails

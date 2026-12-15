#!/bin/bash
# Tests bin/screen, a task's own screen. Everywhere: what it says to wrong words, and off a Mac that it is a Mac's. On a Mac
# that lets it take pictures and has a browser for it (screen check), the real thing, out of sight: a screen is made, its browser
# opened on it as a normal browser with no remote debugging, its page read as a screen reader reads it, pressed (at a spot and by
# a part's name), dragged and scrolled as a real mouse does and typed in, each saying what it did,
# its picture taken; what the page itself knows read and used (an icon's name, a slider set in one step, a message that came and
# went, the pointer resting on a part); a page opened as an account in a Chrome profile of its own; with the person's hands on it the task's are refused, the browser's window never leaves the screen, and the
# person's click through their window and their typing reach the page, until they hand it back and their own app is in front again;
# an app of the screen the person presses in their Dock opens on their own desktop in a copy of their own, the screen's copy kept;
# a press that pays waits for the person's confirmation while a harmless one goes through; stop closes the browser and removes
# the screen; a screen whose program is killed outright still has its browser closed and its files cleared; a page's console
# errors, failed loads and shaking are told in words; an unused browser is hidden, closed and back at the next step; and two
# screens at once leave each other their pictures.
set -u
# One run of this test at a time on a Mac: it makes and removes screens, opens apps and films them, and two runs at once beside
# tasks' own screens kept macOS's colour service so busy that the Mac's drawing stalled and restarted, closing every app (9 Dec)
if [ "$(uname -s)" = Darwin ] && [ -z "${CODOPUS_SCREEN_TEST_HELD:-}" ]; then
  export CODOPUS_SCREEN_TEST_HELD=1
  lock="/tmp/codopus-screen-test-$(id -u).lock"
  /usr/bin/lockf -k -s -t 0 "$lock" true || echo "Waiting for another run of the screen test to end"
  exec /usr/bin/lockf -k "$lock" bash "$0" "$@"
fi
here=$(cd "$(dirname "$0")" && pwd)
screen="$here/screen"
tmp=$(mktemp -d /tmp/codopus-screen-test.XXXXXX)
failed=0
pids=""
trap 'for p in $pids; do kill "$p" 2>/dev/null; done; rm -rf "$tmp"' EXIT
ok() { if eval "$2"; then echo "ok - $1"; else echo "NOT OK - $1"; failed=1; fi; }
pause() { perl -e 'select(undef, undef, undef, $ARGV[0])' "$1"; }
# until SECONDS 'test': waits for the test to hold
until_() { local n=0; while ! eval "$2"; do n=$((n + 1)); [ "$n" -gt $(($1 * 5)) ] && return 1; pause 0.2; done; }
export CODOPUS_SCREENS_DIR="$tmp/screens"
# (its own locks, and room for every screen it opens: how many there may be at once is tested by itself, at the end. They stay
# from run to run, one run at a time, so its screens are displays the Mac knows: one it has never seen costs it a minute's work)
export CODOPUS_SCREEN_LOCKS="/tmp/codopus-screen-test-locks-$(id -u)" CODOPUS_SCREENS_MOST=20
# (the chat its screens are started in and asked from, as a task's are by its chat's engine; a task of another chat is chat-two)
export CODOPUS_SCREEN_CHAT=chat-one

out=$("$screen" 2>&1); code=$?
if [ "$(uname -s)" != Darwin ]; then
  ok 'off a Mac it says a screen is made on a Mac only' '[ "$code" = 69 ] && echo "$out" | grep -q "on a Mac only"'
  exit $failed
fi
ok 'with nothing asked it says how it is used' '[ "$code" = 2 ] && echo "$out" | grep -q "screen NAME start"'
out=$("$screen" 'no such name!' shot "$tmp/x.png" 2>&1); code=$?
ok 'a name that is no name is refused' '[ "$code" = 2 ]'
out=$("$screen" nobody shot "$tmp/x.png" 2>&1); code=$?
ok 'a screen that is not there says so, and how to start it' '[ "$code" = 4 ] && echo "$out" | grep -q "screen nobody start"'
out=$("$screen" nobody dance 2>&1); code=$?
ok 'a thing it does not do is refused' '[ "$code" = 2 ]'
out=$("$screen" nobody type --key 'no name!' 2>&1); code=$?
ok 'type --key takes only a saved key'"'"'s name, and goes through the secret runner' '[ "$code" = 2 ] && echo "$out" | grep -q "saved under" && grep -q '"'"'exec "$here/secret" "$4" here'"'"' "$screen"'
out=$(CODOPUS_TYPE=SCREEN_TEST_NONE "$screen" nobody type --kept 2>&1); code=$?
ok 'with nothing saved to type it types nothing' '[ "$code" = 2 ]'

if [ -n "${CI:-}" ] || ! "$screen" check >/dev/null 2>&1; then
  echo "ok - the real screen is not tried here: this Mac does not let it take pictures, or has no browser for it"
  exit $failed
fi

cat > "$tmp/page.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>screen test</title>
<style>body{margin:0}#i,#b{display:block;width:100%;height:150px;font:40px system-ui;box-sizing:border-box}</style>
<input id=i><button id=b onclick="document.title='pressed:'+i.value+':'+event.isTrusted">Button</button>
<div id=p style="position:absolute;left:0;top:320px;width:300px;height:100px;background:#ccd"></div>
<div id=roll style="position:absolute;left:320px;top:320px;width:300px;height:100px;overflow:auto"><div style="height:2000px"></div></div>
<div id=d style="position:absolute;left:640px;top:320px;width:60px;height:60px;background:#c33"></div>
<svg style="display:none"><symbol id="icon-trash" viewBox="0 0 16 16"><path d="M3 4h10M4 4l1 10h6l1-10"/></symbol></svg>
<div style="position:absolute;left:0;top:440px;font:16px system-ui">
<button onclick="document.body.dataset.r='bin'" style="width:40px;height:40px"><svg width=16 height=16><use href="#icon-trash"/></svg></button>
<input type=range id=vol aria-label=Volume min=0 max=100 value=30 style="width:200px">
<button onclick="setTimeout(()=>{const t=document.createElement('div');t.setAttribute('role','status');t.style.cssText='position:fixed;right:10px;bottom:10px';t.textContent='Saved fine';document.body.append(t);setTimeout(()=>t.remove(),600)},300)">Keep</button>
<span id=tip onmouseenter="document.body.dataset.over=1" style="display:inline-block;padding:10px">Fee</span>
</div>
<script>
p.onpointerdown = e => p.dataset.at = e.isTrusted + ':' + navigator.userActivation.isActive + ':' + Math.round(e.clientX) + ',' + Math.round(e.clientY)
let from = null
d.onpointerdown = e => { from = [e.clientX - d.offsetLeft, e.clientY - d.offsetTop]; d.setPointerCapture(e.pointerId) }
d.onpointermove = e => { if (from && e.isTrusted) { d.style.left = e.clientX - from[0] + 'px'; d.style.top = e.clientY - from[1] + 'px' } }
d.onpointerup = () => from = null
</script>
HTML
"$screen" t start --size 1024x700 > "$tmp/log" 2>&1 &
daemon=$!; pids="$pids $daemon"
ok 'a screen starts and says it is ready' 'until_ 15 "[ -f \"$tmp/screens/t.json\" ]" && grep -q "Its own screen is ready, 1024 x 700" "$tmp/log"'
out=$("$screen" t start 2>&1); code=$?
ok 'a second screen of the same name is refused' '[ "$code" = 5 ]'
out=$(CODOPUS_SCREEN_CHAT=chat-two "$screen" t start 2>&1); code=$?
ok 'and a task of another chat given the same name is told the screen is not its own, and to start one under another name' '[ "$code" = 5 ] && echo "$out" | grep -q "a task in another chat" && echo "$out" | grep -q "screen t-2 start"'
ok 'the screen is listed' '"$screen" list | grep -q "^t	1024x700	task$"'
out=$("$screen" t browser "file://$tmp/page.html" 2>&1); code=$?
browser=$(tail -1 "$tmp/screens/t.pids")
ok 'its browser opens on it, a normal browser with no remote debugging' '[ "$code" = 0 ] && echo "$out" | grep -q "is open on the screen" && ! ps -o args= -p "$browser" | grep -Eq -- "--remote-debugging|--enable-automation"'
# a screen is its own task's alone (10 Dec, the person: "make sure that the screens are individual to the agent"): it does
# nothing a task of another chat asks, whatever the verb, and is not stopped by one
out=$(CODOPUS_SCREEN_CHAT=chat-two "$screen" t js 'document.title = "theirs"' 2>&1); code=$?
ok 'a task of another chat does nothing on it' '[ "$code" = 4 ] && echo "$out" | grep -q "a task in another chat" && [ "$("$screen" t js "document.title" 2>/dev/null)" = "screen test" ]'
out=$(CODOPUS_SCREEN_CHAT=chat-two "$screen" t stop 2>&1); code=$?
ok 'and does not stop it' '[ "$code" = 4 ] && pause 1 && "$screen" list | grep -q "^t	" && kill -0 "$browser" 2>/dev/null'
ok 'its browser has a window on the screen' 'until_ 10 "\"$screen\" t windows | grep -q \"size\""'
ok 'the person keeps their own app in front' '! "$screen" person | grep -Eq "front screen$|front-pid $browser$"'
# the page's field is at the top of the page: where the page begins on the screen is its window's place plus the browser's bars
read -r wx wy < <("$screen" t windows | sed -n 's/.* at \([0-9]*\),\([0-9]*\) size.*/\1 \2/p' | head -1)
bars=$("$screen" t js 'outerHeight - innerHeight')
x=$((wx + 200)); field=$((wy + bars + 75)); button=$((wy + bars + 225))
"$screen" t click "$x" "$field" >/dev/null
"$screen" t type 'typed by the task' >/dev/null
ok 'a click and typing reach the page' '[ "$("$screen" t js "i.value")" = "typed by the task" ]'
# a saved password is typed from the variable the secret runner gives it in, never from a word of the command, and none of it printed
"$screen" t key cmd+a >/dev/null
out=$(SCREEN_TEST_SAVED='saved pw "9$' CODOPUS_TYPE=SCREEN_TEST_SAVED "$screen" t type --kept 2>&1); code=$?
ok 'a saved password is typed into the field from the keychain'"'"'s variable, and none of it is printed' '[ "$code" = 0 ] && [ "$out" = "typed 12 characters" ] && [ "$("$screen" t js "i.value")" = "saved pw \"9\$" ]'
"$screen" t key cmd+a >/dev/null; "$screen" t type 'typed by the task' >/dev/null
"$screen" t key cmd+a >/dev/null; "$screen" t type 'again' >/dev/null; "$screen" t key tab enter >/dev/null
ok 'keys reach the page as a person'"'"'s: select all, type over, tab to the button, enter' '[ "$("$screen" t js "document.title")" = "pressed:again:true" ]'
# read as a screen reader reads it: each part by its name, how it stands and where it is; a part pressed by its name; and each
# press and typing saying what it did
out=$("$screen" t look)
ok 'look reads the page as a screen reader does: its field with what it holds and its button, each with its place' 'echo "$out" | grep -Eq "field .*holding \"again\".* at [0-9]+,[0-9]+" && echo "$out" | grep -Eq "button \"Button\".* at [0-9]+,[0-9]+"'
"$screen" t js 'document.title="screen test"' >/dev/null
out=$("$screen" t click Button)
ok 'a part is pressed by its name, and the press says which part it was' 'echo "$out" | grep -q "^button \"Button\".*: clicked at" && [ "$("$screen" t js "document.title")" = "pressed:again:true" ]'
"$screen" t click "$x" "$field" >/dev/null; out=$("$screen" t type ' more')
ok 'typing says where it went and what the field holds now' 'echo "$out" | grep -q "into field.*which now holds \"again more\""'
out=$(CODOPUS_SCREEN_BUILD=another "$screen" t info 2>&1)
ok 'a screen started by another build of the program says so, and that it is to be started anew' 'echo "$out" | grep -q "started before Codopus was updated" && ! "$screen" t info 2>&1 | grep -q "started before"'
# a real mouse's press, wheel and drag at a spot: a part that names nothing to a screen reader gets the press where it was made,
# as a person's, the part under the wheel scrolls, and what is dragged follows
"$screen" t click $((wx + 150)) $((wy + bars + 370)) >/dev/null
ok 'a click is a real press at that very spot, on a part that is no button' 'until_ 3 "[ \"\$(\"$screen\" t js p.dataset.at)\" = true:true:150,370 ]"'
"$screen" t scroll $((wx + 470)) $((wy + bars + 370)) 240 >/dev/null
ok 'the wheel scrolls what is under it' 'until_ 3 "[ \"\$(\"$screen\" t js roll.scrollTop)\" = 240 ]"'
"$screen" t drag $((wx + 670)) $((wy + bars + 350)) $((wx + 870)) $((wy + bars + 390)) >/dev/null
ok 'a drag moves what it holds' 'until_ 3 "[ \"\$(\"$screen\" t js d.offsetLeft)\" = 840 ]"'
# what the page itself knows: an icon's name, a slider set in one step, a message that came and went, the pointer resting on a part
out=$("$screen" t look)
ok 'a button that is only an icon is read with what its icon is called, and pressed by it' 'echo "$out" | grep -q "its icon called \"trash\"" && "$screen" t click trash >/dev/null && [ "$("$screen" t js "document.body.dataset.r")" = bin ]'
ok 'a slider is read with its range' 'echo "$out" | grep -Eq "slider \"Volume\", at 30 \(from 0 to 100\)"'
out=$("$screen" t set Volume 70)
ok 'a slider is set in one step, which reads it back' '[ "$("$screen" t js "vol.value")" = 70 ] && echo "$out" | grep -q "70"'
# a drawing program's parts, added here so the checks above read the page as it was: a pad that keeps where a stroke went, and a
# box of tool buttons with a title each and no role, the box taking the press
"$screen" t js "document.body.insertAdjacentHTML('beforeend', '<div id=pad style=\"position:absolute;left:560px;top:440px;width:230px;height:80px;background:#dfd\"></div><div id=tools onclick=\"document.body.dataset.tool=event.target.title\" style=\"position:absolute;left:820px;top:440px;width:60px;height:60px\"><div class=tool title=Rectangle style=\"display:inline-block;width:24px;height:24px;background:#ddd\"></div><div class=tool title=Ellipse style=\"display:inline-block;width:24px;height:24px;background:#bbb\"></div></div>'); const pad = document.getElementById('pad'); pad.onpointerdown = e => { pad.held = e.isTrusted; pad.dataset.shift = e.shiftKey }; pad.onpointerup = () => pad.held = false; pad.onpointermove = e => { if (pad.held && e.isTrusted) { const x = Math.round(e.clientX); pad.dataset.most = Math.max(+(pad.dataset.most || 0), x); pad.dataset.last = x; pad.dataset.shift = pad.dataset.shift == 'true' && e.shiftKey } }; 'added'" >/dev/null
out=$("$screen" t look --whole)
ok 'a small part with a title of its own inside a larger clickable box is read and pressed by that title' 'echo "$out" | grep -q "clickable \"Ellipse\"" && "$screen" t click Ellipse >/dev/null && until_ 3 "[ \"\$(\"$screen\" t js document.body.dataset.tool)\" = Ellipse ]"'
out=$("$screen" t drag $((wx + 570)) $((wy + bars + 450)) $((wx + 780)) $((wy + bars + 450)) $((wx + 570)) $((wy + bars + 510)) --shift --quiet)
ok 'a drag through more points is one stroke through them all, with a key held when asked' 'echo "$out" | grep -q "dragged through 3 points" && until_ 3 "[ \"\$(\"$screen\" t js \"[pad.dataset.most>=770, pad.dataset.last<=580, pad.dataset.shift].join()\")\" = true,true,true ]"'
out=$("$screen" t click Keep)
ok 'a press answers once the page has settled, with what it said for a moment' 'echo "$out" | grep -q "the page said" && echo "$out" | grep -q "Saved fine"'
"$screen" t hover Fee >/dev/null
ok 'the pointer rests on a part' '[ "$("$screen" t js "document.body.dataset.over")" = 1 ]'
ok 'the person still has their own app in front' '! "$screen" person | grep -Eq "front screen$|front-pid $browser$"'
out=$("$screen" t shot "$tmp/shot.png" 2>&1)
wide=$("$screen" t shot "$tmp/wide.png" --beside "$tmp/shot.png" 2>&1); full=$("$screen" t shot "$tmp/full.png" --beside "$tmp/shot.png" --full 2>&1)
ok 'a picture of the screen is written at its size, at most 1024 on its longer side unless --full' 'echo "$out" | grep -q "shot.png 1024x700$" && [ "$(sips -g pixelWidth "$tmp/shot.png" | tail -1 | tr -dc 0-9)" = 1024 ] && echo "$wide" | grep -q "wide.png 1024x" && [ "$(sips -g pixelWidth "$tmp/wide.png" | tail -1 | tr -dc 0-9)" = 1024 ] && echo "$full" | grep -q "full.png 2060x700"'
# the person's own keys stay theirs: an app of the screen that comes in front by itself, long after the task's last step, gets no
# key of their keyboard (F20, which no app takes for anything), and gives way to their own app
"$screen" t js 'addEventListener("keydown", e => { document.body.dataset.stray = e.code }, true); 0' >/dev/null
out=$("$screen" t person-stray 2>&1)
ok 'a key of the person'"'"'s keyboard, as an app of the screen comes in front by itself, is kept from the screen' 'echo "$out" | grep -q "in front yes, kept 1" && [ "$("$screen" t js "document.body.dataset.stray || \"none\"")" = none ]'
ok 'and that app gives way to the person'"'"'s own, however long after the task'"'"'s last step' 'until_ 3 "! \"$screen\" person | grep -Eq \"front screen$|front-pid $browser$\""'
# nor does a press of the person's at work in their own app, just as the screen's browser comes in front by itself (a popup of
# the page's): that is not them turning to it, so no copy of their own browser is brought in front for them, and their app stays
# theirs; nor is a press of theirs anywhere else during a step of the task's (10 Dec, the person, at work in another app while a
# task clicked on its screen: "it opens my Chrome and navigates to it")
out=$("$screen" t person-busy 2>&1); echo "# $out"
ok 'a press of the person'"'"'s in their own app, as the screen'"'"'s browser comes in front by itself, leaves their app in front and opens no browser of theirs' 'echo "$out" | grep -q "nothing of the person.s is" || echo "$out" | grep -q "in front: theirs; no copy of the browser came"'
out=$("$screen" t person-busy --elsewhere 2>&1); echo "# $out"
ok 'nor does a press of theirs anywhere during a step of the task'"'"'s' 'echo "$out" | grep -q "nothing of the person.s is" || echo "$out" | grep -q "in front: theirs; no copy of the browser came"'
# turned to by the person themselves, as from their Dock (its icon pressed, which brings the app forward and asks it to show a
# window): they get that app on their own desktop, in front, in a copy of their own (theirs already open, or one started for them),
# and the screen's copy keeps its windows on the screen; the Finder stays theirs and is not opened on a screen. (Calculator, an app
# a screen opens with nothing to allow, stands for any: Terminal goes the same way once the person has allowed it.)
"$screen" t app Calculator >/dev/null 2>&1
term=$(for p in $(cat "$tmp/screens/t.pids"); do ps -o comm= -p "$p" | grep -q Calculator.app && echo "$p"; done | head -1)
out=$("$screen" t person-dock Calculator 2>&1)
echo "# $out"; grep -i "asked for" "$tmp/log" | sed 's/^/# /'
theirs=$(echo "$out" | sed -n 's/.*own copy (\([0-9]*\).*/\1/p')
ok 'an app of the screen the person presses in their Dock opens on their own desktop, in front, in a copy of their own, and the screen'"'"'s copy keeps its windows' '[ -n "$term" ] && echo "$out" | grep -q "the person.s own copy .* on their display" && [ -n "$theirs" ] && [ "$theirs" != "$term" ] && ! grep -qx "$theirs" "$tmp/screens/t.pids" && echo "$out" | grep -Eq "has ([1-9][0-9]*) windows on the screen before, \1 after"'
ok 'and the person'"'"'s own app is in front again after' 'until_ 3 "! \"$screen\" person | grep -Eq \"front-pid ($term|$browser)$\""'
ok 'the Finder stays the person'"'"'s and is not opened on a screen' '"$screen" t app com.apple.finder 2>&1 | grep -q "stays the person"'
# (the screen's Calculator closed again, so what follows has the browser alone)
kill "$term" 2>/dev/null; until_ 5 '! kill -0 "$term" 2>/dev/null'
"$screen" t person-close >/dev/null
# their hands on it: the task's are refused, its windows stay on its screen, and the person's click on their window's picture and
# their typing reach the page, which gets none of their keys before that click
where() { "$screen" t windows | grep -m1 " size " | sed 's/.* at /at /'; }
"$screen" t js 'i.value=""; document.title="screen test"' >/dev/null
before=$(where)
"$screen" t click "$x" "$field" >/dev/null
"$screen" t view --control --title 'Test' >/dev/null
ok 'the person'"'"'s window shows the screen as soon as it is open, not black, as a normal window on one desktop' '"$screen" t person-sees | grep -q "shows the screen.*a normal window on one desktop"'
pause 0.7
ok 'a window opened for the person'"'"'s hands takes none of their keys: their own app stays in front until they press into it' '! "$screen" person | grep -Eq "front screen$|front-pid $browser$"'
out=$("$screen" t click 10 10 2>&1); code=$?
ok 'while the person has the screen the task is refused and told to carry on once it is handed back' '[ "$code" = 3 ] && echo "$out" | grep -q "screen t wait"'
ok 'the person'"'"'s window is open over their display, and the browser'"'"'s window stays where it was on the task'"'"'s screen' '"$screen" t info | grep -q "the person has it, the person'"'"'s window is open" && [ "$(where)" = "$before" ]'
until_ 5 '"$screen" t info | grep -q "its picture at"'
read -r pw ph < <("$screen" t info | sed -n 's/.*its picture at .* size \([0-9]*\)x\([0-9]*\)$/\1 \2/p')
px=$((x * pw / 1024)); py=$((field * ph / 700))
out=$("$screen" t person-click "$px" "$py" 2>&1)
typed=$("$screen" t person-type 'typed by the person' 2>&1)
"$screen" t back >/dev/null
ok 'the person'"'"'s click on their window and their typing reach the page' 'echo "$out" | grep -q "clicked at" && echo "$typed" | grep -q "^typed$" && until_ 5 "[ \"\$(\"$screen\" t js i.value)\" = \"typed by the person\" ]"'
"$screen" t type ' after' >/dev/null
ok 'handed back, the task'"'"'s typing goes into the page at once, with no click first' '[ "$("$screen" t js "document.hasFocus()")" = true ] && "$screen" t js i.value | grep -q " after$"'
ok 'handed back, the browser'"'"'s window has not moved and the task goes on' '[ "$(where)" = "$before" ] && "$screen" t click "$x" "$button" >/dev/null && [ "$("$screen" t js "document.title")" = "pressed:typed by the person after:true" ]'
ok 'the person'"'"'s own app is in front again' 'until_ 3 "! \"$screen\" person | grep -Eq \"front screen$|front-pid $browser$\""'
# their window closed while their hands are on the screen is no hand back
"$screen" t view --control --title 'Test' >/dev/null
"$screen" t wait >"$tmp/wait.out" 2>&1 &
waiter=$!
until_ 5 '"$screen" t info | grep -q "the person has it"'
sleep 1
"$screen" t person-close >/dev/null
wait "$waiter"; code=$?
ok 'their window closed with their hands on the screen is no hand back: what waits for one ends saying so, and the task has its screen to look at' '[ "$code" = 6 ] && grep -q "closed their window before handing the screen back" "$tmp/wait.out" && "$screen" t info | grep -q "the task has it$"'
# Hide screen: `closing` ends when their window is closed by any means, `hide` closes it, and with none open `closing` ends at once
"$screen" t view --title 'Test' >/dev/null
"$screen" t closing >"$tmp/closing.out" 2>&1 &
closer=$!
sleep 1
ok '`closing` holds while their window is open' 'kill -0 "$closer" 2>/dev/null'
"$screen" t hide >/dev/null
wait "$closer"; code=$?
ok '`hide` closes their window and ends `closing`' '[ "$code" = 0 ] && ! "$screen" t info | grep -q "person.s window is open"'
ok '`closing` with no window open ends at once' '"$screen" t closing | grep -q "no window is open"'
"$screen" t view --title 'Test' >/dev/null
"$screen" t closing >/dev/null 2>&1 &
closer=$!
sleep 1
"$screen" t person-close >/dev/null
ok 'their own close button ends `closing` too' 'wait "$closer"'
# a press that pays, on a page about it, waits for the person's confirmation on a card: aim says what it would hit, pressing
# nothing; the press itself, at its name, its X Y, with Enter on it or from a script, is held and the page is untouched; a harmless
# press on the same page goes through
mkdir -p "$tmp/pay"
cat > "$tmp/pay/send.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>ready</title>
<style>body{margin:20px;font:24px system-ui}p{margin:6px}button{font:24px system-ui;margin:12px;padding:8px 20px}</style>
<p>From</p><p>Main ••5694</p><p>To</p><p>Clipify</p><p>Amount</p><p>$100.00</p>
<button onclick="document.title='sent'">Send payment</button><button onclick="document.title='reviewed'">Review</button>
HTML
"$screen" t browser "file://$tmp/pay/send.html" >/dev/null
until_ 10 '[ "$("$screen" t js document.title 2>/dev/null)" = ready ]'
title() { pause 0.6; "$screen" t js document.title; }
out=$("$screen" t aim click Send payment 2>&1); code=$?
want_amounts='"amounts":["$100.00"]'
ok 'aim says a payment'"'"'s press waits for the person, naming its button and its sum, and presses nothing' '[ "$code" = 0 ] && [ "$(echo "$out" | wc -l | tr -d " ")" = 1 ] && echo "$out" | grep -qF "\"need\":true" && echo "$out" | grep -qF "\"button\":\"Send payment\"" && echo "$out" | grep -qF "$want_amounts" && [ "$(title)" = ready ]'
out=$("$screen" t click Send payment 2>&1); code=$?
ok 'the payment'"'"'s press by its name is held for the person'"'"'s confirmation, and the page is untouched' '[ "$code" = 7 ] && echo "$out" | grep -q "Codopus holds this press: “Send payment”" && [ "$(title)" = ready ]'
read -r sx sy < <("$screen" t look Send payment | sed -n 's/.*button "Send payment" at \([0-9]*\),\([0-9]*\).*/\1 \2/p' | head -1)
out=$("$screen" t click "$sx" "$sy" 2>&1); code=$?
ok 'the same press at its X Y is held' '[ -n "$sx" ] && [ "$code" = 7 ] && [ "$(title)" = ready ]'
"$screen" t js "document.querySelector('button').focus()" >/dev/null
out=$("$screen" t key enter 2>&1); code=$?
ok 'Enter on the payment'"'"'s button is held' '[ "$code" = 7 ] && [ "$(title)" = ready ]'
out=$("$screen" t js "document.querySelector('button').click()" 2>&1); code=$?
ok 'a script that presses it is held' '[ "$code" = 7 ] && [ "$(title)" = ready ]'
out=$("$screen" t aim click Review 2>&1)
ok 'a harmless press on the same page needs nothing, and goes through' 'echo "$out" | grep -qF "\"need\":false" && ! echo "$out" | grep -qF "\"need\":true" && "$screen" t click Review >/dev/null && [ "$(title)" = reviewed ]'
# an app or a folder not on the person's list waits for their press on a card that allows it; one on it, or a file in a folder
# on it, needs nothing
out=$("$screen" t aim app Mail 2>&1)
ok 'an app not on the person'"'"'s list waits for their press, and aim names it to allow' 'echo "$out" | grep -qF "\"need\":true" && echo "$out" | grep -qF "\"allow\":\"app\"" && echo "$out" | grep -qF "allow\\napp\\ncom.apple.mail"'
out=$("$screen" t app Mail 2>&1); code=$?
ok 'and opening it is held, the app not started' '[ "$code" = 7 ] && echo "$out" | grep -q "not on the person.s list of apps" && ! "$screen" t windows | grep -q "^Mail:"'
ok 'a page of a file outside the folders on the list is held; one in a folder on it is not' '"$screen" t aim browser file:///etc/hosts | grep -qF "\"allow\":\"file\"" && [ "$("$screen" t aim browser "file://$tmp/pay/send.html")" = "{\"need\":false}" ]'
ok 'it asks for the folder a file is in, but for a file at the top of the disk or the home folder that file alone, never the folder' '"$screen" t aim browser file:///usr/share/dict/words | grep -qF "allow\\nfolder\\n/usr/share/dict\"" && "$screen" t aim browser file:///etc/hosts | grep -qF "allow\\nfile\\n/etc/hosts\"" && "$screen" t aim app TextEdit "$HOME/.zshrc" | grep -qF "allow\\nfile\\n$HOME/.zshrc\""'
# each part has a short name that stays the same part when the page scrolls: of two buttons that read alike, the one meant is
# pressed by it after a scroll; look --json gives the parts with their short names
cat > "$tmp/pay/twins.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>twins</title><style>body{font:24px system-ui;margin:20px}</style>
<div style="height:500px"></div><p>Chen Wei <button onclick="document.title='chen'">Edit</button></p>
<p>Ana Ruiz <button onclick="document.title='ana'">Edit</button></p><div style="height:2000px"></div>
HTML
"$screen" t browser "file://$tmp/pay/twins.html" >/dev/null
until_ 10 '[ "$("$screen" t js document.title 2>/dev/null)" = twins ]'
ana=$("$screen" t look Edit | grep 'button "Edit"' | sed -n '2s/^ *\(e[0-9]*\) .*/\1/p')
"$screen" t scroll 300 --quiet >/dev/null
ok 'a part keeps its short name after the page scrolls' '[ -n "$ana" ] && [ "$("$screen" t look Edit | grep "button \"Edit\"" | sed -n "2s/^ *\(e[0-9]*\) .*/\1/p")" = "$ana" ]'
out=$("$screen" t click "$ana" 2>&1)
ok 'of two buttons that read alike, its short name presses the one meant, where it is after the scroll' 'echo "$out" | grep -q "^$ana button \"Edit\"" && [ "$(title)" = ana ]'
out=$("$screen" t look Edit --json)
ok 'look --json gives the parts with their short names, as JSON' 'echo "$out" | perl -MJSON::PP -e '"'"'my $o = decode_json(<STDIN>); my @b = grep { $_->{kind} eq "button" && $_->{id} =~ /^e\d+$/ } @{$o->{parts}}; exit !($o->{ok} && $o->{code} == 0 && @b == 2)'"'"''
out=$("$screen" t click e999999 --json); code=$?
ok 'a short name that names nothing is refused, in JSON too' '[ "$code" = 1 ] && echo "$out" | grep -qF "\"ok\":false" && echo "$out" | grep -q "no part is called e999999"'
ok 'what was done is kept in the saved log, the held press too' '"$screen" actions 40 | grep -q "click $ana .*(done)" && "$screen" actions 40 | grep -q "click Send payment.*(held for the person.s press)" && "$screen" actions 40 | grep -q "app Mail.*(held for the person.s press)"'
# a plan: many steps in one ask, at a hand's pace, its points counted from a part of the page; a step that draws nothing stops it at
# its line; a skill's own steps run by name; the colour at a point read from the screen; what changed drawn large; a checkpoint of
# the drawing put back; and each step kept while recording
cat > "$tmp/draw.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>draw test</title><style>body{margin:0}#c{position:absolute;left:40px;top:40px;border:1px solid #888}</style>
<canvas id=c width=400 height=300></canvas><input id=f style="position:absolute;left:40px;top:360px;width:200px">
<script>
const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 300); x.strokeStyle = '#c02020'; x.lineWidth = 8
let down = false
c.onpointerdown = e => { down = true; x.beginPath(); x.moveTo(e.offsetX, e.offsetY) }
c.onpointermove = e => { if (down) { x.lineTo(e.offsetX, e.offsetY); x.stroke() } }
c.onpointerup = () => { down = false }
</script>
HTML
# (the colour at a point of the drawing, read by a script, which sees the page but not the page's own names)
px() { "$screen" t js "Array.from(document.getElementById('c').getContext('2d').getImageData($1, $2, 1, 1).data).slice(0, 3).join(',')"; }
mkdir -p "$tmp/screens/skills"
printf '# draw test\nA test page.\n\ndef bar X1,Y1 X2,Y2\n# a red bar\n  stroke $1 $2\nend\n' > "$tmp/screens/skills/draw.skill"
"$screen" t browser "file://$tmp/draw.html" >/dev/null 2>&1
printf 'in css #c\nstroke 20,20 120,20 120,120\nuse draw\nbar 200,200 300,200\nset css #f hello\n' > "$tmp/one.plan"
began=$(date +%s); out=$("$screen" t do "$tmp/one.plan" 2>&1); code=$?
ok 'a plan runs its steps in one ask: a stroke inside the drawing, a skill'"'"'s own step and a field set by CSS' '[ "$code" = 0 ] && echo "$out" | grep -q "^ran 5 steps" && [ "$(px 70 20)" = "192,32,32" ] && [ "$(px 250 200)" = "192,32,32" ] && [ "$("$screen" t js "document.getElementById(\"f\").value")" = hello ] && [ $(($(date +%s) - began)) -le 15 ]'
printf 'in css #c\nstroke 20,250 60,250\nstroke 20,250 60,250\nstroke 20,280 60,280\n' > "$tmp/two.plan"
out=$("$screen" t do "$tmp/two.plan" 2>&1); code=$?
ok 'a stroke that changes nothing in the drawing stops the plan at its line, the steps after it not done' '[ "$code" = 1 ] && echo "$out" | grep -q "stopped at line 3" && echo "$out" | grep -q "changed nothing" && [ "$(px 40 250)" = "192,32,32" ] && [ "$(px 40 280)" = "255,255,255" ]'
out=$("$screen" t do "$tmp/two.plan" --from 4 2>&1)
ok 'and runs again from a line' 'echo "$out" | grep -q "^ran 1 step in" && [ "$(px 40 280)" = "192,32,32" ]'
out=$("$screen" t colour-at 70,20 --in "css #c" 2>&1)
ok 'the colour at a point is read from the screen' 'echo "$out" | grep -Eq "^70,20 #c0[12][0-9a-f]{3}"'
out=$("$screen" t shot "$tmp/changed.png" --changed 2>&1)
ok 'a picture of only what the last plan changed is drawn large' 'echo "$out" | grep -q "what changed since" && [ -s "$tmp/changed.png" ]'
printf 'in css #c\nstroke 500,500 520,520\n' > "$tmp/off.plan"
out=$("$screen" t do "$tmp/off.plan" 2>&1); code=$?
ok 'a stroke wholly outside the drawing stops before it is made' '[ "$code" = 1 ] && echo "$out" | grep -q "outside the part"'
"$screen" t checkpoint clean >/dev/null; "$screen" t stroke 20,150 380,150 --in "css #c" >/dev/null; out=$("$screen" t restore clean 2>&1)
ok 'a checkpoint puts the drawing back as it was' 'echo "$out" | grep -q "back to \"clean\"" && [ "$(px 200 150)" = "255,255,255" ]'
"$screen" t record start >/dev/null; "$screen" t stroke 20,60 80,60 --in "css #c" --quiet >/dev/null; "$screen" t record stop "$tmp/rec.plan" >/dev/null
ok 'a step taken while recording is kept as a plan'"'"'s line' 'grep -q "^stroke " "$tmp/rec.plan"'
printf 'click 900,650\nclick 900,650\nclick 900,650\n' > "$tmp/press.plan"
out=$("$screen" t do "$tmp/press.plan" 2>&1); code=$?
ok 'a press in a plan that changes nothing stops it at its line' '[ "$code" = 1 ] && echo "$out" | grep -q "stopped at line [12] " && echo "$out" | grep -q "the press missed"'
out=$(printf 'in css #c\nuse draw\nbar 20,200 60,200\n' | "$screen" t do - --save mark 2>&1)
"$screen" t js "const x = document.getElementById('c').getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 180, 400, 40)" >/dev/null
ok 'a plan that worked is kept as a step of the skill, and run again by its name' 'echo "$out" | grep -q "kept as the step .mark." && grep -q "^def mark" "$tmp/screens/skills/draw.skill" && "$screen" t replay mark --on draw >/dev/null && [ "$(px 40 200)" = "192,32,32" ]'
out=$("$screen" t film 2>&1); film=$(echo "$out" | head -1)
ok 'the screen keeps a film: a picture after each step with its line, and a page to go through them' '[ -s "$film" ] && [ "$(ls "$(dirname "$film")"/*.jpg | wc -l)" -ge 5 ] && grep -q "bar 20,200 60,200" "$(dirname "$film")/index.tsv"'
out=$("$screen" t skill draw 2>&1)
ok 'a skill is read with its notes and its own steps' 'echo "$out" | grep -q "A test page" && echo "$out" | grep -q "bar X1,Y1 X2,Y2"'
# a Mac app: its window, opened on the person's screen, comes to the task's; told it has the keys, it takes itself for the app in
# front (its menu items that need that are not greyed out, its shortcut works) while the person's own app stays in front; a
# click on its button and typing into its field land. A second app of the screen is told so too, the first staying so.
if command -v swiftc >/dev/null 2>&1; then
  app="$tmp/Probe.app"; mkdir -p "$app/Contents/MacOS"
  printf '%s' '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleExecutable</key><string>Probe</string><key>CFBundleIdentifier</key><string>dev.codopus.screen-test-probe</string><key>CFBundleName</key><string>Probe</string><key>CFBundlePackageType</key><string>APPL</string><key>SaveTo</key><string>'"$tmp/saved"'</string></dict></plist>' > "$app/Contents/Info.plist"
  mkdir -p "$tmp/saved"
  printf '%s' '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>com.apple.security.app-sandbox</key><true/><key>com.apple.security.files.user-selected.read-write</key><true/></dict></plist>' > "$tmp/probe.entitlements"
  cat > "$tmp/probe.swift" <<'SWIFT'
import AppKit
import Carbon
// (it reads keys as Blender does: which modifiers are down only from their own presses, each key by its number through the
// keyboard layout in use, and F keys by their mark: its last few, in its title)
var held = Set<String>(), keys: [String] = []
func layoutChar(_ code: UInt16) -> String {
  guard let src = TISCopyCurrentKeyboardLayoutInputSource()?.takeRetainedValue(), let raw = TISGetInputSourceProperty(src, kTISPropertyUnicodeKeyLayoutData) else { return "?" }
  let lay = UnsafeRawPointer(CFDataGetBytePtr(Unmanaged<CFData>.fromOpaque(raw).takeUnretainedValue())!).assumingMemoryBound(to: UCKeyboardLayout.self)
  var dead: UInt32 = 0, len = 0, ch = [UniChar](repeating: 0, count: 4)
  _ = UCKeyTranslate(lay, code, UInt16(kUCKeyActionDown), 0, UInt32(LMGetKbdType()), OptionBits(kUCKeyTranslateNoDeadKeysBit), &dead, 4, &len, &ch)
  return String(utf16CodeUnits: ch, count: len)
}
// (a window that draws its words and tells a screen reader nothing of them, as Blender's: a click says which word it hit)
var clicked = "none"
final class Canvas: NSView {
  var boxes: [(String, NSRect)] = []
  override func isAccessibilityElement() -> Bool { false }
  override func accessibilityChildren() -> [Any]? { [] }
  override func draw(_ r: NSRect) {
    NSColor(white: 0.18, alpha: 1).setFill(); bounds.fill(); boxes = []
    var x: CGFloat = 12
    for w in ["Object", "Duplicate Objects", "Add Cylinder"] {
      let a: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: NSColor(white: 0.9, alpha: 1)]
      (w as NSString).draw(at: NSPoint(x: x, y: 30), withAttributes: a)
      let sz = (w as NSString).size(withAttributes: a); boxes.append((w, NSRect(x: x, y: 30, width: sz.width, height: sz.height))); x += sz.width + 30
    }
  }
  override func mouseDown(with e: NSEvent) { let p = convert(e.locationInWindow, from: nil); clicked = boxes.first { $0.1.insetBy(dx: -3, dy: -3).contains(p) }?.0 ?? "nothing" }
}
// (a window it moves away is one no screen reader is told of, as one on a desktop of the person's that does not show)
final class App: NSApplication {
  var hidesAway = false
  override func sendEvent(_ e: NSEvent) {
    if e.type == .flagsChanged {
      let f = e.modifierFlags; held = []
      for (m, n) in [(NSEvent.ModifierFlags.shift, "shift"), (.command, "cmd"), (.option, "alt"), (.control, "ctrl")] where f.contains(m) { held.insert(n) }
    }
    if e.type == .keyDown {
      let isF = (e.characters?.unicodeScalars.first?.value ?? 0) >= 0xF704 && e.modifierFlags.contains(.function)
      keys = Array((keys + [held.sorted().map { $0 + "+" }.joined() + (isF ? "F\((e.characters?.unicodeScalars.first?.value ?? 0xF703) - 0xF703)" : layoutChar(e.keyCode))]).suffix(8))
    }
    super.sendEvent(e)
  }
  override func accessibilityWindows() -> [Any]? { (super.accessibilityWindows() ?? []).filter { !(hidesAway && (($0 as? NSWindow)?.title.hasPrefix("Away") ?? false)) } }
}
final class D: NSObject, NSApplicationDelegate, NSMenuItemValidation {
  var win: NSWindow!, canvas: NSWindow?, away: NSWindow?, hits = 0, presses = 0, sent = 0
  let field = NSTextField(frame: NSRect(x: 20, y: 20, width: 300, height: 24))
  func applicationDidFinishLaunching(_ n: Notification) {
    // (one that runs only once, as Logic Pro: a second copy hands itself to the first and ends, showing nothing)
    if Bundle.main.object(forInfoDictionaryKey: "RunsOnce") as? Bool == true, let first = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "").first(where: { $0 != NSRunningApplication.current }) {
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { first.activate(); NSApp.terminate(nil) }
      return
    }
    let bar = NSMenu(), a = NSMenuItem(), p = NSMenuItem(); bar.addItem(a); bar.addItem(p)
    a.submenu = NSMenu(); a.submenu!.addItem(withTitle: "Quit", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    p.submenu = NSMenu(title: "Tools"); p.submenu!.addItem(withTitle: "Needs Active", action: #selector(hit), keyEquivalent: "j").target = self
    p.submenu!.addItem(withTitle: "Save Box", action: #selector(save), keyEquivalent: "").target = self
    p.submenu!.addItem(withTitle: "Delete Immediately", action: #selector(send), keyEquivalent: "").target = self
    p.submenu!.addItem(withTitle: "Away Later", action: #selector(goAway), keyEquivalent: "").target = self
    p.submenu!.addItem(withTitle: "Canvas", action: #selector(drawn), keyEquivalent: "").target = self
    // (and a Window menu, as a document's app has, which the Mac fills with its windows and a Move to each other display)
    let wm = NSMenuItem(); wm.submenu = NSMenu(title: "Window"); bar.addItem(wm); NSApp.windowsMenu = wm.submenu
    NSApp.mainMenu = bar
    win = NSWindow(contentRect: NSRect(x: 120, y: 120, width: 520, height: 140), styleMask: [.titled], backing: .buffered, defer: false)
    let b = NSButton(title: "Press me", target: self, action: #selector(press)); b.frame = NSRect(x: 360, y: 16, width: 120, height: 32)
    let s = NSButton(title: "Send", target: self, action: #selector(send)); s.frame = NSRect(x: 360, y: 60, width: 120, height: 32)
    win.contentView!.addSubview(b); win.contentView!.addSubview(s); win.contentView!.addSubview(field); win.makeKeyAndOrderFront(nil)

    Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { _ in
      self.win.title = "active=\(NSApp.isActive ? 1 : 0) hits=\(self.hits) presses=\(self.presses) sent=\(self.sent) field=\(self.field.stringValue) keys=\(keys.joined(separator: " ")) clicked=\(clicked)"
    }
  }
  @objc func hit() { hits += 1 }
  @objc func drawn() {
    let w = NSWindow(contentRect: NSRect(x: 120, y: 420, width: 420, height: 80), styleMask: [.titled], backing: .buffered, defer: false)
    w.title = "Canvas"; w.contentView = Canvas(); w.isReleasedWhenClosed = false; w.makeKeyAndOrderFront(nil); canvas = w
  }
  @objc func press() { presses += 1 }
  @objc func send() { sent += 1 }
  // a window opened now, which 17 seconds on (long after the task's step) goes to the person's display, out of a screen reader's sight
  @objc func goAway() {
    let w = NSWindow(contentRect: NSRect(x: 160, y: 320, width: 360, height: 120), styleMask: [.titled], backing: .buffered, defer: false)
    w.title = "Away"; w.isReleasedWhenClosed = false; w.orderFront(nil); away = w
    DispatchQueue.main.asyncAfter(deadline: .now() + 17) {
      (NSApp as? App)?.hidesAway = true
      w.title = "Away moved"
      let m = NSScreen.screens[0].frame
      w.setFrameOrigin(NSPoint(x: m.minX + 80, y: m.minY + 80))
    }
  }
  @objc func save() {
    let panel = NSSavePanel(); panel.nameFieldStringValue = "untitled"
    panel.directoryURL = URL(fileURLWithPath: Bundle.main.object(forInfoDictionaryKey: "SaveTo") as? String ?? "/tmp")
    panel.beginSheetModal(for: win) { r in if r == .OK, let u = panel.url { try? "saved".write(to: u, atomically: true, encoding: .utf8) } }
  }
  func validateMenuItem(_ m: NSMenuItem) -> Bool { m.action != #selector(hit) || NSApp.isActive }
}
let a = App.shared; let d = D(); a.delegate = d; a.setActivationPolicy(.regular); a.run()
SWIFT
  if swiftc -O -o "$app/Contents/MacOS/Probe" "$tmp/probe.swift" 2>/dev/null && codesign --force --sign - --entitlements "$tmp/probe.entitlements" "$app" 2>/dev/null; then
    front=$("$screen" person | sed -n 's/^front-pid //p')
    out=$("$screen" t app "$app" 2>&1)
    ok 'a Mac app opens on the screen, its window brought there' 'echo "$out" | grep -q "Probe is open on the screen" && until_ 5 "\"$screen\" t windows | grep -q \"^Probe: active=\""'
    ok 'an app the task built itself needs no allowing, and its answer names the surer way into it' 'echo "$out" | grep -q "takes no AppleScript: choose from its menus"'
    # in a Mac app too, a press that sends and a menu item that deletes for good wait for the person's press
    out=$("$screen" t aim click Send 2>&1)
    ok 'a Mac app'"'"'s Send waits for the person, aim says so, naming the app' 'echo "$out" | grep -qF "\"need\":true" && echo "$out" | grep -qF "\"app\":true" && echo "$out" | grep -qF "\"site\":\"Probe\"" && echo "$out" | grep -qF "\"button\":\"Send\""'
    out=$("$screen" t click Send 2>&1); code=$?
    ok 'and the press is held, the app untouched' '[ "$code" = 7 ] && echo "$out" | grep -q "Codopus holds this press: “Send” in Probe" && "$screen" t windows | grep -q "sent=0 "'
    out=$("$screen" t menu Tools '>' Delete Immediately 2>&1); code=$?
    ok 'a menu item that deletes for good is held' '[ "$code" = 7 ] && "$screen" t windows | grep -q "sent=0 "'
    ok 'told it has the keys, it takes itself for the app in front: its menu item that needs that is not greyed out' 'until_ 3 "\"$screen\" t menu Tools | grep -q \"holds: Needs Active, \""'
    "$screen" t menu Tools '>' Needs Active --quiet >/dev/null; "$screen" t key cmd+j --quiet >/dev/null
    ok 'its menu item is chosen and its shortcut works' 'until_ 3 "\"$screen\" t windows | grep -q \"hits=2 \""'
    "$screen" t click Press me --quiet >/dev/null
    read -r fx fy < <("$screen" t look field | sed -n 's/.*field.* at \([0-9]*\),\([0-9]*\).*/\1 \2/p' | head -1)
    "$screen" t click "${fx:-0}" "${fy:-0}" --quiet >/dev/null; "$screen" t type "by the task" --quiet >/dev/null
    ok 'a click on its button and typing into its field land' 'until_ 3 "\"$screen\" t windows | grep -q \"presses=1 sent=0 field=by the task\""'
    # keys arrive as the keyboard sends them: each modifier pressed as a key of its own, the minus as the key that types it on
    # this Mac's layout (on a Spanish one the key a US one has the slash on), an F key with its mark (10 Dec, Blender: Shift+D
    # came as d, every minus as an apostrophe, F3 did nothing)
    "$screen" t key shift+d f3 --quiet >/dev/null; "$screen" t type '-1' --quiet >/dev/null; "$screen" t key cmd+shift+z --quiet >/dev/null
    ok 'keys reach an app as the keyboard sends them: modifiers pressed, the minus by the layout'"'"'s own key, F keys marked' 'until_ 3 "\"$screen\" t windows | grep -q \"keys=.*shift+d F3 - 1 cmd+shift+z \""'
    ok 'the person keeps their own app in front all along' '[ "$("$screen" person | sed -n "s/^front-pid //p")" = "$front" ]'
    # its Save box is drawn by another program of the Mac, as every sandboxed app's is: the name typed and the press on Save reach it
    "$screen" t menu Tools '>' Save Box --quiet >/dev/null
    until_ 5 "\"$screen\" t look Save | grep -q 'button \"Save\"'"
    "$screen" t key cmd+a --quiet >/dev/null; "$screen" t type "from the box" --quiet >/dev/null; "$screen" t click button Save --quiet >/dev/null
    ok 'a name typed into its Save box and a press on Save, both drawn by another program, save the file' 'until_ 5 "[ -f \"$tmp/saved/from the box\" ]"'
    # an app that names nothing to a screen reader is read off its picture, and pressed by the words drawn there
    "$screen" t menu Tools '>' Canvas --quiet >/dev/null; until_ 5 "\"$screen\" t windows | grep -q \"^Probe: Canvas\""
    out=$("$screen" t look Duplicate 2>&1)
    ok 'the words an app draws without telling a screen reader are read as parts of their own, each with its short name' 'echo "$out" | grep -q "e[0-9]* drawn text \"Duplicate Objects\""'
    "$screen" t click Duplicate Objects --quiet >/dev/null
    ok 'and pressed by those words' 'until_ 3 "\"$screen\" t windows | grep -q \"clicked=Duplicate Objects\""'
    # a plan step with what it must do stops the plan where it did not, saying what happened instead
    out=$(printf 'click Add Cylinder => shows Add Cylinder\nkey escape => shows Nothing called this\nkey enter\n' | "$screen" t do - 2>&1); code=$?
    ok 'a plan stops at a step that did not do what its line says, and says so' '[ "$code" != 0 ] && echo "$out" | grep -q "stopped at line 2" && echo "$out" | grep -q "did not do what the line says"'
    # a window the app opens is brought to the screen, and so is one it puts where no screen reader is told of it (as on a desktop
    # of the person that does not show) long after the last step of the task, as Logic Pro did with a song on 9 Dec
    "$screen" t menu Tools '>' Away Later --quiet >/dev/null
    ok 'a window the app opens comes to the screen' 'until_ 6 "\"$screen\" t windows | grep -q \"^Probe: Away at \""'
    ok 'one it puts out of sight elsewhere long after the last step comes back to the screen' 'until_ 30 "\"$screen\" t windows | grep -q \"^Probe: Away moved at \""'
    "$screen" t app "$app" >/dev/null 2>&1
    ok 'a second Mac app of the screen takes itself for the app in front too, and the first still does' 'until_ 5 "[ \"\$(\"$screen\" t windows | grep -c \"^Probe: active=1\")\" = 2 ]"'
    # an app that runs only once (as Logic Pro, 9 Dec): the person pressing it in their Dock gets a copy that hands itself back,
    # and is shown the screen where it is; pressed again, the screen at once, with no copy started again (the copies handing
    # themselves back again and again had flashed their display between their desktop and their full-screen app)
    once="$tmp/Once.app"; cp -R "$app" "$once"
    plutil -replace CFBundleIdentifier -string dev.codopus.screen-test-once "$once/Contents/Info.plist"
    plutil -replace CFBundleName -string Once "$once/Contents/Info.plist"; plutil -insert RunsOnce -bool true "$once/Contents/Info.plist"
    codesign --force --sign - --entitlements "$tmp/probe.entitlements" "$once" 2>/dev/null
    "$screen" t app "$once" >/dev/null 2>&1
    out=$("$screen" t person-dock Once 2>&1)
    ok 'an app that runs only once, pressed in the person Dock, is shown to them on the screen' 'echo "$out" | grep -q "the person.s window onto the screen"'
    "$screen" t person-close >/dev/null; pause 7
    out=$("$screen" t person-dock Once 2>&1)
    ok 'pressed again, it is shown on the screen at once, with no copy started again' '! echo "$out" | grep -q "own copy" && [ "$(grep -c "asked for Once of the screen" "$tmp/log")" = 1 ]'
    "$screen" t person-close >/dev/null
  else
    echo "ok - # skip: no Swift compiler for the Mac app checks"
  fi
fi
"$screen" t stop >/dev/null
ok 'stop closes its browser and removes the screen and its files' 'until_ 10 "! kill -0 $browser 2>/dev/null && ! kill -0 $daemon 2>/dev/null" && [ ! -e "$tmp/screens/t.json" ] && grep -q "The screen is removed" "$tmp/log"'

# killed outright: its browser is closed all the same, and nothing of it is left
"$screen" k start --size 800x600 > "$tmp/log2" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/screens/k.json" ]'; out=$("$screen" k browser about:blank --as second@example.com 2>&1)
ok 'a page is opened as an account in a Chrome profile kept for it, and the accounts say so' 'echo "$out" | grep -q "new Chrome profile kept for second@example.com" && ps -o args= -p "$(tail -1 "$tmp/screens/k.pids")" | grep -q -- "--profile-directory=Profile 1" && "$screen" k accounts | grep -q "kept for second@example.com, not signed in"'
browser=$(tail -1 "$tmp/screens/k.pids" 2>/dev/null); pids="$pids $browser"
kill -9 "$daemon"
ok 'a screen killed outright has its browser closed and its files cleared' '[ -n "$browser" ] && until_ 10 "! kill -0 $browser 2>/dev/null && [ ! -e \"$tmp/screens/k.json\" ] && [ ! -e \"$tmp/screens/k.pids\" ]"'
# a Mac that gives the screen's program no picture and no stream of it: a picture is still taken, and the person's window still
# opens at once with the screen in it and goes on showing it
CODOPUS_SCREEN_NOPICTURE=1 "$screen" n start --size 640x480 > "$tmp/log3" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/screens/n.json" ]'
ok 'with no picture given to its program, a picture of the screen is still written at its size' '"$screen" n shot "$tmp/n.png" | grep -q "640x480"'
began=$(date +%s)
"$screen" n view --title 'Test' >/dev/null
ok 'and the person'"'"'s window opens within seconds with the screen in it, not black' '[ $(($(date +%s) - began)) -le 3 ] && "$screen" n person-sees | grep -q "shows the screen, 640x480"'
pause 1.5
ok 'and goes on showing it' '"$screen" n person-sees | grep -q "shows the screen"'
# the person's Stop all screens: every screen stops at once, and its task is told the person stopped it
out=$(CODOPUS_SCREEN_CHAT=chat-two "$screen" stop-all)
ok 'stop-all stops every screen at once, whichever chat the person presses it in, and the task is told the person stopped it' 'echo "$out" | grep -q "stopped 1 task screen: n" && until_ 10 "[ ! -e \"$tmp/screens/n.json\" ]" && grep -q "The person stopped every task.s screen" "$tmp/log3" && "$screen" actions 3 | grep -q "stop person"'

# What a developer would look up in the browser's tools, told in words with each step; a browser nobody uses is hidden, then
# closed, and is back with its page and session at the next step; a page read a second time is told by what changed; and two
# screens at once leave each other their pictures (8 Dec: six idle screens kept a whole processor busy between them)
cat > "$tmp/dev.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>dev test</title>
<style>body{margin:0;font:16px system-ui}#card{position:absolute;left:40px;top:60px;width:300px;padding:20px;background:#dde}p{margin:2px 40px}</style>
<div id=card>Payout to Germany</div>
<button style="position:absolute;left:40px;top:150px" onclick="nope.countries.length">Load</button>
<img src="missing-flag.png" alt=flag style="position:absolute;left:200px;top:150px">
<div style="position:absolute;top:200px"><p>Germany<p>France<p>Spain<p>Italy<p>Poland<p>Sweden<p>Norway<p>Finland<p>Austria<p>Ireland</div>
<script>
console.error('Payout countries failed to load')
let n = 0; setInterval(() => { card.style.left = (40 + (n++ % 2 ? 6 : 0)) + 'px' }, 50)
</script>
HTML
CODOPUS_SCREEN_UNUSED=2 CODOPUS_SCREEN_REST=3 CODOPUS_SCREEN_SLEEP=8 "$screen" d start --size 900x600 > "$tmp/log4" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/screens/d.json" ]'
served() { sed -n 's/.*"pid" *: *\([0-9]*\).*/\1/p' "$tmp/screens/$1.json"; }
ok 'a screen is served by a copy of the program of its own' 'ps -o comm= -p "$(served d)" | grep -q "/screens/own/"'
out=$("$screen" d browser "file://$tmp/dev.html" 2>&1)
ok 'opening a page says what its console said, what did not load and that something on it keeps moving' 'echo "$out" | grep -q "Payout countries failed to load" && echo "$out" | grep -q "did not load .*missing-flag.png" && echo "$out" | grep -q "keeps moving"'
out=$("$screen" d click Load 2>&1)
ok 'a press that throws says the error with its answer, and nothing of what was said before' 'echo "$out" | grep -q "Uncaught .*nope" && ! echo "$out" | grep -q "Payout countries"'
out=$("$screen" d log --all 2>&1)
ok 'log gives the console and what did not load whole' 'echo "$out" | grep -q "! \"Payout countries failed to load\"" && echo "$out" | grep -q "Uncaught .*nope" && echo "$out" | grep -q "missing-flag.png"'
ok 'and nothing a second time, as all of it was read' '! "$screen" d log 2>&1 | grep -q "Payout countries"'
out=$("$screen" d watch 1 --strip "$tmp/strip.png" 2>&1)
ok 'watch says where the screen shakes, how often and by how much, and writes one picture of it' 'echo "$out" | grep -q "back and forth between two pictures" && echo "$out" | grep -q "#card .*shakes left and right by 6 px" && [ -s "$tmp/strip.png" ]'
"$screen" d look >/dev/null 2>&1; out=$("$screen" d look 2>&1)
ok 'a page read whole a second time is told by what changed, in a line' 'echo "$out" | sed -n 2p | grep -q "the same .* parts as at your last look" && [ "$(echo "$out" | wc -l)" -le 3 ]'
ok 'and look --whole reads all of it again' '"$screen" d look --whole | grep -q "Poland"'
"$screen" d js 'sessionStorage.setItem("k","kept")' >/dev/null 2>&1
browser=$(tail -1 "$tmp/screens/d.pids")
ok 'left unused, the card is told so and its moving page is hidden' 'until_ 15 "grep -q \"Its browser rests while nothing uses the screen\" \"$tmp/log4\"" && "$screen" d info | grep -q "drawing nothing"'
ok 'and then its browser is closed' 'until_ 25 "! kill -0 $browser 2>/dev/null" && until_ 5 "\"$screen\" d info | grep -q \"browser: closed\""'
out=$("$screen" d js 'sessionStorage.getItem("k")+"|"+document.title' 2>&1)
ok 'the next step opens it again with its page and its session, and says so' 'echo "$out" | grep -q "kept|dev test" && echo "$out" | grep -q "open again with the same pages" && grep -q "The task is at work on the screen" "$tmp/log4"'
# a picture taken again says in words what is other than in the one before (the card stops shaking for it)
"$screen" d js 'for (let i = 1; i < 1000; i++) clearInterval(i); card.style.left = "40px"; 1' >/dev/null 2>&1; pause 0.5
"$screen" d shot "$tmp/s1.png" >/dev/null 2>&1; out=$("$screen" d shot "$tmp/s2.png" 2>&1)
ok 'a second picture of a screen that did not change says so, in words' 'echo "$out" | grep -q "the same as in your last picture"'
"$screen" d js 'card.textContent = "Reply from Stripe"; 1' >/dev/null 2>&1; pause 0.5
out=$("$screen" d shot "$tmp/s3.png" 2>&1)
ok 'and one of a screen that changed says where, and what reads there now' 'echo "$out" | grep -q "other than in your last picture" && echo "$out" | grep -q "Reply from Stripe"'
# a window of an app of another task's screen, on this one for the moment before its own screen takes it back, is none of this
# screen's: it is not listed here and a press at its place lands on nothing (the browser stands for such an app, written as
# another screen's in that screen's list of what it has open)
cp "$tmp/screens/d.pids" "$tmp/screens/other.pids"; pause 1.2
out=$("$screen" d windows 2>&1); hit=$("$screen" d click 300 300 2>&1)
rm -f "$tmp/screens/other.pids"; pause 1.2
ok 'a window of another task'"'"'s app is not listed on a screen, and a press there does not land on it' '! echo "$out" | grep -q "dev test" && ! echo "$hit" | grep -q "clicked at" && "$screen" d windows | grep -q "dev test"'
"$screen" e start --size 640x480 > "$tmp/log5" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/screens/e.json" ]'
began=$(date +%s)
for i in 1 2 3; do "$screen" d shot "$tmp/d$i.png" >/dev/null 2>&1 & p1=$!; "$screen" e shot "$tmp/e$i.png" >/dev/null 2>&1 & p2=$!; wait $p1 $p2; done
ok 'two screens at once leave each other their pictures: six taken side by side within seconds' '[ $(($(date +%s) - began)) -le 6 ] && [ -s "$tmp/d3.png" ] && [ -s "$tmp/e3.png" ]'
spent() { ps -o cputime= -p "$(served d)" -p "$(served e)" | awk -F: '{ s += $(NF-1) * 60 + $NF } END { printf "%d", s * 100 }'; }
was=$(spent); pause 5
ok 'and neither keeps the processor busy while nothing is asked of it, which the card is told' '[ $(($(spent) - was)) -le 50 ] && grep -q "Nothing is using the screen" "$tmp/log4"'
"$screen" d stop >/dev/null; "$screen" e stop >/dev/null
ok 'a stopped screen leaves no copy of the program behind' 'until_ 5 "[ -z \"\$(ls \"$tmp/screens/own\" 2>/dev/null)\" ]"'
# no more screens at once than the Mac is given: one past them waits, says so, and opens once one of them ends
CODOPUS_SCREENS_MOST=1 "$screen" w1 start --size 640x480 > "$tmp/log6" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/screens/w1.json" ]'
CODOPUS_SCREENS_MOST=1 "$screen" w2 start --size 640x480 > "$tmp/log7" 2>&1 &
daemon=$!; pids="$pids $daemon"
ok 'a screen past the most there may be at once waits its turn, and says so' 'until_ 5 "grep -q \"Waiting for a screen: 1 task screens are open\" \"$tmp/log7\"" && [ ! -f "$tmp/screens/w2.json" ]'
out=$(CODOPUS_SCREENS_MOST=1 CODOPUS_SCREEN_CHAT=chat-two "$screen" w1 start 2>&1); code=$?
ok 'a start under a name that has a screen is answered at once, with whose it is, and waits for no place' '[ "$code" = 5 ] && echo "$out" | grep -q "a task in another chat"'
known=$(plutil -extract serial raw "$tmp/screens/w1.json")
"$screen" w1 stop >/dev/null
ok 'and opens as soon as one of them ends' 'until_ 15 "[ -f \"$tmp/screens/w2.json\" ]"'
ok 'as the display the Mac knows from the one before it, never a new one' '[ "$(plutil -extract serial raw "$tmp/screens/w2.json")" = "$known" ]'
"$screen" w2 stop >/dev/null
# (the Mac keeps every display it has seen for good, and its colour service reads that list through each time it is asked)
CODOPUS_SCREEN_LOCKS="$tmp/other-locks" CODOPUS_SCREENS_DIR="$tmp/other-screens" "$screen" other start --size 640x480 > "$tmp/log8" 2>&1 &
daemon=$!; pids="$pids $daemon"
until_ 15 '[ -f "$tmp/other-screens/other.json" ]'
ok 'and a screen under another name, in another folder, with other locks is that display too' '[ "$(plutil -extract serial raw "$tmp/other-screens/other.json")" = "$known" ]'
CODOPUS_SCREENS_DIR="$tmp/other-screens" "$screen" other stop >/dev/null
[ "$failed" = 0 ] && echo "all passed"
exit $failed

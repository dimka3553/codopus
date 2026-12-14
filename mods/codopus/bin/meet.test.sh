#!/bin/bash
# Tests bin/meet against a stand-in for OpenAI: the key reaches only OpenAI and never the page, a file or the log; the room
# answers only its own token, address and page; what the voice hands Claude reaches the task with what was said, and Claude's
# words go back to the voice; what is said, decided and noted to build is kept in the meeting's folder; the board's commands
# reach the page and its pages are kept, with no name escaping the meeting's pictures/ or board/; and the call ends on
# `meet end`; the person in Codopus's tile is served its manifest and the stills and clips it names, from its own folder alone;
# Claude's live browser opens only web addresses, acts on a real page as a person would, reaches the page only as frames under
# the call's token, says what its hand is doing, and closes with the screen or the call; a deck of slides is shown a slide at a
# time, refused with what to do when it holds too much, and a press on one of its ways to go reaches the task; the live face
# the last versions installed in the memory folder is removed as a call opens, and a face folder of any other kind stays. The
# voice, the drawing, the order things come on screen and the person's playing are tried in a real window.
#   bash mods/codopus/bin/meet.test.sh
set -u
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/codopus-meet-test.XXXXXX") || exit 1
pids=()
trap 'for p in ${pids[@]+"${pids[@]}"}; do kill $p 2>/dev/null; done; wait 2>/dev/null; rm -rf "$tmp"' EXIT
fails=0
ok() { printf 'ok   %s\n' "$1"; }
no() { printf 'FAIL %s\n' "$1"; fails=$((fails + 1)); }
check() { if eval "$2"; then ok "$1"; else no "$1"; fi; }
within() { local n=0; while ! eval "$1"; do sleep 0.2; n=$((n + 1)); [ "$n" -ge $(($2 * 5)) ] && return 1; done; return 0; }
py=()
for one in python3 python; do command -v "$one" >/dev/null 2>&1 && "$one" -c 'import sys; sys.exit(sys.version_info[0] != 3)' >/dev/null 2>&1 && { py=("$one"); break; }; done
[ ${#py[@]} = 0 ] && command -v py >/dev/null 2>&1 && py -3 -c 'import sys' >/dev/null 2>&1 && py=(py -3)
[ ${#py[@]} = 0 ] && { echo "meet: no Python 3 here, so nothing is tested"; exit 1; }
# Windows (Git's bash): a path the test writes into a file the room reads is in Windows' own form, as Codopus writes it there
# (Git's bash writes /tmp/..., which Windows' Python can't open), and the room prints paths in Windows' form; processes are
# found with PowerShell, as Windows has no pgrep or pkill (a pattern is a regex for both, so a folder's / is [/\\] in it)
case $(uname -s) in MINGW* | MSYS* | CYGWIN*) windows=1 ;; *) windows= ;; esac
inside() { if [ -n "$windows" ]; then cygpath -m "$1"; else printf '%s\n' "$1"; fi; }
shown() { if [ -n "$windows" ]; then cygpath -w "$1"; else printf '%s\n' "$1"; fi; }
skip() { printf 'skip: %s\n' "$1"; }
if command -v pgrep >/dev/null 2>&1; then
  running() { pgrep -f -- "$1" >/dev/null; }
else
  procs() { powershell.exe -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process | Where-Object { \$_.ProcessId -ne \$PID -and \$_.CommandLine -match '$1' } | ForEach-Object { \$_.ProcessId }" | tr -d '\r'; }
  running() { [ -n "$(procs "$1")" ]; }
fi

KEY=sk-test-$RANDOM$RANDOM-not-a-real-key
export MEET_HOME=$tmp/home MEET_WINDOW=none
mkdir -p "$MEET_HOME"
printf '{"name": "Sam", "meetVoice": "gpt-live-1.1 vesper"}\n' > "$MEET_HOME/config.json"
# A stand-in for the person's set: what its manifest names, a file it doesn't, a name of the wrong kind, and two ways out of its folder
export MEET_PERSON=$tmp/person
mkdir -p "$MEET_PERSON"
printf 'RIFF-still' > "$MEET_PERSON/talk-rest.webp"; printf 'webm-clip' > "$MEET_PERSON/move.webm"; printf 'mp4-clip' > "$MEET_PERSON/listen.mp4"
printf 'unnamed' > "$MEET_PERSON/other.webp"; printf 'text' > "$MEET_PERSON/notes.txt"; printf 'outside' > "$tmp/outside.webp"
# (a real link on Windows only where it may make one: Git's bash otherwise copies the file)
MSYS=winsymlinks:nativestrict ln -s "$tmp/outside.webp" "$MEET_PERSON/link.webp" 2>/dev/null || ln -s "$tmp/outside.webp" "$MEET_PERSON/link.webp"
printf '{"width": 768, "height": 960, "talk": {"shapes": {"rest": "talk-rest.webp"}, "moves": {"rest>ai": "move.webm"}}, "states": {"listening": ["listen.mp4", "../outside.webp", "link.webp", "notes.txt", ".hidden.webp"]}}' > "$MEET_PERSON/manifest.json"
printf 'hidden' > "$MEET_PERSON/.hidden.webp"
# The live face the last versions installed (its own Python, her recorded speech), which the call removes as it opens
mkdir -p "$MEET_HOME/face/venv/bin" "$MEET_HOME/face/set"
printf '{"model": "recorded", "python": "venv/bin/python", "script": "run.py", "set": "set"}' > "$MEET_HOME/face/manifest.json"
printf 'python' > "$MEET_HOME/face/venv/bin/python"; printf 'mp4' > "$MEET_HOME/face/set/mouth.mp4"; printf 'run' > "$MEET_HOME/face/run.py"

# The stand-in for OpenAI: keeps what it was sent, answers with a short-lived secret
"${py[@]}" -I -u - "$tmp" <<'PY' > "$tmp/openai.log" 2>&1 & pids+=($!)
import http.server, json, sys
out = sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        with open(out + '/openai-got.json', 'w') as f:
            json.dump({'path': self.path, 'auth': self.headers.get('Authorization'), 'body': json.loads(body)}, f)
        b = json.dumps({'session': {'id': 'live_123'}, 'transport': {'type': 'webrtc', 'sdp': 'v=0 answer-from-openai'}}).encode()
        self.send_response(201); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
s = http.server.HTTPServer(('127.0.0.1', 0), H)
print('port', s.server_address[1], flush=True)
s.serve_forever()
PY
within 'grep -q "^port" "$tmp/openai.log"' 10 || { echo "FAIL the stand-in for OpenAI did not start"; exit 1; }
export MEET_OPENAI=http://127.0.0.1:$(awk '/^port/ {print $2}' "$tmp/openai.log")

use=$("$here/meet" 2>&1); check "with nothing named it says how it is used" '[ $? = 2 ] && case $use in "A meeting with Codopus:"*) true ;; *) false ;; esac'

# No key kept: it says to ask with the key box and opens nothing; a kept key comes through bin/secret
printf '#!/bin/bash\n[ "$1" = --list ] && exit 0\nexit 9\n' > "$tmp/secret-none"
printf '#!/bin/bash\n[ "$1" = --list ] && { echo OPENAI_API_KEY; exit 0; }\nOPENAI_API_KEY=%s exec /bin/sh -c "$3"\n' "$KEY" > "$tmp/secret-kept"
chmod +x "$tmp/secret-none" "$tmp/secret-kept"
said=$(MEET_SECRET=$tmp/secret-none OPENAI_API_KEY= "$here/meet" open nothing 2>&1); got=$?
check "with no key kept it opens nothing and says to ask for it with the key box, and where to get it" '[ $got = 3 ] && case $said in *"key box: key OPENAI_API_KEY, from https://platform.openai.com/api-keys"*) true ;; *) false ;; esac && [ ! -d "$MEET_HOME/meetings" ]'

# What Meet leaves for the room to read itself: what the meeting is about, its plan, a topic, and Codopus's other plans
mkdir -p "$tmp/browser-tmp"
room=$MEET_HOME/meetings/$(date +%Y-%m-%d)-plan-review
mkdir -p "$room" "$MEET_HOME/plans" "$MEET_HOME/streams"
printf '{"id": "shop", "title": "Seed shop", "topic": "Shop work", "phases": [{"name": "Phase 1", "about": "People can pay."}], "items": [{"id": "1", "text": "Fit the checkout", "group": "Phase 1", "state": "delivered", "detail": "Card and wallet payments."}, {"id": "2", "text": "Send the receipts", "group": "Phase 1"}]}' > "$MEET_HOME/plans/shop.json"
printf '{"id": "garden", "title": "Garden beds", "items": [{"id": "1", "text": "Pick the soil"}]}' > "$MEET_HOME/plans/garden.json"
printf '{"kind": "todo", "about": "shop/2", "title": "Send the receipts", "plan": "%s", "context": "Which receipts\\nneed a VAT line"}' "$(inside "$MEET_HOME/plans/shop.json")" > "$room/about.json"
printf '# Shop work\nReceipts go by email, decided 1 Dec.\n' > "$MEET_HOME/streams/shop-work.md"
printf '# Topics\n- Shop work | /repo |  | building | The seed shop\n' > "$MEET_HOME/index.md"
MEET_SECRET=$tmp/secret-kept OPENAI_API_KEY= TMPDIR=$tmp/browser-tmp "$here/meet" open "Plan review!" > "$tmp/log" 2>&1 & pids+=($!)
check "it opens a meeting's folder under meetings, dated and named" 'within "[ -f \"$room/room.json\" ]" 10'
[ -f "$room/room.json" ] || { echo "meet open printed:"; sed 's/^/  /' "$tmp/log"; }
# (the room writes room.json before context.md: wait for context.md's last part before reading it)
within 'grep -q "^- Shop work" "$room/context.md" 2>/dev/null' 10 || true
check "the room gathers by itself what the meeting is about, what the person wrote as they pressed Meet, its topic and the rest of Codopus" 'grep -q "in their own words as they pressed Meet: \"Which receipts need a VAT line\"" "$room/context.md" && grep -q "^>> \[to do\] Send the receipts" "$room/context.md" && grep -q "\[delivered\] Fit the checkout" "$room/context.md" && grep -q "Receipts go by email" "$room/context.md" && grep -q "Garden beds" "$room/context.md" && grep -q "^- Shop work" "$room/context.md"'
check "as the call opens, the old live face is removed, and the log says so in plain words" 'within "! [ -e \"$MEET_HOME/face\" ]" 10 && within "grep -qxF \"meet: the old live face was removed from $(shown "$MEET_HOME/face") to free disk space: the room now draws her mouth itself\" \"$tmp/log\"" 5'
check "it says where the meeting is kept and counts what is said" 'within "grep -q \"^progress: 0 lines of talk\" \"$tmp/log\"" 15 && grep -qF "folder: $(shown "$room")" "$tmp/log"'
port=$("${py[@]}" -c 'import json,sys; print(json.load(open(sys.argv[1]))["port"])' "$room/room.json")
token=$("${py[@]}" -c 'import json,sys; print(json.load(open(sys.argv[1]))["token"])' "$room/room.json")
base=http://127.0.0.1:$port/$token
# a token one letter off
[ "${token: -1}" = x ] && near=${token%?}y || near=${token%?}x
check "the call's address is the same port each time where it is free, so the microphone is allowed once" '[ "$port" -ge 47831 ] && [ "$port" -le 47839 ]'
if [ -n "$windows" ]; then
  skip "only you can read the call's token: NTFS keeps no mode, the profile's own rights keep it yours"
else
  check "only you can read the call's token" '[ "$(ls -l "$room/room.json" | cut -c1-10)" = "-rw-------" ]'
fi
check "its token is long and random" '[ ${#token} -ge 30 ]'

# Only this call's page, by this address
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
check "it serves the room's page, which may reach nothing but the room" 'curl -s -D - -o /dev/null "$base/" | grep -qi "^Content-Security-Policy: default-src .self.; connect-src .self.;"'
check "it serves the page's script, style and art" '[ "$(code "$base/room.js")" = 200 ] && [ "$(code "$base/room.css")" = 200 ] && [ "$(code "$base/art/happy.svg")" = 200 ]'
# The 3D Codopus in its tile: the page loads both scripts, served as scripts under the token and nowhere else
script() { curl -s -D - -o /dev/null "$base/$1" | grep -qi "^Content-Type: text/javascript" && grep -q "<script src=\"$1\"></script>" "$here/../meet/room.html"; }
check "it serves the 3D Codopus's scripts as scripts, and the page loads them" 'script octo3d.js && script tile.js'
check "it serves the person's scripts as scripts, and the page loads the computer's before the room's, and her mouth, then her, after the 3D Codopus's" 'script mouth.js && script person.js && script desk.js && [ "$(grep -o "src=\"[a-z0-9]*\.js\"" "$here/../meet/room.html" | tr "\n" " ")" = "src=\"desk.js\" src=\"room.js\" src=\"octo3d.js\" src=\"mouth.js\" src=\"person.js\" src=\"tile.js\" " ]'
check "it serves her mouth's hearing (an audio worklet person.js loads, not a page script) as a script" 'curl -s -D - -o /dev/null "$base/mouth-hear.js" | grep -qi "^Content-Type: text/javascript" && grep -q "addModule(.mouth-hear.js.)" "$here/../meet/person.js"'
talk=$here/../../../src/person/talk
if command -v node >/dev/null 2>&1; then
  check "her mouth hears a second of her own sound as it was taught, rests in silence, and keeps its answers on a clock" 'node "$talk/check.mjs" "$here/../meet/mouth.js" "$here/../meet/person/manifest.json" "$talk/check.json"'
else
  skip "her mouth hears a second of her own sound as it was taught: no node here"
fi
check "the person's own set holds every file its manifest names and nothing else, a shape for each sound the hearing knows, and stays a few megabytes" '"${py[@]}" -c "
import json, os, sys
d = sys.argv[1]
m = json.load(open(os.path.join(d, \"manifest.json\"), encoding=\"utf-8\"))
names = set()
def walk(v):
    if isinstance(v, str): names.add(v)
    elif isinstance(v, dict): [walk(x) for x in v.values()]
    elif isinstance(v, list): [walk(x) for x in v]
walk({k: v for k, v in m.items() if k != \"talk\"}); t = m[\"talk\"]; walk([t[\"loop\"], t[\"shapes\"], t[\"mask\"]])
there = set(os.listdir(d)) - {\"manifest.json\"}
size = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))
ok = names == there and len(t[\"names\"]) == len(t[\"verts\"]) == t[\"hear\"][\"layers\"][-1][\"rows\"] and 12 <= len(t[\"names\"]) <= 18 and len(t[\"place\"]) == len(t[\"gain\"]) > 0 and size < 5 << 20
sys.exit(not ok)" "$here/../meet/person"'
kind() { [ "$(curl -s -D - -o "$tmp/got" "$base/person/$1" | tr -d '\r' | awk -F': ' 'tolower($1) == "content-type" {print $2}')" = "$2" ] && cmp -s "$tmp/got" "$MEET_PERSON/$1"; }
check "it serves the person's manifest, and each still and clip it names as what it is" 'kind manifest.json application/json && kind talk-rest.webp image/webp && kind move.webm video/webm && kind listen.mp4 video/mp4'
for q in "/person/manifest.json" "/wrong$token/person/talk-rest.webp" "/$token/person/" "/$token/person/other.webp" "/$token/person/notes.txt" "/$token/person/link.webp" "/$token/person/.hidden.webp" "/$token/person/..%2Foutside.webp" "/$token/person/%2E%2E%2Foutside.webp" "/$token/person/../outside.webp" "/$token/person/../meet.py" "/$token/person/../room.json" "/$token/person/talk-rest.webp/" "/$token/person/%2Fetc%2Fhosts"; do
  if [ "${q##*/}" = link.webp ] && [ ! -L "$MEET_PERSON/link.webp" ]; then
    skip "the person's set answers $q with nothing: Windows made no link here, only a copy"; continue
  fi
  check "the person's set answers $q with nothing" '[ "$(code --path-as-is "http://127.0.0.1:$port$q")" = 404 ]'
done
for q in "/" "/$token" "/wrong$token/" "/$near/" "/$token/art/../meet.py" "/$token/meet.py" "/$token/pictures/../room.json" "/$token/octo3d.js/" "/$token/art/tile.js" "/octo3d.js" "/wrong$token/tile.js"; do
  check "it answers $q with nothing" '[ "$(code "http://127.0.0.1:$port$q")" = 404 ]'
done
check "it answers another Host with nothing" '[ "$(code -H "Host: evil.example" "$base/state")" = 404 ]'
check "it takes nothing posted from another page" '[ "$(code -X POST -H "Origin: https://evil.example" -d "{}" "$base/end")" = 404 ]'

said=$("$here/meet" show "$room" "$here/../art/banner-light.png" 2>&1); got=$?
check "with no window open, meet show says so and how to open it, and copies nothing" '[ $got != 0 ] && case $said in *"window isn"*"meet join"*) true ;; *) false ;; esac && [ -z "$(ls "$room/pictures")" ]'

# The session: the page's connection offer goes to OpenAI with the key, from the room; the page gets only OpenAI's answer
s=$(curl -s -X POST -H "Origin: http://127.0.0.1:$port" -d '{"sdp": "v=0 offer-from-the-page"}' "$base/session")
check "the page gets only OpenAI's answer to its connection" 'case $s in *'"'"'"sdp": "v=0 answer-from-openai"'"'"'*) true ;; *) false ;; esac && ! printf %s "$s" | grep -qF -- "$KEY"'
check "the key goes to OpenAI with the page's offer, to start the session" '"${py[@]}" -c "import json,sys; g=json.load(open(sys.argv[1])); sys.exit(not (g[\"auth\"] == \"Bearer \" + sys.argv[2] and g[\"path\"] == \"/v1/live/sessions\" and g[\"body\"][\"transport\"] == {\"type\": \"webrtc\", \"sdp\": \"v=0 offer-from-the-page\"}))" "$tmp/openai-got.json" "$KEY"'
check "the model and voice are the one setting, the voice speaks as Codopus, knows the meeting from the start, and greets first without asking what it is about" '"${py[@]}" -c "import json,sys; s=json.load(open(sys.argv[1]))[\"body\"][\"session\"]; i=s[\"instructions\"]; o=s[\"input\"][0][\"content\"][0][\"text\"]; sys.exit(not (s[\"model\"] == \"gpt-live-1.1\" and s[\"audio\"][\"output\"][\"voice\"] == \"vesper\" and s[\"delegation\"] == {\"type\": \"client\"} and \"Sam\" in i and \"Never mention Claude\" in i and \"never say it again while you wait\" in i and \"Claude is your\" not in i and \"Send the receipts\" in i and \"Garden beds\" in i and \"Greet Sam now\" in o and \"Do not ask what the meeting should cover\" in o))" "$tmp/openai-got.json"'
check "no connection offer, no session" '[ "$(code -X POST -H "Origin: http://127.0.0.1:$port" -d "{}" "$base/session")" = 400 ]'

# What is said, in the order it was said, and what is decided
p() { curl -s -X POST -H "Origin: http://127.0.0.1:$port" -d "$2" "$base/$1"; }
p line '{"seq": 1, "who": "codopus", "text": "Hi Sam, shall we look at the plan?"}' >/dev/null
p line '{"seq": 2, "who": "you", "text": "Yes, but first the colours."}' >/dev/null
p line '{"seq": 0, "who": "you", "text": "Hello?"}' >/dev/null
p line '{"seq": 1, "who": "codopus", "text": "Hi Sam, shall we look at the plan?", "cut": true}' >/dev/null
check "the transcript holds both sides in the order they spoke, and marks speech cut off" '[ "$(grep "^\*\*" "$room/transcript.md")" = "$(printf "**You:** Hello?\n**Codopus:** Hi Sam, shall we look at the plan? (cut off)\n**You:** Yes, but first the colours.")" ]'
# The window: open while the page listens, closed once it stops
curl -sN "$base/events" > "$tmp/events" & ev=$!
sleep 0.5
check "while its window is open, room.json says so, for the panel" 'within "grep -q \"\\\"window\\\": \\\"open\\\"\" \"$room/room.json\"" 5 && { [ -n "$windows" ] || [ "$(ls -l "$room/room.json" | cut -c1-10)" = "-rw-------" ]; }'
check "Claude records a decision" '"$here/meet" decide "$room" "Colours" "Keep the green" "keep the green one" | grep -q "decided: Keep the green (1 so far)"'
check "a decision is kept with your words and shows in the room at once" 'grep -q "keep the green one" "$room/decisions.json" && within "grep -q \"\\\"type\\\": \\\"decisions\\\"\" \"$tmp/events\"" 5'
check "something to build is noted, kept and shown" '"$here/meet" todo "A Meet button on each plan" | grep -q "noted to build (1 so far)" && grep -q "A Meet button on each plan" "$room/todos.json"'

# The voice hands Claude something: the task's watch ends with what was said last, and Claude's answer goes back to the voice
"$here/meet" next "$room" > "$tmp/next" 2>&1 & nx=$!
p delegate '{"id": "item_abc123"}' >/dev/null
check "the task's watch ends with what the voice handed over and what was said last" 'within "! kill -0 $nx 2>/dev/null" 30 && grep -q "^question item_abc123:" "$tmp/next" && grep -q "^You: Yes, but first the colours." "$tmp/next"'
check "with one meeting open the task need not name it" '"$here/meet" say --to item_abc123 "The trials come first." | grep -q "passed on to the voice, for item_abc123"'
p line '{"seq": 3, "who": "you", "text": "Fine, trials first."}' >/dev/null
check "an answer to nothing handed over is refused" '! "$here/meet" say "$room" --to item_nothing "No." 2>/dev/null'
check "Claude can let the voice know something without it being said" '"$here/meet" say --quiet "Recorded." | grep -q "given to the voice to know"'
"$here/meet" say "$room" "The build passed." > /dev/null
within 'grep -q "The build passed" "$tmp/events"' 10; kill $ev 2>/dev/null; wait $ev 2>/dev/null
check "once its window is closed, room.json says so, and the panel offers Join again" 'within "grep -q \"\\\"window\\\": \\\"closed\\\"\" \"$room/room.json\"" 10'
check "Claude's words for the voice reach the room, as an answer, as news, or to know quietly" 'grep -q "\"text\": \"The trials come first.\", \"to\": \"item_abc123\", \"quiet\": false" "$tmp/events" && grep -q "\"text\": \"The build passed.\", \"to\": null, \"quiet\": false" "$tmp/events" && grep -q "\"text\": \"Recorded.\", \"to\": null, \"quiet\": true" "$tmp/events"'
check "the room's talk holds both sides in order, with what the voice was given woven in after the line it followed, for a window opened again" 'curl -s "$base/state" | "${py[@]}" -c "import json,sys; t=json.load(sys.stdin)[\"talk\"]; sys.exit(not ([x.get(\"note\") or x[\"who\"] + \": \" + x[\"text\"] for x in t] == [\"you: Hello?\", \"codopus: Hi Sam, shall we look at the plan?\", \"you: Yes, but first the colours.\", \"The trials come first.\", \"you: Fine, trials first.\", \"Recorded.\", \"The build passed.\"]))"'

# A picture you show is kept in the meeting's folder
printf '\x89PNG\r\n\x1a\nfake' > "$tmp/shot.png"
pic=$(curl -s -X POST -H "Origin: http://127.0.0.1:$port" -H 'Content-Type: image/png' -H 'X-Name: my%20shot.png' --data-binary @"$tmp/shot.png" "$base/picture")
name=$(printf '%s' "$pic" | "${py[@]}" -c 'import json,sys; print(json.load(sys.stdin)["name"])')
check "a picture you show is kept in the folder's pictures and served back" '[ -f "$room/pictures/$name" ] && [ "$(code "$base/pictures/$name")" = 200 ]'
check "a picture you show is handed to Claude to look at" '"$here/meet" next "$room" > "$tmp/next3" 2>&1 & n3=$!; p shown "{\"name\": \"$name\"}" >/dev/null; within "! kill -0 $n3 2>/dev/null" 30 && grep -q "^picture picture-$name: the person put .*plan-review.pictures.$name on the board" "$tmp/next3"'
check "only a picture is taken" '[ "$(code -X POST -H "Content-Type: text/html" --data "<b>x</b>" "$base/picture")" = 400 ]'

# What Claude is doing: its card as the panel shows it (from the chat's file of its work, found by the meeting's folder), each step
# it names, and its screen showing a picture of the meeting's, or one copied in
curl -sN "$base/events" > "$tmp/events2" & ev2=$!
sleep 0.5
mkdir -p "$MEET_HOME/live"
# The task's own work, as its chat reads, from the record Claude Code keeps of it and of its helper (beside the memory's folder,
# under projects/), the long rows of each call to the model left out, and a row still being written read only once it is whole
work=$tmp/projects/-work-seed-shop/c1/subagents
mkdir -p "$work"
cat > "$work/agent-m1.jsonl" <<'ROWS'
{"type": "user", "timestamp": "2026-12-05T10:00:00.000Z", "message": {"role": "user", "content": "Meeting: plan\nAbout: shop/2<system-reminder>for the model alone</system-reminder>"}}
{"type":"api-request","params":{"messages":[{"role":"user","content":"Not part of the chat"}]}}
{"type": "assistant", "timestamp": "2026-12-05T10:00:05.000Z", "message": {"role": "assistant", "content": [{"type": "thinking", "thinking": "The receipts code comes first."}, {"type": "thinking", "thinking": "", "signature": "x"}, {"type": "text", "text": "Reading the plan."}, {"type": "tool_use", "id": "t1", "name": "Bash", "input": {"command": "grep -rn receipt src", "description": "Search the receipts code"}}]}}
{"type": "user", "timestamp": "2026-12-05T10:00:06.000Z", "message": {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t1", "content": "src/mail.py: send_receipt"}]}}
{"type": "assistant", "timestamp": "2026-12-05T10:00:20.000Z", "message": {"role": "assistant", "content": [{"type": "tool_use", "id": "t2", "name": "Bash", "input": {"command": "M=/x/bin/meet; \"$M\" decide \"/f\" \"Receipts\" \"By email\" \"yes\"; \"$M\" say --to item_1 --quiet \"Receipts go by email.\"", "description": "Record the decision"}}]}}
ROWS
cat > "$work/agent-h1.jsonl" <<'ROWS'
{"type": "user", "timestamp": "2026-12-05T10:00:07.000Z", "message": {"role": "user", "content": "Read the mailer and say how it sends"}}
{"type": "assistant", "timestamp": "2026-12-05T10:00:10.000Z", "message": {"role": "assistant", "content": [{"type": "tool_use", "id": "t3", "name": "Read", "input": {"file_path": "/work/seed-shop/src/mail.py"}}]}}
ROWS
printf '%s' '{"type": "assistant", "timestamp": "2026-12-05T10:00:30.000Z", "message": {"role": "assistant", "content": [{"type": "text", "text": "Found where receipts are' >> "$work/agent-m1.jsonl"
printf '{"chat": "c1", "folder": "/work/seed-shop", "cards": [{"id": "a1", "title": "Other work", "status": "working", "items": []}, {"id": "m1", "title": "Meeting: Plan review", "status": "working", "meet": {"folder": "%s", "about": "shop/2"}, "items": [{"text": "Read the receipts code", "state": "done"}, {"text": "Run the tests", "state": "doing"}], "entries": [{"kind": "note", "text": "Halfway through the tests"}], "bg": [{"id": "j1", "what": "Test the receipts"}], "seenJobs": {"j1": {"latest": "progress: 3/6 tests", "done": 3, "total": 6}}}], "helpers": [{"id": "h1", "parentId": "m1", "title": "Read the mailer", "status": "working", "items": []}]}' "$(inside "$room")" > "$MEET_HOME/live/c1.json"
check "a step Claude names shows in the room, with the steps before it, and is kept" '"$here/meet" doing "Reading the plan" | grep -q "shown in the room: Reading the plan" && "$here/meet" doing "$room" "Running the tests" >/dev/null && grep -q "Running the tests" "$room/work.md"'
within 'grep -q "\"type\": \"card\"" "$tmp/events2" && grep -q "Running the tests" "$tmp/events2"' 10
check "the room knows the meeting's own card: its to-dos, note, commands and helpers, and no other task's" 'within "curl -s \"$base/state\" | grep -q \"Meeting: Plan review\"" 6 && curl -s "$base/state" | "${py[@]}" -c "import json,sys; c=json.load(sys.stdin)[\"card\"]; sys.exit(not (c[\"items\"][1] == {\"text\": \"Run the tests\", \"state\": \"doing\"} and c[\"note\"] == \"Halfway through the tests\" and c[\"jobs\"][0][\"what\"] == \"Test the receipts\" and c[\"jobs\"][0][\"total\"] == 6 and [h[\"title\"] for h in c[\"helpers\"]] == [\"Read the mailer\"]))" && grep -q "\"type\": \"card\"" "$tmp/events2"'
check "the room shows the task's own work as its chat reads: what it was asked, its thinking, words and commands with what they gave back, what it gave the voice to say, and its helper's steps under its name, in order" 'within "curl -s \"$base/state\" | grep -q \"Read mail.py\"" 10 && curl -s "$base/state" | "${py[@]}" -c "import json,sys; w=json.load(sys.stdin)[\"stream\"]; got=[(s[\"kind\"], s[\"text\"], s.get(\"by\", \"\")) for s in w]; sys.exit(not (got == [(\"told\", \"Meeting: plan\\nAbout: shop/2\", \"\"), (\"thought\", \"The receipts code comes first.\", \"\"), (\"said\", \"Reading the plan.\", \"\"), (\"step\", \"Search the receipts code\", \"\"), (\"step\", \"Read mail.py\", \"Read the mailer\"), (\"step\", \"Record the decision\", \"\"), (\"answer\", \"Receipts go by email.\", \"\")] and w[3][\"out\"] == \"src/mail.py: send_receipt\" and \"running\" not in w[3] and w[3][\"detail\"] == \"grep -rn receipt src\" and w[5][\"running\"] and [s[\"n\"] for s in w] == sorted(s[\"n\"] for s in w)))"'
printf '%s\n%s\n' ' sent."}]}}' '{"type": "user", "timestamp": "2026-12-05T10:00:31.000Z", "message": {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t2", "content": "recorded"}]}}' >> "$work/agent-m1.jsonl"
check "each new step reaches the room as it happens, and a step that changes is sent again as itself" 'within "grep -q \"Found where receipts are sent.\" \"$tmp/events2\"" 10 && grep "\"type\": \"stream\"" "$tmp/events2" | tail -1 | "${py[@]}" -c "import json,sys; e=json.loads(sys.stdin.read()[6:]); got=[(s[\"kind\"], s[\"text\"], s.get(\"running\", False)) for s in e[\"steps\"]]; sys.exit(not (got == [(\"step\", \"Record the decision\", False), (\"said\", \"Found where receipts are sent.\", False)]))"'
check "the room hears each step" 'grep -q "\"type\": \"doing\"" "$tmp/events2" && grep -q "\"text\": \"Reading the plan\"" "$tmp/events2"'
kill $ev2 2>/dev/null; wait $ev2 2>/dev/null

# Claude's live browser: only under the call's token, only from the room's own page, and only for web addresses
for q in "/browser/live" "/wrong$token/browser/live" "/$near/browser/live" "/$token/browser/live/../../room.json"; do
  check "the browser's frames answer $q with nothing" '[ "$(code --path-as-is "http://127.0.0.1:$port$q")" = 404 ]'
done
check "with no browser open there are no frames" '[ "$(code "$base/browser/live")" = 404 ]'
# what the room is asked to browse, posted as its own page does: browse URL ADDRESS [curl options]
browse() { curl -s -o /dev/null -w '%{http_code}' -X POST "${@:3}" -d "$(printf '{"act": "browse", "url": "%s"}' "$1")" "$2"; }
check "the browser takes nothing posted without the token or from another page" '[ "$(browse https://example.com "http://127.0.0.1:$port/browser/do")" = 404 ] && [ "$(browse https://example.com "$base/browser/do" -H "Origin: https://evil.example")" = 404 ] && [ "$(code -X POST -d "{\"id\": 1}" "http://127.0.0.1:$port/wrong$token/browser/go")" = 404 ]'
for u in "file:///etc/hosts" "javascript:alert(1)" "data:text/html,hi" "chrome://version" "ftp://example.com/x" "http://" "https://exa mple.com" "about:blank"; do
  check "meet browse refuses $u" 'case $("$here/meet" browse "$u" 2>&1) in "meet: "*) ! ls "$tmp/browser-tmp" | grep -q codopus-meet-browser ;; *) false ;; esac'
  check "the room refuses to browse $u" '[ "$(browse "$u" "$base/browser/do" -H "Origin: http://127.0.0.1:$port")" = 400 ]'
done
check "the browser doesn't open the meeting room itself" '[ "$(browse "http://127.0.0.1:$port/$token/" "$base/browser/do")" = 400 ] && [ "$(browse "http://localhost:$port/$token/state" "$base/browser/do")" = 400 ]'
check "the room asks nothing of the page for an act it can't do" '[ "$(code -X POST -d "{\"act\": \"delete\"}" "$base/browser/do")" = 400 ] && [ "$(code -X POST -d "{\"id\": 999}" "$base/browser/go")" = 404 ]'

# The board: its own built files under the token only, what Claude does on it reaching the page and the page's word coming
# back, and the pages the page sends kept in the meeting's folder, with no name escaping pictures/ or board/
check "it serves the board's script, style and fonts" '[ "$(code "$base/board/board.js")" = 200 ] && [ "$(code "$base/board/board.css")" = 200 ] && [ "$(code "$base/board/$(cd "$here/../meet/board" && ls fonts/Excalifont/*.woff2 | head -1)")" = 200 ]'
for q in "/board/board.js" "/$token/board/../meet.py" "/$token/board/../board.py" "/$token/board/nothing.js" "/$token/board/" "/$token/pages/../room.json" "/$token/pages/page-0.png" "/$token/pages/page-1.png/../../room.json" "/x$token/pages/state"; do
  check "the board answers $q with nothing" '[ "$(code --path-as-is "http://127.0.0.1:$port$q")" = 404 ]'
done
# A stand-in for the page: takes the board's events and says what it did, or that a diagram is broken; for the browser, asks
# the room to act in its turn and says what came of it; keeps what the browser showed it; and goes at the end
"${py[@]}" -I -u - "$base/" "$port" "$tmp/board-events" <<'PY' > "$tmp/page.log" 2>&1 & pids+=($!)
import json, sys, urllib.error, urllib.request
base, port, out = sys.argv[1], sys.argv[2], sys.argv[3]
def did(e, ok, text):
    urllib.request.urlopen(urllib.request.Request(base + 'pages/did', data=json.dumps({'id': e['id'], 'ok': ok, 'text': text}).encode(), method='POST', headers={'Origin': 'http://127.0.0.1:' + port}))
with urllib.request.urlopen(base + 'events') as r:
    print('listening', flush=True)
    for raw in r:
        line = raw.decode().strip()
        if not line.startswith('data: '):
            continue
        e = json.loads(line[6:])
        if e['type'] == 'end':
            urllib.request.urlopen(urllib.request.Request(base + 'gone', data=b'{}', method='POST', headers={'Origin': 'http://127.0.0.1:' + port}))
            break
        if e['type'] == 'browser':
            with open(out + '-browser', 'a') as f:
                f.write(json.dumps(e) + '\n')
        if e['type'] != 'board':
            continue
        with open(out, 'a') as f:
            f.write(json.dumps(e) + '\n')
        if e['do'] == 'browser':
            req = urllib.request.Request(base + 'browser/go', data=json.dumps({'id': e['id'], 'w': 1100, 'h': 760}).encode(), method='POST', headers={'Origin': 'http://127.0.0.1:' + port})
            try:
                with urllib.request.urlopen(req, timeout=120) as g:
                    did(e, True, json.load(g)['text'])
            except urllib.error.HTTPError as g:
                did(e, False, json.load(g)['error'])
        elif e['do'] == 'screen':
            did(e, True, 'back to the talk' if e.get('off') else 'showing ' + e.get('title', ''))
        elif e['do'] == 'slides':
            did(e, True, 'shown')
        elif e['do'] == 'draw' and 'broken' in (e.get('mermaid') or ''):
            did(e, False, 'Mermaid could not read the diagram: line 2')
        else:
            did(e, True, {'show': 'put %s on page 1 of the board' % e.get('name'), 'draw': 'drew 3 shapes and 2 arrows on page 1 of the board', 'point': 'pointed at "%s" on page 1 of the board' % e.get('words'), 'page': 'started page %s of the board' % e.get('page')}[e['do']])
PY
within 'grep -q listening "$tmp/page.log"' 10
# Claude's screen: a picture, shown in its turn, and the way back to the talk
check "Claude's screen shows a picture from anywhere, copied into the meeting" '"$here/meet" screen "$tmp/shot.png" --title "The new card" | grep -q "shows The new card" && ls "$room/pictures" | grep -q "shot.png$"'
check "a screen of nothing is refused" '! "$here/meet" screen "$room" nothing-at-all.png 2>/dev/null && ! "$here/meet" screen "../room.json" 2>/dev/null'
check "Claude goes back to the talk" '"$here/meet" screen --off | grep -q "back to the talk"'
check "the screen and the way back take their turn in the room" 'grep -q "\"do\": \"screen\", \"url\": \"pictures/.*shot.png\", \"title\": \"The new card\"" "$tmp/board-events" && grep -q "\"do\": \"screen\", \"off\": true" "$tmp/board-events"'

# Slides: a deck Claude presents on its screen a slide at a time, each said in words for the task and the voice; a deck that
# holds too much or names what the meeting does not have is refused with what to do; and a press on Choose this reaches the task
check "with no deck open, meet slide says to open one first" 'case $("$here/meet" slide next 2>&1) in "meet: no slides are open: open a deck with meet slides"*) true ;; *) false ;; esac'
cat > "$tmp/deck.json" <<JSON
{"title": "How receipts go out", "slides": [
  {"title": "Where receipts stand", "points": ["The checkout is delivered", "Receipts are next"], "picture": "$(inside "$tmp/shot.png")", "say": "Here is where receipts stand."},
  {"title": "Two ways to send them", "options": [{"name": "A: by email", "facts": {"Cost": "Nothing"}, "for": ["Decided on 1 Dec"], "recommend": true}, {"name": "B: by post", "against": ["Slow"]}], "ask": "Email, or post?"},
  {"title": "What I recommend", "recommend": "Send them by email", "why": ["It was decided on 1 Dec"]}]}
JSON
said=$("$here/meet" slides "$tmp/deck.json" 2>&1)
check "meet slides opens the deck at its first slide in its turn, copies its picture in, keeps the deck and says what is on screen" 'case $said in "slide 1 of 3 is on your screen: \"Where receipts stand\" · Points: The checkout is delivered; Receipts are next · A picture · the voice is saying its words · the next is \"Two ways to send them\"") true ;; *) false ;; esac && grep -q "\"do\": \"slides\"" "$tmp/board-events" && grep -q "\"at\": 0, \"opened\": true" "$tmp/board-events" && grep -q "\"name\": \"[0-9]*-shot.png\"" "$room/slides/deck-1.json"'
[ "${said#slide 1}" = "$said" ] && echo "  meet slides said: $said"
check "a window opened now is shown the slide" 'curl -s "$base/state" | "${py[@]}" -c "import json,sys; s=json.load(sys.stdin)[\"screen\"]; sys.exit(not (s[\"at\"] == 0 and s[\"slides\"][\"title\"] == \"How receipts go out\"))"'
said=$("$here/meet" slide next 2>&1)
check "meet slide next turns to the next slide and says its ways to go, the one recommended and what it asks" 'case $said in "slide 2 of 3 is on your screen: \"Two ways to send them\" · Option \"A: by email\" (the one you recommend): Cost: Nothing; for it: Decided on 1 Dec · Option \"B: by post\": against it: Slow · It asks: Email, or post? · the next is \"What I recommend\"") true ;; *) false ;; esac'
[ "${said#slide 2}" = "$said" ] && echo "  meet slide next said: $said"
check "the slides turn back, to a numbered slide, and no further than the last" '"$here/meet" slide back | grep -q "^slide 1 of 3" && "$here/meet" slide "$room" 3 | grep -q "^slide 3 of 3 .*that is the last slide" && case $("$here/meet" slide next 2>&1) in "meet: slide 3 was the last."*) true ;; *) false ;; esac && ! "$here/meet" slide 9 2>/dev/null'
while IFS='|' read -r bad why; do
  check "a deck is refused with what to do: $why" 'case $(printf "%s" "$bad" | "$here/meet" slides - 2>&1) in "meet: "*"$why"*) true ;; *) false ;; esac'
done <<'DECKS'
[{"title": "x", "points": ["1", "2", "3", "4", "5", "6", "7"]}]|a slide holds at most 6
[{"title": "x", "kind": "big"}]|which a slide does not have
[{"title": "x", "picture": "nothing-here.png"}]|names a picture the meeting does not have
[{"title": "x", "picture": "../room.json"}]|names a picture the meeting does not have
[{"text": "no title"}]|slide 1 needs a title
[{"title": "x", "options": [{"name": "only one"}]}]|two to four ways to go
[{"title": "x", "options": [{"name": "a", "recommend": true}, {"name": "b", "recommend": true}]}]|recommend one
{"slides": []}|at least one slide
not a deck|the deck is not JSON
DECKS
check "a refused deck leaves the slides as they were" 'curl -s "$base/state" | grep -q "\"at\": 2}" && [ "$(ls "$room/slides")" = deck-1.json ]'
"$here/meet" next "$room" > "$tmp/next4" 2>&1 & n4=$!
chose=$(p slides/chose '{"slide": 1, "option": 0}')
check "a press on Choose this reaches the task as the person's choice, with what the screen shows, and its answer goes back" 'within "! kill -0 $n4 2>/dev/null" 30 && grep -q "^choice choice-1: the person pressed \"A: by email\" on your slide \"Two ways to send them\"" "$tmp/next4" && grep -q "^Your screen in the room now: slide 3 of 3, \"What I recommend\"" "$tmp/next4" && case $chose in *"\"id\": \"choice-1\""*) true ;; *) false ;; esac && "$here/meet" say --to choice-1 --quiet "Recorded." | grep -q "for choice-1"'
none='{"slide": 2, "option": 0}' far='{"slide": 9, "option": 0}'
check "a press on a way to go the slide does not have is refused" '[ "$(code -X POST -d "$none" "$base/slides/chose")" = 404 ] && [ "$(code -X POST -d "$far" "$base/slides/chose")" = 404 ] && [ "$(code -X POST -d "{\"at\": 9}" "$base/slides/turn")" = 404 ]'
check "the slides you turn yourself are where the room's next turn starts" '[ "$(code -X POST -d "{\"at\": 0}" "$base/slides/turn")" = 200 ] && "$here/meet" slide next | grep -q "^slide 2 of 3"'
"$here/meet" screen --off > /dev/null
check "with no page open, meet click says to open one first" 'case $("$here/meet" click text=Next 2>&1) in *"no page is open in the browser: open one with meet browse"*) true ;; *) false ;; esac'

# Claude's live browser on a real page, where a headless browser is here
if [ -n "$windows" ]; then
  skip "the live browser runs only on macOS and Linux, so it is not tried"
  check "on Windows meet browse says the live browser runs only on macOS and Linux" 'case $("$here/meet" browse https://example.com/ 2>&1) in "meet: the live browser runs only on macOS and Linux"*) true ;; *) false ;; esac'
elif "$here/picture" --which >/dev/null 2>&1; then
  mkdir -p "$tmp/site"
  printf '<!doctype html><title>Test shop</title><h1>Welcome to the test shop</h1><p><a href="search.html">Next page</a></p><div style="height:3000px"></div><h2>Far down</h2><p>The end of the shop</p>' > "$tmp/site/index.html"
  printf '<!doctype html><title>Search</title><h1>Search the shop</h1><form onsubmit="document.title = %s + q.value; return false"><input id="q" placeholder="Search words" oninput="document.title = %s + this.value"></form>' "'sent: '" "'typed: '" > "$tmp/site/search.html"
  "${py[@]}" -I -u -m http.server 0 --bind 127.0.0.1 --directory "$tmp/site" > "$tmp/site.log" 2>&1 & pids+=($!)
  within 'grep -q "port [0-9]" "$tmp/site.log"' 10
  site=http://127.0.0.1:$(sed -n 's/.*port \([0-9]*\).*/\1/p' "$tmp/site.log" | head -1)
  said=$("$here/meet" browse "$site/index.html" 2>&1)
  check "meet browse opens the page in the room's browser, takes its turn, and says what is on screen" 'case $said in "opened $site/index.html · on \"Test shop\" $site/index.html · in view: Welcome to the test shop") true ;; *) false ;; esac && grep -q "\"do\": \"browser\", \"act\": \"browse\", \"title\": \"$site/index.html\"" "$tmp/board-events"'
  [ "${said#opened}" = "$said" ] && echo "  meet browse said: $said"
  check "the browser's profile is a folder of its own while it is open" 'ls "$tmp/browser-tmp" | grep -q "^codopus-meet-browser-"'
  curl -s --max-time 3 -D "$tmp/live.head" -o "$tmp/live.body" "$base/browser/live"
  check "the page gets the browser's frames live, as pictures, under the call's token" 'grep -qi "^Content-Type: multipart/x-mixed-replace; boundary=frame" "$tmp/live.head" && "${py[@]}" -c "import sys; b = open(sys.argv[1], \"rb\").read(); sys.exit(not (b.startswith(b\"--frame\\r\\nContent-Type: image/jpeg\") and b\"\\xff\\xd8\\xff\" in b))" "$tmp/live.body"'
  said=$("$here/meet" scroll down 2>&1)
  check "meet scroll down scrolls a screen, as a wheel does, and says how far down it is" 'case $said in "scrolled down · on \"Test shop\" "*"% down the page"*) true ;; *) false ;; esac'
  said=$("$here/meet" scroll "$room" "text=Far down" 2>&1)
  check "meet scroll to words brings them into view" 'case $said in "scrolled to \"Far down\" · "*"in view: Far down"*) true ;; *) false ;; esac'
  said=$("$here/meet" click "text=Next page" 2>&1)
  echo "  meet click said: $said"
  check "meet click glides the pointer to the link, clicks it, and says the page it opened" 'case $said in "clicked \"Next page\" · now on \"Search\" $site/search.html"*) true ;; *) false ;; esac'
  check "the room sees the pointer glide and click" 'grep -q "\"pointer\": \[[0-9]*, [0-9]*\], \"ms\": [1-9]" "$tmp/board-events-browser" && grep -q "\"click\": \[" "$tmp/board-events-browser"'
  check "the room hears what the hand is doing, and that it is done" 'grep -q "\"doing\": \"Clicking .*Next page" "$tmp/board-events-browser" && grep -q "\"doing\": \"Scrolling down\"" "$tmp/board-events-browser" && grep -q "\"doing\": \"\"" "$tmp/board-events-browser"'
  said=$("$here/meet" type "#q" blue shoes --enter 2>&1)
  echo "  meet type said: $said"
  check "meet type types into the field and presses Enter" 'case $said in "typed \"blue shoes\" into \"Search words\", then pressed Enter · on \"sent: blue shoes\""*) true ;; *) false ;; esac'
  check "the room is given the letters to show as they are typed" 'grep -q "\"typing\": \"blue shoes\", \"each\": [0-9]" "$tmp/board-events-browser" && grep -q "\"doing\": \"Pressing Enter\"" "$tmp/board-events-browser"'
  check "meet click of nothing on the page says so" 'case $("$here/meet" click "text=No such words" 2>&1) in *"nothing on the page says \"No such words\""*) true ;; *) false ;; esac'
  check "meet screen --off closes the browser, and nothing of it is left" '"$here/meet" screen --off | grep -q "back to the talk" && within "! ls \"$tmp/browser-tmp\" | grep -q codopus-meet-browser" 10 && ! running "$tmp/browser-tmp" && [ "$(code "$base/browser/live")" = 404 ]'
  check "after it closed, meet click says to open a page first" 'case $("$here/meet" click "text=Next page" 2>&1) in *"no page is open"*) true ;; *) false ;; esac'
  "$here/meet" browse "$site/index.html" > /dev/null 2>&1
else
  echo "skip: no headless browser here, so the live browser is not tried"
fi
said=$("$here/meet" show "$room" "$here/../art/banner-light.png" 2>&1)
shown=$(ls "$room/pictures" | grep -- '-banner-light\.png$' | head -1)
check "meet show copies a picture from anywhere into pictures/ and puts it on the board" '[ -n "$shown" ] && cmp -s "$room/pictures/$shown" "$here/../art/banner-light.png" && [ "$said" = "put $shown on page 1 of the board" ] && grep -q "\"do\": \"show\", \"name\": \"$shown\"" "$tmp/board-events"'
check "meet show takes a name already in pictures/" '[ "$("$here/meet" show "$shown")" = "put $shown on page 1 of the board" ]'
had=$(ls "$room/pictures" | wc -l | tr -d " ")
check "meet show takes nothing that isn't a picture, and copies nothing" '! "$here/meet" show "$room/room.json" 2>/dev/null && ! "$here/meet" show "$room/transcript.md" 2>/dev/null && ! "$here/meet" show /etc/hosts 2>/dev/null && [ "$(ls "$room/pictures" | wc -l | tr -d " ")" = "$had" ]'
check "meet show of a missing picture says so" 'case $("$here/meet" show nothing-here.png 2>&1) in *"no picture nothing-here.png"*) true ;; *) false ;; esac'
for n in "../room.json" "../../$shown" "../pictures/$shown" ".hidden.png" "a/b.png" ""; do
  check "the board shows no picture named \"$n\"" '[ "$(code -X POST -d "{\"name\": \"$n\"}" "$base/pages/show")" = 404 ]'
done
said=$(printf 'flowchart LR\n  A --> B\n' | "$here/meet" draw --mermaid -)
check "meet draw --mermaid sends the diagram to the board and says what was drawn" '[ "$said" = "drew 3 shapes and 2 arrows on page 1 of the board" ] && grep -qF "flowchart LR\\n  A --> B" "$tmp/board-events"'
said=$(printf 'flowchart\n broken\n' | "$here/meet" draw "$room" --mermaid - 2>&1); got=$?
check "a diagram the board can't read fails with its reason" '[ $got != 0 ] && [ "$said" = "meet: Mermaid could not read the diagram: line 2" ]'
printf '[{"type": "rectangle", "x": 0, "y": 0, "width": 90, "height": 40}]' > "$tmp/els.json"
check "meet draw --elements sends Excalidraw elements" '"$here/meet" draw --elements "$tmp/els.json" >/dev/null && grep -qF "\"elements\": [{\"type\": \"rectangle\"" "$tmp/board-events"'
check "elements that aren't JSON fail plainly, before reaching the board" 'case $(printf "[{" | "$here/meet" draw --elements - 2>&1) in "meet: the elements are not JSON"*) true ;; *) false ;; esac'
check "meet point passes its words to the board" '[ "$("$here/meet" point "$room" the login box)" = "pointed at \"the login box\" on page 1 of the board" ]'
check "the board numbers its pages from one" 'curl -s "$base/pages/state" | grep -q "\"pages\": 1,"'
# A page the page sends is kept as a picture and a scene; nothing else is
pngdata=$("${py[@]}" -c 'import base64,sys; print("data:image/png;base64," + base64.b64encode(open(sys.argv[1], "rb").read()).decode())' "$here/../art/banner-dark.png")
printf '{"page": 1, "png": "%s", "scene": {"type": "excalidraw", "elements": [{"type": "text", "text": "hello"}]}}' "$pngdata" > "$tmp/save.json"
check "a page of the board is kept as board/page-1.png and board/page-1.excalidraw" '[ "$(code -X POST -H "Origin: http://127.0.0.1:$port" --data-binary @"$tmp/save.json" "$base/pages/save")" = 200 ] && cmp -s "$room/board/page-1.png" "$here/../art/banner-dark.png" && grep -q hello "$room/board/page-1.excalidraw" && [ "$(code "$base/pages/page-1.excalidraw")" = 200 ]'
printf '{"page": 1, "png": "data:image/png;base64,PGI+eDwvYj4=", "scene": {"elements": []}}' > "$tmp/save-html.json"
printf '{"page": 7, "png": "%s", "scene": {"elements": []}}' "$pngdata" > "$tmp/save-7.json"
printf '{"page": "../x", "png": "%s", "scene": {"elements": []}}' "$pngdata" > "$tmp/save-x.json"
for f in html 7 x; do
  check "a page is kept only as a picture, and only for a page the board has ($f)" '[ "$(code -X POST --data-binary @"$tmp/save-$f.json" "$base/pages/save")" = 400 ]'
done
check "nothing else is written in board/" '[ "$(ls "$room/board")" = "$(printf "page-1.excalidraw\npage-1.png")" ]'
said=$("$here/meet" page)
check "meet page starts page 2 and says where page 1 is kept" '[ "$said" = "started page 2 of the board · page 1 is kept as $(shown "$room/board/page-1.png") and page-1.excalidraw" ] && curl -s "$base/pages/state" | grep -q "\"pages\": 2,"'
check "the board's newest picture is what Claude is handed" '[ "$(cd "$here/../meet" && "${py[@]}" -I -c "import sys; sys.path.insert(0, \".\"); import board; R = type(\"R\", (), {\"folder\": sys.argv[1]}); print(board.latest(R))" "$(shown "$room")")" = "$(shown "$room/board/page-1.png")" ]'

# The end: the room, its token and the task's watch all end, and nothing kept holds the key
"$here/meet" next "$room" > "$tmp/next2" 2>&1 & nx=$!
sleep 0.3
check "meet end ends the call" '"$here/meet" end "$room" | grep -q "ending" && within "! [ -f \"$room/room.json\" ]" 15 && within "grep -q \"the call ended\" \"$tmp/log\"" 5'
check "the call's end closes the browser" '! running "$tmp/browser-tmp" && ! ls "$tmp/browser-tmp" | grep -q codopus-meet-browser'
check "the task's watch ends with the call" 'within "! kill -0 $nx 2>/dev/null" 10 && grep -q "the call has ended" "$tmp/next2"'
check "the room no longer answers" '[ "$(code "$base/state")" = 000 ]'
check "nothing in the meeting's folder or the log holds the key" '! grep -rqF "$KEY" "$room" "$tmp/log" "$MEET_HOME"'
check "meet next with no meeting open says so" '! "$here/meet" next 2>/dev/null'

# Talk mode: a small window over the person's own chat, which answers the voice: the window's size and place, the chat's work and
# tasks in it, the person's own words with each hand-over, one JSON line from `meet next --json`, the gist of a long answer, the
# same command joining a call that is on, and a closed window ending the call within about 20 s
talkdir=$tmp/talk-c9 chatlog=$tmp/chat/c9.jsonl
mkdir -p "$tmp/chat" "$MEET_HOME/live"
cat > "$chatlog" <<'ROWS'
{"type": "user", "timestamp": "2026-12-06T10:00:00.000Z", "message": {"role": "user", "content": "What is left on my plan?"}}
{"type": "user", "isMeta": true, "timestamp": "2026-12-06T10:00:01.000Z", "message": {"role": "user", "content": "Caveat: for the model alone"}}
{"type": "assistant", "timestamp": "2026-12-06T10:00:05.000Z", "message": {"role": "assistant", "content": [{"type": "tool_use", "id": "c1", "name": "Agent", "input": {"description": "Fit the receipts", "prompt": "Fit them"}}, {"type": "tool_use", "id": "c2", "name": "Read", "input": {"file_path": "/work/plan.json"}}]}}
ROWS
printf '{"chat": "c9", "cards": [{"id": "t1", "title": "Fit the receipts", "status": "working", "items": [{"text": "Read the code", "state": "done"}, {"text": "Send them", "state": "doing"}]}, {"id": "t2", "title": "Pick a colour", "status": "working", "ask": {"text": "Green or blue?"}}, {"id": "t3", "title": "Old work", "status": "delivered"}]}' > "$MEET_HOME/live/c9.json"
printf '#!/bin/sh\nprintf "%%s\\n" "$*" >> "%s"\n' "$tmp/chrome-args" > "$tmp/chrome"; chmod +x "$tmp/chrome"
if [ -n "$windows" ]; then talkwin=(MEET_WINDOW=none); else talkwin=(MEET_WINDOW= MEET_CHROME=$tmp/chrome MEET_SCREEN=0,33,1728,1023); fi
env "${talkwin[@]}" MEET_SECRET=$tmp/secret-kept OPENAI_API_KEY= "$here/meet" open "$talkdir" --talk --chat c9 --follow "$(inside "$chatlog")" > "$tmp/talk.log" 2>&1 & pids+=($!)
check "talk mode opens, and room.json says it is a talk" 'within "grep -q \"\\\"talk\\\": true\" \"$talkdir/room.json\" 2>/dev/null" 10'
[ -f "$talkdir/room.json" ] || { echo "meet open --talk printed:"; sed 's/^/  /' "$tmp/talk.log"; }
tport=$("${py[@]}" -c 'import json,sys; print(json.load(open(sys.argv[1]))["port"])' "$talkdir/room.json")
ttoken=$("${py[@]}" -c 'import json,sys; print(json.load(open(sys.argv[1]))["token"])' "$talkdir/room.json")
tbase=http://127.0.0.1:$tport/$ttoken
tp() { curl -s -X POST -H "Origin: http://127.0.0.1:$tport" -d "$2" "$tbase/$1"; }
if [ -n "$windows" ]; then
  skip "the talk window's size and place: the stand-in for Chrome is a shell script, which Windows doesn't run"
else
  check "the talk window is small, 380 by 680, toward the bottom right of the screen, left of the panel" 'within "[ -s \"$tmp/chrome-args\" ]" 5 && grep -q -- "--app=$tbase/ .*--window-size=380,680 --window-position=830,336" "$tmp/chrome-args"'
fi
check "the talk window is told it is a talk, and shows the chat's tasks working or waiting, and no other" 'curl -s "$tbase/state" | "${py[@]}" -c "import json,sys; s=json.load(sys.stdin); sys.exit(not (s[\"talk_mode\"] is True and [(t[\"title\"], t[\"status\"], t[\"doing\"]) for t in s[\"tasks\"]] == [(\"Fit the receipts\", \"working\", \"To-do 2 of 2 · Send them\"), (\"Pick a colour\", \"waiting\", \"Green or blue?\")]))"'
check "the talk window follows the chat's own work: what the person said, the tasks it started and what it read" 'within "curl -s \"$tbase/state\" | grep -q \"Read plan.json\"" 10 && curl -s "$tbase/state" | "${py[@]}" -c "import json,sys; w=json.load(sys.stdin)[\"stream\"]; sys.exit(not ([(s[\"kind\"], s[\"text\"]) for s in w] == [(\"told\", \"What is left on my plan?\"), (\"step\", \"Started a task: Fit the receipts\"), (\"step\", \"Read plan.json\")]))"'
tp session '{"sdp": "v=0 offer-from-the-talk"}' > /dev/null
check "in talk mode the voice is Codopus over the person's own chat: it hands everything over at once, acknowledges once and waits, says the gist, never says Claude, and opens with a short greeting" '"${py[@]}" -c "import json,sys; s=json.load(open(sys.argv[1]))[\"body\"][\"session\"]; i=s[\"instructions\"]; o=s[\"input\"][0][\"content\"][0][\"text\"]; sys.exit(not (\"you hand over at once\" in i and \"once, such as \\\"Let me check.\\\"\" in i and \"Never fill the wait\" in i and \"gist\" in i and i.count(\"Claude\") == 1 and \"Never say Claude, chat\" in i and \"Garden beds\" not in i and o == \"Greet Sam now in one short sentence. Then listen, and ask nothing.\"))" "$tmp/openai-got.json"'
check "meet next --json says none when nothing came in time" '[ "$(MEET_NEXT_WAIT=1 "$here/meet" next "$talkdir" --json)" = "{\"kind\": \"none\"}" ]'
tp line '{"seq": 0, "who": "you", "text": "What is left"}' >/dev/null
tp line '{"seq": 1, "who": "codopus", "text": "Hi Sam."}' >/dev/null
tp line '{"seq": 2, "who": "you", "text": "on my plan?"}' >/dev/null
tp delegate '{"id": "d1"}' >/dev/null
got=$("$here/meet" next "$talkdir" --json)
check "a hand-over reaches the chat as one JSON line with the person's own words since the last one, and what was said last" 'printf "%s" "$got" | "${py[@]}" -c "import json,sys; j=json.loads(sys.stdin.read()); sys.exit(not (j[\"kind\"] == \"question\" and j[\"id\"] == \"d1\" and j[\"said\"] == \"What is left on my plan?\" and j[\"text\"].endswith(\"You: on my plan?\")))" && [ "$(printf "%s\n" "$got" | wc -l | tr -d " ")" = 1 ]'
check "what meet next --json printed is taken, and not given again" '[ "$(MEET_NEXT_WAIT=1 "$here/meet" next "$talkdir" --json)" = "{\"kind\": \"none\"}" ]'
tp line '{"seq": 3, "who": "you", "text": "And the colours?"}' >/dev/null
tp delegate '{"id": "d2"}' >/dev/null
check "the next hand-over carries only the words said since the last" '"$here/meet" next "$talkdir" --json | "${py[@]}" -c "import json,sys; j=json.loads(sys.stdin.read()); sys.exit(not (j[\"id\"] == \"d2\" and j[\"said\"] == \"And the colours?\"))"'
curl -sN "$tbase/events" > "$tmp/talk-events" & tev=$!
sleep 0.5
long=$("${py[@]}" -c 'print(" ".join("Sentence %d of a long answer the chat wrote for a screen, with its lists and its paths." % n for n in range(60)))')
"$here/meet" say "$talkdir" --to d1 "$long" > /dev/null
check "a long answer reaches the voice as its start only, cut at a sentence's end, so it says the gist" 'within "grep -q \"\\\"to\\\": \\\"d1\\\"\" \"$tmp/talk-events\"" 5 && grep "\"to\": \"d1\"" "$tmp/talk-events" | "${py[@]}" -c "import json,sys; t=json.loads(sys.stdin.read()[6:])[\"text\"]; sys.exit(not (len(t) <= 1500 and t.endswith(\"paths.\") and t.startswith(\"Sentence 0 \")))"'
said=$(env "${talkwin[@]}" MEET_SECRET=$tmp/secret-kept OPENAI_API_KEY= "$here/meet" open "$talkdir" --talk --chat c9 2>&1); got=$?
check "Talk pressed while the call is on opens its window again, and refuses nothing" '[ $got = 0 ] && case $said in *"its window is open again"*) true ;; *) false ;; esac && { [ -n "$windows" ] || [ "$(grep -c -- "--window-size=380,680" "$tmp/chrome-args")" = 2 ]; }'
"$here/meet" next "$talkdir" --json > "$tmp/talk-next" 2>&1 & tnx=$!
kill $tev 2>/dev/null; wait $tev 2>/dev/null
check "a closed talk window ends the call within about 20 s, and meet next --json says so" 'within "! [ -f \"$talkdir/room.json\" ]" 25 && within "! kill -0 $tnx 2>/dev/null" 5 && [ "$(cat "$tmp/talk-next")" = "{\"kind\": \"ended\", \"why\": \"the window was closed\"}" ]'
check "meet next --json with no call open says it ended, and exits 0" '"$here/meet" next "$talkdir" --json | grep -q "^{\"kind\": \"ended\", \"why\": \"no meeting is open in"'
check "the voice is told what Codopus is doing only to know, never as a cue to fill a pause" '! grep -q "If there is a pause" "$here/../meet/room.js" && [ "$(grep -c "Do not say this unless you are asked" "$here/../meet/room.js")" = 2 ]'

# A face folder of any other kind stays as it is
home2=$tmp/home2 room2=$tmp/home2/meetings/$(date +%Y-%m-%d)-other-face
mkdir -p "$home2/face"
printf '{"model": "musetalk", "python": "venv/bin/python", "script": "run.py"}' > "$home2/face/manifest.json"
MEET_HOME=$home2 MEET_SECRET=$tmp/secret-kept OPENAI_API_KEY= "$here/meet" open "Other face" > "$tmp/log2" 2>&1 & pids+=($!)
within 'grep -q "^meet: the room is at" "$tmp/log2"' 20; sleep 1
check "a face folder of another kind stays as it is, and the log says nothing of it" '[ -f "$home2/face/manifest.json" ] && grep -q "^meet: the room is at" "$tmp/log2" && ! grep -q "live face" "$tmp/log2"'
MEET_HOME=$home2 "$here/meet" end "$room2" > /dev/null 2>&1; within '! [ -f "$room2/room.json" ]' 15

[ $fails = 0 ] && echo "meet: all passed" || { echo "meet: $fails failed"; exit 1; }

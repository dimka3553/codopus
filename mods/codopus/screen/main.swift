// A task's own screen on a Mac: a virtual display out of the person's sight, where the task opens a browser and apps,
// clicks, types and takes pictures without moving the person's mouse, keyboard focus or windows. bin/screen runs it.
//   screen NAME start [--size WxH]   makes the screen and serves it until stopped; the screen goes when this program ends
//   screen NAME <verb> ...           asks the serving program over its socket (see `usage` below)
// It is used as a computer is: what is on it is seen through screen recording, and every app on it gets the clicks, keys and
// scrolls a mouse and keyboard would give it, sent to that app alone, so the person's own mouse, keyboard and app in front
// stay theirs: the browser a real mouse's press, drag and wheel at the very spot (see "A hand's mouse"), a Mac app a press
// through the accessibility interface. The browser is a normal Google Chrome with a
// profile of its own that keeps its sign-ins from task to task, started with no remote debugging and no automation switch, so
// sites (Google's sign-in, captchas) see the browser it is. The person's window onto the screen (view) shows it live over
// everything on their display, full-screen apps too; with control taken their clicks, scrolls and drags there are the Mac's own
// at the matching point of the screen, and their keys go to the screen's app in front. Nothing ever leaves the screen.
import AppKit
import Carbon
import CoreGraphics
import CryptoKit
import Darwin
import Security
import IOKit.pwr_mgt
import ScreenCaptureKit
import Vision

setvbuf(stdout, nil, _IOLBF, 0)

let usage = """
screen NAME start [--size WxH]      make the screen (1280x800) and serve it; run this in the background, it ends with `stop`
screen NAME browser [URL] [--new]   open its browser there (your own Chrome, your sign-ins), or go to URL (--new: a new tab);
                                    it answers once the page has loaded
          --as EMAIL|PROFILE        as that account: in the Chrome profile signed in to it, or a new one kept for it
screen NAME accounts                its browser's Chrome profiles and the Google account each is signed in to
screen NAME app APP [ARG...]        open a Mac app there, by name or path: every window it opens comes to this screen,
                                    and it gets the same clicks, keys, drags and wheel as the browser does
screen NAME menu [A > B > C]        the menus of the app last worked in; with a path, that item chosen (menu File > New)
screen NAME tabs | tab N|WORDS      its browser's tabs, and one of them brought in front

Seeing
screen NAME look [WORDS]            read what is on the screen as a screen reader does: each button, link, field, choice and
                                    line of words with its name, how it stands and where it is, frames of other sites too.
                                    To that it adds what only the page knows: a part that takes a press and has no role
                                    (clickable), what the icon of a button with no name is called, a list's choices, what can
                                    be dragged, what scrolls and how far, the words drawn in a canvas, whether the page is
                                    still loading, and what it said since your last step though it be gone again (a message
                                    in a corner). In an app that names next to nothing to a screen reader (Blender, a game),
                                    the words drawn in its window, read off its picture, each with a short name to click.
                                    WORDS keeps the lines that hold them
          --wait [S]                with WORDS: for up to S seconds, until they show; with none: until the page has settled
          --gone --wait [S]         until nothing reads WORDS any more (a spinner, "Saving")
          --whole                   all of it again: a page looked at whole a second time is told by what changed since
screen NAME shot OUT.png            a picture of the whole screen, at most 1024 pixels on its longer side (OUT.jpg: a JPEG)
          --full                    at the screen's own size
          --zoom X Y [W H]          the part whose middle is X Y (W by H, 320 by 200) drawn large, with the screen's X and Y along its edges: for a small
                                    or crowded part, to see it and to aim at it
          --marks                   with a number on each part that takes a press, and what each number is
          --box X Y W H             with that part outlined in red
          --changed                 only what changed since the last plan began or your last picture, drawn large
          --over REF.png X Y W H    with a picture laid faintly over that part of the screen (--opacity 0.4), to set a
                                    drawing against its model
          --beside REF.png          with a picture beside it at the same height

Doing: each answers with what it did, once the page has settled: what shows now, what is gone, where the page went, what it
said meanwhile, whether it is still busy; and where no named part changed, whether the picture did (--quiet: without that)
screen NAME click WORDS             a real mouse's press on the part `look` reads by that name or icon, where it is drawn, as
                                    in: click Continue, click button Close, click trash (--near WORDS: of several alike, the
                                    one beside those words, as in: click Edit --near "Chen Wei")
screen NAME click X Y               the same press at a spot, whatever is there; it says what part it landed on
          --right --double --triple --shift --cmd --alt --ctrl
          --pointer                 with the person's pointer, borrowed for a moment; --reader: as a screen reader presses
screen NAME hover WORDS | X Y       rest the pointer there, for what shows only under it: a menu, a tooltip
screen NAME set WORDS VALUE         set a part and read it back: a field typed over, a box or switch on or off, a slider to a
                                    number, a choice in a list, a date (2026-12-25) or time (14:30), as in: set Volume 70
screen NAME set WORDS --key KEY     fill a field with a detail the person typed in a form of their own (ask's `form`), saved
                                    under KEY: it is never shown to you. No answer says it back, pictures cover the field,
                                    and `js` waits until the page has sent or cleared it
screen NAME type TEXT               type into what was last clicked
screen NAME key KEYS...             keys such as enter, tab, escape, cmd+a, shift+tab, down
screen NAME scroll [X Y|NAME] DY    turn the wheel at X Y, over the list or area of that name (or over the page) by DY pixels down (negative: up), or to top,
                                    end or 40%: what is under it scrolls, and it says how far it now is
          --until WORDS             a view at a time until those words show: for a long list that builds only what is in view
screen NAME drag X1 Y1 X2 Y2        or by name: drag Write report to Done (--pointer for a drop the page did not take)
          X3 Y3 ...                 more points: one stroke through them all, the button held the whole way (up to 200)
          --shift --cmd --alt --ctrl  held during the drag, as for a perfect square or circle
screen NAME stroke X,Y X,Y ...      a held press along the points, as a hand draws: a line through each, --smooth a curve
                                    through them all; --in PART counts the points from a part's top left (--in "css
                                    .main-canvas", --in e12), as click and drag do too
screen NAME colour-at X,Y [X,Y...]  the colour at those points of the screen, as #rrggbb and red, green, blue (--in PART)
screen NAME js CODE                 run JavaScript in the browser's page and print what it gives (an expression or statements)
screen NAME aim click WORDS|X Y     what that press would hit, as one line of JSON, pressing nothing: {"need":true,...} when it
                                    would pay, send or delete something on a money, email or account page (also aim key KEYS...,
                                    aim type TEXT, aim js CODE)
screen NAME log [WORDS] [--all]     what went wrong in its page since you last read this, as a developer reads it in the
                                    browser's tools: the lines of its console (! marks one that reads as an error), the
                                    requests that failed, the parts that jumped with no press, the moments it froze. Each
                                    step's answer already names what of these is new; --all: all of it again
screen NAME watch [SECONDS]         watch the screen for 2 seconds, picture by picture, and say in a few lines where it
                                    changed, how often and between how many pictures of itself (a flicker, a shake, a motion
                                    that runs on), what the page says moved and by how many pixels, and how evenly it drew
          --strip OUT.png           and one picture of the place that changed most, picture by picture side by side
          --place N                 of place N of those it lists

Plans: many steps in one ask, at a hand's pace with no reading of the page between them, and one answer at the end
screen NAME do PLAN|-               run a file of steps, one a line (# for a note): click, drag, stroke, hover, key, type,
                                    set, scroll, menu, js, shot as above, and
                                      click X,Y X,Y ...     several presses, one at each point
                                      in css SEL | e12 | WORDS | X,Y | screen   points after it count from there
                                      css SEL [#N]          a part of the page by CSS, the Nth that shows; SEL::text(WORDS)
                                                            keeps those that read WORDS: click css ".tool[title=Brush]"
                                      wait S | wait WORDS [S] | wait css SEL [S] | gone WORDS [S]
                                      STEP => WHAT          a step and what it must do, checked once it ran (several =>
                                                            may follow): [shows] WORDS, gone WORDS, changes [PLACE],
                                                            same PLACE (what it must leave alone), value PART TEXT, colour
                                                            POINT #rrggbb; PLACE is X,Y,W,H, two corners or a part; each
                                                            waits up to --within S (3). Not so: the plan stops there and
                                                            says what the step did instead. As in: key shift+d => shows
                                                            Duplicate, key f3 => shows Search, type -0.95 => value e40 -0.95
                                      expect WHAT           the same, on a line of its own after the step
                                      colour-at POINTS      what colour is there, said at the end
                                      use SITE              the steps of that site's or app's skill (the one in front by itself)
                                      NAME WORDS...         a step of the skill's own (`skill` lists them)
                                      checkpoint NAME | restore NAME
                                    A step that fails, or a press, typing, field set or drawing (drag, stroke, a skill's own)
                                    that changes nothing on the screen, stops it and says which line; one that waits for the
                                    person's press stops it too
          --from N                  from line N            --keep-going   only list the lines that changed nothing
          --shot OUT.png            and a picture of what the plan changed, drawn large
          --save NAME               once it worked, keep it as a step of that name in the skill of the site or app in front
screen NAME replay JOB [WORDS]      run a job kept with --save again, its steps checked as a plan's (--on SITE: another's)
screen NAME film                    a page of the screen's film: a small picture after each step, with its line and time, to
                                    go through with a slider; kept after the screen stops
screen NAME skill [SITE|list|edit [SITE]]   what tasks learned on a site or in an app, kept for every task: notes and steps of
                                    its own (`def NAME ARGS` ... `end`) a plan runs by name; edit gives the file to write in
screen NAME checkpoint NAME         keep the page's drawn areas (canvas) and fields as they are now
screen NAME restore NAME            put them back so
screen NAME record start | stop FILE   keep each step taken on the screen, the person's with their hands on it and yours, as a
                                    plan `do` runs again; a password field's typing is never kept

screen NAME windows                 what is open on the screen
screen NAME info                    its size, who has it
screen NAME view [--control] [--title T]   open the person's window onto it (--control: with their hands on it)
screen NAME wait                    ends when the person hands the screen back
screen NAME back                    take the screen back from the person
screen NAME stop                    close what is open on it and remove it
screen list                         the screens there are
screen stop-all                     stop every task screen of this Mac at once (the panel's Stop all screens)
screen actions [N] [--screen NAME]  the last N things done on the task screens, from their saved log (actions.log)
screen allowed [--forget X]         the apps and folders a screen opens without asking, and those the person allowed
screen schema                       every verb, its words and its answer, as JSON (a tool schema)
screen check                        whether this Mac lets it take pictures and use apps, and which browser it opens
Each part `look` reads has a short name, as e12, kept while the part is there however it scrolls or moves: click, hover, set,
drag and scroll take it in place of words (click e12). --json after any verb: the answer as one line of JSON.
X and Y are pixels from the screen's top left corner, as in its pictures.
Exit 7: held for the person's press on a card: a press that pays, sends, deletes, accepts terms or creates an account, in a page
or in any Mac app, or an app or a folder not on their list.
A screen nobody uses costs next to nothing: its browser is hidden while its page moves unseen, and closed once the screen has
stood still for ten minutes, to open again with the same pages and sign-ins at your next step, which then says so.
"""

// MARK: - Where things are

let env = ProcessInfo.processInfo.environment
/// `--json`: every answer printed as one line of JSON on its output, {"ok","code","text"} and what more the verb gives (`look`'s
/// parts with their short names, a held press's `aim`), refusals too, so a program reads it without parsing words
var asJSON = false
func jsonLine(_ o: [String: Any]) -> String {
    (try? JSONSerialization.data(withJSONObject: o, options: [.withoutEscapingSlashes, .sortedKeys])).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
}
/// The memory folder under `home`: Codopus's own for the program the app ships (its FROM beside the runners' folder), else the
/// plugin's. Found from where the program is, as a screen's own copy has the runners beside it too (`asItsOwn`), never from the environment
func memoryFolder(_ home: String) -> String {
    let exe = URL(fileURLWithPath: Bundle.main.executablePath ?? CommandLine.arguments[0]).resolvingSymlinksInPath()
    let bin = exe.deletingLastPathComponent().appendingPathComponent("../bin").standardizedFileURL.resolvingSymlinksInPath()
    let shipped = FileManager.default.fileExists(atPath: bin.deletingLastPathComponent().appendingPathComponent("FROM").path)
    return home + (shipped ? "/.codopus/memory" : "/.claude/codopus")
}
let screensDir = env["CODOPUS_SCREENS_DIR"] ?? (memoryFolder(NSHomeDirectory()) + "/screens")

func statePath(_ name: String) -> String { "\(screensDir)/\(name).json" }
func socketPath(_ name: String) -> String {
    let p = "\(screensDir)/\(name).sock"
    if p.utf8.count < 100 { return p }
    var h: UInt64 = 1469598103934665603
    for b in p.utf8 { h = (h ^ UInt64(b)) &* 1099511628211 }
    return "/tmp/codopus-screen-\(getuid())-\(String(h, radix: 36)).sock"
}
func pidsPath(_ name: String) -> String { "\(screensDir)/\(name).pids" }
/// The chat this program was started in, by its engine's process (each chat has one): a screen keeps the one that started it
/// and answers that chat's tasks alone, so a task in another chat that was given the same name never works on it ('' when
/// started by hand: such a screen answers anyone, and such an ask is answered by any)
let ownChat = env["CODOPUS_SCREEN_CHAT"] ?? env["CLAUDE_PID"] ?? ""
func isName(_ s: String) -> Bool { !s.isEmpty && s.count <= 80 && s.range(of: "^[A-Za-z0-9][A-Za-z0-9._-]*$", options: .regularExpression) != nil }
func readState(_ name: String) -> [String: Any]? {
    guard let d = FileManager.default.contents(atPath: statePath(name)) else { return nil }
    return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
}
func isAlive(_ pid: Int32) -> Bool { pid > 0 && (kill(pid, 0) == 0 || errno == EPERM) }
/// The lowest display number no other screen on this Mac holds, kept until this program ends: see where the display is made.
var numberHeld: Int32 = -1
func takeNumber() -> Int? {
    let dir = "/tmp/codopus-screen-numbers-\(getuid())"
    mkdir(dir, 0o700)
    for n in 0..<64 {
        // (closed in every program this one starts: a browser that outlives its screen holds no number)
        let fd = open("\(dir)/\(n)", O_CREAT | O_RDWR | O_CLOEXEC, 0o600)
        if fd < 0 { continue }
        if flock(fd, LOCK_EX | LOCK_NB) == 0 { numberHeld = fd; return n }
        close(fd)
    }
    return nil
}
/// With CODOPUS_SCREEN_TIMES set, each step of making a screen and opening things on it says how far in it was reached, in
/// milliseconds since this program started: what the timings of a screen are read from.
let timesFrom = Date()
let saysTimes = env["CODOPUS_SCREEN_TIMES"] != nil
func mark(_ s: @autoclosure () -> String) { if saysTimes { FileHandle.standardError.write("time: \(Int(Date().timeIntervalSince(timesFrom) * 1000)) ms \(s())\n".data(using: .utf8)!) } }
func fail(_ s: String, _ code: Int32 = 1) -> Never {
    if asJSON { print(jsonLine(["ok": false, "code": Int(code), "text": s.hasPrefix("screen: ") ? String(s.dropFirst(8)) : s])); exit(code) }
    FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(code)
}

/// Which build of this program this is: a sum of its own file. A screen is served by the program that started it until it is
/// stopped, so after an update a screen still open goes on working the old way; the asking side sees that its own build is
/// another and says so. (8 Dec: a task pressed the wrong bank in Stripe's list all night on a screen started half an hour
/// before the release that made its presses a real mouse's.)
let buildMark: String = env["CODOPUS_SCREEN_BUILD"] ?? {
    guard let d = FileManager.default.contents(atPath: Bundle.main.executablePath ?? CommandLine.arguments[0]) else { return "" }
    var h: UInt64 = 1469598103934665603
    d.withUnsafeBytes { for b in $0 { h = (h ^ UInt64(b)) &* 1099511628211 } }
    return String(h, radix: 36)
}()

func unixAddress(_ path: String) -> sockaddr_un {
    var a = sockaddr_un(); a.sun_family = sa_family_t(AF_UNIX)
    let bytes = Array(path.utf8)
    withUnsafeMutableBytes(of: &a.sun_path) { p in for (i, b) in bytes.enumerated() where i < p.count - 1 { p[i] = b } }
    return a
}

// MARK: - The asking side

/// One ask of a screen's program over its socket, and its answer; nil with why when it is not there or did not answer.
func request(_ name: String, _ req: [String: Any]) -> (res: [String: Any]?, state: [String: Any]?, why: String) {
    var state = readState(name)
    // a screen still starting is waited for, up to half a minute, as its start says it is ready only once it is (10 Dec: a
    // task's first step, sent as the start was under way, was told the screen is not there)
    let until = Date().addingTimeInterval(30)
    while !(state.flatMap { $0["pid"] as? Int }.map { isAlive(Int32($0)) } ?? false), Date() < until, isStarting(name) {
        usleep(300_000); state = readState(name)
    }
    guard let st = state, let pid = st["pid"] as? Int, isAlive(Int32(pid)), let sock = st["sock"] as? String else {
        return (nil, nil, "screen: \"\(name)\" is not there. Start it first, in the background: screen \(name) start")
    }
    let fd = socket(AF_UNIX, SOCK_STREAM, 0)
    defer { close(fd) }
    var a = unixAddress(sock)
    let ok = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
    guard ok == 0 else { return (nil, st, "screen: \"\(name)\" does not answer") }
    var req = req
    if asJSON { req["json"] = true }
    if !ownChat.isEmpty { req["chat"] = ownChat }
    var out = try! JSONSerialization.data(withJSONObject: req); out.append(10)
    out.withUnsafeBytes { _ = write(fd, $0.baseAddress, out.count) }
    var got = Data(); var buf = [UInt8](repeating: 0, count: 65536)
    while true { let n = read(fd, &buf, buf.count); if n <= 0 { break }; got.append(buf, count: n) }
    guard let res = (try? JSONSerialization.jsonObject(with: got)) as? [String: Any] else { return (nil, st, "screen: \"\(name)\" ended before it answered") }
    return (res, st, "")
}

/// Whether a `screen NAME start` is under way on this Mac, its screen not made yet
func isStarting(_ name: String) -> Bool {
    let p = Process(), out = Pipe()
    p.executableURL = URL(fileURLWithPath: "/bin/ps"); p.arguments = ["-axo", "args="]; p.standardOutput = out
    guard (try? p.run()) != nil else { return false }
    let text = String(data: out.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
    p.waitUntilExit()
    return text.split(separator: "\n").contains { $0.contains("screen \(name) start") }
}

func ask(_ name: String, _ req: [String: Any], waits: Bool = false) -> Never {
    let (got, state, why) = request(name, req)
    guard let res = got, let st = state else { fail(why, 4) }
    let text = res["text"] as? String ?? ""
    if asJSON {
        var o = res
        o["code"] = res["ok"] as? Bool == true ? 0 : (res["code"] as? Int ?? 1)
        if !buildMark.isEmpty, st["build"] as? String != buildMark { o["old"] = true }
        print(jsonLine(o))
        exit(Int32(o["code"] as? Int ?? 1))
    }
    if !buildMark.isEmpty, st["build"] as? String != buildMark, !["stop", "wait", "back"].contains(req["do"] as? String ?? "") {
        FileHandle.standardError.write("screen: \"\(name)\" was started before Codopus was updated and still works the old way, so a press or a key there can miss and what is new is not there. When you can, stop it (`screen \(name) stop`), start it again and open the page again: its browser keeps its sign-ins.\n".data(using: .utf8)!)
    }
    // (what the screen says beside its answer, as that its browser was opened again: never in the answer itself, which a
    // command may read as a value)
    if let note = res["note"] as? String, !note.isEmpty { FileHandle.standardError.write(("screen: " + note + "\n").data(using: .utf8)!) }
    if res["ok"] as? Bool == true { if !text.isEmpty { print(text) }; exit(0) }
    fail("screen: " + text, Int32(res["code"] as? Int ?? 1))
}

// MARK: - Keys
//
// A key is sent as the keyboard sends it: the key's own number on the Mac's keyboard layout of the moment (on a Spanish one the
// minus is the key a US one has the slash on), each modifier pressed and let go as a key of its own around it, and a key such
// as F3 or an arrow with the marks the Mac gives it (the fn key's, the numeric pad's) and the character the Mac's own apps read
// for it. (10 Dec, a car built in Blender, which reads the key's number through the layout and keeps which modifiers are
// down from their own presses: every minus typed as an apostrophe, Shift+D and Cmd+A came as a plain d and a, F3 did nothing.)

struct Key { let mac: CGKeyCode; let key: String; let text: String?; var flags: CGEventFlags = [] }
/// The function keys' characters, as the Mac gives them to apps (NSF1FunctionKey and the rest)
let fnChar: [CGKeyCode: UInt16] = {
    var c: [CGKeyCode: UInt16] = [126: 0xF700, 125: 0xF701, 123: 0xF702, 124: 0xF703, 117: 0xF728, 115: 0xF729, 119: 0xF72B, 116: 0xF72C, 121: 0xF72D, 114: 0xF746]
    for (i, mac) in [122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111, 105, 107, 113, 106, 64, 79, 80, 90].enumerated() { c[CGKeyCode(mac)] = UInt16(0xF704 + i) }
    return c
}()
let namedKeys: [String: Key] = {
    let fn: CGEventFlags = [.maskSecondaryFn], arrow: CGEventFlags = [.maskSecondaryFn, .maskNumericPad], pad: CGEventFlags = [.maskNumericPad]
    func f(_ mac: Int, _ key: String, _ flags: CGEventFlags) -> Key { Key(mac: CGKeyCode(mac), key: key, text: fnChar[CGKeyCode(mac)].map { String(utf16CodeUnits: [$0], count: 1) }, flags: flags) }
    var k: [String: Key] = [
        "enter": Key(mac: 36, key: "Enter", text: "\r"), "tab": Key(mac: 48, key: "Tab", text: "\t"),
        "escape": Key(mac: 53, key: "Escape", text: "\u{1b}"), "backspace": Key(mac: 51, key: "Backspace", text: "\u{7f}"),
        "space": Key(mac: 49, key: " ", text: " "),
        "delete": f(117, "Delete", fn), "help": f(114, "Help", fn),
        "up": f(126, "ArrowUp", arrow), "down": f(125, "ArrowDown", arrow), "left": f(123, "ArrowLeft", arrow), "right": f(124, "ArrowRight", arrow),
        "home": f(115, "Home", fn), "end": f(119, "End", fn), "pageup": f(116, "PageUp", fn), "pagedown": f(121, "PageDown", fn),
        // the numeric pad's own keys, which some apps take for other things than the row of digits (Blender's views)
        "num.": Key(mac: 65, key: ".", text: ".", flags: pad), "num*": Key(mac: 67, key: "*", text: "*", flags: pad), "num+": Key(mac: 69, key: "+", text: "+", flags: pad),
        "num/": Key(mac: 75, key: "/", text: "/", flags: pad), "numenter": Key(mac: 76, key: "Enter", text: "\u{3}", flags: pad), "num-": Key(mac: 78, key: "-", text: "-", flags: pad),
        "num=": Key(mac: 81, key: "=", text: "=", flags: pad), "numclear": Key(mac: 71, key: "Clear", text: "\u{f739}", flags: pad),
    ]
    for (i, mac) in [82, 83, 84, 85, 86, 87, 88, 89, 91, 92].enumerated() { k["num\(i)"] = Key(mac: CGKeyCode(mac), key: "\(i)", text: "\(i)", flags: pad) }
    k["return"] = k["enter"]; k["esc"] = k["escape"]; k["forwarddelete"] = k["delete"]; k["pgup"] = k["pageup"]; k["pgdn"] = k["pagedown"]
    for (i, mac) in [122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111, 105, 107, 113, 106, 64, 79, 80, 90].enumerated() { k["f\(i + 1)"] = f(mac, "F\(i + 1)", fn) }
    return k
}()
/// Keys named by what they are called, for those whose character is awkward to give (`key minus`, `key cmd+plus`)
let charNames: [String: Character] = ["minus": "-", "hyphen": "-", "dash": "-", "plus": "+", "equal": "=", "equals": "=", "comma": ",", "period": ".", "dot": ".",
    "slash": "/", "backslash": "\\", "semicolon": ";", "colon": ":", "quote": "'", "apostrophe": "'", "doublequote": "\"", "backquote": "`", "grave": "`",
    "tilde": "~", "bracketleft": "[", "bracketright": "]", "braceleft": "{", "braceright": "}", "lessthan": "<", "greaterthan": ">", "question": "?",
    "exclamation": "!", "at": "@", "hash": "#", "dollar": "$", "percent": "%", "caret": "^", "ampersand": "&", "asterisk": "*", "star": "*",
    "parenleft": "(", "parenright": ")", "underscore": "_", "pipe": "|"]

/// Which key, with which of shift and option, gives each character on the keyboard layout in use now: read from the layout
/// itself, again whenever the person changes it.
final class Layout: @unchecked Sendable {
    static let shared = Layout()
    private let lock = NSLock()
    private var id = "", map: [String: (code: CGKeyCode, shift: Bool, alt: Bool)] = [:]
    private var typed: [String: String] = [:]
    /// The key and modifiers that type a character, or nil when no key of this layout types it
    func key(for c: String) -> (code: CGKeyCode, shift: Bool, alt: Bool)? { lock.lock(); defer { lock.unlock() }; fresh(); return map[c] }
    /// What a key types with these modifiers held, on this layout
    func text(_ code: CGKeyCode, shift: Bool, alt: Bool) -> String? { lock.lock(); defer { lock.unlock() }; fresh(); return typed["\(code)|\(shift)|\(alt)"] }
    private func fresh() {
        guard let src = TISCopyCurrentKeyboardLayoutInputSource()?.takeRetainedValue() ?? TISCopyCurrentASCIICapableKeyboardLayoutInputSource()?.takeRetainedValue() else { return }
        let now = TISGetInputSourceProperty(src, kTISPropertyInputSourceID).map { Unmanaged<CFString>.fromOpaque($0).takeUnretainedValue() as String } ?? ""
        guard now != id || map.isEmpty else { return }
        id = now; map = [:]; typed = [:]
        guard let raw = TISGetInputSourceProperty(src, kTISPropertyUnicodeKeyLayoutData) else { return }
        let data = Unmanaged<CFData>.fromOpaque(raw).takeUnretainedValue()
        guard let bytes = CFDataGetBytePtr(data) else { return }
        let layout = UnsafeRawPointer(bytes).assumingMemoryBound(to: UCKeyboardLayout.self)
        // plain first, then shift, option, both: the simplest way to a character is the one kept
        for (shift, alt) in [(false, false), (true, false), (false, true), (true, true)] {
            let mods = UInt32(((shift ? shiftKey : 0) | (alt ? optionKey : 0)) >> 8) & 0xFF
            for code in 0..<128 where code != 36 && code != 48 && code != 51 && code != 53 && code != 76 && !(65...92).contains(code) && fnChar[CGKeyCode(code)] == nil {
                var dead: UInt32 = 0, len = 0, chars = [UniChar](repeating: 0, count: 4)
                guard UCKeyTranslate(layout, UInt16(code), UInt16(kUCKeyActionDown), mods, UInt32(LMGetKbdType()), OptionBits(kUCKeyTranslateNoDeadKeysBit), &dead, 4, &len, &chars) == noErr, len > 0 else { continue }
                let s = String(utf16CodeUnits: chars, count: len)
                guard let u = s.unicodeScalars.first, u.value >= 32, u.value != 127 else { continue }
                typed["\(code)|\(shift)|\(alt)"] = s
                if map[s] == nil { map[s] = (CGKeyCode(code), shift, alt) }
            }
        }
    }
}

struct Stroke { var key: Key; var cmd = false, shift = false, alt = false, ctrl = false
    var flags: CGEventFlags { var f = key.flags; if cmd { f.insert(.maskCommand) }; if shift { f.insert(.maskShift) }; if alt { f.insert(.maskAlternate) }; if ctrl { f.insert(.maskControl) }; return f }
}
/// The key that gives a character: its key on the layout in use, with the shift or option it needs. One no key of the
/// layout gives (a letter of another alphabet) is typed as its character alone.
func charKey(_ c: Character, shift: Bool, alt: Bool = false) -> (key: Key, shift: Bool, alt: Bool) {
    let s = String(c), lower = s.lowercased()
    // a letter with shift is the letter's own key, shifted; a character with shift and option asked for is that key with them
    if shift || alt, let k = Layout.shared.key(for: lower), !k.shift, !k.alt {
        return (Key(mac: k.code, key: s, text: Layout.shared.text(k.code, shift: shift, alt: alt) ?? s), shift, alt)
    }
    if let k = Layout.shared.key(for: s) { return (Key(mac: k.code, key: s, text: s), shift || k.shift, alt || k.alt) }
    if s != lower, let k = Layout.shared.key(for: lower), !k.shift { return (Key(mac: k.code, key: s, text: s), true, alt || k.alt) }
    return (Key(mac: 0xFFFF, key: s, text: s), shift, alt)
}
func stroke(_ words: String) -> Stroke? {
    var parts = words.lowercased() == "+" ? ["+"] : words.split(separator: "+", omittingEmptySubsequences: false).map(String.init)
    if words.hasSuffix("++") { parts = Array(parts.dropLast(2)) + ["+"] }
    guard let last = parts.last, !last.isEmpty else { return nil }
    var st = Stroke(key: Key(mac: 0, key: "", text: nil))
    for m in parts.dropLast() {
        switch m.lowercased() {
        case "cmd", "command", "meta": st.cmd = true
        case "shift": st.shift = true
        case "alt", "option", "opt": st.alt = true
        case "ctrl", "control": st.ctrl = true
        default: return nil
        }
    }
    let name = last.lowercased()
    if let k = namedKeys[name] { st.key = k; return st }
    guard let c = last.count == 1 ? last.first : charNames[name] else { return nil }
    let (k, shift, alt) = charKey(c, shift: st.shift, alt: st.alt)
    st.key = k; st.shift = shift; st.alt = alt
    return st
}
/// The names `key` takes, said when it is given one it does not
let keyNamesSaid = "a character (a, 7, -, /, +, which is pressed as the key that types it on this Mac's keyboard layout), or enter, tab, escape, backspace, delete, space, up, down, left, right, home, end, pageup, pagedown, f1 to f20, num0 to num9, num+ num- num* num/ num. numenter, minus, plus, equal, comma, period, slash, backslash, semicolon, quote, backquote; with cmd+, shift+, alt+, ctrl+ before it (cmd+shift+z)"

/// The modifier keys as keys of their own: their number on the keyboard, the mark each gives a key pressed with it, and the
/// mark of the left-hand key itself
let modifierKeys: [(code: CGKeyCode, flag: CGEventFlags, side: UInt64)] = [(55, .maskCommand, 0x08), (56, .maskShift, 0x02), (58, .maskAlternate, 0x20), (59, .maskControl, 0x01)]

@_silgen_name("CGEventSetWindowLocation") func CGEventSetWindowLocation(_ event: CGEvent, _ point: CGPoint)

// MARK: - A hand's mouse, for a browser that is not in front
//
// A browser takes a mouse event sent to it alone only when the event is made as the Mac's own are: its window told it has the
// keys (a record the window server sends an app, here sent to the browser only, so the person's app in front and their keys
// stay theirs), and the event naming its window, where in it, and the app it is for, sent the way the window server sends one.
// The page then gets a real press at that very spot (pointer down and up, trusted, a gesture of the user's), whatever is
// there: a frame of another site, a popup, a part that names nothing to a screen reader. The person's pointer never moves.
// (7 Dec: pressed through accessibility instead, a press in Stripe's bank list landed on the row beside it, and its buttons
// took none.) The window server's own calls for it are looked up as the program starts; where one is missing the browser is
// pressed through accessibility as before.

let skyLight = dlopen("/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight", RTLD_NOW)
func found<T>(_ name: String, _ lib: UnsafeMutableRawPointer? = skyLight) -> T? { dlsym(lib, name).map { unsafeBitCast($0, to: T.self) } }
let postRecord: (@convention(c) (UnsafeRawPointer, UnsafeRawPointer) -> Int32)? = found("SLPSPostEventRecordTo")
let postHand: (@convention(c) (pid_t, CGEvent) -> Void)? = found("SLEventPostToPid")
let setHandField: (@convention(c) (CGEvent, UInt32, Int64) -> Void)? = found("SLEventSetIntegerValueField")
let processOf: (@convention(c) (pid_t, UnsafeMutableRawPointer) -> Int32)? = found("GetProcessForPID", dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", RTLD_NOW))
let displayImage: (@convention(c) (CGDirectDisplayID) -> Unmanaged<CGImage>?)? = found("CGDisplayCreateImage", dlopen("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics", RTLD_NOW))
let hasHand = postRecord != nil && postHand != nil && setHandField != nil && processOf != nil && env["CODOPUS_SCREEN_READER"] == nil

// A screen reader's element for a window it is not told of (on a desktop that does not show), made from its app and its own
// number, and the window a screen reader's element is: the calls the Mac's own window switchers use.
let axByToken: (@convention(c) (CFData) -> Unmanaged<AXUIElement>?)? = found("_AXUIElementCreateWithRemoteToken", dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", RTLD_NOW))
let axWindowOf: (@convention(c) (AXUIElement, UnsafeMutablePointer<CGWindowID>) -> AXError)? = found("_AXUIElementGetWindow", dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", RTLD_NOW))
// The app a helper process works for, as the Mac counts it (the Save and Open box an app asks the Mac for is drawn by a helper)
let responsibleFor: (@convention(c) (pid_t) -> pid_t)? = found("responsibility_get_pid_responsible_for_pid", UnsafeMutableRawPointer(bitPattern: -2))
func windowNumber(_ el: AXUIElement) -> Int? {
    var id: CGWindowID = 0
    guard let axWindowOf, axWindowOf(el, &id) == .success, id != 0 else { return nil }
    return Int(id)
}

/// An app's windows by their numbers, as a screen reader would have them were they in sight: each element of the app is asked
/// for by its own number in turn until those windows are found, for a second and a half at most. Beside them, the numbers found
/// to be no window a person uses; nil while the app answers nothing (busy opening what it was asked to), when nothing is learnt.
func unseenWindows(_ pid: pid_t, _ want: Set<Int>) -> (found: [AXUIElement], others: Set<Int>)? {
    guard let byToken = axByToken else { return ([], []) }
    let app = AXUIElementCreateApplication(pid)
    AXUIElementSetMessagingTimeout(app, 1)
    var role: CFTypeRef?
    if AXUIElementCopyAttributeValue(app, kAXRoleAttribute as CFString, &role) == .cannotComplete { return nil }
    var out: [AXUIElement] = [], others = Set<Int>(), left = want
    let until = Date().addingTimeInterval(1.5)
    var id: UInt64 = 0
    while !left.isEmpty, id < 100_000, Date() < until {
        defer { id += 1 }
        var d = Data()
        var p = pid, z: Int32 = 0, coco: Int32 = 0x636f636f, e = id
        d.append(Data(bytes: &p, count: 4)); d.append(Data(bytes: &z, count: 4)); d.append(Data(bytes: &coco, count: 4)); d.append(Data(bytes: &e, count: 8))
        // (a window a person would see and use: a document's, a dialog, a panel; not one the app keeps out of sight for itself)
        guard let el = byToken(d as CFData)?.takeRetainedValue(), (axValue(el, kAXRoleAttribute) as String?) == "AXWindow", let n = windowNumber(el), left.contains(n) else { continue }
        left.remove(n)
        guard ["AXStandardWindow", "AXDialog", "AXSystemDialog", "AXFloatingWindow"].contains(axValue(el, kAXSubroleAttribute) as String? ?? "") else { others.insert(n); continue }
        out.append(el)
    }
    return (out, others)
}

/// Tells an app one of its windows has the keys, as the window server does when a person clicks it, without bringing the app
/// to the front. False when the Mac refused.
@discardableResult func giveKeys(_ pid: pid_t, window: Int) -> Bool {
    guard let postRecord, let processOf else { return false }
    var psn: (UInt32, UInt32) = (0, 0)
    guard processOf(pid, &psn) == 0 else { return false }
    var b = [UInt8](repeating: 0, count: 0xf8)
    b[0x04] = 0xf8; b[0x08] = 0x0d; b[0x8a] = 0x01
    var id = UInt32(window)
    withUnsafeBytes(of: &id) { for i in 0..<4 { b[0x3c + i] = $0[i] } }
    return postRecord(&psn, b) == 0
}

/// One event of a hand's, to one window of one app: a mouse step, or a turn of the wheel when `wheel` is given.
func hand(_ type: CGEventType, at g: CGPoint, pid: pid_t, window: Int, frame: CGRect, clicks: Int = 1, button: CGMouseButton = .left, wheel: CGPoint? = nil, isPrimer: Bool = false, flags: CGEventFlags = []) {
    guard let postHand, let setHandField else { return }
    let source = CGEventSource(stateID: .hidSystemState)
    let made = wheel.map { CGEvent(scrollWheelEvent2Source: source, units: .pixel, wheelCount: 2, wheel1: Int32(-$0.y), wheel2: Int32(-$0.x), wheel3: 0) }
        ?? CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: g, mouseButton: button)
    guard let e = made else { return }
    e.location = g
    // no key the person holds down at that moment goes with it: only those the task asked for (a shift-click)
    e.flags = flags
    if wheel == nil {
        let isPress = type != .mouseMoved, isDrag = [.leftMouseDragged, .rightMouseDragged].contains(type)
        // which step of the gesture it is, how many clicks, the button, and that it is a pointer's
        // (and no number of the gesture's own in field 58, which these carried until 8 Dec: with it the page's own program
        // died, "Aw, Snap! Error code: 5", on a press that changed the page and its address at once, as a link to "#" with a
        // handler does and most sign-in and app pages do, with accessibility and extensions off too; a press without it lands
        // the same)
        for (f, v) in [(0, isPrimer ? (type == .leftMouseDown ? 1 : 2) : isPress ? 3 : 2), (1, isPress ? Int64(clicks) : 0), (3, Int64(button.rawValue)), (7, isDrag ? 0 : 3)] as [(UInt32, Int64)] { setHandField(e, f, v) }
    }
    // the app and the window it is for, and where in that window
    for (f, v) in [(40, Int64(pid)), (51, Int64(window)), (91, Int64(window)), (92, Int64(window))] as [(UInt32, Int64)] { setHandField(e, f, v) }
    CGEventSetWindowLocation(e, isPrimer ? g : CGPoint(x: g.x - frame.minX, y: g.y - frame.minY))
    postHand(pid, e)
}

extension String { var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() } }

struct Trouble: Error, CustomStringConvertible { let description: String; init(_ s: String) { description = s } }

// MARK: - Accessibility

func axValue<T>(_ el: AXUIElement, _ name: String) -> T? {
    var v: CFTypeRef?
    guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success else { return nil }
    return v as? T
}
/// Asks a browser to name its pages' parts to accessibility, as it does for a screen reader: both ways of asking, as Chrome
/// builds a page's parts only for the second, though it answers the first
func nameParts(_ pid: pid_t) {
    let app = AXUIElementCreateApplication(pid)
    AXUIElementSetAttributeValue(app, "AXManualAccessibility" as CFString, kCFBooleanTrue)
    AXUIElementSetAttributeValue(app, "AXEnhancedUserInterface" as CFString, kCFBooleanTrue)
}
func axElement(_ el: AXUIElement, _ name: String) -> AXUIElement? {
    var v: CFTypeRef?
    guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success, let v, CFGetTypeID(v) == AXUIElementGetTypeID() else { return nil }
    return (v as! AXUIElement)
}
func axPoint(_ el: AXUIElement, _ name: String) -> CGPoint? {
    var v: CFTypeRef?
    guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success, let v, CFGetTypeID(v) == AXValueGetTypeID() else { return nil }
    var p = CGPoint.zero; AXValueGetValue(v as! AXValue, .cgPoint, &p); return p
}
func axSize(_ el: AXUIElement, _ name: String) -> CGSize? {
    var v: CFTypeRef?
    guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success, let v, CFGetTypeID(v) == AXValueGetTypeID() else { return nil }
    var s = CGSize.zero; AXValueGetValue(v as! AXValue, .cgSize, &s); return s
}

// MARK: - Reading what is on the screen, as a screen reader does
//
// A task knows a page best the way a screen reader does: every button, link, field, choice and line of words by its name, how
// it stands (what a field holds, what is ticked or chosen, where the typing cursor is) and where it is, frames of other sites
// and popups too, which a script in the page never sees. It reads that (`look`), presses a part by its name (`click WORDS`, a
// real mouse's press at its middle), and after each press, key and typing is told what showed and what went, so it need not
// take a picture to know what its hand did. (8 Dec, the person: "make the screen much more usable for agents ... Maybe use it
// as a screen reader".)

let readNames = ["AXRole", "AXSubrole", "AXTitle", "AXDescription", "AXValue", "AXFrame", "AXChildren", "AXFocused", "AXEnabled", "AXPlaceholderValue", "AXSelected",
                 "AXHelp", "AXDOMIdentifier", "AXDOMClassList", "AXExpanded", "AXInvalid", "AXRequired", "AXMinValue", "AXMaxValue", "AXARIARowCount", "AXURL"]
let readAttrs = readNames as CFArray
/// One part as accessibility names it, all read in one question.
struct Read {
    var role = "", subrole = "", title = "", desc = "", value = "", place = ""
    var r = CGRect.null, kids: [AXUIElement] = [], hasCursor = false, isEnabled = true, isSelected = false, isOn = false
    // what a page adds for a screen reader: a part's tooltip, the names its maker gave it, whether it is open, marked wrong
    // or required, how far a slider goes, how many rows a list has in all, and where a picture or link comes from
    var help = "", domID = "", classes: [String] = [], isOpen = false, isWrong = false, isRequired = false, low = "", high = "", rows = 0, url = ""
}
func axRead(_ el: AXUIElement) -> Read? {
    var got: CFArray?
    guard AXUIElementCopyMultipleAttributeValues(el, readAttrs, AXCopyMultipleAttributeOptions(rawValue: 0), &got) == .success, let a = got as? [AnyObject], a.count == readNames.count else { return nil }
    var x = Read()
    x.role = a[0] as? String ?? ""; x.subrole = a[1] as? String ?? ""; x.title = a[2] as? String ?? ""; x.desc = a[3] as? String ?? ""
    if let s = a[4] as? String { x.value = s } else if let n = a[4] as? NSNumber { x.value = n.stringValue; x.isOn = n.intValue != 0 }
    if CFGetTypeID(a[5]) == AXValueGetTypeID() { var r = CGRect.zero; if AXValueGetValue(a[5] as! AXValue, .cgRect, &r) { x.r = r } }
    if let kids = a[6] as? NSArray { x.kids = kids.compactMap { CFGetTypeID($0 as CFTypeRef) == AXUIElementGetTypeID() ? ($0 as! AXUIElement) : nil } }
    x.hasCursor = (a[7] as? NSNumber)?.boolValue ?? false; x.isEnabled = (a[8] as? NSNumber)?.boolValue ?? true
    x.place = a[9] as? String ?? ""; x.isSelected = (a[10] as? NSNumber)?.boolValue ?? false
    x.help = a[11] as? String ?? ""; x.domID = a[12] as? String ?? ""; x.classes = a[13] as? [String] ?? []
    x.isOpen = (a[14] as? NSNumber)?.boolValue ?? false
    if let s = a[15] as? String { x.isWrong = !s.isEmpty && s != "false" }
    x.isRequired = (a[16] as? NSNumber)?.boolValue ?? false
    x.low = (a[17] as? NSNumber)?.stringValue ?? ""; x.high = (a[18] as? NSNumber)?.stringValue ?? ""
    x.rows = (a[19] as? NSNumber)?.intValue ?? 0
    if let u = a[20] as? URL { x.url = u.absoluteString } else if let u = a[20] as? String { x.url = u }
    // (asked for all at once, a browser now and then leaves out how a slider, a day or a month stands and how far it goes,
    // and a table's rows, which it gives when asked for each alone)
    func alone(_ name: String) -> String { var v: CFTypeRef?; guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success else { return "" }; return (v as? NSNumber)?.stringValue ?? (v as? String) ?? "" }
    if ["AXSlider", "AXIncrementor"].contains(x.role) {
        if x.value.isEmpty { x.value = alone("AXValue") }
        if x.high.isEmpty { x.low = alone("AXMinValue"); x.high = alone("AXMaxValue") }
    }
    if x.role == "AXTable", x.rows == 0 { x.rows = Int(alone("AXARIARowCount")) ?? 0 }
    return x
}
/// What a date or time field holds, as its page shows it ("25/12/2026"), or nothing when it is not filled in.
func dateWords(_ el: AXUIElement) -> String {
    var s = "", any = false, queue = [el], n = 0
    while !queue.isEmpty, n < 30 {
        let e = queue.removeFirst(); n += 1
        guard let y = axRead(e) else { continue }
        // (a day, month or year not filled in reads as 0, below what it can be)
        if y.role == "AXIncrementor" { let isSet = !y.value.isEmpty && (Double(y.value) ?? 0) >= (Double(y.low) ?? 0) && !(y.value == "0" && (Double(y.high) ?? 0) > 59); s += isSet ? y.value : "--"; any = any || (isSet && y.value != "0") }
        else if y.role == "AXStaticText" { s += y.value }
        else if y.role != "AXPopUpButton" { queue = y.kids + queue }
    }
    return any ? oneLine(s, 40) : ""
}
/// What a part is, in the words a task is told it by; nil for a part that only holds others.
func partKind(_ x: Read, opensOwn: Bool = false) -> String? {
    switch x.role {
    case "AXButton", "AXMenuButton", "AXDisclosureTriangle": return "button"
    // a button of a page that opens a menu or a window of the page's own is a button; a list of choices is the browser's own
    case "AXPopUpButton" where opensOwn: return "button"
    case "AXDateField": return "date field"
    case "AXTimeField", "AXDateTimeArea": return "time field"
    case "AXProgressIndicator", "AXBusyIndicator": return "busy sign"
    case "AXTable", "AXOutline": return x.rows > 0 || !x.title.isEmpty || !x.desc.isEmpty ? "table" : nil
    case "AXGroup" where ["AXApplicationDialog", "AXApplicationAlertDialog"].contains(x.subrole): return "dialog"
    case "AXLink": return "link"
    case "AXTextField", "AXTextArea", "AXSearchField", "AXComboBox", "AXIncrementor": return x.subrole == "AXSecureTextField" ? "password field" : "field"
    case "AXSecureTextField": return "password field"
    case "AXCheckBox": return ["AXSwitch", "AXToggle"].contains(x.subrole) ? "switch" : "checkbox"
    case "AXRadioButton": return x.subrole == "AXTabButton" ? "tab" : "choice"
    case "AXPopUpButton": return "list of choices"
    case "AXMenuItem": return "menu item"
    case "AXHeading": return "heading"
    case "AXStaticText": return "text"
    case "AXImage": return "picture"
    case "AXSlider": return "slider"
    default: return nil
    }
}
let partKinds = ["drawn text", "password field", "list of choices", "scrolling area", "drawn area", "date field", "time field", "busy sign", "menu item", "clickable", "draggable", "dialog", "table", "button", "link", "field", "checkbox", "switch", "tab", "choice", "heading", "text", "picture", "slider"]
func oneLine(_ s: String, _ most: Int) -> String {
    let t = s.filter { !"\u{200B}\u{200C}\u{200D}\u{2060}\u{FEFF}".contains($0) }.split(whereSeparator: { $0.isWhitespace || $0.isNewline }).joined(separator: " ")
    return t.count > most ? t.prefix(most) + "…" : t
}
struct Part {
    let el: AXUIElement?; let kind: String; var name: String; var state: String; let r: CGRect; var isShown: Bool; let hasCursor: Bool; let role: String
    /// What a part with no name seems to be, from what its maker called its icon ("trash", "close"), and its tooltip.
    var hint = "", help = ""
    var isEnabled = true, inPage = false
    /// Its short name, e12: the same part keeps it from look to look, scrolled, moved or restyled, for as long as it is there,
    /// so a task presses it by that name (`click e12`) where two parts read alike or a spot would have moved. 0: none yet.
    var ref = 0

    /// A part a page keeps for a screen reader alone, a dot of no size: it is read out, and drawn elsewhere or not at all
    /// (8 Dec: the choices of Stripe's bank search, all read at one spot under the field while drawn in a list below it).
    let isSaidOnly: Bool
    var at: CGPoint { CGPoint(x: r.midX, y: r.midY) }
    /// As it is read out: what it is, its name, how it stands.
    var words: String { kind + (name.isEmpty ? (kind == "text" ? "" : ["drawn area", "scrolling area", "dialog", "table", "busy sign", "date field", "time field"].contains(kind) ? "" : hint.isEmpty ? " with no name" : " with no name, its icon called \"\(hint)\"") : " \"\(name)\"") + (help.isEmpty || help == name ? "" : " (\(help))") + state }
    /// The words a task may call it by: its name, or what its icon or tooltip says.
    var calls: [String] { [name, hint, help].filter { !$0.isEmpty }.map { $0.lowercased() } }
    var line: String { (ref > 0 ? "e\(ref) " : "") + (isSaidOnly ? "\(words) (read out only: `click` it by its name, which finds where it is drawn)" : "\(words) at \(Int(at.x)),\(Int(at.y))") }
    /// As a program reads it (`--json`)
    var json: [String: Any] {
        var o: [String: Any] = ["kind": kind, "name": name, "x": Int(at.x), "y": Int(at.y), "w": Int(r.width), "h": Int(r.height), "shown": isShown]
        if ref > 0 { o["id"] = "e\(ref)" }
        let st = state.hasPrefix(", ") ? String(state.dropFirst(2)) : state
        if !st.isEmpty { o["state"] = st }
        if !hint.isEmpty { o["icon"] = hint }
        if !isEnabled { o["enabled"] = false }
        if isSaidOnly { o["readOutOnly"] = true }
        return o
    }
    /// A part the page's own script names, which a screen reader is told nothing of.
    init(seen kind: String, name: String, state: String, r: CGRect, hint: String = "") {
        el = nil; self.kind = kind; self.name = name; self.state = state; self.r = r; isShown = true; hasCursor = false; role = "page"; isSaidOnly = false; self.hint = hint
    }
    init(_ el: AXUIElement, _ x: Read, kind: String, name: String, r: CGRect, isShown: Bool) {
        self.el = el; self.kind = kind; self.name = name; self.r = r; hasCursor = x.hasCursor; role = x.role
        // (a sliver, thin one way only, is a part cut off by what scrolls it: out of view, and brought into it by its name)
        isSaidOnly = kind != "window" && !x.r.isNull && x.r.width < 3 && x.r.height < 3
        self.isShown = isShown && !isSaidOnly && !(kind != "window" && !x.r.isNull && (x.r.width < 3 || x.r.height < 3))
        isEnabled = x.isEnabled
        if !x.help.isEmpty, x.help != name { help = oneLine(x.help, 80) }
        var s = ""
        switch kind {
        case "field": s = x.value.isEmpty ? ", empty" : ", holding \"\(oneLine(x.value, 60))\""
        case "password field": s = x.value.isEmpty ? ", empty" : ", filled"
        case "checkbox": s = x.isOn ? ", ticked" : ", not ticked"
        case "switch": s = x.isOn ? ", on" : ", off"
        case "list of choices": s = x.value.isEmpty ? "" : ", showing \"\(oneLine(x.value, 60))\""
        case "slider": s = x.value.isEmpty ? "" : ", at \(x.value)" + (x.high.isEmpty || x.high == x.low ? "" : " (from \(x.low.isEmpty ? "0" : x.low) to \(x.high))")
        case "table": s = x.rows > 0 ? ", \(x.rows) rows in all" : ""
        case "button": s = (x.role == "AXPopUpButton" ? ", opens a menu or window of the page" : "") + (x.isSelected ? ", chosen" : "")
        case "choice", "tab": s = x.isOn || x.isSelected ? ", chosen" : ""
        case "window": s = ""
        default: s = x.isSelected ? ", chosen" : ""
        }
        if x.isOpen, kind != "window" { s += ", open" }
        if x.isWrong, ["field", "password field", "checkbox", "list of choices"].contains(kind) { s += ", marked wrong" }
        if x.isRequired, kind.hasSuffix("field") { s += ", required" }
        if x.hasCursor, kind != "window" { s += ", has the typing cursor" }
        if !x.isEnabled, kind != "text", kind != "window" { s += ", greyed out" }
        state = s
    }
}

// MARK: - What the page itself knows
//
// A screen reader is told nothing of some things a task needs: a message that showed and went between two looks, whether the
// page is still loading, how far a list is scrolled and how long it is, a part that takes a press and has no role, what the
// icon of a button with no name is called, where a canvas is. The page's own script knows them: this is asked of the page that
// shows, in a world of its own that the page's scripts do not see, and what it answers is joined to what the screen reader
// reads. It reaches the page itself and frames of its own site; a frame of another site is read by the screen reader alone.
// (8 Dec, the person: "make the screen as ergonomic for agents as possible, so that they get the exact context they need".)

let eyeScript = #"""
(()=>{const W=window,D=document;let E=W.__codopusEye3;
if(!E){E=W.__codopusEye3={said:[],last:performance.now(),n:0};
 const vis=n=>{if(!n.isConnected)return false;const r=n.getBoundingClientRect();if(r.width<2||r.height<2)return false;const c=getComputedStyle(n);return c.visibility!='hidden'&&c.display!='none'&&+c.opacity>0.05};
 const txt=n=>(n.innerText||n.textContent||'').replace(/\s+/g,' ').trim().slice(0,240);
 E.vis=vis;E.txt=txt;
 E.net=[];E.shifts=[];E.slow=[];
 E.desc=n=>{if(!n||n.nodeType!=1)return'';const t=txt(n).slice(0,50);return n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(t?' "'+t+'"':'')};
 const keep=(a,o)=>{a.push(o);if(a.length>60)a.shift()};
 try{new PerformanceObserver(l=>{for(const e of l.getEntries()){const s=e.responseStatus||0;if(s<400)continue;const o=E.net.find(n=>n.u==e.name&&!n.s);if(o){o.s=s;o.ms=Math.round(e.duration)}else keep(E.net,{u:e.name,s,k:e.initiatorType||'',ms:Math.round(e.duration),told:0})}}).observe({type:'resource',buffered:true})}catch(e){}
 try{const nav=performance.getEntriesByType('navigation')[0];if(nav&&nav.responseStatus>=400)keep(E.net,{u:location.href,s:nav.responseStatus,k:'page',ms:Math.round(nav.duration),told:0})}catch(e){}
 addEventListener('error',e=>{const t=e.target;if(!t||t===W||t.nodeType!=1)return;const u=t.currentSrc||t.src||t.href||'';if(u&&!E.net.find(n=>n.u==u))keep(E.net,{u,s:0,k:t.tagName.toLowerCase(),ms:0,told:0})},true);
 try{for(const t of D.images){const u=t.currentSrc||t.src;if(u&&t.complete&&!t.naturalWidth&&!E.net.find(n=>n.u==u))keep(E.net,{u,s:0,k:'img',ms:0,told:0})}}catch(e){}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;let best=null,a=-1;for(const s of e.sources||[]){const r=s.currentRect,q=s.previousRect,ar=r.width*r.height;if(s.node&&s.node.nodeType==1&&ar>a&&q.width*q.height>0){a=ar;best=s}}
  keep(E.shifts,{v:Math.round(e.value*1000)/1000,t:Math.round(e.startTime),n:(e.sources||[]).length,what:best?E.desc(best.node):'',dx:best?Math.round(best.currentRect.x-best.previousRect.x):0,dy:best?Math.round(best.currentRect.y-best.previousRect.y):0,told:0})}}).observe({type:'layout-shift',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>=200)keep(E.slow,{t:Math.round(e.startTime),ms:Math.round(e.duration),told:0})}).observe({type:'longtask',buffered:true})}catch(e){}
 const LIVE='[role=alert],[role=status],[role=log],[role=alertdialog],[role=tooltip],[aria-live=polite],[aria-live=assertive],[class*=toast i],[class*=snackbar i],[class*=notif i],[class*=flash i],[id*=toast i],[class*=tooltip i],[class*=popover i]';
 const add=(n,kind)=>{const t=txt(n);if(!t)return;if(E.said.find(s=>s.text==t&&!s.gone))return;E.said.push({text:t,kind,at:Date.now(),gone:0,told:0,ref:new WeakRef(n)});if(E.said.length>40)E.said.shift()};
 E.sweep=()=>{const now=Date.now();for(const s of E.said)if(!s.gone){const n=s.ref.deref();if(!n||!vis(n))s.gone=now;else if(txt(n)!=s.text){s.gone=now;s.told=2}}};
 new MutationObserver(ms=>{E.last=performance.now();E.n+=ms.length;let k=0;
  for(const m of ms){if(k>60)break;
   const t=m.target.nodeType==1?m.target:m.target.parentElement;
   const region=t&&t.closest&&t.closest(LIVE);
   if(region){k++;if(vis(region))add(region,'said')}
   for(const n of m.addedNodes){if(n.nodeType!=1||k>60)continue;k++;
    const r=n.matches(LIVE)?n:n.querySelector(LIVE);
    if(r){if(vis(r))add(r,'said');continue}
    let f=false;for(let a=n,i=0;a&&a.nodeType==1&&i<6&&!f;a=a.parentElement,i++){const c=getComputedStyle(a);f=c.position=='fixed'||(c.position=='absolute'&&a.parentElement===D.body)}
    if(f&&vis(n)){const b=n.getBoundingClientRect();if(b.width<innerWidth*.7&&b.height<260)add(n,'shown')}}
  }E.sweep()}).observe(D,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','aria-busy','aria-hidden','aria-invalid','disabled','open']});
}
E.sweep();
const o={url:location.href,title:D.title,ready:D.readyState,quiet:Math.round(performance.now()-E.last),dpr:devicePixelRatio,vw:innerWidth,vh:innerHeight,sy:Math.round(scrollY),
 sh:Math.max(D.documentElement?D.documentElement.scrollHeight:0,D.body?D.body.scrollHeight:0),ox:screenX+(outerWidth-innerWidth)/2,oy:screenY+outerHeight-innerHeight};
o.busy=[...D.querySelectorAll('[aria-busy=true],[role=progressbar],progress,[class*=spinner i],[class*=skeleton i]')].filter(E.vis).slice(0,5).map(n=>String(n.getAttribute('aria-label')||E.txt(n)||n.id||'a busy sign').slice(0,60));
if($TAKE){o.said=E.said.filter(s=>!s.told||(s.told==1&&s.gone)).map(s=>({text:s.text,kind:s.kind,gone:s.gone?1:0,again:s.told?1:0,ms:(s.gone||Date.now())-s.at}));for(const s of E.said)s.told=s.gone?2:1}
if($DEV){const m=$DEV,take=a=>{const o=a.filter(x=>m==3||!(x.told&(m==2?2:1)));for(const x of a)x.told|=(m==1?1:3);return o.slice(-20)};o.net=take(E.net);o.shifts=take(E.shifts);o.slow=take(E.slow)}
if($SCAN){const items=[],t0=performance.now();
 const INTER='a[href],button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=option],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=slider],[role=textbox],[contenteditable=true]';
 const cls=n=>typeof n.className=='string'?n.className:(n.className&&n.className.baseVal)||'';
 const src=el=>{const a=[];const push=v=>{if(v&&typeof v=='string')a.push(v.slice(0,120))};
  for(const t of el.querySelectorAll('svg title'))push(t.textContent);
  for(const n of [el,...el.querySelectorAll('*')].slice(0,12)){push(n.getAttribute('data-icon'));push(n.getAttribute('data-lucide'))}
  for(const u of el.querySelectorAll('use')){const h=u.getAttribute('href')||u.getAttribute('xlink:href')||'';push(h.split('#').pop())}
  for(const i of el.querySelectorAll('img[src]'))push((i.getAttribute('src')||'').split(/[?#]/)[0].split('/').pop().replace(/\.\w+$/,''));
  for(const k of ['data-tooltip','data-tip','data-title','data-testid','data-test','data-qa','data-action','name'])push(el.getAttribute(k));
  for(const n of [...el.querySelectorAll('i,span,svg')].slice(0,6))push(cls(n));
  push(el.id);push(cls(el));
  if(el.getAttribute('href'))push(String(el.getAttribute('href')).split(/[?#]/)[0].split('/').filter(Boolean).pop());
  return a};
 const walk=(root,dx,dy)=>{for(const el of root.querySelectorAll('*')){if(items.length>400||performance.now()-t0>200)break;
  if(el.shadowRoot)walk(el.shadowRoot,dx,dy);
  const tag=el.tagName;
  if(tag=='IFRAME'){try{const d=el.contentDocument;if(d){const r=el.getBoundingClientRect();walk(d,dx+r.left+el.clientLeft,dy+r.top+el.clientTop)}}catch(e){};continue}
  const r=el.getBoundingClientRect();if(r.width<3||r.height<3||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
  const c=getComputedStyle(el);if(c.visibility=='hidden'||c.display=='none')continue;
  const box=[Math.round(r.left+dx),Math.round(r.top+dy),Math.round(r.width),Math.round(r.height)];
  if(tag=='CANVAS'||tag=='VIDEO'){if(r.width>=60&&r.height>=40)items.push({k:'canvas',box});continue}
  if(tag=='INPUT'&&/^(date|time|datetime-local|month|week)$/.test(el.type)){items.push({k:'date',box,value:el.value});continue}
  if(tag=='SELECT'){items.push({k:'select',box,opts:[...el.options].slice(0,30).map(o=>o.text.trim().slice(0,40)),more:Math.max(0,el.options.length-30)});continue}
  if(el.getAttribute('draggable')=='true'&&tag!='IMG'&&tag!='A')items.push({k:'drag',box,name:E.txt(el).slice(0,80)});
  if(/(auto|scroll)/.test(c.overflowY)&&el.scrollHeight>el.clientHeight+8&&r.width>=60&&r.height>=40&&el!==D.scrollingElement&&el!==D.body&&el!==D.documentElement){items.push({k:'scroll',box,top:Math.round(el.scrollTop),max:el.scrollHeight-el.clientHeight,rows:+(el.getAttribute('aria-rowcount')||0),name:(el.getAttribute('aria-label')||'').slice(0,60)});
   let n=0;for(const d of el.querySelectorAll('*')){if(n>80)break;const q=d.getBoundingClientRect();if(q.width<3||q.height<3)continue;if(q.bottom<=r.top+2||q.top>=r.bottom-2||q.right<=r.left+2||q.left>=r.right-2){n++;items.push({k:'out',box:[Math.round(q.left+dx),Math.round(q.top+dy),Math.round(q.width),Math.round(q.height)]})}}}
  if(el.matches(INTER)){if(tag!='INPUT'&&tag!='SELECT'&&tag!='TEXTAREA'&&tag!='LABEL'&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!el.title&&!E.txt(el)&&!el.querySelector('img[alt]:not([alt=""])'))items.push({k:'icon',box,src:src(el)});continue}
  if(c.cursor!='pointer'&&el.title&&!el.closest(INTER)&&!el.querySelector(INTER)&&r.width<=160&&r.height<=120&&E.txt(el).length<=40&&!el.closest('[title]:not(:scope)')){items.push({k:'point',box,name:el.title.trim().slice(0,80),src:[]});continue}
  if(c.cursor=='pointer'&&!el.closest(INTER)){const p=el.parentElement;if(!p||getComputedStyle(p).cursor!='pointer'){const t=el.getAttribute('aria-label')||el.title||E.txt(el);items.push({k:'point',box,name:t.slice(0,80),src:t?[]:src(el)})}}
 }};
 walk(D,0,0);o.items=items}
return JSON.stringify(o)})()
"""#

/// The page's side of a watch (see "Watching the screen move"): for a stretch of milliseconds, at each frame the page draws,
/// where each part in view is, how large, and whether it shows; kept is only what changed. Read with `watchRead`.
let watchStart = #"""
(()=>{const E=window.__codopusEye3;if(!E)return'';const D=document,W={t0:performance.now(),ft:[],came:[],done:0,ms:$MS};E.W=W;
 const els=[];for(const n of D.querySelectorAll('body *')){if(els.length>=500)break;const r=n.getBoundingClientRect();if(r.width<2||r.height<2||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;els.push(n)}
 const key=n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);return [Math.round(r.left*2)/2,Math.round(r.top*2)/2,Math.round(r.width*2)/2,Math.round(r.height*2)/2,(c.visibility=='hidden'||c.display=='none')?0:1,Math.round(+c.opacity*10)/10]};
 W.els=els.map(n=>{const k=key(n);return{n,k,k0:k,log:[]}});
 const mo=new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType==1&&W.came.length<8){const r=n.getBoundingClientRect();if(r.width>4&&r.height>4)W.came.push({d:E.desc(n),t:Math.round(performance.now()-W.t0)})}});
 mo.observe(D,{subtree:true,childList:true});
 const tick=()=>{const now=performance.now();W.ft.push(now-W.t0);
  for(const e of W.els){if(!e.n.isConnected)continue;const k=key(e.n),o=e.k;if(k[0]!=o[0]||k[1]!=o[1]||k[2]!=o[2]||k[3]!=o[3]||k[4]!=o[4]||k[5]!=o[5]){if(e.log.length<600)e.log.push([Math.round(now-W.t0),k]);e.k=k}}
  if(now-W.t0<W.ms)requestAnimationFrame(tick);else{W.done=1;mo.disconnect()}};
 requestAnimationFrame(tick);return'1'})()
"""#
let watchRead = #"""
(()=>{const E=window.__codopusEye3,W=E&&E.W;if(!W)return'';
 const moved=W.els.filter(e=>e.log.length),by=new Map(moved.map(e=>[e.n,e]));
 // of parts that changed together, the outermost alone
 const top=moved.filter(e=>{for(let p=e.n.parentElement;p;p=p.parentElement){const q=by.get(p);if(q&&q.log.length>=e.log.length*0.8)return false}return true});
 const out=top.sort((a,b)=>b.log.length-a.log.length).slice(0,14).map(e=>{const ks=[e.k0,...e.log.map(l=>l[1])];const col=i=>ks.map(k=>k[i]);const span=i=>[Math.min(...col(i)),Math.max(...col(i))];
  let vis=0,rev=0,last=0;for(let i=1;i<ks.length;i++){if(ks[i][4]!=ks[i-1][4])vis++;const d=(ks[i][0]-ks[i-1][0])||(ks[i][1]-ks[i-1][1]);if(d&&last&&Math.sign(d)!=Math.sign(last))rev++;if(d)last=d}
  return{d:E.desc(e.n),n:e.log.length,x:span(0),y:span(1),w:span(2),h:span(3),op:span(5),vis,rev,shown:e.k[4],from:[e.k0[0],e.k0[1]],to:[e.k[0],e.k[1]],size:[e.k[2],e.k[3]],states:new Set(ks.map(k=>k.join())).size,t:[e.log[0][0],e.log[e.log.length-1][0]]}});
 const ft=W.ft,gaps=[];for(let i=1;i<ft.length;i++)gaps.push(ft[i]-ft[i-1]);const mid=gaps.slice().sort((a,b)=>a-b)[gaps.length>>1]||0;
 const late=[];for(let i=1;i<ft.length;i++){const g=ft[i]-ft[i-1];if(g>80&&g>mid*2.5&&late.length<5)late.push({t:Math.round(ft[i-1]),ms:Math.round(g)})}
 const shifts=E.shifts.filter(s=>s.t>=W.t0-5);for(const s of shifts)s.told|=1;
 return JSON.stringify({done:W.done,frames:ft.length,ms:Math.round(ft.length?ft[ft.length-1]:0),mid:Math.round(mid),late,moved:out,more:Math.max(0,top.length-14),came:W.came,shifts:shifts.map(s=>({v:s.v,t:Math.round(s.t-W.t0),what:s.what,n:s.n,dx:s.dx,dy:s.dy}))})})()
"""#

/// What the page's own script said of itself.
struct Eye {
    var url = "", title = "", isReady = true, quiet = 0.0, dpr = 1.0, sy = 0.0, sh = 0.0, vh = 0.0, origin = CGPoint.zero
    var busy: [String] = [], said: [(text: String, isGone: Bool, isAgain: Bool, ms: Double)] = [], items: [[String: Any]] = []
    /// as a developer reads a page: requests the server refused or that did not load, parts that jumped with no press, and
    /// stretches the page froze for, each since the task was last told of it
    var net: [[String: Any]] = [], shifts: [[String: Any]] = [], slow: [[String: Any]] = []
    init?(_ json: String) {
        guard let o = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return nil }
        func n(_ k: String) -> Double { (o[k] as? NSNumber)?.doubleValue ?? 0 }
        url = o["url"] as? String ?? ""; title = o["title"] as? String ?? ""; isReady = (o["ready"] as? String ?? "complete") == "complete"
        quiet = n("quiet"); dpr = max(n("dpr"), 0.25); sy = n("sy"); sh = n("sh"); vh = n("vh"); origin = CGPoint(x: n("ox"), y: n("oy"))
        busy = o["busy"] as? [String] ?? []; items = o["items"] as? [[String: Any]] ?? []
        net = o["net"] as? [[String: Any]] ?? []; shifts = o["shifts"] as? [[String: Any]] ?? []; slow = o["slow"] as? [[String: Any]] ?? []
        for s in o["said"] as? [[String: Any]] ?? [] {
            said.append((s["text"] as? String ?? "", (s["gone"] as? NSNumber)?.boolValue ?? false, (s["again"] as? NSNumber)?.boolValue ?? false, (s["ms"] as? NSNumber)?.doubleValue ?? 0))
        }
    }
}

/// What a part with no name seems to be, from the names its maker gave it or its icon ("icon-trash", "fa fa-pencil",
/// "download-arrow.svg", "favorite-toggle"), the likeliest first: the words left once what says nothing is dropped.
func iconWords(_ sources: [String]) -> String {
    let dull: Set<String> = ["icon", "icons", "ico", "btn", "button", "svg", "img", "image", "fa", "fas", "far", "fal", "fab", "bi", "mdi", "glyphicon", "material", "symbols", "outlined", "rounded", "sharp",
                             "solid", "regular", "outline", "filled", "fill", "line", "lucide", "feather", "tabler", "heroicon", "heroicons", "octicon", "ion", "sm", "md", "lg", "xl", "xs", "small", "large", "medium",
                             "primary", "secondary", "default", "wrapper", "container", "inner", "outer", "root", "base", "control", "component", "css", "the", "and", "use", "link", "item", "flex", "inline", "block", "hidden", "relative", "absolute", "div", "span"]
    for s in sources {
        // (a made-up name such as css-1x2y3z or sc-bdnylx says nothing)
        var spaced = ""
        for (i, c) in s.enumerated() { if c.isUppercase, i > 0 { spaced.append(" ") }; spaced.append(c) }
        let words = spaced.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber }).map(String.init)
            .filter { w in !dull.contains(w) && !w.contains(where: { $0.isNumber }) && (w.count >= 3 || w == "x" || w == "ok" || w == "up") }
        var kept: [String] = []
        for w in words where !kept.contains(w) { kept.append(w) }
        if !kept.isEmpty { return kept.prefix(3).joined(separator: " ") }
    }
    return ""
}

/// Where two pictures of the screen differ: the box around every point that changed, and how many did. Nil when none did.
func pictureChange(_ a: CGImage, _ b: CGImage, threshold: Int = 36) -> (box: CGRect, count: Int)? {
    let w = a.width, h = a.height
    guard w == b.width, h == b.height, w > 0, h > 0 else { return nil }
    func bytes(_ img: CGImage) -> [UInt8]? {
        var buf = [UInt8](repeating: 0, count: w * h * 4)
        guard let ctx = CGContext(data: &buf, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
        return buf
    }
    guard let x = bytes(a), let y = bytes(b) else { return nil }
    var minX = w, minY = h, maxX = -1, maxY = -1, count = 0
    x.withUnsafeBufferPointer { px in y.withUnsafeBufferPointer { py in
        for row in 0..<h {
            let base = row * w * 4
            if memcmp(px.baseAddress! + base, py.baseAddress! + base, w * 4) == 0 { continue }
            for col in 0..<w {
                let i = base + col * 4
                let d = abs(Int(px[i]) - Int(py[i])) + abs(Int(px[i + 1]) - Int(py[i + 1])) + abs(Int(px[i + 2]) - Int(py[i + 2]))
                if d > threshold { count += 1; if col < minX { minX = col }; if col > maxX { maxX = col }; if row < minY { minY = row }; if row > maxY { maxY = row } }
            }
        }
    } }
    guard count > 0 else { return nil }
    return (CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1), count)
}

/// A picture's points as bytes, four to a point.
func pixels(_ img: CGImage) -> [UInt8]? {
    let w = img.width, h = img.height
    var buf = [UInt8](repeating: 0, count: w * h * 4)
    guard let ctx = CGContext(data: &buf, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    return buf
}

// MARK: - Watching the screen move
//
// (8 Dec, the person: "let's say we want to test a certain feature, and we see that something is jittering, or there are some
// UI issues or some errors, so that it can easily tell what's actually going on with the screen. Like a real developer would")
// A stretch of the screen is watched picture by picture, as often as it is drawn, and what is kept of it is small: where the
// picture changed, how often, when, and between how many pictures of its own each place went (two is a flicker or a shake, as
// many as it changed is a motion that runs on). A person sees that something twitches; this says where, how often and by what.

/// One place on the screen whose picture changed while it was watched: the box around it, the pictures at which it changed,
/// and how many different pictures of itself it showed.
struct Place { var box: CGRect; var when: [Int]; var first: Double; var last: Double; var states: Int; var points: Int }

final class Watch {
    private let cell = 16
    private(set) var w = 0, h = 0
    private var cols = 0, rows = 0
    /// when each picture was taken, in seconds from the first
    private(set) var times: [Double] = []
    private var prev: [UInt8] = []
    // for each 16 by 16 square of the screen: the pictures at which it changed, the box around the points that did, how many
    // did; and for each picture, each square's own picture as a number
    private var bits: [[UInt64]] = []
    private var boxes: [(x0: Int, y0: Int, x1: Int, y1: Int)] = []
    private var counts: [Int] = []
    private var hashes: [[UInt64]] = []
    /// the pictures kept for a strip: each one that differs from the one before it, and the one before the first that does
    private(set) var kept: [(n: Int, img: CGImage)] = []
    private var last: CGImage?
    private let keeps: Bool
    static let most = 256
    init(keeps: Bool) { self.keeps = keeps }

    private func hash(_ a: UnsafeBufferPointer<UInt8>, _ cx: Int, _ cy: Int) -> UInt64 {
        var v: UInt64 = 1469598103934665603
        let x0 = cx * cell, x1 = min(w, x0 + cell), y0 = cy * cell, y1 = min(h, y0 + cell)
        for y in y0..<y1 {
            var i = (y * w + x0) * 4
            for _ in x0..<x1 {
                v = (v ^ UInt64(a[i] >> 3)) &* 1099511628211; v = (v ^ UInt64(a[i + 1] >> 3)) &* 1099511628211; v = (v ^ UInt64(a[i + 2] >> 3)) &* 1099511628211
                i += 4
            }
        }
        return v
    }

    func add(_ img: CGImage, at t: Double) {
        guard times.count < Watch.most, let px = pixels(img) else { return }
        if times.isEmpty {
            w = img.width; h = img.height; cols = (w + cell - 1) / cell; rows = (h + cell - 1) / cell
            bits = Array(repeating: [0, 0, 0, 0], count: cols * rows); boxes = Array(repeating: (w, h, -1, -1), count: cols * rows); counts = Array(repeating: 0, count: cols * rows)
            var first = [UInt64](repeating: 0, count: cols * rows)
            px.withUnsafeBufferPointer { a in for cy in 0..<rows { for cx in 0..<cols { first[cy * cols + cx] = hash(a, cx, cy) } } }
            hashes = [first]; prev = px; times = [t]; last = img
            if keeps { kept = [(0, img)] }
            return
        }
        guard img.width == w, img.height == h else { return }
        let n = times.count
        var hs = hashes[n - 1], any = false
        px.withUnsafeBufferPointer { a in prev.withUnsafeBufferPointer { b in
            let pa = a.baseAddress!, pb = b.baseAddress!
            for cy in 0..<rows {
                let y0 = cy * cell, y1 = min(h, y0 + cell)
                if memcmp(pa + y0 * w * 4, pb + y0 * w * 4, (y1 - y0) * w * 4) == 0 { continue }
                for cx in 0..<cols {
                    let x0 = cx * cell, x1 = min(w, x0 + cell), c = cy * cols + cx
                    var count = 0
                    for y in y0..<y1 {
                        let base = (y * w + x0) * 4
                        if memcmp(pa + base, pb + base, (x1 - x0) * 4) == 0 { continue }
                        for x in x0..<x1 {
                            let i = (y * w + x) * 4
                            let d = abs(Int(a[i]) - Int(b[i])) + abs(Int(a[i + 1]) - Int(b[i + 1])) + abs(Int(a[i + 2]) - Int(b[i + 2]))
                            if d > 36 {
                                count += 1
                                if x < boxes[c].x0 { boxes[c].x0 = x }; if x > boxes[c].x1 { boxes[c].x1 = x }
                                if y < boxes[c].y0 { boxes[c].y0 = y }; if y > boxes[c].y1 { boxes[c].y1 = y }
                            }
                        }
                    }
                    if count > 0 { bits[c][n / 64] |= UInt64(1) << UInt64(n % 64); counts[c] += count; hs[c] = hash(a, cx, cy); any = true }
                }
            }
        } }
        hashes.append(hs); times.append(t)
        if any, keeps, kept.count < 60 {
            if let l = last, kept.last?.n != n - 1 { kept.append((n - 1, l)) }
            kept.append((n, img))
        }
        prev = px; last = img
    }

    /// The places that changed, the one that changed most often first: squares that changed at the same pictures and lie
    /// together are one place, so a card that shakes inside a page that jumped once is told apart from the jump.
    func places() -> [Place] {
        let n = times.count
        guard n > 1 else { return [] }
        func pop(_ b: [UInt64]) -> Int { b.reduce(0) { $0 + $1.nonzeroBitCount } }
        func alike(_ a: [UInt64], _ b: [UInt64]) -> Bool {
            var both = 0, either = 0
            for i in 0..<4 { both += (a[i] & b[i]).nonzeroBitCount; either += (a[i] | b[i]).nonzeroBitCount }
            return either > 0 && Double(both) / Double(either) >= 0.6
        }
        var group = [Int](repeating: -1, count: cols * rows), groups: [[Int]] = []
        for start in 0..<(cols * rows) where group[start] < 0 && pop(bits[start]) > 0 {
            var q = [start], members: [Int] = []
            group[start] = groups.count
            while let c = q.popLast() {
                members.append(c)
                let cx = c % cols, cy = c / cols
                for dy in -2...2 { for dx in -2...2 {
                    let x = cx + dx, y = cy + dy
                    guard x >= 0, y >= 0, x < cols, y < rows else { continue }
                    let o = y * cols + x
                    if group[o] < 0, pop(bits[o]) > 0, alike(bits[c], bits[o]) { group[o] = groups.count; q.append(o) }
                } }
            }
            groups.append(members)
        }
        // (what changed once or twice at the very same pictures, wherever on the screen, is one change: a page that jumped)
        var merged: [(cells: [Int], bits: [UInt64])] = []
        for g in groups {
            var b: [UInt64] = [0, 0, 0, 0]
            for c in g { for i in 0..<4 { b[i] |= bits[c][i] } }
            if pop(b) <= 2, let i = merged.firstIndex(where: { $0.bits == b }) { merged[i].cells += g } else { merged.append((g, b)) }
        }
        // (and what changes at the same pictures a little apart, side by side or one above the other, is one part: the two ends of
        // a card that shakes, whose plain middle stays the same)
        func span(_ cells: [Int]) -> (x0: Int, y0: Int, x1: Int, y1: Int) {
            var r = (x0: cols, y0: rows, x1: -1, y1: -1)
            for c in cells { r.x0 = min(r.x0, c % cols); r.x1 = max(r.x1, c % cols); r.y0 = min(r.y0, c / cols); r.y1 = max(r.y1, c / cols) }
            return r
        }
        var i = 0
        while i < merged.count {
            var j = i + 1
            while j < merged.count {
                let a = span(merged[i].cells), b = span(merged[j].cells)
                let dx = max(0, max(a.x0, b.x0) - min(a.x1, b.x1)), dy = max(0, max(a.y0, b.y0) - min(a.y1, b.y1))
                if pop(merged[i].bits) > 2, alike(merged[i].bits, merged[j].bits), (dy == 0 && dx <= 40) || (dx == 0 && dy <= 12) {
                    merged[i].cells += merged[j].cells
                    for k in 0..<4 { merged[i].bits[k] |= merged[j].bits[k] }
                    merged.remove(at: j); j = i + 1
                } else { j += 1 }
            }
            i += 1
        }
        var out: [Place] = []
        for m in merged {
            var x0 = w, y0 = h, x1 = -1, y1 = -1, points = 0
            for c in m.cells { x0 = min(x0, boxes[c].x0); y0 = min(y0, boxes[c].y0); x1 = max(x1, boxes[c].x1); y1 = max(y1, boxes[c].y1); points += counts[c] }
            let when = (1..<n).filter { m.bits[$0 / 64] & (UInt64(1) << UInt64($0 % 64)) != 0 }
            guard points >= 12, x1 >= x0, let f = when.first, let l = when.last else { continue }
            var seen = Set<UInt64>()
            for f in 0..<n { var v: UInt64 = 1469598103934665603; for c in m.cells { v = (v ^ hashes[f][c]) &* 1099511628211 }; seen.insert(v) }
            out.append(Place(box: CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1), when: when, first: times[f], last: times[l], states: seen.count, points: points))
        }
        return out.sorted { $0.when.count != $1.when.count ? $0.when.count > $1.when.count : $0.points > $1.points }
    }

    /// How a place changed, in words.
    func says(_ p: Place) -> String {
        let span = max((times.last ?? 0) - (times.first ?? 0), 0.001)
        if p.when.count == 1 { return String(format: "changed once, %.1f s in", p.first) }
        let rate = Double(p.when.count) / span, every = (p.last - p.first) / Double(p.when.count - 1)
        let often = "\(p.when.count) times in \(String(format: "%.1f", span)) s" + (rate >= 24 ? " (as often as the screen is drawn)" : every < 1 ? ", about every \(Int((every * 1000 / 10).rounded()) * 10) ms" : "")
        if p.states == 2 { return "goes back and forth between two pictures of itself (a flicker or a shake), \(often)" }
        if p.states <= max(3, p.when.count / 2) { return "goes back and forth among \(p.states) pictures of itself, \(often)" }
        return "keeps changing, \(often), no picture of it twice (a motion that runs on: an animation, a video, a count)"
    }

    /// A place picture by picture, side by side: the one before it first changed, then each change after it, up to eight,
    /// each with when it was taken; small places drawn large.
    func strip(of p: Place) -> CGImage? {
        guard let f = p.when.first else { return nil }
        let tiles = ([f - 1] + p.when.prefix(7)).compactMap { n in kept.first(where: { $0.n == n }) }
        let full = CGRect(x: 0, y: 0, width: w, height: h), r = p.box.insetBy(dx: -14, dy: -14).intersection(full).integral
        guard !tiles.isEmpty, r.width >= 2, r.height >= 2 else { return nil }
        let k: CGFloat = r.width < 80 ? 4 : r.width < 160 ? 3 : r.width < 260 ? 2 : r.width <= 520 ? 1 : 520 / r.width
        let tw = (r.width * k).rounded(), th = (r.height * k).rounded(), gap: CGFloat = 10, label: CGFloat = 18
        let per = max(1, min(tiles.count, Int((2000 + gap) / (tw + gap)))), lines = (tiles.count + per - 1) / per
        let W = Int(CGFloat(per) * (tw + gap) + gap), H = Int(CGFloat(lines) * (th + label + gap) + gap)
        guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
        ctx.interpolationQuality = k >= 1 ? .none : .high
        let g = NSGraphicsContext(cgContext: ctx, flipped: false)
        NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = g
        let attrs: [NSAttributedString.Key: Any] = [.font: NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .medium), .foregroundColor: NSColor.black]
        for (i, t) in tiles.enumerated() {
            guard let crop = t.img.cropping(to: r) else { continue }
            let x = gap + CGFloat(i % per) * (tw + gap), top = gap + CGFloat(i / per) * (th + label + gap)
            let box = CGRect(x: x, y: CGFloat(H) - top - label - th, width: tw, height: th)
            ctx.draw(crop, in: box)
            ctx.setStrokeColor(CGColor(gray: 0.6, alpha: 1)); ctx.setLineWidth(1); ctx.stroke(box.insetBy(dx: -0.5, dy: -0.5))
            (String(format: "%.2f s", times[t.n]) + (i == 0 ? " (before)" : "") as NSString).draw(at: CGPoint(x: x, y: CGFloat(H) - top - label + 3), withAttributes: attrs)
        }
        NSGraphicsContext.restoreGraphicsState()
        return ctx.makeImage()
    }
}

/// Watches one display for a stretch of seconds, as many pictures a second as the Mac gives, up to sixty.
func film(display d: UInt32, seconds: Double, keeps: Bool) -> Watch {
    let watch = Watch(keeps: keeps), per = max(1.0 / 60, seconds / Double(Watch.most - 6)), start = Date()
    var n = 0
    while true {
        let t = Date().timeIntervalSince(start)
        if t >= seconds, watch.times.count >= 2 || t > seconds + 1 { break }
        autoreleasepool { if let img = displayImage?(d)?.takeRetainedValue(), img.width > 1 { watch.add(img, at: t) } }
        n += 1
        let rest = start.addingTimeInterval(Double(n) * per).timeIntervalSinceNow
        if rest > 0 { usleep(UInt32(rest * 1_000_000)) }
    }
    return watch
}

/// The longest side of a picture of the screen a task takes, unless --full; a picture with each part's short name on it stays at
/// the screen's own size when `marksFit` is false, for its small labels.
let shotMost = 1024, marksFit = true

/// The picture made smaller so its longer side is at most `most` pixels: a task's picture of the whole screen, which reads as
/// well at 1024 (9 Dec: a frame at 0.6 of 1280 still read its text, timers and numbers) for about two thirds of the tokens.
func fitted(_ img: CGImage, most: Int) -> CGImage? {
    let long = max(img.width, img.height)
    guard long > most else { return img }
    let k = CGFloat(most) / CGFloat(long), W = max(1, Int((CGFloat(img.width) * k).rounded())), H = max(1, Int((CGFloat(img.height) * k).rounded()))
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.interpolationQuality = .high
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
    return ctx.makeImage()
}

func writePicture(_ img: CGImage, to path: String) -> Bool {
    guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, (path.lowercased().hasSuffix(".jpg") ? "public.jpeg" : "public.png") as CFString, 1, nil) else { return false }
    CGImageDestinationAddImage(dest, img, nil)
    return CGImageDestinationFinalize(dest)
}

/// A picture of the screen as a number for each 16 by 16 square of it, and whether two such differ by more than a typing
/// cursor's blink: what tells a screen that stands still from one that moves, at a few kilobytes kept.
func squares(_ img: CGImage) -> [UInt64]? {
    guard let px = pixels(img) else { return nil }
    let w = img.width, h = img.height, cols = (w + 15) / 16, rows = (h + 15) / 16
    var out = [UInt64](repeating: 1469598103934665603, count: cols * rows)
    px.withUnsafeBufferPointer { a in
        for y in 0..<h {
            let row = (y / 16) * cols
            var i = y * w * 4
            for x in 0..<w { let c = row + x / 16; out[c] = (out[c] ^ UInt64(a[i] >> 3) ^ (UInt64(a[i + 1] >> 3) << 8) ^ (UInt64(a[i + 2] >> 3) << 16)) &* 1099511628211; i += 4 }
        }
    }
    return out
}
func moved(_ a: [UInt64], _ b: [UInt64]) -> Bool { a.count != b.count || zip(a, b).reduce(0) { $0 + ($1.0 == $1.1 ? 0 : 1) } > 2 }

/// Whether a line of a page's console reads as an error: the browser's own log does not say how a page logged a line.
func readsAsError(_ t: String) -> Bool {
    let low = t.lowercased()
    return low.hasPrefix("uncaught") || low.range(of: #"\b(errors?|exception|failed|failure|fails|cannot|can't|could not|couldn't|unable|denied|refused|blocked|forbidden|invalid|unexpected|not found|not allowed|not defined|violat\w*|deprecat\w*|warning|timed out|timeout|missing|rejected|unhandled|crash\w*)\b"#, options: .regularExpression) != nil
}

/// The words drawn in a picture of the screen, read as eyes read them, each with where it is; of one part of it when asked.
func wordsDrawn(_ img: CGImage, in region: CGRect? = nil, fast: Bool = false) -> [(text: String, r: CGRect)] {
    let w = CGFloat(img.width), h = CGFloat(img.height)
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = fast ? .fast : .accurate; req.usesLanguageCorrection = false
    if let region {
        let c = region.intersection(CGRect(x: 0, y: 0, width: w, height: h))
        guard !c.isNull, c.width > 4, c.height > 4 else { return [] }
        req.regionOfInterest = CGRect(x: c.minX / w, y: 1 - c.maxY / h, width: c.width / w, height: c.height / h)
    }
    guard (try? VNImageRequestHandler(cgImage: img, options: [:]).perform([req])) != nil else { return [] }
    let roi = req.regionOfInterest
    return (req.results ?? []).compactMap { o in
        guard let c = o.topCandidates(1).first else { return nil }
        let bb = o.boundingBox
        let x = (roi.minX + bb.minX * roi.width) * w, yTop = (1 - (roi.minY + bb.maxY * roi.height)) * h
        return (c.string, CGRect(x: x, y: yTop, width: bb.width * roi.width * w, height: bb.height * roi.height * h))
    }.sorted { $0.r.minY < $1.r.minY - 6 || (abs($0.r.minY - $1.r.minY) <= 6 && $0.r.minX < $1.r.minX) }
}

/// The words drawn in a picture, as eyes read them, each run of words that belong together with where it is: a line the
/// reader reads as one is parted where its words stand far apart, as a menu bar's or a row of buttons' do. Small words are read
/// off the picture drawn twice as large, as an app's own small type is otherwise misread.
func phrasesDrawn(_ img: CGImage) -> [(text: String, r: CGRect)] {
    let w = CGFloat(img.width), h = CGFloat(img.height), up: CGFloat = w * h <= 2_400_000 ? 2 : 1
    var src = img
    if up > 1, let ctx = CGContext(data: nil, width: Int(w * up), height: Int(h * up), bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) {
        ctx.interpolationQuality = .high
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: w * up, height: h * up))
        if let big = ctx.makeImage() { src = big }
    }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate; req.usesLanguageCorrection = false
    guard (try? VNImageRequestHandler(cgImage: src, options: [:]).perform([req])) != nil else { return [] }
    func box(_ b: CGRect) -> CGRect { CGRect(x: b.minX * w, y: (1 - b.maxY) * h, width: b.width * w, height: b.height * h) }
    var out: [(text: String, r: CGRect)] = []
    for o in req.results ?? [] {
        guard let c = o.topCandidates(1).first, o.confidence >= 0.3 else { continue }
        let s = c.string
        var runs: [(text: String, r: CGRect)] = []
        var at = s.startIndex
        while at < s.endIndex {
            guard let wr = s[at...].range(of: "\\S+", options: .regularExpression) else { break }
            at = wr.upperBound
            guard let b = (try? c.boundingBox(for: wr))?.boundingBox else { continue }
            let r = box(b)
            if let last = runs.last, r.minX - last.r.maxX <= max(r.height, last.r.height) * 0.6, abs(r.midY - last.r.midY) < r.height {
                runs[runs.count - 1] = (last.text + " " + s[wr], last.r.union(r))
            } else { runs.append((String(s[wr]), r)) }
        }
        out += runs.isEmpty ? [(s, box(o.boundingBox))] : runs
    }
    return out.filter { !$0.text.trimmingCharacters(in: .whitespaces).isEmpty }.sorted { $0.r.minY < $1.r.minY - 6 || (abs($0.r.minY - $1.r.minY) <= 6 && $0.r.minX < $1.r.minX) }
}

/// A picture with a part of it drawn large, and a ruler of the screen's own X and Y along its edges and across it, so a small
/// part is seen and pressed at its very spot. With `most`, the picture's longer side is at most that many pixels, the ruler's
/// numbers kept their size.
func zoomed(_ img: CGImage, _ region: CGRect, most: Int? = nil) -> CGImage? {
    let full = CGRect(x: 0, y: 0, width: img.width, height: img.height)
    let r = region.intersection(full).integral
    guard !r.isNull, r.width >= 8, r.height >= 8, let crop = img.cropping(to: r) else { return nil }
    var k = max(2, min(8, (1200 / r.width).rounded(.down)))
    if let most { k = min(k, CGFloat(most - 34) / max(r.width, r.height)) }
    let W = Int(r.width * k), H = Int(r.height * k), pad = 34
    guard let ctx = CGContext(data: nil, width: W + pad, height: H + pad, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: W + pad, height: H + pad))
    ctx.interpolationQuality = k == k.rounded() ? .none : .high
    ctx.draw(crop, in: CGRect(x: pad, y: 0, width: W, height: H))
    let step: CGFloat = r.width > 500 ? 50 : r.width > 200 ? 20 : 10
    let g = NSGraphicsContext(cgContext: ctx, flipped: false)
    NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = g
    let attrs: [NSAttributedString.Key: Any] = [.font: NSFont.monospacedDigitSystemFont(ofSize: 10, weight: .medium), .foregroundColor: NSColor.black]
    var x = (r.minX / step).rounded(.up) * step
    while x <= r.maxX {
        let px = CGFloat(pad) + (x - r.minX) * k
        ctx.setStrokeColor(CGColor(red: 1, green: 0, blue: 0.6, alpha: 0.45)); ctx.setLineWidth(1)
        ctx.move(to: CGPoint(x: px, y: 0)); ctx.addLine(to: CGPoint(x: px, y: CGFloat(H) + 6)); ctx.strokePath()
        ("\(Int(x))" as NSString).draw(at: CGPoint(x: px - 10, y: CGFloat(H) + 12), withAttributes: attrs)
        x += step
    }
    var y = (r.minY / step).rounded(.up) * step
    while y <= r.maxY {
        let py = CGFloat(H) - (y - r.minY) * k
        ctx.setStrokeColor(CGColor(red: 1, green: 0, blue: 0.6, alpha: 0.45))
        ctx.move(to: CGPoint(x: CGFloat(pad) - 6, y: py)); ctx.addLine(to: CGPoint(x: CGFloat(W + pad), y: py)); ctx.strokePath()
        ("\(Int(y))" as NSString).draw(at: CGPoint(x: 2, y: py - 6), withAttributes: attrs)
        y += step
    }
    NSGraphicsContext.restoreGraphicsState()
    return ctx.makeImage()
}

/// A picture with a number on each part that takes a press or typing, for a page whose layout the words do not tell.
func marked(_ img: CGImage, _ marks: [(n: Int, r: CGRect)]) -> CGImage? {
    let W = img.width, H = img.height
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
    let g = NSGraphicsContext(cgContext: ctx, flipped: false)
    NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = g
    let attrs: [NSAttributedString.Key: Any] = [.font: NSFont.monospacedDigitSystemFont(ofSize: 10, weight: .bold), .foregroundColor: NSColor.white]
    for m in marks {
        let r = CGRect(x: m.r.minX, y: CGFloat(H) - m.r.maxY, width: m.r.width, height: m.r.height)
        ctx.setStrokeColor(CGColor(red: 0.85, green: 0, blue: 0.5, alpha: 0.9)); ctx.setLineWidth(1); ctx.stroke(r)
        let label = "e\(m.n)" as NSString, size = label.size(withAttributes: attrs)
        let tag = CGRect(x: max(0, r.minX - 1), y: min(CGFloat(H) - size.height - 1, r.maxY - 3), width: size.width + 4, height: size.height + 1)
        ctx.setFillColor(CGColor(red: 0.85, green: 0, blue: 0.5, alpha: 1)); ctx.fill(tag)
        label.draw(at: CGPoint(x: tag.minX + 2, y: tag.minY), withAttributes: attrs)
    }
    NSGraphicsContext.restoreGraphicsState()
    return ctx.makeImage()
}

/// A picture with one part outlined thick in red, a little outside it, so what it shows under the outline stays readable.
/// The picture with those parts painted over: fields that hold what the person typed in a form of their own.
func covered(_ img: CGImage, _ boxes: [CGRect], scale: CGFloat = 1) -> CGImage? {
    let W = img.width, H = img.height
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
    ctx.setFillColor(CGColor(red: 0.55, green: 0.57, blue: 0.62, alpha: 1))
    for b in boxes {
        let r = CGRect(x: b.minX * scale, y: CGFloat(H) - b.maxY * scale, width: b.width * scale, height: b.height * scale).insetBy(dx: 3 * scale, dy: 3 * scale)
        ctx.addPath(CGPath(roundedRect: r, cornerWidth: min(4 * scale, r.width / 2), cornerHeight: min(4 * scale, r.height / 2), transform: nil)); ctx.fillPath()
    }
    return ctx.makeImage()
}
func outlined(_ img: CGImage, _ box: CGRect, scale: CGFloat = 1) -> CGImage? {
    let W = img.width, H = img.height
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
    // (thick enough to be seen where the card draws the picture a quarter of its size, with a soft ring around it)
    let line = max(4, CGFloat(W) / 200), pad = line * 1.5
    let r = CGRect(x: box.minX * scale - pad, y: CGFloat(H) - box.maxY * scale - pad, width: box.width * scale + pad * 2, height: box.height * scale + pad * 2)
    ctx.setStrokeColor(CGColor(red: 0.92, green: 0.1, blue: 0.1, alpha: 0.3)); ctx.setLineWidth(line * 3)
    ctx.addPath(CGPath(roundedRect: r.insetBy(dx: -line * 1.5, dy: -line * 1.5), cornerWidth: line * 3, cornerHeight: line * 3, transform: nil)); ctx.strokePath()
    ctx.setStrokeColor(CGColor(red: 0.92, green: 0.1, blue: 0.1, alpha: 0.95)); ctx.setLineWidth(line)
    ctx.addPath(CGPath(roundedRect: r, cornerWidth: line * 1.5, cornerHeight: line * 1.5, transform: nil)); ctx.strokePath()
    return ctx.makeImage()
}

/// The screen as it stood at a moment: its parts, what its page said of itself, and its picture.
struct Seen { var parts: [Part]; var isWhole: Bool; var eye: Eye?; var image: CGImage?; var bare: [Part] = [] }

// MARK: - The person's window

@MainActor final class Glass: NSView {
    weak var screen: Screen?
    let dot = CALayer()
    override var acceptsFirstResponder: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = NSColor.black.cgColor
        layer?.contentsGravity = .resizeAspect
        dot.bounds = CGRect(x: 0, y: 0, width: 14, height: 14); dot.cornerRadius = 7
        dot.backgroundColor = NSColor.systemPurple.withAlphaComponent(0.55).cgColor
        dot.borderColor = NSColor.white.cgColor; dot.borderWidth = 1.5; dot.opacity = 0
        layer?.addSublayer(dot)
    }
    required init?(coder: NSCoder) { nil }
    /// Where a point of this view is on the screen it shows, or nil outside the picture.
    func onScreen(_ e: NSEvent) -> CGPoint? {
        guard let s = screen else { return nil }
        let p = convert(e.locationInWindow, from: nil)
        let scale = min(bounds.width / s.size.width, bounds.height / s.size.height)
        let w = s.size.width * scale, h = s.size.height * scale
        let x = (p.x - (bounds.width - w) / 2) / scale, y = (bounds.height - p.y - (bounds.height - h) / 2) / scale
        guard x >= 0, y >= 0, x < s.size.width, y < s.size.height else { return nil }
        return CGPoint(x: x, y: y)
    }
    func show(_ p: CGPoint) {
        guard let s = screen else { return }
        let scale = min(bounds.width / s.size.width, bounds.height / s.size.height)
        let w = s.size.width * scale, h = s.size.height * scale
        CATransaction.begin(); CATransaction.setDisableActions(true)
        dot.position = CGPoint(x: (bounds.width - w) / 2 + p.x * scale, y: bounds.height - ((bounds.height - h) / 2 + p.y * scale))
        dot.opacity = 1
        CATransaction.commit()
        let fade = CABasicAnimation(keyPath: "opacity"); fade.fromValue = 1; fade.toValue = 0; fade.duration = 1.6
        dot.opacity = 0; dot.add(fade, forKey: "fade")
    }
    /// A point of this view, from its top left, for a point of the screen it shows.
    func inView(_ p: CGPoint) -> CGPoint? {
        guard let s = screen else { return nil }
        let scale = min(bounds.width / s.size.width, bounds.height / s.size.height)
        return CGPoint(x: (bounds.width - s.size.width * scale) / 2 + p.x * scale, y: (bounds.height - s.size.height * scale) / 2 + p.y * scale)
    }
    /// The screen's point for a point of this view given from its top left, as the test's person-click gives it.
    func onScreen(top q: CGPoint) -> CGPoint? {
        guard let s = screen else { return nil }
        let scale = min(bounds.width / s.size.width, bounds.height / s.size.height)
        let x = (q.x - (bounds.width - s.size.width * scale) / 2) / scale, y = (q.y - (bounds.height - s.size.height * scale) / 2) / scale
        guard x >= 0, y >= 0, x < s.size.width, y < s.size.height else { return nil }
        return CGPoint(x: x, y: y)
    }

    // The person's hands, while they have control: a press is played on the screen as it is let go (a click, or a drag along
    // the way it went), so the Mac's own button is up again before the screen gets its press
    private var path: [CGPoint] = []
    private var isDown = false
    override func mouseDown(with e: NSEvent) {
        guard screen?.isPersons == true, let p = onScreen(e) else { return }
        isDown = true; path = [p]
    }
    override func mouseDragged(with e: NSEvent) {
        guard isDown, let p = onScreen(e) else { return }
        if let l = path.last, hypot(p.x - l.x, p.y - l.y) >= 3 { path.append(p) }
    }
    override func mouseUp(with e: NSEvent) {
        guard isDown, let s = screen, s.isPersons else { isDown = false; return }
        isDown = false
        if let p = onScreen(e), let l = path.last, p != l { path.append(p) }
        guard let a = path.first, let b = path.last else { return }
        if hypot(b.x - a.x, b.y - a.y) > 4 { s.personDrag(path) } else { s.personClick(a, right: false, count: max(e.clickCount, 1)) }
        path = []
    }
    override func rightMouseDown(with e: NSEvent) {}
    override func rightMouseUp(with e: NSEvent) {
        guard let s = screen, s.isPersons, let p = onScreen(e) else { return }
        s.personClick(p, right: true, count: 1)
    }
    override func scrollWheel(with e: NSEvent) {
        guard let s = screen, s.isPersons, let p = onScreen(e) else { return }
        s.personScroll(p, dx: e.scrollingDeltaX, dy: e.scrollingDeltaY, precise: e.hasPreciseScrollingDeltas)
    }
}

/// The person's window onto the screen: a window like their others, on the desktop it opened on, full screen too; it never
/// becomes the window their keys go to, and never brings this program to the front: their typing stays in their own app until
/// they press into this window, and then reaches the screen's app.
final class PersonsPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
    // (pressed while behind another app's window, it comes in front of it, as a window does)
    override func sendEvent(_ e: NSEvent) {
        if [.leftMouseDown, .rightMouseDown].contains(e.type) { orderFrontRegardless() }
        super.sendEvent(e)
    }
}
/// A button that takes the first press on a window that is not in front.
final class FirstButton: NSButton {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}
/// The person's keys stay the person's. A key of their keyboard that the Mac is about to give to an app of the screen, while
/// they have not pressed into their window onto it, is taken on its way and given to their own app instead: an app of the
/// screen that comes in front by itself (a window it opens, the Mac's own choice once another app quits) gets none of their
/// typing in the moment before their own app is in front again. A key the task types goes to its app alone and never passes
/// here, so the task's typing is never held. (8 Dec, the person: "When I'm typing and I'm typing Enter, it feels as if the
/// Enter goes to that screen rather than to where I am typing. The screen should be completely isolated.")
final class KeyGuard {
    private let lock = NSLock()
    private var apps = Set<pid_t>()
    private var isOpen = false
    private var theirs: pid_t = 0
    // the person's own hands as they reach the Mac (what a task sends to one app alone never passes here): when their mouse
    // button last went down and where, when ⌘ was last let go (⌘ Tab), and when they last pressed Return
    private var downAt = Date.distantPast, downPoint = CGPoint.zero, cmdUpAt = Date.distantPast, enterAt = Date.distantPast
    private var hadCmd = false, isOn = false
    /// What the person's hands last did, or nil while nothing is watched.
    func hands() -> (down: Date, at: CGPoint, cmdUp: Date, enter: Date)? {
        lock.lock(); defer { lock.unlock() }
        return isOn ? (downAt, downPoint, cmdUpAt, enterAt) : nil
    }
    /// For tests: a press of the person's own mouse at that point, just now.
    func pretendDown(at p: CGPoint) { lock.lock(); downAt = Date(); downPoint = p; lock.unlock() }
    private var held = 0
    private var tap: CFMachPort?
    private var isRecording = false
    private var keptKeys: [KeptKey] = []
    /// Keeps the person's keys to the screen's apps as steps (`record`), or stops and gives those kept.
    @discardableResult func record(_ on: Bool) -> [KeptKey] { lock.lock(); defer { lock.unlock() }; isRecording = on; let k = keptKeys; keptKeys = []; return on ? [] : k }
    /// Whether a password field has the typing cursor in that app; one that does not say is taken for one.
    private func isSecret(_ pid: pid_t) -> Bool {
        let app = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(app, 0.1)
        var v: CFTypeRef?
        guard AXUIElementCopyAttributeValue(app, kAXFocusedUIElementAttribute as CFString, &v) == .success, let el = v else { return true }
        let f = el as! AXUIElement
        return [kAXRoleAttribute, kAXSubroleAttribute].contains { (axValue(f, $0) as String?) == "AXSecureTextField" }
    }
    /// How many of the person's keys were kept from the screen so far.
    var kept: Int { lock.lock(); defer { lock.unlock() }; return held }
    /// The screen's apps, whether the person's keys may go to them now, and the person's own app.
    func set(apps: Set<pid_t>, isOpen: Bool, theirs: pid_t) {
        lock.lock(); self.apps = apps; self.isOpen = isOpen; self.theirs = theirs; lock.unlock()
    }
    /// On a thread of its own, so a key never waits for this program's other work.
    func start() {
        let t = Thread { [self] in
            let mask = [CGEventType.keyDown, .keyUp, .flagsChanged, .leftMouseDown, .rightMouseDown].reduce(CGEventMask(0)) { $0 | CGEventMask(1 << $1.rawValue) }
            let port = CGEvent.tapCreate(tap: .cgSessionEventTap, place: .headInsertEventTap, options: .defaultTap, eventsOfInterest: mask, callback: { _, type, e, me in
                guard let me else { return Unmanaged.passUnretained(e) }
                return Unmanaged<KeyGuard>.fromOpaque(me).takeUnretainedValue().take(type, e)
            }, userInfo: Unmanaged.passUnretained(self).toOpaque())
            guard let port else { return }
            tap = port
            lock.lock(); isOn = true; lock.unlock()
            CFRunLoopAddSource(CFRunLoopGetCurrent(), CFMachPortCreateRunLoopSource(nil, port, 0), .commonModes)
            CGEvent.tapEnable(tap: port, enable: true)
            CFRunLoopRun()
        }
        t.name = "keys"; t.qualityOfService = .userInteractive; t.start()
    }
    private func take(_ type: CGEventType, _ e: CGEvent) -> Unmanaged<CGEvent>? {
        // (the Mac turns off a tap it finds slow: it is turned on again)
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
            if let tap { CGEvent.tapEnable(tap: tap, enable: true) }
            return Unmanaged.passUnretained(e)
        }
        // (the person's hands, noted and let through as they are)
        if type == .leftMouseDown || type == .rightMouseDown {
            lock.lock(); downAt = Date(); downPoint = e.location; lock.unlock()
            return Unmanaged.passUnretained(e)
        }
        let to = pid_t(e.getIntegerValueField(.eventTargetUnixProcessID))
        lock.lock()
        if type == .flagsChanged { let cmd = e.flags.contains(.maskCommand); if hadCmd, !cmd { cmdUpAt = Date() }; hadCmd = cmd }
        if type == .keyDown, [36, 76].contains(e.getIntegerValueField(.keyboardEventKeycode)) { enterAt = Date() }
        let isHeld = !isOpen && apps.contains(to), back = theirs
        if isHeld, type == .keyDown { held += 1 }
        let keeps = isRecording && isOpen && apps.contains(to) && type == .keyDown
        lock.unlock()
        if keeps {
            var len = 0, chars = [UniChar](repeating: 0, count: 8)
            e.keyboardGetUnicodeString(maxStringLength: 8, actualStringLength: &len, unicodeString: &chars)
            let k = KeptKey(at: Date(), code: CGKeyCode(e.getIntegerValueField(.keyboardEventKeycode)), flags: e.flags, text: String(utf16CodeUnits: chars, count: len), isSecret: isSecret(to))
            lock.lock(); keptKeys.append(k); lock.unlock()
        }
        guard isHeld else { return Unmanaged.passUnretained(e) }
        if back > 0, let copy = e.copy() { copy.postToPid(back) }
        return nil
    }
}

// MARK: - The screen

enum Spot {
    case window(pid: pid_t, id: Int, at: CGPoint, owner: String, frame: CGRect)
    case nothing
}
enum Focus { case none, app(pid_t) }

@MainActor final class Screen: NSObject, NSWindowDelegate {
    let name: String
    let size: CGSize
    private var display: CGVirtualDisplay?
    private var id: CGDirectDisplayID { display?.displayID ?? 0 }
    private var bounds: CGRect { CGDisplayBounds(id) }
    private var listener: DispatchSourceRead?
    private var sources: [DispatchSourceProtocol] = []
    private let started = Date()

    // who has it
    private(set) var isPersons = false
    private var waiters: [([String: Any]) -> Void] = []
    /// Asks of `closing`, answered when the person's window closes (any way) or the screen is removed
    private var closers: [([String: Any]) -> Void] = []
    private var focus = Focus.none

    // the browser
    private var browser: NSRunningApplication?
    private var browserApp: URL?
    private var profile = ""
    private var usesKept = false

    // apps opened here
    private var apps: [NSRunningApplication] = []
    private var pulls = 0

    // the person's window
    private var window: NSWindow?
    private var glass: Glass?
    private var word: NSTextField?
    private var button: NSButton?
    // what draws the person's window again and again while it is open (see keepDrawn)
    private var drawer: Timer?
    // when the person's window last got a picture of the screen
    private var drawnAt = Date.distantPast
    private var title = ""
    private var frontBefore: NSRunningApplication?
    private var forHands = false
    private var wheel = CGPoint.zero
    private var pressedAt: (pid: pid_t, id: Int, frame: CGRect)?
    // the person's app in front, kept theirs
    private var personsFront: NSRunningApplication?
    private var actedAt = Date.distantPast, acting = 0
    private var isBorrowing = false
    // whether the person pressed into their window onto the screen, so their keys go to its app, and what keeps them theirs
    // until then
    private var hasKeys = false { didSet { guardKeys() } }
    private let keyGuard = KeyGuard()
    // the browser's window that was last told it has the keys, when, and when an app of the person's last came in front
    private var keysAt = 0
    // where the browser's own bars are on the screen, above its pages, as last read
    private var ownBars: [CGRect] = []
    // what the page that shows last said of itself, where it is on the screen and how large it draws, and when it last did not answer
    private var lastEye: Eye?
    private var pageArea: (r: CGRect, scale: CGFloat)?
    private var eyeOffUntil = Date.distantPast
    private var isOver = false
    private var lastProfile = "Default"
    // the parts as a screen reader alone last read them, before what the page says of itself was joined to them: what two
    // readings are compared by when the page answered for only one of them (a dialog of the browser's own stops its scripts)
    private var lastBare: [Part] = []
    private var keysSince = Date.distantPast
    private var yielded = Date()
    // when the task last used the screen; its browser hidden while its page moves with nobody looking (resting), or closed
    // while nothing on it changes (asleep), and what it was at; the screen's picture as last looked at while unused
    private var usedAt = Date()
    private var isResting = false
    private var asleep: (unused: Double, url: String)?
    private var isClosing = false, isMinding = false
    private var mindedAt = Date.distantPast
    private var still: (squares: [UInt64], since: Date)?
    private var typedAt: (at: Date, url: String)?
    /// What the person typed in a form of their own above their chat, filled into a field here from the keychain (`set PART --key`):
    /// never said back to the task. Each answer has them taken out, a picture of the screen has the fields that hold them covered,
    /// and `js` waits while the page still holds one (10 Dec, the person: "it just pastes them directly into Stripe ... maybe
    /// Claude wouldn't even have it in its context").
    private var sealedValues: [String] = []
    private func sealedPattern(_ v: String) -> NSRegularExpression? {
        try? NSRegularExpression(pattern: v.map { NSRegularExpression.escapedPattern(for: String($0)) }.joined(separator: "[\\s\u{a0}-]*"))
    }
    private func holdsSealed(_ text: String) -> Bool {
        sealedValues.contains { v in sealedPattern(v).map { $0.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil } ?? text.contains(v) }
    }
    private func unsaid(_ v: Any) -> Any {
        if let s = v as? String {
            var t = s
            for x in sealedValues {
                if let re = sealedPattern(x) { t = re.stringByReplacingMatches(in: t, range: NSRange(t.startIndex..., in: t), withTemplate: "[hidden]") } else { t = t.replacingOccurrences(of: x, with: "[hidden]") }
            }
            return t
        }
        if let d = v as? [String: Any] { return d.mapValues { unsaid($0) } }
        if let a = v as? [Any] { return a.map { unsaid($0) } }
        return v
    }
    /// Whether the page still holds, in a field, something filled in from the person's form.
    private func pageHoldsSealed() async -> Bool {
        guard !sealedValues.isEmpty else { return false }
        let list = "[" + sealedValues.map { jsWords($0.filter { !$0.isWhitespace && $0 != "-" }) }.joined(separator: ",") + "]"
        let got = try? await script("(()=>{const s=\(list);return [...document.querySelectorAll('input,textarea')].some(e=>{const v=String(e.value||'').replace(/[\\s-]/g,'');return v&&s.some(x=>v.includes(x))})?'holds':'clear'})()")
        return got == "holds"
    }
    /// `set PART --key`: a field typed over with a detail from the person's form, and nothing of it read back.
    private func fill(_ words: String, with value: String) async throws -> String {
        let f = try await find(words, in: nil)
        guard let p = f.part, ["field", "password field"].contains(p.kind) else { throw Trouble("\(f.said) is no field to fill in: `screen \(name) look` names the page's fields") }
        if value.count >= 4, !sealedValues.contains(value) { sealedValues.append(value) }
        _ = try await click(f.at, right: false, count: 1)
        try? await Task.sleep(nanoseconds: 120_000_000)
        try await press(stroke("cmd+a")!)
        try await type(value)
        say("Filled in \(value.count) characters")
        return "filled \(p.kind) \"\(p.name)\" with \(value.count) characters of the person's saved details, which are never shown to you: `look` says it is filled, with what it holds hidden"
    }
    private let restAfter = Double(env["CODOPUS_SCREEN_REST"] ?? "") ?? 60
    private let sleepAfter = Double(env["CODOPUS_SCREEN_SLEEP"] ?? "") ?? 600
    private var paceFast = true
    private var timers: [DispatchSourceTimer] = []
    // the lines of the browser's log of its pages' consoles, as far as read, and the moments a script of the screen's own
    // put a line there
    struct Logged { let text: String; let from: String; let at: Date; let isBad: Bool; var told = 0; var times = 1 }
    private var logged: [Logged] = []
    private var logRead: UInt64 = 0
    private var ownNoise: [(from: Date, to: Date)] = []
    private var logPath: String { "\(screensDir)/\(name).console.log" }
    // the page a motion was last told of, and the task's last whole look
    private var movingTold = ""
    private var lastLook: (key: String, lines: [String], at: Date)?
    /// The last picture of the whole screen the task took, to say in words what is other in its next
    private var lastShot: (img: CGImage, at: Date)?
    // a plan's pace (fewer waits between presses), the window it last pressed in, the parts read for it, and the picture as the
    // last plan began; the checkpoints kept, the steps being recorded and the skills already told of
    var isQuick = false
    var quickAt: (pid: pid_t, id: Int)?
    var planRead: [Part]?
    // the part the plan's points count from (`in`), where a drawing step is looked at to see whether it drew
    var planArea: CGRect?
    var planFrom: CGImage? { didSet { planFromAt = Date() } }
    var planFromAt = Date.distantPast
    /// The screen's picture before a plan's last step, which that step's `=> ...` and an `expect` after it are checked against
    var stepBefore: CGImage?
    /// Where the task's pointer last rested, on the screen
    var pointerAt: CGPoint?
    /// The words drawn in each window of an app that names nothing to a screen reader, kept while the window looks the same
    var drawnKept: [Int: (sum: [UInt64], words: [(text: String, r: CGRect)])] = [:]
    var checkpoints: [String: (url: String, data: String)] = [:]
    var recorded: [(Date, String)]?
    var skillsTold = Set<String>()
    // the film of the screen: a small picture after each step, kept with the step's line, and the folder it goes in
    var filmCount = 0
    var filmDir: String?
    private func isCards(_ path: String) -> Bool { path.contains("/questions/screen-") }
    // the parts' short names (e12): by the part itself, as accessibility gives it, which stays the same part however it is
    // scrolled or moved; a part only the page names, by what it is, its name and how many alike come before it
    private var refsByHash: [UInt: [(n: Int, el: AXUIElement)]] = [:]
    private var refsByKey: [String: Int] = [:]
    private var refAt: [Int: (el: AXUIElement?, key: String)] = [:]
    private var nextRef = 1
    /// The last whole reading `look` made, for its parts in `--json`
    private var lastRead: [Part] = []

    init(name: String, size: CGSize) { self.name = name; self.size = size }

    /// One line of what happens here, for the task's card. `unused`: a line that says nothing is being done on the screen, so the
    /// card stops saying the task is using it (hooks/screen.ts SCREEN_IDLE reads the starts of these lines)
    func say(_ s: String, unused: Bool = false) { print(s); isSaidUnused = unused }
    private var isSaidUnused = true
    /// The task's steps being answered now: a long one (a page that loads, a wait) is the task using the screen all the while
    private var steps = 0
    private let unusedAfter = Double(env["CODOPUS_SCREEN_UNUSED"] ?? "") ?? 60

    // MARK: making and ending

    func begin() {
        try? FileManager.default.createDirectory(atPath: screensDir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        if let st = readState(name), let pid = st["pid"] as? Int, isAlive(Int32(pid)) {
            // (10 Dec, the person: "make sure that the screens are individual to the agent": a task that found its name taken
            // went on to use the screen that was there)
            let theirs = st["chat"] as? String ?? ""
            fail(!theirs.isEmpty && !ownChat.isEmpty && theirs != ownChat ? "screen: \"\(name)\" is already there, and it is the screen of a task in another chat, which stays that task's: start yours under another name, in the background: screen \(name)-2 start" : "screen: \"\(name)\" is already there", 5)
        }
        _ = buildMark
        mark("begin")
        // with the person away and their display asleep the Mac makes no new screen, or takes ten seconds over it: it is woken
        // as a touch of the keyboard wakes it (8 Dec: "this Mac made no screen" eight minutes after the person left)
        var woke: IOPMAssertionID = 0
        IOPMAssertionDeclareUserActivity("A task's own screen" as CFString, kIOPMUserActiveLocal, &woke)
        mark("woken")
        let d = CGVirtualDisplayDescriptor()
        d.queue = DispatchQueue.main
        d.name = "Task screen"
        // (no more pixels than it shows: it is never drawn at twice its size, so the Mac keeps no larger buffers for it)
        d.maxPixelsWide = UInt32(size.width); d.maxPixelsHigh = UInt32(size.height)
        d.sizeInMillimeters = CGSize(width: size.width * 0.27, height: size.height * 0.27)
        // (one of a fixed few numbers, whoever starts it and under whatever name, folder or locks, and its size, as the Mac
        // sometimes brings a number up at the size it last had. The Mac never forgets a display it has seen: each new number
        // is one more entry in the list its colour service reads through for every display each time the Mac's drawing asks
        // it about colours. 10 Dec: some 300 numbers, made by task names and then by each test folder and each set of locks,
        // had that list at 193 KB, the service at three quarters of a core, and the Mac's drawing waiting on it for 40 s
        // until macOS restarted it, closing every app. A number is held, by a lock, while its screen is there, so no two
        // displays at once share one, which the Mac takes for one display)
        var h: UInt32 = 2166136261
        var key = name + "\n" + screensDir
        if let n = takeNumber() { key = "number \(n)\n\(Int(size.width))x\(Int(size.height))" }
        for b in key.utf8 { h = (h ^ UInt32(b)) &* 16777619 }
        d.vendorID = 0xC0D0; d.productID = 0x5C01; d.serialNum = h
        d.redPrimary = CGPoint(x: 0.6797, y: 0.3203); d.greenPrimary = CGPoint(x: 0.2559, y: 0.6983)
        d.bluePrimary = CGPoint(x: 0.1494, y: 0.0557); d.whitePoint = CGPoint(x: 0.3125, y: 0.3291)
        guard let v = CGVirtualDisplay(descriptor: d) else { fail("screen: this Mac made no screen") }
        mark("display made")
        let s = CGVirtualDisplaySettings(); s.hiDPI = 0
        s.modes = [CGVirtualDisplayMode(width: UInt32(size.width), height: UInt32(size.height), refreshRate: 30)]
        guard v.apply(s) else { fail("screen: this Mac made no screen") }
        display = v
        mark("mode applied")
        // (only until the Mac has it among its displays, not a fixed wait: 8 Dec, 0.4 s of the 1.05 s a screen took to make)
        let online = Date().addingTimeInterval(1)
        while Date() < online, CGDisplayIsOnline(v.displayID) == 0 || CGDisplayBounds(v.displayID).width < 1 { RunLoop.main.run(until: Date().addingTimeInterval(0.005)) }
        mark("waited")
        tuck()
        serve()
        mark("tucked, serving")
        for sig in [SIGTERM, SIGINT, SIGHUP] {
            signal(sig, SIG_IGN)
            let src = DispatchSource.makeSignalSource(signal: sig, queue: .main)
            src.setEventHandler { [weak self] in Task { @MainActor in await self?.end() } }
            src.resume(); sources.append(src)
        }
        let parent = getppid()
        let watch = DispatchSource.makeTimerSource(queue: .main)
        watch.schedule(deadline: .now() + 1, repeating: 0.5, leeway: .milliseconds(100))
        var ticks = 0
        watch.setEventHandler { [weak self] in
            guard let self else { return }
            // (an unused screen looks at itself every two seconds, not twice a second)
            ticks += 1
            self.pace()
            self.keepMouseOut()
            self.keepDrawn()
            if !self.paceFast || ticks % 4 == 0 {
                self.mind()
                // (and it stays in its far corner, should the Mac have put it elsewhere since)
                self.tuck()
                // whoever started it is gone: the task ended, so the screen goes too
                if getppid() != parent { Task { @MainActor in await self.end() } }
                // its windows stay on it, the person's hands on it or not
                self.pullAll()
            } else if self.pulls > 0 { self.pulls -= 1; self.pullAll() }
            else if self.hasStrays() { self.pullAll() }
            // and the person's own windows stay on their displays
            self.sendHome()
        }
        watch.resume(); sources.append(watch); timers.append(watch)
        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.tuck() }
        }
        // the person's keys are kept from the screen's apps, and an app of the screen left in front gives way to theirs
        if env["CODOPUS_SCREEN_FRONT"] == nil { keyGuard.start() }
        let keys = DispatchSource.makeTimerSource(queue: .main)
        keys.schedule(deadline: .now() + 0.5, repeating: 0.5, leeway: .milliseconds(100))
        keys.setEventHandler { [weak self] in self?.keepKeys() }
        keys.resume(); sources.append(keys); timers.append(keys)
        if let f = NSWorkspace.shared.frontmostApplication, f.processIdentifier != getpid() { personsFront = f }
        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] note in
            let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            Task { @MainActor in self?.cameFront(app) }
        }
        for n in [NSWorkspace.didTerminateApplicationNotification, NSWorkspace.didHideApplicationNotification] {
            NSWorkspace.shared.notificationCenter.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in self?.leftAt = Date() } }
        }
        let reaper = Process()
        reaper.executableURL = URL(fileURLWithPath: CommandLine.arguments[0])
        reaper.arguments = ["reap", name, String(getpid())]
        reaper.standardInput = FileHandle.nullDevice; reaper.standardOutput = FileHandle.nullDevice; reaper.standardError = FileHandle.nullDevice
        try? reaper.run()
        save()
        mark("saved")
        say("Its own screen is ready, \(Int(size.width)) x \(Int(size.height)): View screen on its card shows it", unused: true)
        // its first picture is read now, behind the task's first step: the Mac takes a few tenths of a second over a program's
        // first, and a program it gives none is found out before the person or the task asks for one
        Task { @MainActor in _ = await pictureNow(); mark("first picture read") }
    }

    /// Put the screen where the mouse does not reach it: touching the other screens only at their far corner.
    private func tuck() {
        guard id != 0 else { return }
        var n: UInt32 = 0; CGGetOnlineDisplayList(0, nil, &n)
        var ids = [CGDirectDisplayID](repeating: 0, count: Int(n)); CGGetOnlineDisplayList(n, &ids, &n)
        var all = CGRect.null
        for d in ids where d != id && CGDisplayVendorNumber(d) != 0xC0D0 { all = all.union(CGDisplayBounds(d)) }
        guard !all.isNull else { return }
        let b = bounds
        if b.minX >= all.maxX && b.minY >= all.maxY { return }
        var cfg: CGDisplayConfigRef?
        CGBeginDisplayConfiguration(&cfg)
        CGConfigureDisplayOrigin(cfg, id, Int32(all.maxX) + 4000 + Int32(id % 16) * 3000, Int32(all.maxY) + 4000)
        CGCompleteDisplayConfiguration(cfg, .forSession)
        mark("moved to its corner")
    }

    private func keepMouseOut() {
        guard id != 0, let p = CGEvent(source: nil)?.location, bounds.contains(p) else { return }
        let m = CGDisplayBounds(CGMainDisplayID())
        CGWarpMouseCursorPosition(CGPoint(x: m.maxX - 40, y: m.maxY - 40))
        CGAssociateMouseAndMouseCursorPosition(1)
    }

    private func save() {
        var st: [String: Any] = ["name": name, "pid": Int(getpid()), "sock": socketPath(name), "display": Int(id), "serial": Int(CGDisplaySerialNumber(id)), "width": Int(size.width), "height": Int(size.height),
                                 "started": Int(started.timeIntervalSince1970), "has": isPersons ? "person" : "task", "viewed": window != nil, "build": buildMark]
        if let b = browser, !b.isTerminated { st["browser"] = Int(b.processIdentifier) }
        if asleep != nil { st["asleep"] = true }
        if let own = ownProgram { st["program"] = own }
        if !ownChat.isEmpty { st["chat"] = ownChat }
        if let d = try? JSONSerialization.data(withJSONObject: st) {
            try? d.write(to: URL(fileURLWithPath: statePath(name)), options: .atomic)
            chmod(statePath(name), 0o600)
        }
    }

    /// What is open here, by process, for `reap` to close should this program be killed outright.
    private func savePids() {
        var pids = apps.filter { !$0.isTerminated }.map { $0.processIdentifier }
        if let b = browser, !b.isTerminated { pids.append(b.processIdentifier) }
        try? pids.map(String.init).joined(separator: "\n").write(toFile: pidsPath(name), atomically: true, encoding: .utf8)
    }

    private var isEnding = false
    /// `by`: "person" when they stopped every screen at once from the panel (`screen stop-all`)
    func end(by: String = "") async {
        if isEnding { return }
        isEnding = true
        record(["do": "stop", "by": by], ["ok": true, "text": by == "person" ? "the person stopped every screen" : "the screen is removed"])
        stopDrawing(); window?.orderOut(nil)
        // what is open here closes first, or it would land on the person's screen as this one goes
        browser?.terminate()
        for a in apps { a.terminate() }
        for _ in 0..<30 {
            if (browser?.isTerminated ?? true) && apps.allSatisfy({ $0.isTerminated }) { break }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        if let b = browser, !b.isTerminated { b.forceTerminate() }
        for a in apps where !a.isTerminated { a.forceTerminate() }
        if !usesKept, !profile.isEmpty { keepCopy(profile) }
        for w in waiters + closers { w(["ok": false, "text": "the screen was removed"]) }
        display = nil
        unlink(socketPath(name)); unlink(statePath(name)); unlink(pidsPath(name)); unlink(logPath)
        if asleep != nil, usesKept { try? FileManager.default.removeItem(atPath: "\(profile)/SingletonLock") }
        if let own = ownProgram { removeOwn(own) }
        say(by == "person" ? "The person stopped every task's screen at once from the panel, so this one is removed and what was open on it closed. Do not start it again unless they ask you to: carry on without it, and say in your report which step was left undone" : "The screen is removed")
        exit(0)
    }

    // MARK: answering

    private func serve() {
        let path = socketPath(name)
        unlink(path)
        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        var a = unixAddress(path)
        let ok = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.bind(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
        guard ok == 0, listen(fd, 16) == 0 else { fail("screen: could not listen at \(path)") }
        chmod(path, 0o600)
        let src = DispatchSource.makeReadSource(fileDescriptor: fd, queue: .main)
        src.setEventHandler { [weak self] in
            let c = accept(fd, nil, nil)
            guard c >= 0 else { return }
            var one: Int32 = 1; setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &one, socklen_t(MemoryLayout<Int32>.size))
            DispatchQueue.global().async {
                var got = Data(); var buf = [UInt8](repeating: 0, count: 65536)
                while !got.contains(10) { let n = read(c, &buf, buf.count); if n <= 0 { break }; got.append(buf, count: n) }
                let req = (try? JSONSerialization.jsonObject(with: got)) as? [String: Any] ?? [:]
                Task { @MainActor in
                    guard let self else { close(c); return }
                    let res = await self.answer(req)
                    let out = (try? JSONSerialization.data(withJSONObject: res)) ?? Data()
                    out.withUnsafeBytes { _ = write(c, $0.baseAddress, out.count) }
                    close(c)
                    if req["do"] as? String == "stop", res["theirs"] == nil { await self.end(by: req["by"] as? String ?? "") }
                }
            }
        }
        src.resume(); listener = src
    }

    private func answer(_ req: [String: Any]) async -> [String: Any] {
        let verb = req["do"] as? String ?? ""
        // a task of another chat is answered nothing and does nothing here, whatever it asks: the screen is its own task's alone
        // (the person's Stop all screens ends every chat's, and anyone may ask whether it is there)
        if let from = req["chat"] as? String, !from.isEmpty, !ownChat.isEmpty, from != ownChat, verb != "info", !(verb == "stop" && req["by"] as? String == "person") {
            return ["ok": false, "code": 4, "theirs": true, "text": "\"\(name)\" is the screen of a task in another chat, and stays that task's: nothing was done there. Start a screen of your own under another name, in the background: screen \(name)-2 start"]
        }
        // (their window's own asks are none of the task's work on the screen)
        guard !["info", "stop", "closing", "hide", "person-close"].contains(verb) else { return await act(req) }
        // (nor is the picture a card takes of the screen for the person: hooks/confirm.ts screenShot)
        if verb == "shot", isCards(req["path"] as? String ?? "") { _ = await rouse(); return await act(req) }
        usedAt = Date(); pace()
        steps += 1
        defer { steps -= 1; usedAt = Date() }
        if isSaidUnused { say("The task is at work on the screen") }
        // its browser, hidden or closed while nobody used the screen, is there again before anything is asked of it; for the
        // person's window, behind it once it is open, where they see it come back (9 Dec: a closed one kept View screen waiting
        // five seconds and more, the window coming only once the browser had its pages again)
        // (one opened for their hands, for a step only they can do there, waits for it as before: the step needs its page)
        let isView = verb == "view" && req["control"] as? Bool != true
        let note = isView ? "" : await rouse(startsIt: !["accounts", "wait", "back", "person-close", "app", "menu"].contains(verb))
        // (what the person had in front and where their pointer was, to see that no press of the task's reached their own screen)
        let guarded = guardedVerbs.contains(verb) && !isPersons && req["pointer"] as? Bool != true
        let frontBefore = guarded ? NSWorkspace.shared.frontmostApplication : nil, pointerBefore = guarded ? CGEvent(source: nil)?.location : nil
        var res = await act(req)
        if guarded, let warn = personGuard(frontBefore, pointerBefore) { res["text"] = (res["text"] as? String ?? "") + "\n" + warn; res["reached"] = true }
        if recorded != nil, res["ok"] as? Bool == true, let line = lineOf(req) { keep(line) }
        if verb != "do", guardedVerbs.contains(verb) || ["browser", "app"].contains(verb), res["ok"] as? Bool == true { filmFrame(lineOf(req) ?? verb) }
        if !sealedValues.isEmpty, let clean = unsaid(res) as? [String: Any] { res = clean }
        usedAt = Date()
        if isView { Task { @MainActor in let n = await self.rouse(); if !n.isEmpty { self.rousedNote = n } } }
        if !note.isEmpty { res["note"] = note } else if !isView, !rousedNote.isEmpty { res["note"] = rousedNote; rousedNote = "" }
        if loggedVerbs.contains(verb) { record(req, res) }
        return res
    }

    private let loggedVerbs: Set<String> = ["click", "hover", "set", "drag", "stroke", "do", "restore", "scroll", "type", "key", "browser", "app", "js", "menu", "tab", "view", "back"]
    /// The saved log of what was done on the task screens of this Mac (actions.log beside them, one line of JSON each, kept
    /// after the screen and the task are gone): each press, key, typing, page, app and menu item, what came of it, what waited
    /// for the person and what they confirmed. Typing from the keychain, or asked to be quiet, is kept as a count of characters.
    func record(_ req: [String: Any], _ res: [String: Any]) {
        let verb = req["do"] as? String ?? ""
        var o: [String: Any] = ["at": ISO8601DateFormatter().string(from: Date()), "screen": name, "do": verb, "ok": res["ok"] as? Bool == true]
        if let c = res["code"] as? Int { o["code"] = c }
        if res["reached"] as? Bool == true { o["reached"] = "the person's own screen: put back" }
        for k in ["words", "near", "x", "y", "x2", "y2", "keys", "path", "app", "args", "url", "from", "to", "value", "over", "dy", "until", "what", "by", "right", "double", "pointer"] {
            if k == "value", req["quiet"] as? Bool == true { continue }
            if let v = req[k], !(v is NSNull), !((v as? Bool) == false), !((v as? String) == ""), !((v as? [Any])?.isEmpty ?? false) { o[k] = v }
        }
        if let t = req["text"] as? String { o["text"] = req["quiet"] as? Bool == true ? "(\(t.count) characters, not kept here)" : String(t.prefix(300)) }
        if let c = req["code"] as? String { o["script"] = String(c.prefix(300)) }
        if let p = req["plan"] as? String { o["plan"] = String(p.prefix(300)) }
        o["said"] = String((res["text"] as? String ?? "").split(separator: "\n").first.map(String.init)?.prefix(300) ?? "")
        let path = "\(screensDir)/actions.log"
        if let size = (try? FileManager.default.attributesOfItem(atPath: path))?[.size] as? Int, size > 4_000_000 {
            try? FileManager.default.removeItem(atPath: "\(screensDir)/actions.1.log")
            try? FileManager.default.moveItem(atPath: path, toPath: "\(screensDir)/actions.1.log")
        }
        guard let line = (jsonLine(o) + "\n").data(using: .utf8) else { return }
        if !FileManager.default.fileExists(atPath: path) { FileManager.default.createFile(atPath: path, contents: nil, attributes: [.posixPermissions: 0o600]) }
        guard let f = FileHandle(forWritingAtPath: path) else { return }
        f.seekToEndOfFile(); f.write(line); try? f.close()
    }
    private func act(_ req: [String: Any]) async -> [String: Any] {
        let verb = req["do"] as? String ?? ""
        func num(_ k: String) -> CGFloat { CGFloat((req[k] as? NSNumber)?.doubleValue ?? 0) }
        let handVerbs = ["click", "move", "hover", "set", "tab", "drag", "stroke", "do", "restore", "scroll", "type", "key", "browser", "app", "js", "menu"]
        if isPersons, handVerbs.contains(verb) {
            return ["ok": false, "code": 3, "text": "the person has this screen now. Carry on once they hand it back: `screen \(name) wait` ends then"]
        }
        // (a step of the task's under way, and two seconds after it, is when an app of the screen may come in front by itself)
        let acts = handVerbs.contains(verb)
        if acts { actedAt = Date(); acting += 1 }
        defer { if acts { acting -= 1; actedAt = Date() } }
        // (an app or a page the task opens may come in front by itself as it starts: not the person turning to it)
        let starts = ["browser", "app", "menu"].contains(verb)
        if starts { starting += 1; startedAt = Date() }
        defer { if starts { starting -= 1; startedAt = Date() } }
        if ["type", "set", "key"].contains(verb) { typedAt = (Date(), lastEye?.url ?? "") }
        let isQuiet = req["quiet"] as? Bool == true
        do {
            switch verb {
            case "shot":
                let path = req["path"] as? String ?? "", full = req["full"] as? Bool == true
                var img = try await picture(), more = "", fit = !full && !isCards(path)
                let perPixel = Double(size.width) / Double(max(1, img.width))
                if !sealedValues.isEmpty {
                    // the fields that hold what the person typed in their form are covered in every picture
                    let held = await parts().parts.filter { ["field", "date field", "time field"].contains($0.kind) && $0.r.width > 0 && holdsSealed($0.state) }.map(\.r)
                    if !held.isEmpty, let m = covered(img, held, scale: CGFloat(img.width) / max(1, size.width)) { img = m }
                }
                if let o = req["over"] as? [String: Any], let ref = loadPicture(o["path"] as? String ?? ""), let r = (o["box"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), r.count == 4 {
                    // a reference laid faintly over a part of the screen, in the picture only, to set a drawing against it
                    guard let m = overlaid(img, ref, CGRect(x: r[0], y: r[1], width: r[2], height: r[3]), alpha: CGFloat((o["opacity"] as? NSNumber)?.doubleValue ?? 0.4), scale: CGFloat(img.width) / max(1, size.width)) else { throw Trouble("could not draw on the picture") }
                    img = m; more = ", \((o["path"] as? String ?? "").split(separator: "/").last ?? "the reference") laid over \(Int(r[2])) x \(Int(r[3])) at \(Int(r[0])),\(Int(r[1]))"
                }
                if req["changed"] as? Bool == true {
                    fit = false
                    // only what changed since the last plan began or the last picture, whichever came last, drawn large
                    let base = planFromAt > (lastShot?.at ?? .distantPast) ? planFrom : lastShot?.img, since = planFromAt > (lastShot?.at ?? .distantPast) ? "the last plan began" : "your last picture"
                    guard let base, let d = pictureChange(base, img, threshold: 6) else { return ["ok": true, "text": base == nil ? "there is no earlier picture to compare with: take one, or run a plan, first" : "nothing changed since \(since): no picture written"] }
                    let region = d.box.insetBy(dx: -max(16, d.box.width * 0.08), dy: -max(16, d.box.height * 0.08))
                    guard let big = zoomed(img, region, most: full ? nil : shotMost) else { throw Trouble("could not draw that part large") }
                    lastShot = (img, Date())
                    img = big; more += ": what changed since \(since), \(Int(d.box.width)) x \(Int(d.box.height)) around \(Int(d.box.midX)),\(Int(d.box.midY)), drawn large with the screen's own X along its top and Y down its left side"
                } else if let z = (req["zoom"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), z.count >= 2 {
                    // a part of the screen drawn large, for what is too small to tell apart or to aim at
                    let w = z.count >= 4 ? max(z[2], 40) : 320, h = z.count >= 4 ? max(z[3], 30) : 200
                    guard let big = zoomed(img, CGRect(x: z[0] - w / 2, y: z[1] - h / 2, width: w, height: h)) else { throw Trouble("no part of the screen is around \(Int(z[0])),\(Int(z[1])) to draw large") }
                    img = big; fit = false; more = ": the \(Int(w)) x \(Int(h)) around \(Int(z[0])),\(Int(z[1])) drawn large, the screen's own X along its top and Y down its left side, for `click X Y`"
                } else if let b = (req["box"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), b.count == 4 {
                    // the part a press would land on, outlined, for the picture on the person's card (Codopus's confirm cards)
                    guard let m = outlined(img, CGRect(x: b[0], y: b[1], width: b[2], height: b[3]), scale: CGFloat(img.width) / max(1, size.width)) else { throw Trouble("could not draw on the picture") }
                    img = m; more = ", the part at \(Int(b[0])),\(Int(b[1])) size \(Int(b[2]))x\(Int(b[3])) outlined"
                } else if req["marks"] as? Bool == true {
                    // a number on each part that takes a press or typing, and what each number is
                    let ps = await parts().parts.filter { $0.isShown && !["window", "text", "heading", "picture", "table", "dialog", "scrolling area", "busy sign"].contains($0.kind) }.prefix(150)
                    guard let m = marked(img, ps.map { ($0.ref, $0.r) }) else { throw Trouble("could not draw on the picture") }
                    img = m; fit = fit && marksFit; more = ", each part that takes a press or typing marked with its short name, which `click` takes (click e12):\n" + ps.map { "  \($0.line)" }.joined(separator: "\n")
                } else if !isCards(path) {
                    // (8 Dec, the person: "it seems to take a lot of screenshots ... Wouldn't an agent just prefer to receive ... the
                    // different state of the screen as text"; a task had read eleven pictures of a support chat to see whether a
                    // reply had come, against five readings of the page) A picture of the screen taken again says in words what is
                    // other than in the one before, so it is read only when those words do not tell enough
                    if let l = lastShot, Date().timeIntervalSince(l.at) < 900, l.img.width == img.width, l.img.height == img.height {
                        let ago = spell(Date().timeIntervalSince(l.at))
                        if let d = pictureChange(l.img, img), d.count >= 12 {
                            if d.box.width * d.box.height > 0.6 * CGFloat(img.width * img.height) {
                                more = "\nmost of the screen is other than in your last picture, \(ago) ago: `screen \(name) look` reads what is on it now as words"
                            } else {
                                let lines = wordsDrawn(img, in: d.box.insetBy(dx: -8, dy: -8)).prefix(12).map { "\n  \"\(oneLine($0.text, 160))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }
                                more = "\nother than in your last picture, \(ago) ago, is only the part around \(Int(d.box.midX)),\(Int(d.box.midY)) (\(Int(d.box.width)) x \(Int(d.box.height)))" + (lines.isEmpty ? ", where nothing reads as words" : ", where it reads now:" + lines.joined())
                            }
                        } else {
                            more = "\nthe screen shows the same as in your last picture, \(ago) ago: nothing new is in this one, so it need not be read. `screen \(name) look WORDS --wait 60` waits for words to show, and each step's answer says what changed"
                        }
                    }
                    lastShot = (img, Date())
                }
                if let path = req["beside"] as? String, !path.isEmpty {
                    guard let ref = loadPicture(path), let m = besides(img, ref) else { throw Trouble("could not read \(path) to set beside the picture") }
                    img = m; more += ", beside \(path.split(separator: "/").last ?? "the reference") at the same height"
                }
                // (its folder is made when it is not there yet: 10 Dec, a task's first picture failed "could not write" for want of it)
                try? FileManager.default.createDirectory(atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
                // (10 Dec: a picture of the whole screen is written at most 1024 wide unless --full, about 870 tokens for a 1280 by
                // 800 screen against 1,365; the screen's X and Y stay what every answer and `click X Y` use)
                var smaller = ""
                if fit, max(img.width, img.height) > shotMost, let small = fitted(img, most: shotMost) {
                    let k = Double(img.width) / Double(max(1, small.width)) * perPixel
                    smaller = ", the \(Int(size.width))x\(Int(size.height)) screen drawn smaller: a point measured on it times \(String(format: "%.3g", k)) is the screen's X and Y (--full: its own size)"
                    img = small
                }
                let jpeg = path.lowercased().hasSuffix(".jpg") || path.lowercased().hasSuffix(".jpeg")
                guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, (jpeg ? "public.jpeg" : "public.png") as CFString, 1, nil) else { throw Trouble("could not write \(path)") }
                CGImageDestinationAddImage(dest, img, jpeg ? [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary : nil)
                guard CGImageDestinationFinalize(dest) else { throw Trouble("could not write \(path)") }
                say("Took a picture of the screen")
                return ["ok": true, "text": "wrote \(path) \(img.width)x\(img.height)\(smaller)\(more)"]
            case "windows":
                pullAll()
                let here = windowsHere().filter { (0..<20).contains($0.layer) }
                let rows = here.map { "\($0.owner): \($0.name.isEmpty ? "a window" : $0.name) at \(Int($0.r.minX - bounds.minX)),\(Int($0.r.minY - bounds.minY)) size \(Int($0.r.width))x\(Int($0.r.height))" }
                let text = (rows.isEmpty ? "nothing is open on the screen" : rows.joined(separator: "\n")) + awaySaid()
                guard req["json"] as? Bool == true else { return ["ok": true, "text": text] }
                // (as JSON, what shows and what is elsewhere by app, which the task's notes are read against)
                let shown = taskApps().map { a -> [String: Any] in
                    let pid = a.processIdentifier
                    return ["app": a.localizedName ?? "", "shows": here.contains { $0.pid == pid || self.helpers.contains($0.pid) && responsibleFor?($0.pid) == pid }]
                }
                return ["ok": true, "text": text, "apps": shown, "away": away().map { ["app": $0.app, "name": $0.name] }, "here": here.map { ["app": $0.owner, "name": $0.name] }]
            case "info":
                var t = "screen \(name): \(Int(size.width))x\(Int(size.height)), \(isPersons ? "the person has it" : "the task has it")\(window != nil ? ", the person's window is open" : "")"
                if let b = browser, !b.isTerminated { t += "\nbrowser: \(b.localizedName ?? "open")" + (isResting ? ", drawing nothing while nobody uses the screen" : "") }
                if asleep != nil { t += "\nbrowser: closed while nobody uses the screen, opened again with its pages at the task's next step" }
                if let w = window, let g = glass {
                    let f = w.frame, top = NSScreen.screens.first?.frame.height ?? 0
                    let at = g.convert(NSPoint(x: 0, y: g.bounds.height), to: nil), on = w.convertPoint(toScreen: at)
                    t += "\nwindow: \(Int(f.minX)),\(Int(top - f.maxY)) size \(Int(f.width))x\(Int(f.height)), its picture at \(Int(on.x)),\(Int(top - on.y)) size \(Int(g.bounds.width))x\(Int(g.bounds.height))"
                }
                return ["ok": true, "text": t]
            case "look":
                let words = req["words"] as? String ?? "", until = Date().addingTimeInterval(min(Double(num("wait")), 30)), isGone = req["gone"] as? Bool == true
                // with no words, the wait is for the page to be done with what it is doing
                if words.isEmpty, num("wait") > 0 { await settle(most: min(Double(num("wait")), 30), least: 0.1) }
                while true {
                    let text = await look(words, all: req["all"] as? Bool == true, whole: req["whole"] as? Bool == true)
                    // (gone is gone at two readings: what a press has just set off shows a moment after the press)
                    if isGone { if text == nil, await { try? await Task.sleep(nanoseconds: 500_000_000); return await look(words, all: false) == nil }() { return ["ok": true, "text": "nothing on the screen reads \"\(words)\" now"] } }
                    else if let text {
                        guard req["json"] as? Bool == true else { return ["ok": true, "text": text] }
                        let want = words.lowercased(), every = req["all"] as? Bool == true
                        let ps = lastRead.filter { $0.kind == "window" || (want.isEmpty ? ($0.isShown || $0.isSaidOnly || every) : ($0.words.lowercased().contains(want) || "\($0.kind) \($0.name)".lowercased().contains(want))) }
                        return ["ok": true, "text": text, "parts": ps.prefix(600).map(\.json)]
                    }
                    if Date() >= until { break }
                    if !isPersons, ownBars.isEmpty { await wake() }
                    try? await Task.sleep(nanoseconds: 300_000_000)
                }
                if isGone { return ["ok": false, "text": "\"\(words)\" still shows\(num("wait") > 0 ? ", \(Int(num("wait"))) seconds on" : "")"] }
                return ["ok": false, "text": (words.isEmpty ? "nothing is open on the screen to read" : "nothing on the screen reads \"\(words)\"\(num("wait") > 0 ? ", \(Int(num("wait"))) seconds on" : ""): `screen \(name) look` reads all there is") + awaySaid()]
            case "click":
                let before = isQuiet ? nil : await snap()
                var p = CGPoint(x: num("x"), y: num("y")), named = "", note = ""
                if let spec = req["in"] as? String, !spec.isEmpty, req["words"] == nil { let o = try await originOf(spec); p.x += o.x; p.y += o.y }
                if let words = req["words"] as? String {
                    let part = try await find(words, in: before?.parts, near: req["near"] as? String ?? "")
                    p = part.at; named = part.said
                    if let q = part.part, !q.isEnabled { note = "\n(it is greyed out: the page takes no press on it until it is not)" }
                }
                if let refused = await held(.click(p), read: before?.parts) { return refused }
                var flags = CGEventFlags()
                for m in req["with"] as? [String] ?? [] { flags.insert(m == "shift" ? .maskShift : m == "cmd" ? .maskCommand : m == "alt" ? .maskAlternate : .maskControl) }
                var said = try await click(p, right: req["right"] as? Bool == true, count: req["triple"] as? Bool == true ? 3 : req["double"] as? Bool == true ? 2 : 1, reader: req["reader"] as? Bool == true, pointer: req["pointer"] as? Bool == true, flags: flags)
                if !named.isEmpty { said = "\(named): \(said)" } else if let before { said += whatAt(p, before.parts) }
                said += note
                unhover()
                if let before { said += await changes(since: before) }
                return ["ok": true, "text": said]
            case "move", "hover":
                // the pointer rests on a part, as a hand's does to see what a page shows only then: a menu, a tooltip
                let before = isQuiet || verb == "move" ? nil : await snap()
                var p = CGPoint(x: num("x"), y: num("y")), named = ""
                if let words = req["words"] as? String { let part = try await find(words, in: before?.parts); p = part.at; named = part.said }
                try await hover(p)
                guard let before else { return ["ok": true, "text": ""] }
                return ["ok": true, "text": (named.isEmpty ? "" : named + ": ") + "the pointer rests at \(Int(p.x)),\(Int(p.y))" + (named.isEmpty ? whatAt(p, before.parts) : "") + (await changes(since: before, nothing: "resting the pointer there shows nothing more"))]
            case "set":
                if isQuiet { return ["ok": true, "text": try await fill(req["words"] as? String ?? "", with: req["value"] as? String ?? "")] }
                let before = await snap()
                let said = try await set(req["words"] as? String ?? "", to: req["value"] as? String ?? "", before)
                return ["ok": true, "text": said + (await changes(since: before, butCursor: true, nothing: "the page shows no other change"))]
            case "tabs", "tab":
                let tabs = await parts(all: true, page: false).parts.filter { $0.kind == "tab" && !$0.inPage }
                guard !tabs.isEmpty else { throw Trouble("its browser has no tabs open: `screen \(name) browser URL` opens it") }
                if verb == "tab" {
                    let want = (req["words"] as? String ?? "").lowercased()
                    let i = Int(want).map { $0 - 1 } ?? tabs.firstIndex(where: { $0.name.lowercased() == want }) ?? tabs.firstIndex(where: { $0.name.lowercased().contains(want) }) ?? -1
                    guard tabs.indices.contains(i), let el = tabs[i].el else { throw Trouble("no tab \"\(want)\": the tabs are\n" + tabs.enumerated().map { "  \($0.offset + 1)  \"\($0.element.name)\"" }.joined(separator: "\n")) }
                    AXUIElementPerformAction(el, kAXPressAction as CFString)
                    await settle(most: 3)
                    say("Went to another tab")
                    return ["ok": true, "text": "the tab in front is now \"\(tabs[i].name)\"" + (eye().map { ", its page \(oneLine($0.url, 160))" } ?? "")]
                }
                return ["ok": true, "text": tabs.enumerated().map { "\($0.offset + 1)  \"\($0.element.name)\"\($0.element.state.contains("chosen") ? ", in front" : "")" }.joined(separator: "\n") + "\n`screen \(name) tab N` or `tab WORDS` brings one in front"]
            case "drag":
                let before = isQuiet ? nil : await snap()
                var a = CGPoint(x: num("x"), y: num("y")), b = CGPoint(x: num("x2"), y: num("y2")), named = ""
                // a stroke through more than two points (10 Dec, the person on a portrait that took 657 presses and 80 drags:
                // a curve was drawn as many straight drags, or as a polygon's points pressed one by one)
                var path = ((req["path"] as? [[Double]]) ?? []).filter { $0.count == 2 }.map { CGPoint(x: $0[0], y: $0[1]) }
                if let spec = req["in"] as? String, !spec.isEmpty, req["from"] == nil {
                    let o = try await originOf(spec)
                    a.x += o.x; a.y += o.y; b.x += o.x; b.y += o.y
                    path = path.map { CGPoint(x: $0.x + o.x, y: $0.y + o.y) }
                }
                if let from = req["from"] as? String, let to = req["to"] as? String {
                    let f = try await find(from, in: before?.parts), t = try await find(to, in: before?.parts)
                    a = f.at; b = t.at; named = "\(f.said) to \(t.said): "
                }
                if path.count >= 2 { a = path[0]; b = path[path.count - 1] } else { path = [a, b] }
                var flags = CGEventFlags()
                for m in req["with"] as? [String] ?? [] { flags.insert(m == "shift" ? .maskShift : m == "cmd" ? .maskCommand : m == "alt" ? .maskAlternate : .maskControl) }
                // the points the hand passes through: a straight drag in 20 steps as before; a longer stroke a step every few
                // pixels of each of its pieces, so a drawing program joins them as the curve they make
                var steps: [CGPoint] = []
                if path.count == 2 { steps = (1...20).map { i in CGPoint(x: a.x + (b.x - a.x) * CGFloat(i) / 20, y: a.y + (b.y - a.y) * CGFloat(i) / 20) } }
                else {
                    for (u, v) in zip(path, path.dropFirst()) {
                        let n = max(1, min(40, Int((hypot(v.x - u.x, v.y - u.y) / 6).rounded(.up))))
                        steps += (1...n).map { i in CGPoint(x: u.x + (v.x - u.x) * CGFloat(i) / CGFloat(n), y: u.y + (v.y - u.y) * CGFloat(i) / CGFloat(n)) }
                    }
                }
                var said = path.count > 2 ? "dragged through \(path.count) points" : "dragged"
                if req["pointer"] as? Bool == true {
                    let points = path.count == 2 ? (0...24).map { i in CGPoint(x: a.x + (b.x - a.x) * CGFloat(i) / 24, y: a.y + (b.y - a.y) * CGFloat(i) / 24) } : [a] + steps
                    try await borrowed(at: a) { personDrag(points, asTask: true) }
                    said += ", with the person's pointer borrowed for a moment"
                } else if path.count == 2, flags.isEmpty, let from = inPage(a), let to = inPage(b), inPage(js: dropScript(from, to)) == "dropped" {
                    // a part a page lets be dragged its own way is carried by the Mac itself, which follows only the Mac's own
                    // pointer: the page is told of the drag and the drop as the browser tells it
                    said = "dragged and dropped (the page was told of the drag and the drop, as it takes this kind only so from here; if it did not take it, `--pointer` does it with the person's pointer)"
                } else {
                    try await pointer("mouseMoved", at: a, buttons: 0, flags: flags)
                    try? await Task.sleep(nanoseconds: 20_000_000)
                    try await pointer("mousePressed", at: a, buttons: 1, flags: flags)
                    // held a moment before it moves, as a hand holds: a page still ending a turn of the wheel drops what was
                    // picked up sooner (8 Dec: two drags in four, each straight after a scroll, moved one step and no more)
                    try? await Task.sleep(nanoseconds: 160_000_000)
                    for q in steps {
                        try await pointer("mouseMoved", at: q, buttons: 1, flags: flags)
                        try? await Task.sleep(nanoseconds: path.count == 2 ? 20_000_000 : 10_000_000)
                    }
                    // it rests where it ends before it lets go, as a hand does: a page drops what it holds where it last saw it move
                    try? await Task.sleep(nanoseconds: 60_000_000)
                    try await pointer("mouseMoved", at: b, buttons: 1, flags: flags)
                    try? await Task.sleep(nanoseconds: 60_000_000)
                    try await pointer("mouseReleased", at: b, buttons: 0, flags: flags)
                }
                say("Dragged across the screen")
                unhover()
                if let before { said += await changes(since: before, nothing: "the drag moved nothing. If it should have, `drag ... --pointer` does it with the person's pointer") }
                return ["ok": true, "text": named + said]
            case "scroll":
                let before = isQuiet ? nil : await snap()
                var p = CGPoint(x: num("x"), y: num("y"))
                if let over = req["over"] as? String, !over.isEmpty { p = try await find(over, in: before?.parts).at }
                else if req["x"] == nil { p = pageArea.map { CGPoint(x: $0.r.midX, y: $0.r.midY) } ?? CGPoint(x: size.width / 2, y: size.height / 2) }
                let to = req["to"] as? String ?? ""
                if let words = req["until"] as? String, !words.isEmpty { return ["ok": true, "text": try await scroll(at: p, until: words, up: num("dy") < 0 || to == "top")] }
                if !to.isEmpty { try await scroll(at: p, to: to) } else { try await scroll(at: p, dx: num("dx"), dy: num("dy")) }
                var said = "scrolled"
                if let before { said += await changes(since: before, nothing: "nothing scrolled. What is at \(Int(p.x)),\(Int(p.y)) is at its end that way, or does not scroll: put the wheel over the list or frame that does") }
                return ["ok": true, "text": said]
            case "type":
                let text = req["text"] as? String ?? ""
                if let refused = await held(.type(text)) { return refused }
                let before = isQuiet ? nil : await snap()
                try await type(text)
                say("Typed \(text.count) characters")
                var said = "typed \(text.count) characters"
                if let before { said += await typedInto() + changes(since: before, butCursor: true) }
                return ["ok": true, "text": said]
            case "key":
                if let refused = await held(.key(req["keys"] as? [String] ?? [])) { return refused }
                let before = isQuiet ? nil : await snap()
                for w in req["keys"] as? [String] ?? [] {
                    guard let st = stroke(w) else { throw Trouble("no key \"\(w)\": a key is \(keyNamesSaid)") }
                    try await press(st)
                    say("Pressed \(w)")
                }
                var said = "pressed"
                if let before { said += await changes(since: before) }
                return ["ok": true, "text": said]
            case "stroke", "colour-at":
                // a held press along points, or the colours at points, in the words a plan's line takes
                var ws = req["words"] as? [String] ?? [], origin = CGPoint.zero, sk: Skill? = nil
                if let i = ws.firstIndex(of: "--in"), i + 1 < ws.count { origin = try await originOf(ws[i + 1]); ws.removeSubrange(i...(i + 1)) }
                if verb == "colour-at" { return ["ok": true, "text": try await planStep(["colour-at"] + ws, origin: &origin, skill: &sk, depth: 0).replacingOccurrences(of: "; ", with: "\n")] }
                let before = isQuiet ? nil : await snap()
                var said = try await planStep(["stroke"] + ws, origin: &origin, skill: &sk, depth: 0)
                say("Drew a stroke")
                unhover()
                if let before { said += await changes(since: before, nothing: "the stroke changed nothing: it may be off the drawing, or the same colour as what is under it") }
                return ["ok": true, "text": said]
            case "do":
                return await runPlan(req)
            case "film":
                return ["ok": true, "text": try filmAnswer()]
            case "skill":
                return ["ok": true, "text": try skillAnswer(req["words"] as? [String] ?? [])]
            case "record":
                return ["ok": true, "text": try recordAnswer(req["words"] as? [String] ?? [])]
            case "checkpoint":
                return ["ok": true, "text": try await checkpoint((req["words"] as? [String])?.first ?? "start")]
            case "restore":
                return ["ok": true, "text": try await restore((req["words"] as? [String])?.first ?? "start")]
            case "accounts":
                return ["ok": true, "text": accounts()]
            case "browser":
                if let u = req["url"] as? String, let refused = await held(.page(u)) { return refused }
                let wasOpen = browser.map { !$0.isTerminated } ?? false
                var said = try await openBrowser(req["url"] as? String, isNew: req["new"] as? Bool == true, as: req["as"] as? String ?? "")
                mark("browser: open")
                // and the page is given the time to load before the task is told it is there (a browser just started shows no
                // earlier page that could be taken for the new one, so its page is asked at once)
                if req["url"] != nil, let e = await settle(most: 8, least: wasOpen ? 0.8 : 0.1) {
                    mark("browser: page settled")
                    // (and its parts are read once, as the browser names a new page's parts fully only at the second reading)
                    // (read until two readings agree: a slider's range, a table's rows and a pressable part come a moment later)
                    var was = await parts(within: 2).parts.map(\.words)
                    let until = Date().addingTimeInterval(4)
                    while Date() < until {
                        try? await Task.sleep(nanoseconds: 200_000_000)
                        let now = await parts(within: 2).parts.map(\.words)
                        if now == was { break }
                        was = now
                    }
                    said += e.isReady ? ": \"\(oneLine(e.title, 80))\" has loaded" + (e.url.hasPrefix((req["url"] as? String ?? "").prefix(12)) ? "" : ", at \(oneLine(e.url, 160))") : ", still loading: `screen \(name) look --wait` waits for it"
                    movingTold = ""
                    said += await news(eye(dev: 1))
                }
                if let host = (lastEye ?? eye()).flatMap({ URL(string: $0.url)?.host }) { said += skillNote(host) }
                return ["ok": true, "text": said]
            case "js":
                if let refused = await held(.js(req["code"] as? String ?? "")) { return refused }
                if await pageHoldsSealed() { return ["ok": false, "code": 2, "text": "this page holds details the person typed in a form of their own, which are never read back, so `js` waits until the page has sent or cleared them. Use look, click, set and key meanwhile"] }
                return ["ok": true, "text": try await script(req["code"] as? String ?? "")]
            case "aim":
                return try await aimAnswer(req)
            case "app":
                // (refused before the person is asked to allow it: it is never opened on a screen)
                if let u = appURL(req["app"] as? String ?? ""), Bundle(url: u)?.bundleIdentifier == "com.apple.finder" { throw Trouble(finderStays) }
                if let refused = await held(.open(req["app"] as? String ?? "", req["args"] as? [String] ?? [])) { return refused }
                let opened = try await openApp(req["app"] as? String ?? "", args: req["args"] as? [String] ?? [])
                return ["ok": true, "text": opened + skillNote(appURL(req["app"] as? String ?? "").map(appName) ?? (req["app"] as? String ?? ""))]
            case "menu":
                let path = req["path"] as? [String] ?? []
                if !path.isEmpty, let refused = await held(.menu(path)) { return refused }
                let before = path.isEmpty || isQuiet ? nil : await snap()
                var said = try await menu(path)
                if let before { pulls = 8; pullAll(); said += await changes(since: before) }
                return ["ok": true, "text": said]
            case "person-sees":
                // for tests: what the person's window shows of the screen now, written as a picture when a file is named
                guard window != nil, let g = glass else { return ["ok": false, "text": "the person's window is not open"] }
                var img: CGImage?
                if let c = g.layer?.contents {
                    if CFGetTypeID(c as CFTypeRef) == CGImage.typeID { img = (c as! CGImage) }
                    else if CFGetTypeID(c as CFTypeRef) == IOSurfaceGetTypeID() { let ci = CIImage(ioSurface: c as! IOSurfaceRef); img = CIContext().createCGImage(ci, from: ci.extent) }
                }
                guard let img else { return ["ok": false, "text": "the person's window shows nothing: no picture was put in it"] }
                if let path = req["path"] as? String, !path.isEmpty, let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil) {
                    CGImageDestinationAddImage(dest, img, nil); CGImageDestinationFinalize(dest)
                }
                // (and whether it is a window like their others: in the order of their windows, on one desktop)
                let normal = window.map { $0.level == .normal && !$0.collectionBehavior.contains(.canJoinAllSpaces) } ?? false
                return isDark(img) ? ["ok": false, "text": "the person's window is black"] : ["ok": true, "text": "the person's window shows the screen, \(img.width)x\(img.height)" + (normal ? ", a normal window on one desktop" : ", floating over every desktop")]
            case "view":
                if let t = req["title"] as? String, !t.isEmpty { title = t }
                try await view(control: req["control"] as? Bool == true)
                return ["ok": true, "text": "the person's window onto the screen is open"]
            case "wait":
                if !isPersons { return ["ok": true, "text": "the task has the screen"] }
                return await withCheckedContinuation { c in waiters.append { c.resume(returning: $0) } }
            case "closing":
                // ends when the person's window is closed, by Hide screen, its close button or the screen's end; at once when none is open
                if window == nil { return ["ok": true, "text": "no window is open"] }
                return await withCheckedContinuation { c in
                    var left = true
                    let once: ([String: Any]) -> Void = { if left { left = false; c.resume(returning: $0) } }
                    closers.append(once)
                    // (a long wait is cut and asked again by the caller: exit 8 says the window is still open)
                    Task { @MainActor in try? await Task.sleep(nanoseconds: 500_000_000_000); once(["ok": false, "code": 8, "text": "the window is still open"]) }
                }
            case "hide":
                window?.close()
                return ["ok": true, "text": "the person's window is closed"]
            case "person-close":
                // for tests: the person closes their window with its own close button
                window?.close()
                return ["ok": true, "text": "closed"]
            case "back":
                give(toPerson: false)
                return ["ok": true, "text": "the task has the screen"]
            case "person-click":
                // for tests: a press of the person's at a point of their window's picture, from its top left, played as theirs is
                guard isPersons, let g = glass, let p = g.onScreen(top: CGPoint(x: num("x"), y: num("y"))) else { throw Trouble("the person has no control, or that point is not on the picture") }
                return ["ok": true, "text": personClick(p, right: req["right"] as? Bool == true, count: req["double"] as? Bool == true ? 2 : 1)]
            case "person-type":
                // for tests: the person's own keyboard, which types into the app in front; refused unless that is the screen's
                guard isPersons else { throw Trouble("the person has no control") }
                func mineInFront() -> Bool { let f = NSWorkspace.shared.frontmostApplication?.processIdentifier; return taskApps().contains { $0.processIdentifier == f } }
                for _ in 0..<20 where !mineInFront() { try? await Task.sleep(nanoseconds: 100_000_000) }
                for unit in (req["text"] as? String ?? "").utf16 {
                    guard mineInFront() else { throw Trouble("the app in front is not the screen's") }
                    for down in [true, false] {
                        guard let e = CGEvent(keyboardEventSource: hands, virtualKey: 0, keyDown: down) else { continue }
                        var c = unit; e.keyboardSetUnicodeString(stringLength: 1, unicodeString: &c)
                        e.post(tap: .cghidEventTap)
                    }
                    try? await Task.sleep(nanoseconds: 10_000_000)
                }
                return ["ok": true, "text": "typed"]
            case "person-stray":
                // for tests: an app of the screen in front with no press of the person's into their window, as when it comes
                // there by itself long after the task's last step, and a key of the person's keyboard just then (F20, which no
                // app takes for anything): whether it was in front, and how many keys were kept from it
                guard let b = browser, !b.isTerminated else { throw Trouble("no browser is open") }
                func isFront() -> Bool { NSWorkspace.shared.frontmostApplication?.processIdentifier == b.processIdentifier }
                let was = keyGuard.kept
                actedAt = .distantPast
                isBorrowing = true
                bringFront(b.processIdentifier)
                for _ in 0..<30 where !isFront() { try? await Task.sleep(nanoseconds: 50_000_000) }
                let inFront = isFront()
                guardKeys()
                for down in [true, false] { CGEvent(keyboardEventSource: hands, virtualKey: 90, keyDown: down)?.post(tap: .cghidEventTap) }
                try? await Task.sleep(nanoseconds: 250_000_000)
                isBorrowing = false
                return ["ok": true, "text": "in front \(inFront ? "yes" : "no"), kept \(keyGuard.kept - was)"]
            case "person-busy":
                // for tests: the person at work in an app of their own presses with their mouse just as the screen's browser
                // comes in front by itself (a popup of the page's): on a window of their own app (`on` "theirs"), or anywhere
                // else during a step of the task's (`on` "elsewhere"). What is in front a moment later is theirs again, and no
                // copy of the browser is opened or brought in front for them; it answers what is in front and whether a copy came.
                guard let b = browser, !b.isTerminated else { throw Trouble("no browser is open") }
                let mine = Set(taskApps().map { $0.processIdentifier } + [getpid()])
                guard let before = NSWorkspace.shared.frontmostApplication, !mine.contains(before.processIdentifier), before.activationPolicy == .regular else { return ["ok": true, "text": "nothing of the person's is in front"] }
                let onTheirs = req["on"] as? String != "elsewhere"
                var at = CGPoint(x: bounds.midX, y: bounds.midY)
                if onTheirs {
                    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
                    let theirs = list.first { w in
                        guard (w[kCGWindowLayer as String] as? Int) == 0, let pid = w[kCGWindowOwnerPID as String] as? Int32, !mine.contains(pid), !isAnothersScreen(pid),
                              let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary), r.width >= 100, r.height >= 100,
                              NSRunningApplication(processIdentifier: pid)?.activationPolicy == .regular else { return false }
                        return isOnTheirWindow(CGPoint(x: r.midX, y: r.midY))
                    }
                    guard let w = theirs, let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary) else { return ["ok": true, "text": "nothing of the person's is open"] }
                    at = CGPoint(x: r.midX, y: r.midY)
                }
                let had = Set(NSWorkspace.shared.runningApplications.map { $0.processIdentifier })
                if onTheirs { actedAt = .distantPast } else { actedAt = Date(); acting += 1 }
                keyGuard.pretendDown(at: at)
                bringFront(b.processIdentifier)
                try? await Task.sleep(nanoseconds: 1_500_000_000)
                if !onTheirs { acting -= 1; actedAt = .distantPast }
                let now = NSWorkspace.shared.frontmostApplication
                let copies = NSWorkspace.shared.runningApplications.filter { $0.bundleIdentifier == b.bundleIdentifier && !mine.contains($0.processIdentifier) && !isAnothersScreen($0.processIdentifier) }
                let came = copies.contains { !had.contains($0.processIdentifier) || $0.processIdentifier == now?.processIdentifier }
                for f in copies where !had.contains(f.processIdentifier) { f.terminate() }
                if now?.processIdentifier != before.processIdentifier, !before.isTerminated { bringFront(before.processIdentifier, app: before) }
                let who = now?.processIdentifier == before.processIdentifier ? "theirs" : now?.processIdentifier == b.processIdentifier ? "the screen's browser" : (now?.localizedName ?? "nothing")
                return ["ok": true, "text": "in front: \(who); \(came ? "a copy of the browser came for them" : "no copy of the browser came")"]
            case "person-dock":
                // for tests: the person presses the Dock icon of an app of the screen, which brings that app forward and asks it to
                // show a window, as the Dock does. It answers what is in front then: the person's own copy of the app with its
                // window on their display, or the screen's copy, or their window onto the screen; and how many windows the
                // screen's copy has on the screen before and after. With `hold`, it stays so that many seconds (for a picture),
                // then the person's own app is in front again and a copy started for them is closed.
                let want = (req["app"] as? String ?? "").lowercased()
                guard let a = apps.first(where: { !$0.isTerminated && ($0.localizedName ?? "").lowercased() == want }) else { throw Trouble("no app \"\(want)\" is open on the screen") }
                let pid = a.processIdentifier, before = NSWorkspace.shared.frontmostApplication, viewed = window != nil
                let had = Set(NSWorkspace.shared.runningApplications.map { $0.processIdentifier })
                let here = { self.windowsHere().filter { $0.pid == pid && $0.layer == 0 }.count }
                let was = here()
                actedAt = .distantPast; startedAt = .distantPast; redirected = [:]
                forceTheirs = true
                bringFront(pid, app: a)
                let e = NSAppleEventDescriptor(eventClass: AEEventClass(kCoreEventClass), eventID: AEEventID(kAEReopenApplication), targetDescriptor: NSAppleEventDescriptor(processIdentifier: pid),
                                               returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
                _ = try? e.sendEvent(options: [.noReply], timeout: 2)
                func theirWindow(_ q: pid_t) -> (id: Int, r: CGRect)? {
                    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
                    // (on a display of the person's: not a task's screen, nor off every display as the Mac moves to the desktop it is on)
                    var n: UInt32 = 0; CGGetOnlineDisplayList(0, nil, &n)
                    var ids = [CGDirectDisplayID](repeating: 0, count: Int(n)); CGGetOnlineDisplayList(n, &ids, &n)
                    let theirs = ids.filter { CGDisplayVendorNumber($0) != 0xC0D0 && $0 != id }.map { CGDisplayBounds($0) }
                    for w in list where (w[kCGWindowOwnerPID as String] as? Int32) == q && (w[kCGWindowLayer as String] as? Int) == 0 {
                        guard let id = w[kCGWindowNumber as String] as? Int, let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary), r.width >= 100 else { continue }
                        if theirs.contains(where: { $0.contains(CGPoint(x: r.midX, y: r.midY)) }) { return (id, r) }
                    }
                    return nil
                }
                var front: NSRunningApplication?, win: (id: Int, r: CGRect)?
                for _ in 0..<150 {
                    try? await Task.sleep(nanoseconds: 100_000_000)
                    front = NSWorkspace.shared.frontmostApplication
                    if let f = front, f.processIdentifier != pid, f.bundleIdentifier == a.bundleIdentifier, let w = theirWindow(f.processIdentifier) { win = w; break }
                    if !viewed, window != nil, isDrawn(window!) { break }
                }
                forceTheirs = false
                try? await Task.sleep(nanoseconds: 300_000_000)
                let now = here()
                var text: String
                if let f = front, let win, f.processIdentifier != pid {
                    text = "in front: \(f.localizedName ?? want), the person's own copy (\(f.processIdentifier)\(had.contains(f.processIdentifier) ? ", already open" : ", started for them")), its window \(win.id) at \(Int(win.r.minX)),\(Int(win.r.minY)) on their display"
                } else if let w = window, !viewed {
                    text = "in front: the person's window onto the screen, window \(w.windowNumber)"
                } else {
                    text = "in front: \(front?.localizedName ?? "nothing")\(front?.processIdentifier == pid ? ", the screen's copy" : ""), with no window on the person's display"
                }
                text += "; the screen's copy has \(was) windows on the screen before, \(now) after"
                if let hold = (req["hold"] as? NSNumber)?.doubleValue, hold > 0 { try? await Task.sleep(nanoseconds: UInt64(hold * 1e9)) }
                for f in NSWorkspace.shared.runningApplications where f.bundleIdentifier == a.bundleIdentifier && f.processIdentifier != pid && !had.contains(f.processIdentifier) {
                    f.terminate()
                    for _ in 0..<30 where !f.isTerminated { try? await Task.sleep(nanoseconds: 100_000_000) }
                    if !f.isTerminated { f.forceTerminate() }
                }
                if !viewed { window?.close() }
                if let b = before, !b.isTerminated { bringFront(b.processIdentifier, app: b) }
                return ["ok": true, "text": text]
            case "log":
                guard let b = browser, !b.isTerminated else { throw Trouble("its browser is not open: `screen \(name) browser URL` opens it") }
                return ["ok": true, "text": pageLog(all: req["all"] as? Bool == true, words: req["words"] as? String ?? "")]
            case "watch":
                guard CGPreflightScreenCaptureAccess() else { throw Trouble("this app may not record the screen: allow it in System Settings, Privacy & Security, Screen & System Audio Recording") }
                let secs = min(max(Double(num("secs")), 0.3), 10), strip = req["strip"] as? String ?? "", d = id
                // the page keeps its own account of the same stretch: where each of its parts is at each frame it draws
                let hasPage = eye() != nil
                if hasPage { _ = inPage(js: watchStart.replacingOccurrences(of: "$MS", with: String(Int(secs * 1000)))) }
                let w: Watch? = await withCheckedContinuation { (c: CheckedContinuation<Watch?, Never>) in
                    let once = Once()
                    DispatchQueue.global(qos: .userInitiated).async { let w = film(display: d, seconds: secs, keeps: !strip.isEmpty); if once.first() { c.resume(returning: w) } }
                    DispatchQueue.main.asyncAfter(deadline: .now() + secs + 4) { if once.first() { c.resume(returning: nil) } }
                }
                var page: [String: Any] = [:]
                if hasPage {
                    for _ in 0..<10 {
                        if let got = inPage(js: watchRead), let o = (try? JSONSerialization.jsonObject(with: Data(got.utf8))) as? [String: Any] { page = o; if (o["done"] as? NSNumber)?.intValue == 1 { break } }
                        try? await Task.sleep(nanoseconds: 100_000_000)
                    }
                }
                guard let w else { throw Trouble("the Mac gave no pictures of the screen to watch") }
                say("Watched the screen move")
                return ["ok": true, "text": try watched(w, page, strip: strip, which: max(1, Int(num("place"))))]
            case "stop":
                return ["ok": true, "text": "the screen is removed"]
            default:
                return ["ok": false, "code": 2, "text": "no such thing to do: \(verb)"]
            }
        } catch {
            return ["ok": false, "text": "\(error)"]
        }
    }

    // MARK: pictures

    private func shown() async throws -> SCDisplay {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let d = content.displays.first(where: { $0.displayID == id }) else { throw Trouble("the screen is not there to take a picture of") }
        return d
    }
    private func setup(fps: Int32) -> SCStreamConfiguration {
        let c = SCStreamConfiguration()
        c.width = Int(size.width); c.height = Int(size.height); c.showsCursor = false
        c.minimumFrameInterval = CMTime(value: 1, timescale: fps); c.queueDepth = 3
        return c
    }
    /// The screen as it stands, read the Mac's older way: by this program, and when the Mac gives this program none, by a
    /// copy of it started for that one picture. (8 Dec, the person: "I was clicking here on View Screen, and it's not showing
    /// anything ... And then one did open after a really long time, and it was showing just a black screen": the Mac had
    /// stopped giving that screen's program any picture, by the stream, the newer way or the older, and kept it waiting
    /// seconds each time, while a program just started got one of the same screen in 45 ms.) Never on the main thread, and
    /// never waited for longer than a second here and three there: a press of the person's is answered meanwhile.
    // (CODOPUS_SCREEN_NOPICTURE, for tests: as when the Mac gives this program no picture and no stream)
    private var grabsOutside = env["CODOPUS_SCREEN_NOPICTURE"] != nil
    private var hasPicture = false
    private func pictureNow() async -> CGImage? {
        let d = id
        if !grabsOutside {
            let most: Double = hasPicture ? 1 : 4
            let here: CGImage? = await withCheckedContinuation { (c: CheckedContinuation<CGImage?, Never>) in
                let once = Once()
                DispatchQueue.global(qos: .userInitiated).async {
                    let img = displayImage?(d)?.takeRetainedValue(), isGood = (img?.width ?? 0) > 1
                    if once.first() { c.resume(returning: isGood ? img : nil) }
                    // (one that came too late came all the same: the Mac does give this program pictures)
                    else if isGood { Task { @MainActor [weak self] in if let self, self.grabsOutside, env["CODOPUS_SCREEN_NOPICTURE"] == nil { self.grabsOutside = false; self.hasPicture = true } } }
                }
                // (the Mac takes its time over the first picture of a program it has not seen at this place, as each screen's own copy is)
                DispatchQueue.main.asyncAfter(deadline: .now() + most) { if once.first() { c.resume(returning: nil) } }
            }
            if let here { hasPicture = true; return here }
            grabsOutside = true
            say("The Mac gives this program no picture of the screen: a copy of it reads each one from now on")
        }
        return await withCheckedContinuation { (c: CheckedContinuation<CGImage?, Never>) in
            let once = Once()
            let child = Process(), pipe = Pipe()
            // (this screen's own copy of the program: one run from the file every screen shares would take the others' pictures away)
            child.executableURL = URL(fileURLWithPath: Bundle.main.executablePath ?? CommandLine.arguments[0])
            child.arguments = ["grab", String(d)]
            child.standardInput = FileHandle.nullDevice; child.standardOutput = pipe; child.standardError = FileHandle.nullDevice
            guard (try? child.run()) != nil else { c.resume(returning: nil); return }
            DispatchQueue.global(qos: .userInitiated).async {
                let got = pipe.fileHandleForReading.readDataToEndOfFile()
                var img: CGImage?
                if let nl = got.firstIndex(of: 10) {
                    let size = String(decoding: got[got.startIndex..<nl], as: UTF8.self).split(separator: " ").compactMap { Int($0) }
                    let px = got.subdata(in: (nl + 1)..<got.endIndex)
                    if size.count == 2, size[0] > 1, px.count == size[0] * size[1] * 4, let provider = CGDataProvider(data: px as CFData) {
                        img = CGImage(width: size[0], height: size[1], bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: size[0] * 4, space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue), provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
                    }
                }
                if once.first() { c.resume(returning: img) }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { if once.first() { child.terminate(); c.resume(returning: nil) } }
        }
    }
    private func picture() async throws -> CGImage {
        guard CGPreflightScreenCaptureAccess() else { throw Trouble("this app may not record the screen: allow it in System Settings, Privacy & Security, Screen & System Audio Recording") }
        // the Mac now and then never answers a request for a picture (8 Dec: one waited seven hours): it is given eight seconds,
        // then asked once more
        // (8 Dec, later: it gave none at all for minutes, of a page where nothing moved, while the Mac's older way, which reads
        // the screen as it stands, answered at once: that one is asked when the first gives nothing in three seconds)
        // (8 Dec, later still: so the older way is asked first, as it answers in a few milliseconds where the newer took 0.2 s)
        if let img = await pictureNow() { return img }
        for n in 0..<2 {
            let filter = SCContentFilter(display: try await shown(), excludingWindows: []), cfg = setup(fps: 30)
            let got: CGImage? = await withCheckedContinuation { (c: CheckedContinuation<CGImage?, Never>) in
                let once = Once()
                SCScreenshotManager.captureImage(contentFilter: filter, configuration: cfg) { img, _ in if once.first() { c.resume(returning: img) } }
                DispatchQueue.main.asyncAfter(deadline: .now() + (n == 0 ? 3 : 8)) { if once.first() { c.resume(returning: nil) } }
            }
            if let got { return got }
            if n == 0 {
                if !isPersons { await wake() }
                say("The Mac gave no picture of the screen: asking once more")
            }
        }
        throw Trouble("the Mac gave no picture of the screen: take it again, or `screen \(name) look` reads what is on it")
    }

    // MARK: what is where

    struct Win { let id: Int; let pid: pid_t; let r: CGRect; let name: String; let owner: String; let layer: Int }
    private func windowsHere() -> [Win] {
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        let b = bounds, me = getpid(), others = othersApps()
        return list.compactMap { w in
            // (a window of an app of another task's screen, here for the moment before its own screen takes it back, is none of
            // this screen's: it is not listed, read or pressed here)
            guard let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary), b.intersects(r),
                  let pid = w[kCGWindowOwnerPID as String] as? Int32, pid != me, !others.contains(pid) else { return nil }
            let owner = w[kCGWindowOwnerName as String] as? String ?? ""
            if ["Window Server", "Control Center", "Dock", "SystemUIServer", "Spotlight", "Notification Center"].contains(owner) { return nil }
            if let alpha = w[kCGWindowAlpha as String] as? Double, alpha == 0 { return nil }
            return Win(id: w[kCGWindowNumber as String] as? Int ?? 0, pid: pid, r: r, name: w[kCGWindowName as String] as? String ?? "", owner: owner, layer: w[kCGWindowLayer as String] as? Int ?? 0)
        }
    }

    /// The apps of every other task's screen, by process, read from their `.pids` files once a second at most.
    private var othersRead: (at: Date, pids: Set<pid_t>) = (.distantPast, [])
    private func othersApps() -> Set<pid_t> {
        if Date().timeIntervalSince(othersRead.at) < 1 { return othersRead.pids }
        var out = Set<pid_t>()
        for f in (try? FileManager.default.contentsOfDirectory(atPath: screensDir)) ?? [] where f.hasSuffix(".pids") && f != "\(name).pids" {
            for p in ((try? String(contentsOfFile: "\(screensDir)/\(f)", encoding: .utf8)) ?? "").split(whereSeparator: { !$0.isNumber }) { if let n = Int32(p) { out.insert(n) } }
        }
        othersRead = (Date(), out)
        return out
    }
    /// What is under a point of the screen: the top window there, or nothing.
    private func spot(_ p: CGPoint) -> Spot {
        let g = CGPoint(x: bounds.minX + p.x, y: bounds.minY + p.y)
        guard let w = windowsHere().first(where: { $0.r.contains(g) }) else { return .nothing }
        return .window(pid: w.pid, id: w.id, at: g, owner: w.owner, frame: w.r)
    }

    // MARK: reading

    /// Asks the page that shows about itself (see "What the page itself knows"). Nil where there is no page to ask or it does
    /// not answer: a browser's own page, a page behind a dialog of its own.
    private func eye(scan: Bool = false, take: Bool = false, dev: Int = -1) -> Eye? {
        guard let b = browser, !b.isTerminated, env["CODOPUS_SCREEN_BLIND"] == nil, Date() >= eyeOffUntil else { return nil }
        // (dev: what went wrong in the page, 1 since the task's last step, 2 since it last read the page's log, 3 all of it)
        let js = eyeScript.replacingOccurrences(of: "$SCAN", with: scan ? "1" : "0").replacingOccurrences(of: "$TAKE", with: take ? "1" : "0").replacingOccurrences(of: "$DEV", with: String(dev >= 0 ? dev : take ? 1 : 0))
        guard let got = try? appleEvent("CrSu", "ExJa", direct: activeTab(), params: ["JvSc": NSAppleEventDescriptor(string: js)], timeout: 2).stringValue, let e = Eye(got) else {
            eyeOffUntil = Date().addingTimeInterval(0.6); return nil
        }
        return e
    }
    /// A script in the page that shows, and what it gave; nil when the page took none.
    private func inPage(js: String) -> String? {
        try? appleEvent("CrSu", "ExJa", direct: activeTab(), params: ["JvSc": NSAppleEventDescriptor(string: js)], timeout: 3).stringValue
    }
    /// Where a point of the screen is in the page that shows, as its scripts count: nil outside it.
    private func inPage(_ p: CGPoint) -> (x: Double, y: Double)? {
        if pageArea == nil { _ = partsNow(within: 1.5) }
        guard let a = pageArea, a.r.contains(p) else { return nil }
        return (Double((p.x - a.r.minX) / a.scale), Double((p.y - a.r.minY) / a.scale))
    }
    /// Waits for the page to be done with what it is doing: loaded, with nothing in it changing for a third of a second, and
    /// showing no busy sign it did not show before (`known`). A page that never rests is given `most` seconds, one loading or
    /// newly busy five. (Other agents' tools wait the same way: until the network and the page have been still for half a second.)
    @discardableResult private func settle(known: [String] = [], most: Double = 2, least: Double = 0.3) async -> Eye? {
        let start = Date(); var last: Eye?
        try? await Task.sleep(nanoseconds: UInt64(least * 1_000_000_000))
        while true {
            guard let e = eye() else { return last }
            last = e
            let waited = Date().timeIntervalSince(start), isWorking = !e.isReady || e.busy.contains { !known.contains($0) }
            if !isWorking, e.quiet >= 300 { return e }
            if waited >= (isWorking ? max(most, 5) : most) { return e }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
    }
    /// The screen's picture as it stands this moment, the quick way; nil where the Mac gives none so.
    private func quickPicture() -> CGImage? {
        guard CGPreflightScreenCaptureAccess(), let img = displayImage?(id)?.takeRetainedValue(), img.width > 1 else { return nil }
        return img
    }
    private func snap(within seconds: Double = 2.5) async -> Seen {
        let p = await parts(within: seconds)
        return Seen(parts: p.parts, isWhole: p.isWhole, eye: lastEye, image: quickPicture(), bare: lastBare)
    }
    /// Everything on the screen as a screen reader reads it, in reading order: each window, then its parts. A browser's own
    /// bars above its page are left out (its tabs and buttons a task does not need for a page), its bubbles are not. To that is
    /// joined what the page that shows says of itself (`page`). `isWhole` is false when there was more than could be read in
    /// the time given.
    // (9 Dec, the person: "the screen doesn't show up. If I'm clicking a button to view the screen, the screen also flashes
    // ... It seems to just be not consistent". Measured: reading a page this way held the program's main thread for a second
    // and more at each step of a task, and their window is drawn, opened and closed on that thread, so while the task worked
    // View screen waited seconds, a Hide pressed meanwhile came after it and closed what it had opened, and the window's
    // picture stood still and then jumped. So the reading is done away from the main thread, which stays free for them.)
    private func parts(all: Bool = false, within seconds: Double = 6, page: Bool = true) async -> (parts: [Part], isWhole: Bool) {
        let apps = taskApps().map { ($0.processIdentifier, $0.processIdentifier == browser?.processIdentifier) }, b = bounds, until = Date().addingTimeInterval(seconds)
        let read = await withCheckedContinuation { (c: CheckedContinuation<Walked, Never>) in
            DispatchQueue.global(qos: .userInitiated).async { c.resume(returning: Screen.walk(apps, b, all: all, until: until)) }
        }
        var got = partsRead(read, page: page)
        // (each window's drawn words are read under it, after its own parts)
        for (win, found) in await drawnParts(got.parts) {
            var drawn = found
            giveRefs(&drawn)
            guard let w = got.parts.firstIndex(where: { $0.kind == "window" && abs($0.r.midX - win.midX) < 2 && abs($0.r.midY - win.midY) < 2 }) else { got.parts += drawn; continue }
            let end = got.parts[(w + 1)...].firstIndex(where: { $0.kind == "window" }) ?? got.parts.endIndex
            got.parts.insert(contentsOf: drawn, at: end)
        }
        return got
    }

    /// The words drawn in each window of an app of the screen that names next to nothing to a screen reader (Blender, a game,
    /// an app drawn on a canvas), read off the screen's picture as eyes read them, each a part of its own ("drawn text") with
    /// its short name, so a task finds and presses its buttons, menus and fields by name there too. A window is read again only
    /// once its picture has changed. (10 Dec: in Blender `look` read only the window's title, and a task took 33 pictures.)
    private func drawnParts(_ ps: [Part]) async -> [(win: CGRect, parts: [Part])] {
        let bpid = browser?.processIdentifier, mine = Set(taskApps().map { $0.processIdentifier })
        let wins = windowsHere().filter { $0.layer == 0 && $0.pid != bpid && mine.contains($0.pid) }
        guard !wins.isEmpty, let img = quickPicture() else { drawnKept = [:]; return [] }
        let k = CGFloat(img.width) / max(1, size.width), whole = CGRect(origin: .zero, size: size)
        var out: [(win: CGRect, parts: [Part])] = [], seen = Set<Int>(), above: [CGRect] = []
        // (front to back: what a window in front covers of one behind is that one's, not this one's)
        defer { for id in drawnKept.keys where !seen.contains(id) { drawnKept[id] = nil } }
        for w in windowsHere() {
            defer { above.append(w.r.offsetBy(dx: -bounds.minX, dy: -bounds.minY)) }
            guard wins.contains(where: { $0.id == w.id }) else { continue }
            let r = w.r.offsetBy(dx: -bounds.minX, dy: -bounds.minY).intersection(whole)
            guard !r.isNull, r.width > 60, r.height > 60 else { continue }
            let named = ps.filter { $0.kind != "window" && $0.isShown && !$0.name.isEmpty && r.contains($0.at) }.count
            guard named < 5 else { continue }
            let px = CGRect(x: r.minX * k, y: r.minY * k, width: r.width * k, height: r.height * k).integral
            guard let crop = img.cropping(to: px), let sum = squares(crop) else { continue }
            seen.insert(w.id)
            var words: [(text: String, r: CGRect)]
            if let kept = drawnKept[w.id], !moved(kept.sum, sum) { words = kept.words }
            else {
                words = await Task.detached(priority: .userInitiated) { phrasesDrawn(crop) }.value
                    .map { ($0.text, CGRect(x: r.minX + $0.r.minX / k, y: r.minY + $0.r.minY / k, width: $0.r.width / k, height: $0.r.height / k)) }
                drawnKept[w.id] = (sum, words)
            }
            // (words a screen reader already names where they are drawn are that part)
            let told = ps.filter { $0.kind != "window" && !$0.name.isEmpty && $0.isShown }
            let mine = words.filter { d in
                let mid = CGPoint(x: d.r.midX, y: d.r.midY)
                return !above.contains { $0.contains(mid) } && !told.contains { $0.r.insetBy(dx: -2, dy: -2).contains(mid) && $0.name.lowercased().contains(d.text.lowercased()) }
            }
            if !mine.isEmpty { out.append((r, mine.map { Part(seen: "drawn text", name: oneLine($0.text, 100), state: "", r: $0.r) })) }
        }
        return out
    }
    /// The same, read on the main thread, for what cannot wait: a few things that are not a task's step.
    private func partsNow(within seconds: Double = 6) -> (parts: [Part], isWhole: Bool) {
        let apps = taskApps().map { ($0.processIdentifier, $0.processIdentifier == browser?.processIdentifier) }
        return partsRead(Screen.walk(apps, bounds, all: false, until: Date().addingTimeInterval(seconds)), page: true)
    }
    struct Walked { var out: [Part]; var isWhole: Bool; var bars: [CGRect]; var area: (title: String, r: CGRect, from: Int)? }
    /// What a screen reader reads of the screen's apps (`apps`: each one's process, and whether it is the browser), with
    /// nothing of the program's own: it runs on any thread.
    nonisolated static func walk(_ apps: [(pid_t, Bool)], _ b: CGRect, all: Bool, until: Date) -> Walked {
        var out: [Part] = [], seen = 0, isWhole = true, ownBars: [CGRect] = []
        var area: (title: String, r: CGRect, from: Int)?
        for (pid, isBrowser) in apps {
            if isBrowser { nameParts(pid) }
            guard let wins: [AXUIElement] = axValue(AXUIElementCreateApplication(pid), kAXWindowsAttribute) else { continue }
            var pageTop: CGFloat?, bars: [(Int, CGFloat)] = [], web: (String, CGRect)?
            /// The words under a part that has none of its own.
            func said(_ el: AXUIElement) -> String {
                var words: [String] = [], queue = [el], n = 0
                while !queue.isEmpty, n < 40, words.joined(separator: " ").count < 100 {
                    let e = queue.removeFirst(); n += 1
                    guard let y = axRead(e) else { continue }
                    if y.role == "AXStaticText", !y.value.isEmpty { words.append(y.value) } else if n > 1, !y.title.isEmpty { words.append(y.title) } else { queue = y.kids + queue }
                }
                return words.joined(separator: " ")
            }
            /// What its maker called a part with no name, and the pictures in it, for `iconWords`.
            func sources(_ x: Read) -> [String] {
                var files: [String] = [], names: [String] = [], queue = x.kids, n = 0
                func file(_ u: String) -> String { String((u.split(separator: "?").first ?? "").split(separator: "/").last ?? "").replacingOccurrences(of: "\\.[A-Za-z0-9]+$", with: "", options: .regularExpression) }
                while !queue.isEmpty, n < 8 {
                    let e = queue.removeFirst(); n += 1
                    guard let y = axRead(e) else { continue }
                    if y.role == "AXImage", !y.url.isEmpty { files.append(file(y.url)) }
                    names.append(y.domID); names.append(y.classes.joined(separator: " ")); queue += y.kids
                }
                return files + names + [x.domID, x.classes.joined(separator: " ")] + (x.role == "AXLink" && !x.url.isEmpty ? [file(x.url)] : [])
            }
            func walk(_ el: AXUIElement, inPage: Bool, under: String, clip: CGRect, depth: Int, inPress: Bool) {
                guard depth < 150 else { return }
                guard seen < 12000, Date() < until else { isWhole = false; return }
                seen += 1
                guard let x = axRead(el) else { return }
                var inPage = inPage, under = under, clip = clip, inPress = inPress
                if x.role == "AXWebArea" {
                    if !inPage, pageTop == nil, !x.r.isNull { pageTop = x.r.minY; web = (x.title, x.r) }
                    inPage = true
                    if !x.r.isNull, x.r.width > 0 { clip = clip.intersection(x.r) }
                }
                if !inPage, !all, ["AXToolbar", "AXTabGroup", "AXMenuBar"].contains(x.role) { return }
                // (a list or table that scrolls shows only the rows inside it)
                if inPage, ["AXTable", "AXList", "AXOutline", "AXScrollArea"].contains(x.role), !x.r.isNull, x.r.width > 0 { clip = clip.intersection(x.r) }
                // (a table is read by its rows; its columns hold the same cells again)
                if x.role == "AXColumn" { return }
                // a button of the page's own that opens a menu or a window reads as a list of choices, and is none: the
                // browser's own list holds its choices (8 Dec: Stripe's "Enter bank details manually" got the typing cursor
                // and no press)
                let opensOwn = inPage && x.role == "AXPopUpButton" && x.value.isEmpty && !x.kids.contains { (axValue($0, kAXRoleAttribute) as String?) == "AXMenuItem" }
                var kind = partKind(x, opensOwn: opensOwn), given = ""
                let isBare = x.title.isEmpty && x.desc.isEmpty
                if inPage, x.role == "AXImage", isBare, !x.r.isNull, x.r.width >= 80, x.r.height >= 50 {
                    // a canvas, or a picture that says nothing of itself: its words are read off the screen's picture
                    kind = "drawn area"
                } else if inPage, !inPress, kind == nil || (kind == "picture" && isBare), ["AXGroup", "AXImage", "AXRow", "AXCell"].contains(x.role), !x.r.isNull, x.r.width >= 6, x.r.height >= 6,
                          x.r.width * x.r.height < clip.width * clip.height * 0.4 {
                    // a part with no role that the page listens to for presses: a div made a button
                    var names: CFArray?
                    AXUIElementCopyActionNames(el, &names)
                    if (names as? [String] ?? []).contains(kAXPressAction as String) { kind = "clickable"; if isBare { given = said(el) } }
                }
                if let kind {
                    let name = oneLine(kind == "text" ? x.value : !x.title.isEmpty ? x.title : !x.desc.isEmpty ? x.desc : !given.isEmpty ? given : x.place, 100)
                    let seenRect = x.r.isNull ? CGRect.null : clip.intersection(x.r)
                    // (a sliver at the window's edge is not in view: a press on it lands beside it)
                    let isShown = !seenRect.isNull && seenRect.width >= min(8, x.r.width) && seenRect.height >= min(8, x.r.height)
                    let r = isShown ? seenRect : x.r
                    // words already said as the name of the button or link they are in are not said twice
                    let isSaid = ["text", "picture"].contains(kind) && (name.isEmpty || under.contains(name.lowercased()))
                    if !isSaid, !(name.isEmpty && kind == "heading"), !x.r.isNull {
                        if !inPage { bars.append((out.count, x.r.midY)) }
                        var part = Part(el, x, kind: kind, name: name, r: r.offsetBy(dx: -b.minX, dy: -b.minY), isShown: isShown)
                        part.inPage = inPage
                        if name.isEmpty, inPage, ["button", "link", "clickable"].contains(kind) { part.hint = iconWords(sources(x)) }
                        if kind == "date field" || kind == "time field" { let v = dateWords(el); part.state = (v.isEmpty ? ", empty" : ", holding \"\(v)\"") + part.state }
                        if kind == "drawn area" { part.state = ", \(Int(x.r.width)) x \(Int(x.r.height))" + part.state }
                        out.append(part)
                    }
                    if kind != "text", !name.isEmpty { under = name.lowercased() }
                    if ["button", "link", "clickable", "menu item", "tab"].contains(kind) { inPress = true }
                    // (a date's day, month and year and a list's own choice are read with it)
                    if ["date field", "time field", "list of choices"].contains(kind), inPage { return }
                }
                for k in x.kids { walk(k, inPage: inPage, under: under, clip: clip, depth: depth + 1, inPress: inPress) }
            }
            for w in wins {
                guard var x = axRead(w), let at = axPoint(w, kAXPositionAttribute), let size = axSize(w, kAXSizeAttribute) else { continue }
                let r = CGRect(origin: at, size: size)
                guard r.intersects(b) else { continue }
                if isBrowser, x.title.isEmpty, r.height < 40 { continue }
                // a browser names a page's parts only once it is asked what is at a spot of it: a page that names none yet is
                // asked so, and read again (8 Dec: a page opened seconds before read as nothing until the first press on it)
                if isBrowser {
                    func named(_ el: AXUIElement, _ depth: Int) -> Bool {
                        guard depth < 12, let y = axRead(el) else { return false }
                        if y.role == "AXWebArea" { return !y.kids.isEmpty }
                        return y.kids.contains { named($0, depth + 1) }
                    }
                    for n in 0..<5 where !x.kids.contains(where: { named($0, 0) }) {
                        var hit: AXUIElement?
                        nameParts(pid)
                        AXUIElementCopyElementAtPosition(AXUIElementCreateApplication(pid), Float(r.midX), Float(r.midY), &hit)
                        usleep(n == 0 ? 120_000 : 250_000)
                        if let again = axRead(w) { x = again }
                    }
                }
                // (the browser adds how much memory a page uses to its window's name, which is no change of the page)
                let from = out.count + 1
                out.append(Part(w, x, kind: "window", name: oneLine(x.title.replacingOccurrences(of: " - High memory usage - [0-9.,]+ [KMG]B", with: "", options: .regularExpression), 100), r: r.offsetBy(dx: -b.minX, dy: -b.minY), isShown: true))
                pageTop = nil; bars = []; web = nil
                for k in x.kids { walk(k, inPage: !isBrowser, under: "", clip: r.intersection(b), depth: 0, inPress: false) }
                if !all, let top = pageTop { for (i, y) in bars.reversed() where y < top { out.remove(at: i) } }
                if let top = pageTop { ownBars.append(CGRect(x: r.minX - b.minX, y: r.minY - b.minY, width: r.width, height: top - r.minY)) }
                if isBrowser, area == nil, let web { area = (web.0, web.1.offsetBy(dx: -b.minX, dy: -b.minY), min(from, out.count)) }
            }
        }
        return Walked(out: out, isWhole: isWhole, bars: ownBars, area: area)
    }
    /// What follows a reading, on the main thread: each part kept once, what the page says of itself joined, short names given.
    private func partsRead(_ read: Walked, page: Bool) -> (parts: [Part], isWhole: Bool) {
        var out = read.out, area = read.area
        let isWhole = read.isWhole, b = bounds
        ownBars = read.bars; lastEye = nil
        pageArea = nil
        // a window a page opens over itself (its own "OK or Cancel" question) is read twice, as a window and inside the
        // page's window: each of its parts is kept once, where it was read first
        var once = Set<String>(), kept: [Part] = [], from = area?.from ?? 0
        for (i, p) in out.enumerated() {
            if p.kind != "window", p.isShown, !p.isSaidOnly, p.kind != "text" || !p.name.isEmpty, !once.insert("\(p.kind)|\(p.name)|\(Int(p.r.minX)),\(Int(p.r.minY)),\(Int(p.r.width)),\(Int(p.r.height))").inserted {
                if let a = area, i < a.from { from -= 1 }
                continue
            }
            kept.append(p)
        }
        out = kept
        if area != nil { area!.from = from }
        lastBare = out
        if page, let area, let e = eye(scan: true) {
            lastEye = e
            // the page the script answered for is the one read first: where its window's page is, as the screen reader says,
            // or failing that as the page itself does
            let r = e.title == area.title || area.title.isEmpty ? area.r : CGRect(x: e.origin.x - b.minX, y: e.origin.y - b.minY, width: area.r.width, height: area.r.height)
            pageArea = (r, CGFloat(e.dpr))
            join(e, to: &out, from: area.from, at: r)
        }
        giveRefs(&out)
        return (out, isWhole)
    }

    /// Gives each part its short name: the one it had before, or the next. (A long session that named more than 20000 parts
    /// starts again from e1.)
    private func giveRefs(_ out: inout [Part]) {
        if nextRef > 20000 { refsByHash = [:]; refsByKey = [:]; refAt = [:]; nextRef = 1 }
        var alike: [String: Int] = [:]
        for i in out.indices where out[i].kind != "window" {
            if let el = out[i].el {
                let h = CFHash(el)
                if let had = refsByHash[h]?.first(where: { $0.el == el }) { out[i].ref = had.n; continue }
                out[i].ref = nextRef; refsByHash[h, default: []].append((nextRef, el)); refAt[nextRef] = (el, ""); nextRef += 1
            } else {
                let base = "\(out[i].kind)|\(out[i].name)|\(out[i].hint)"
                let k = base + "|\(alike[base, default: 0])"
                alike[base, default: 0] += 1
                if let had = refsByKey[k] { out[i].ref = had; continue }
                out[i].ref = nextRef; refsByKey[k] = nextRef; refAt[nextRef] = (nil, k); nextRef += 1
            }
        }
    }

    /// The part a short name (e12) names, where it is now: brought into view first when it is out of it.
    private func byRef(_ n: Int, in read: [Part]?) async throws -> (at: CGPoint, said: String, part: Part?) {
        guard let had = refAt[n] else { throw Trouble("no part is called e\(n): `screen \(name) look` gives each part its short name") }
        func pick(_ ps: [Part]) -> Part? {
            if let el = had.el { return ps.first { $0.el == el } }
            var alike: [String: Int] = [:]
            for p in ps where p.el == nil && p.kind != "window" {
                let base = "\(p.kind)|\(p.name)|\(p.hint)", k = base + "|\(alike[base, default: 0])"
                alike[base, default: 0] += 1
                if k == had.key { return p }
            }
            return nil
        }
        var p = read.flatMap(pick)
        if p == nil { p = pick(await parts().parts) }
        guard let p else {
            if let el = had.el, axRead(el) != nil {
                AXUIElementPerformAction(el, "AXScrollToVisible" as CFString)
                try? await Task.sleep(nanoseconds: 400_000_000)
                if let again = await parts().parts.first(where: { $0.el == el }), again.isShown { return (again.at, again.line + ", brought into view", again) }
            }
            throw Trouble("e\(n) is no longer on the screen: `screen \(name) look` names what is there now")
        }
        guard !p.isShown, let el = p.el else { return (p.at, p.line, p) }
        AXUIElementPerformAction(el, "AXScrollToVisible" as CFString)
        try? await Task.sleep(nanoseconds: 400_000_000)
        guard let again = await parts().parts.first(where: { $0.el == el }), again.isShown else { throw Trouble("\(p.line) is out of view and did not come into it: scroll to it, then click it") }
        return (again.at, again.line + ", brought into view", again)
    }

    /// Joins what the page said of itself to what the screen reader read: names for icons, the choices of a list, and the
    /// parts a screen reader is told nothing of (a part that takes a press with no role, one that can be dragged, an area
    /// that scrolls and how far, a canvas).
    private func join(_ e: Eye, to out: inout [Part], from: Int, at area: CGRect) {
        let k = CGFloat(e.dpr), active = ["button", "link", "field", "password field", "checkbox", "switch", "tab", "choice", "list of choices", "menu item", "slider", "clickable", "date field", "time field"]
        func rect(_ o: [String: Any], whole: Bool = false) -> CGRect? {
            guard let box = (o["box"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), box.count == 4 else { return nil }
            let all = CGRect(x: area.minX + box[0] * k, y: area.minY + box[1] * k, width: box[2] * k, height: box[3] * k)
            if whole { return all }
            let r = all.intersection(area)
            return r.isNull || r.width < 3 || r.height < 3 ? nil : r
        }
        func mid(_ r: CGRect) -> CGPoint { CGPoint(x: r.midX, y: r.midY) }
        /// Put where it is read: after the part nearest to it that lies before it, the words inside it dropped as its own.
        func place(_ p: Part) {
            out.removeAll { $0.kind == "text" && $0.inPage && p.r.insetBy(dx: -2, dy: -2).contains($0.at) && !$0.name.isEmpty && p.name.lowercased().contains($0.name.lowercased()) }
            var best = out.count, far = CGFloat.infinity
            for i in min(from, out.count)..<out.count where out[i].inPage && out[i].isShown {
                let q = out[i], d = hypot(q.at.x - p.at.x, q.at.y - p.at.y)
                if d < far { far = d; best = q.at.y > p.r.maxY || (q.at.y >= p.r.minY && q.at.x > p.at.x) ? i : i + 1 }
            }
            out.insert(p, at: min(best, out.count))
        }
        // what a part that scrolls has scrolled out of itself is read out, with a place where something else is drawn: out of view
        for o in e.items where o["k"] as? String == "out" {
            guard let r = rect(o, whole: true) else { continue }
            for i in out.indices where i >= from && out[i].inPage && out[i].isShown && abs(out[i].r.midX - r.midX) < 4 && abs(out[i].r.midY - r.midY) < 4 && abs(out[i].r.height - r.height) < 6 { out[i].isShown = false }
        }
        for o in e.items {
            guard let r = rect(o), let what = o["k"] as? String else { continue }
            switch what {
            case "icon":
                let hint = iconWords(o["src"] as? [String] ?? [])
                if !hint.isEmpty, let i = out.indices.first(where: { out[$0].inPage && out[$0].name.isEmpty && active.contains(out[$0].kind) && out[$0].r.insetBy(dx: -3, dy: -3).contains(mid(r)) }) { out[i].hint = hint }
            case "point":
                let hint = iconWords(o["src"] as? [String] ?? [])
                let named = oneLine(o["name"] as? String ?? "", 100)
                // (a part with a name of its own inside a far larger one is a part of its own: a drawing program's sixteen tool
                // buttons, each titled, were read as one nameless "tool" the size of the whole box, 10 Dec)
                if let i = out.indices.first(where: { out[$0].inPage && active.contains(out[$0].kind) && (out[$0].r.insetBy(dx: -2, dy: -2).contains(mid(r)) || (r.contains(out[$0].at) && out[$0].r.width * out[$0].r.height > r.width * r.height * 0.3)) }),
                   named.isEmpty || out[i].r.width * out[i].r.height <= r.width * r.height * 4 {
                    if out[i].name.isEmpty { if !named.isEmpty { out[i].name = named } else if !hint.isEmpty { out[i].hint = hint } }
                    continue
                }
                var p = Part(seen: "clickable", name: named, state: "", r: r, hint: hint)
                p.inPage = true; place(p)
            case "select":
                if let i = out.indices.first(where: { out[$0].kind == "list of choices" && out[$0].inPage && out[$0].r.insetBy(dx: -3, dy: -3).contains(mid(r)) }), let opts = o["opts"] as? [String], !opts.isEmpty {
                    let more = (o["more"] as? NSNumber)?.intValue ?? 0
                    out[i].state += ", its choices: " + opts.map { oneLine($0, 40) }.joined(separator: " | ") + (more > 0 ? " and \(more) more" : "")
                }
            case "date":
                if let i = out.indices.first(where: { ["date field", "time field"].contains(out[$0].kind) && out[$0].inPage && out[$0].r.insetBy(dx: -3, dy: -3).contains(mid(r)) }) {
                    let v = o["value"] as? String ?? "", old = out[i].state
                    // as the page holds it, which is the same in every country: 2026-12-25, 14:30
                    if let cut = old.range(of: old.hasPrefix(", empty") ? ", empty" : "^, holding \"[^\"]*\"", options: .regularExpression) { out[i].state = (v.isEmpty ? ", empty" : ", holding \"\(v.replacingOccurrences(of: "T", with: " "))\"") + old[cut.upperBound...] }
                }
            case "canvas":
                if out.contains(where: { $0.kind == "drawn area" && $0.r.intersects(r) }) { continue }
                var p = Part(seen: "drawn area", name: "", state: ", \(Int(r.width)) x \(Int(r.height))", r: r); p.inPage = true; place(p)
            case "drag":
                var p = Part(seen: "draggable", name: oneLine(o["name"] as? String ?? "", 100), state: "", r: r); p.inPage = true; place(p)
            case "scroll":
                let top = (o["top"] as? NSNumber)?.intValue ?? 0, most = (o["max"] as? NSNumber)?.intValue ?? 0, rows = (o["rows"] as? NSNumber)?.intValue ?? 0
                let how = top <= 0 ? ", at its top, \(most) px more below" : top >= most - 1 ? ", at its end" : ", scrolled \(top) of \(most) px"
                var p = Part(seen: "scrolling area", name: oneLine(o["name"] as? String ?? "", 60), state: how + (rows > 0 ? ", \(rows) rows in all (only those in view are there to read)" : ""), r: r)
                p.inPage = true
                out.removeAll { $0.kind == "table" && $0.inPage && r.insetBy(dx: -4, dy: -4).contains($0.at) && abs($0.r.height - r.height) < 12 }
                // it goes before what it holds
                let i = out.indices.first(where: { $0 >= from && out[$0].inPage && r.contains(out[$0].at) }) ?? out.count
                out.insert(p, at: i)
            default: break
            }
        }
    }

    /// What `look` says: each window and the parts that show in it, one to a line, or only the lines that hold `words`, those
    /// out of view too; then what the page says of itself: how far it is scrolled, whether it is still loading, and what it
    /// said since the task's last step that may be gone again. Nil when there is no such line.
    private func look(_ words: String, all: Bool, whole: Bool = false) async -> String? {
        let (ps, isWhole) = await parts(all: all), want = words.lowercased()
        lastRead = ps
        let e = lastEye
        var out: [String] = [], head: String?, lines = 0, hidden = 0
        // what a canvas shows is read off the screen's picture, and so is a page that names next to nothing
        var inArea: [Int: [String]] = [:], loose: [String] = []
        let areas = ps.enumerated().filter { $0.element.kind == "drawn area" && $0.element.isShown }
        let namesLittle = pageArea != nil && ps.filter { $0.inPage && $0.isShown }.count < 4
        if want.isEmpty, !areas.isEmpty || namesLittle, let img = quickPicture() {
            for (i, a) in areas.prefix(4) {
                inArea[i] = wordsDrawn(img, in: a.r.insetBy(dx: -2, dy: -2)).prefix(40).map { "      drawn in it: \"\(oneLine($0.text, 100))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }
            }
            if namesLittle, areas.isEmpty, let a = pageArea { loose = wordsDrawn(img, in: a.r).prefix(60).map { "  \"\(oneLine($0.text, 100))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" } }
        }
        for (i, p) in ps.enumerated() {
            if p.kind == "window" {
                let url = p.el != nil && p.el == ps.first?.el && browser != nil ? (e?.url ?? (try? appleEvent("core", "getd", direct: prop("URL ", of: activeTab())).stringValue).flatMap { $0 }) : nil
                head = "window \"\(p.name)\"" + (url.map { ", its page \(oneLine($0, 160))" } ?? ""); continue
            }
            if want.isEmpty ? !(p.isShown || p.isSaidOnly || all) : !(p.words.lowercased().contains(want) || "\(p.kind) \(p.name)".lowercased().contains(want)) { if want.isEmpty { hidden += 1 }; continue }
            lines += 1
            guard lines <= 400 else { continue }
            if let h = head { out.append(h); head = nil }
            out.append("  " + p.line + (p.isShown || p.isSaidOnly ? "" : " (out of view: `click` it by its name and it is brought into view)") + (all ? " [\(p.role) \(Int(p.r.width))x\(Int(p.r.height))]" : ""))
            if let drawn = inArea[i] { out += drawn.isEmpty ? ["      nothing drawn in it reads as words: take a picture of it, `shot OUT.png --zoom \(Int(p.at.x)) \(Int(p.at.y)) \(Int(p.r.width) + 20) \(Int(p.r.height) + 20)`"] : drawn }
        }
        if !loose.isEmpty { out.append("the page names next to nothing to a screen reader; drawn on it:"); out += loose; lines += loose.count }
        if want.isEmpty, ps.contains(where: { $0.kind == "drawn text" && $0.isShown }) {
            out.append("(drawn text is read off the picture of a window that names next to nothing to a screen reader: click it by its short name or its words, and `expect value` reads a field's number there)")
        }
        if !want.isEmpty {
            let hits = await drawn(want)
            if !hits.isEmpty { out.append("drawn on the screen:"); out += hits.prefix(20).map { "  \"\(oneLine($0.text, 100))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }; lines += hits.count }
        }
        if lines == 0 { return want.isEmpty && !ps.isEmpty ? "nothing on the screen names a part yet: look again in a moment, or take a picture" : nil }
        // (8 Dec, the person: "use as little context as possible ... no repeated full-page dumps") a page looked at whole a second
        // time is told by what is other than at the first: its lines that are new and those that are gone
        if want.isEmpty, !all, lines > 0, lines <= 400 {
            let key = out.first ?? "", body = Array(out.dropFirst())
            if !whole, let l = lastLook, l.key == key, Date().timeIntervalSince(l.at) < 300, body.count >= 8 {
                var old: [String: Int] = [:], new: [String: Int] = [:]
                for x in l.lines { old[x, default: 0] += 1 }
                for x in body { new[x, default: 0] += 1 }
                var came: [String] = [], went: [String] = []
                for x in body { if (old[x] ?? 0) > 0 { old[x]! -= 1 } else { came.append(x) } }
                for x in l.lines { if (new[x] ?? 0) > 0 { new[x]! -= 1 } else { went.append(x) } }
                if came.count + went.count <= max(6, body.count / 3) {
                    let same = body.count - came.count
                    out = [key]
                    if came.isEmpty, went.isEmpty { out.append("  the same \(same) parts as at your last look, each where it was: `screen \(name) look --whole` reads them again, `look WORDS` finds one") }
                    else {
                        if !came.isEmpty { out.append("  other than at your last look, there now:"); out += came.map { "  " + $0 } }
                        if !went.isEmpty { out.append("  gone since your last look:"); out += went.map { "  " + $0 } }
                        out.append("  the other \(same) parts are as they were and where they were: `screen \(name) look --whole` reads them all again")
                    }
                }
            }
            lastLook = (key, body, Date())
        }
        if lines > 400 { out.append("and \(lines - 400) more: `screen \(name) look WORDS` keeps the lines that hold WORDS") }
        if hidden > 0 { out.append("\(hidden) more parts are out of view, above or below: scroll, or `screen \(name) look WORDS` finds one") }
        if !isWhole { out.append("there is more than could be read in time: `screen \(name) look WORDS` finds a part by its name") }
        if want.isEmpty, let e {
            let most = Int(max(e.sh - e.vh, 0))
            if most > 8 { out.append("the page is \(e.sy < 1 ? "at its top" : Int(e.sy) >= most - 1 ? "at its end" : "scrolled \(Int(e.sy)) of \(most) px")\(Int(e.sy) < most - 1 ? ", \(most - Int(e.sy)) px more below" : "")") }
            if !e.isReady || !e.busy.isEmpty { out.append(stillBusy(e)) }
            let took = eye(take: true), told = sayings(took) + (await news(took))
            if !told.isEmpty { out.append(String(told.dropFirst())) }
        }
        if want.isEmpty, ps.contains(where: { $0.calls.contains { $0.range(of: "recaptcha|hcaptcha|captcha|verify you are human|not a robot|verifying you are human", options: .regularExpression) != nil } }) {
            out.append("a check that a person is here shows (a captcha): that step is the person's own, asked for with their hands on this screen")
        }
        return out.joined(separator: "\n")
    }
    private func stillBusy(_ e: Eye) -> String {
        "the page is still \(e.isReady ? "busy (\(e.busy.prefix(3).map { "\"\(oneLine($0, 40))\"" }.joined(separator: ", ")))" : "loading"): `screen \(name) look --wait` waits until it has settled, `look WORDS --wait` until those words show"
    }
    /// What the page said since the task's last step: a message in a corner, a tooltip, a warning, with how long it showed when
    /// it is gone again. One that still shows and is among the parts just named (`besides`) is not said twice.
    private func sayings(_ e: Eye?, besides: [Part] = []) -> String {
        guard let e else { return "" }
        let lines = e.said.compactMap { s -> String? in
            let t = oneLine(s.text, 160), low = t.lowercased()
            if !s.isGone, besides.contains(where: { !$0.name.isEmpty && low.contains($0.name.lowercased().prefix(60)) }) { return nil }
            let time = String(format: "%.1f s", s.ms / 1000)
            return "  \"\(t)\" " + (s.isGone ? (s.isAgain ? "is gone again, after \(time)" : "(it showed for \(time) and is gone again)") : "(showing)")
        }
        return lines.isEmpty ? "" : "\nthe page said:\n" + lines.suffix(6).joined(separator: "\n") + (lines.count > 6 ? "\n  and \(lines.count - 6) before those" : "")
    }

    /// Where words are drawn on the screen now, read off its picture as eyes read them: what a page draws is not always where
    /// it tells a screen reader it is, and a part can lie under another.
    private func drawn(_ want: String) async -> [(text: String, r: CGRect)] {
        var shot = quickPicture()
        if shot == nil { shot = try? await picture() }
        guard let img = shot else { return [] }
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate; req.usesLanguageCorrection = false
        guard (try? VNImageRequestHandler(cgImage: img, options: [:]).perform([req])) != nil else { return [] }
        var out: [(text: String, r: CGRect)] = []
        let wins = windowsHere().filter { $0.layer == 0 }
        if ownBars.isEmpty { _ = await parts(within: 2) }
        for o in req.results ?? [] {
            guard let c = o.topCandidates(1).first, let range = c.string.range(of: want, options: [.caseInsensitive, .diacriticInsensitive]) else { continue }
            let bb = (try? c.boundingBox(for: range))?.boundingBox ?? o.boundingBox
            let r = CGRect(x: bb.minX * size.width, y: (1 - bb.maxY) * size.height, width: bb.width * size.width, height: bb.height * size.height)
            // in a window of the task's, and not in the browser's own bars: an address is not the page
            let mid = CGPoint(x: bounds.minX + r.midX, y: bounds.minY + r.midY)
            guard wins.contains(where: { $0.r.contains(mid) }), !ownBars.contains(where: { $0.contains(CGPoint(x: r.midX, y: r.midY)) }) else { continue }
            out.append((c.string, r))
        }
        return out.sorted { $0.r.minY < $1.r.minY }
    }

    /// Where to press for the part a task means by its words: its name, with what it is before it when that tells two apart
    /// ("button Close"), or what its icon is called when it has none. What a screen reader reads by that name is checked
    /// against where the words are drawn: a part read at one spot and drawn at another, or lying under a list, is pressed where
    /// it is drawn. A part out of view is brought into view first. Of several alike, `near` says which: the one beside those
    /// words. And where something else lies over the spot, a spot of the part that is free is taken, or it is said.
    private func find(_ words: String, in read: [Part]?, near: String = "", isAgain: Bool = false) async throws -> (at: CGPoint, said: String, part: Part?) {
        let short = words.trimmingCharacters(in: .whitespaces).lowercased()
        if short.count > 1, short.hasPrefix("e"), let n = Int(short.dropFirst()) { return try await byRef(n, in: read) }
        let all: [Part]
        if let read { all = read } else { all = await parts().parts }
        let ps = all.filter { $0.kind != "window" && !$0.calls.isEmpty }
        func named(_ want: String, _ kind: String?) -> [Part] {
            let of = ps.filter { kind == nil || $0.kind == kind }
            for test in [{ (n: String) in n == want }, { $0.hasPrefix(want) }, { $0.contains(want) }] as [(String) -> Bool] {
                var got = of.filter { $0.calls.contains(where: test) }
                if got.isEmpty { continue }
                // of several, those that show; of those, the one that is more than words
                if got.contains(where: { $0.isShown }) { got = got.filter { $0.isShown } }
                if got.count > 1, got.filter({ $0.kind != "text" }).count == 1 { got = got.filter { $0.kind != "text" } }
                // (words and the part that can be dragged or pressed by them are one)
                if got.count > 1 { let more = got.filter { p in p.kind != "text" || !got.contains { $0.kind != "text" && $0.r.insetBy(dx: -2, dy: -2).contains(p.at) } }; if !more.isEmpty { got = more } }
                return got
            }
            return []
        }
        var want = oneLine(words, 200).lowercased()
        var got: [Part] = []
        if let kind = partKinds.first(where: { want.hasPrefix($0 + " ") }) {
            got = named(String(want.dropFirst(kind.count + 1)), kind)
            if !got.isEmpty { want = String(want.dropFirst(kind.count + 1)) }
        }
        if got.isEmpty { got = named(want, nil) }
        /// The spot checked for what lies over it.
        func sure(_ at: CGPoint, _ said: String, _ p: Part?) async -> (at: CGPoint, said: String, part: Part?) {
            guard let p, let cover = await over(p, at, all) else { return (at, said, p) }
            for q in [CGPoint(x: p.r.minX + p.r.width * 0.25, y: p.r.midY), CGPoint(x: p.r.maxX - p.r.width * 0.25, y: p.r.midY), CGPoint(x: p.r.midX, y: p.r.minY + p.r.height * 0.25), CGPoint(x: p.r.midX, y: p.r.maxY - p.r.height * 0.25)] {
                if await over(p, q, all) == nil { return (q, said, p) }
            }
            return (at, said + ", though \(cover) lies over it, so the press goes to that: close or move it first", p)
        }
        func beside(_ p: Part) -> String {
            let row = all.filter { $0.kind == "text" && $0.isShown && abs($0.at.y - p.at.y) < max(14, p.r.height / 2) && $0.at.x < p.at.x && !$0.name.isEmpty }
            return row.max(by: { $0.at.x < $1.at.x }).map { ", beside \"\(oneLine($0.name, 40))\"" } ?? ""
        }
        if !near.isEmpty, got.count > 1 {
            let n = oneLine(near, 200).lowercased()
            let those = all.filter { $0.kind != "window" && !$0.isSaidOnly && $0.calls.contains { $0.contains(n) } }
            guard let anchor = those.first(where: { $0.isShown }) ?? those.first else { throw Trouble("nothing on the screen reads \"\(near)\", to tell which \"\(words)\" you mean") }
            // (out of view, where parts are read at the edge they are cut off by: brought into view first, then told apart)
            if !anchor.isShown, !isAgain, let el = anchor.el {
                AXUIElementPerformAction(el, "AXScrollToVisible" as CFString)
                try? await Task.sleep(nanoseconds: 500_000_000)
                return try await find(words, in: nil, near: near, isAgain: true)
            }
            func far(_ p: Part) -> CGFloat { abs(p.at.y - anchor.at.y) * 4 + abs(p.at.x - anchor.at.x) }
            let pool = got.filter { $0.isShown == anchor.isShown && !$0.isSaidOnly }
            if let best = (pool.isEmpty ? got : pool).min(by: { far($0) < far($1) }) {
                let beside = ", the one beside \"\(oneLine(anchor.name, 40))\""
                if best.isShown { return await sure(best.at, best.words + beside, best) }
                // out of view: brought into it, and pressed where it is then
                if let el = best.el {
                    AXUIElementPerformAction(el, "AXScrollToVisible" as CFString)
                    try? await Task.sleep(nanoseconds: 400_000_000)
                    if let again = await parts().parts.first(where: { $0.el == el }), again.isShown { return (again.at, again.words + beside + ", brought into view", again) }
                }
                throw Trouble("\(best.words) beside \"\(oneLine(anchor.name, 40))\" is out of view and did not come into it: scroll to it, then click it")
            }
        }
        let hits = await drawn(want), whole = hits.filter { oneLine($0.text, 200).lowercased() == want }
        let one = whole.count == 1 ? whole.first : hits.count == 1 ? hits.first : nil
        func asDrawn(_ h: (text: String, r: CGRect), _ p: Part?) -> (at: CGPoint, said: String, part: Part?) {
            (CGPoint(x: h.r.midX, y: h.r.midY), (p.map { $0.words + ", pressed where it is drawn" } ?? "the words \"\(oneLine(h.text, 80))\" as drawn"), p)
        }
        let shown = got.filter { $0.isShown }, wordy = ["button", "link", "menu item", "tab", "text", "drawn text", "heading", "clickable", "draggable"]
        if shown.count == 1, let p = shown.first {
            // a part whose name is not drawn in it (a box to tick, a field), or not drawn as words at all (a button that is a
            // picture): its middle. One whose name is drawn in it: on those words, as what lies over a part hides its words too
            if hits.isEmpty || !wordy.contains(p.kind) || p.name.isEmpty { return await sure(p.at, p.words, p) }
            if let h = hits.first(where: { p.r.contains(CGPoint(x: $0.r.midX, y: $0.r.midY)) }) { return await sure(CGPoint(x: h.r.midX, y: h.r.midY), p.words, p) }
            if let one { return asDrawn(one, p) }
            return await sure(p.at, p.words, p)
        }
        if shown.count > 1 {
            let inPlace = shown.filter { p in hits.contains { p.r.contains(CGPoint(x: $0.r.midX, y: $0.r.midY)) } }
            if inPlace.count == 1, let h = hits.first(where: { inPlace[0].r.contains(CGPoint(x: $0.r.midX, y: $0.r.midY)) }) {
                return await sure(wordy.contains(inPlace[0].kind) ? CGPoint(x: h.r.midX, y: h.r.midY) : inPlace[0].at, inPlace[0].words, inPlace[0])
            }
            if inPlace.isEmpty, let one { return asDrawn(one, nil) }
            throw Trouble("\(shown.count) parts read \"\(words)\": say which with the words beside it, `click \(words) --near WORDS`, or click the one you mean at its X Y\n" + shown.prefix(12).map { "  " + $0.line + beside($0) }.joined(separator: "\n"))
        }
        // read out only, or not read at all: where the words are drawn
        if let one { return asDrawn(one, got.first(where: { $0.isSaidOnly })) }
        if hits.count > 1 {
            throw Trouble("\"\(words)\" is drawn \(hits.count) times: click the one you mean at its X Y\n" + hits.prefix(12).map { "  \"\(oneLine($0.text, 80))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }.joined(separator: "\n"))
        }
        if let p = got.first(where: { !$0.isSaidOnly }), let el = p.el {
            AXUIElementPerformAction(el, "AXScrollToVisible" as CFString)
            try? await Task.sleep(nanoseconds: 400_000_000)
            guard let again = await parts().parts.first(where: { $0.el == el }), again.isShown else { throw Trouble("\(p.words) is out of view and did not come into it: scroll to it, then click it") }
            return (again.at, again.words + ", brought into view", again)
        }
        if let p = got.first { throw Trouble("\(p.words) is read out but drawn nowhere on the screen: choose it with the keys (down, up, enter; `look` says which is chosen), or click where a picture shows it") }
        throw Trouble("nothing on the screen reads \"\(words)\" or shows those words: `screen \(name) look` reads all there is, or click at an X Y of a picture")
    }

    /// What lies over a part of a page at a spot, so that a press there would go to it and not to the part: nil when nothing
    /// does. The browser is asked what is at the spot, twice, as its first answer is a guess from where its parts are and its
    /// second what is truly on top.
    private func over(_ p: Part, _ at: CGPoint, _ all: [Part]) async -> String? {
        guard let el = p.el, p.inPage, let b = browser, !b.isTerminated else { return nil }
        var pid: pid_t = 0
        guard AXUIElementGetPid(el, &pid) == .success, pid == b.processIdentifier else { return nil }
        let app = AXUIElementCreateApplication(pid), g = CGPoint(x: bounds.minX + at.x, y: bounds.minY + at.y)
        var hit: AXUIElement?
        AXUIElementCopyElementAtPosition(app, Float(g.x), Float(g.y), &hit)
        try? await Task.sleep(nanoseconds: 70_000_000)
        guard AXUIElementCopyElementAtPosition(app, Float(g.x), Float(g.y), &hit) == .success, let h = hit else { return nil }
        if ["AXWebArea", "AXScrollArea", "AXWindow"].contains((axValue(h, kAXRoleAttribute) as String?) ?? "") { return nil }
        var chain: [AXUIElement] = [], up: AXUIElement? = h
        for _ in 0..<12 { guard let u = up else { break }; if u == el { return nil }; chain.append(u); up = axElement(u, kAXParentAttribute) }
        // what holds the part is the part: a press on it reaches it
        up = axElement(el, kAXParentAttribute)
        for _ in 0..<8 { guard let u = up else { break }; if u == h { return nil }; up = axElement(u, kAXParentAttribute) }
        for u in chain { if let q = all.first(where: { $0.el == u && $0.kind != "window" }) { return q.words } }
        return "another part of the page"
    }

    /// What is at a spot the task pressed by its X and Y, so it knows what its press landed on: the smallest named part there,
    /// or that there is none and which part is nearest.
    private func whatAt(_ at: CGPoint, _ ps: [Part]) -> String {
        let shown = ps.filter { $0.kind != "window" && ($0.isShown || $0.role == "page") && $0.kind != "scrolling area" }
        let there = shown.filter { $0.r.insetBy(dx: -1, dy: -1).contains(at) }
        if let p = there.filter({ $0.kind != "text" }).min(by: { $0.r.width * $0.r.height < $1.r.width * $1.r.height }) ?? there.first { return ", on \(p.words)" }
        func far(_ p: Part) -> CGFloat { hypot(max(p.r.minX - at.x, 0, at.x - p.r.maxX), max(p.r.minY - at.y, 0, at.y - p.r.maxY)) }
        if let p = shown.filter({ !["text", "heading", "drawn area", "table", "dialog"].contains($0.kind) }).min(by: { far($0) < far($1) }), far(p) <= 24 {
            return ", on no part that has a name: the nearest, \(p.words), is \(Int(far(p).rounded(.up))) px away at \(Int(p.at.x)),\(Int(p.at.y))"
        }
        return ""
    }

    /// What a press, a key, typing, a hover, a drag or a turn of the wheel did. First the page is given the time it takes to be
    /// done. Then, as a screen reader would notice it: the parts that show now and did not before, and those that went; where
    /// the page went; what it said meanwhile, though it be gone again; and whether it is still busy. Where no named part
    /// changed, the screen's picture tells whether anything did, and what is drawn there now. `butCursor` leaves out the field
    /// typed into.
    private func changes(since before: Seen, butCursor: Bool = false, nothing: String = "that did nothing here") async -> String {
        guard before.isWhole else { return "\n(the page has more parts than can be compared in time: `screen \(name) look WORDS` or a picture shows what it did)" }
        var came: [Part] = [], went: [String] = [], isSettling = false
        await settle(known: before.eye?.busy ?? [])
        for n in 0..<2 {
            if n > 0 { try? await Task.sleep(nanoseconds: isSettling ? 450_000_000 : 600_000_000) }
            var now = await parts(within: 2.5)
            if !now.isWhole { if n == 0 { continue }; break }
            // where the page answered for one reading only, the two are compared as a screen reader alone reads them
            var old = before.parts
            if (before.eye == nil) != (lastEye == nil) { old = before.bare; now.parts = lastBare }
            func counted(_ ps: [Part]) -> [String: [Part]] { Dictionary(grouping: ps.filter { ($0.isShown || $0.isSaidOnly) && !(butCursor && $0.hasCursor && $0.kind.hasSuffix("field")) }, by: { $0.words }) }
            let was = counted(old)
            let has = counted(now.parts)
            came = now.parts.filter { p in has[p.words] != nil && (was[p.words]?.count ?? 0) < has[p.words]!.count && (p.isShown || p.isSaidOnly) && !(butCursor && p.hasCursor && p.kind.hasSuffix("field")) }
            // (a part read twice, as a dialog of the browser's is under its own window and under the page's, is said once)
            var told: [String] = []
            came = came.filter { p in let k = "\(p.words) \(Int(p.at.x)),\(Int(p.at.y))"; if told.contains(k) { return false }; told.append(k); return true }
            // (a part that only lost the typing cursor to another has not come)
            let hadCursor = old.filter { $0.hasCursor && $0.kind != "window" }
            came = came.filter { p in p.hasCursor || !hadCursor.contains { $0.kind == p.kind && $0.name == p.name && $0.hint == p.hint && $0.state.replacingOccurrences(of: ", has the typing cursor", with: "") == p.state } }
            // of several alike only as many as are new, the last ones
            var over: [String: Int] = [:]
            came = came.reversed().filter { p in over[p.words, default: 0] += 1; return over[p.words]! <= has[p.words]!.count - (was[p.words]?.count ?? 0) }.reversed()
            // a part that shows again standing otherwise (a field filled, a box ticked) is said once, as it is now
            // (so a part still there by its name, standing otherwise or without the typing cursor, has not gone)
            let again = Set(now.parts.filter { !$0.calls.isEmpty }.map { $0.kind + $0.name + $0.hint })
            went = was.filter { $0.value.count > (has[$0.key]?.count ?? 0) && !again.contains($0.value[0].kind + $0.value[0].name + $0.value[0].hint) }.map { $0.key }.sorted()
            // (words the browser first read as plain words and now knows to take a press are the same words)
            for p in came where p.kind == "clickable" { if let i = went.firstIndex(of: "text \"\(p.name)\"") { went.remove(at: i); came.removeAll { $0.kind == "clickable" && $0.name == p.name } } }
            // what changed is read once more as it settles (a window that closed shows the page behind it a moment later)
            if !came.isEmpty || !went.isEmpty { if n == 0, !isSettling { isSettling = true; continue }; break }
            if isSettling || lastEye != nil { break }
        }
        let after = lastEye
        var s = ""
        if let a = after, let b = before.eye, a.url != b.url { s += "\nthe page is now \(oneLine(a.url, 200))" + (a.title.isEmpty ? "" : ", \"\(oneLine(a.title, 80))\"") }
        if !came.isEmpty { s += "\nshows now:\n" + came.prefix(15).map { "  " + $0.line }.joined(separator: "\n") + (came.count > 15 ? "\n  and \(came.count - 15) more: `screen \(name) look` reads them all" : "") }
        if !went.isEmpty { s += "\ngone: " + went.prefix(10).joined(separator: "; ") + (went.count > 10 ? "; and \(went.count - 10) more" : "") }
        if let a = after, let b = before.eye, a.url == b.url, abs(a.sy - b.sy) >= 1 {
            let most = Int(max(a.sh - a.vh, 0))
            s += "\nthe page is now \(a.sy < 1 ? "at its top" : Int(a.sy) >= most - 1 ? "at its end" : "scrolled \(Int(a.sy)) of \(most) px")"
        }
        let took = eye(take: true)
        s += sayings(took, besides: came)
        let news = await news(took)
        if let a = after, !a.isReady || a.busy.contains(where: { !(before.eye?.busy ?? []).contains($0) }) { s += "\n" + stillBusy(a) }
        if !s.isEmpty || butCursor { return s + news }
        // no named part changed: the picture tells whether anything did
        guard let old = before.image, let new = quickPicture() else { return "\nnothing a screen reader reads changed: if something should have, take a picture" + news }
        guard let d = pictureChange(old, new), d.count >= 24 else { return "\nnothing changed on the screen: \(nothing)" + news }
        var t = "\nno named part changed, but the screen's picture did, around \(Int(d.box.midX)),\(Int(d.box.midY)) (\(Int(d.box.width)) x \(Int(d.box.height)))"
        if d.box.width * d.box.height < size.width * size.height * 0.5 {
            let lines = wordsDrawn(new, in: d.box.insetBy(dx: -8, dy: -8)).prefix(8)
            if !lines.isEmpty { t += "; drawn there now:\n" + lines.map { "  \"\(oneLine($0.text, 100))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }.joined(separator: "\n") }
            else { t += ": `screen \(name) shot OUT.png --zoom \(Int(d.box.midX)) \(Int(d.box.midY))` shows it large" }
        } else { t += ": take a picture to see it" }
        return t + news
    }

    /// Where typing went: the field that has the typing cursor and what it holds now, or that no field has it.
    private func typedInto() async -> String {
        try? await Task.sleep(nanoseconds: 150_000_000)
        guard let pid = try? keysGo() else { return ", and nothing here has the typing cursor: click the field first" }
        // an app that draws its own fields (Blender, a game) tells a screen reader nothing of where its typing goes: what it
        // drew is said below, as for a press
        let bare = pid != browser?.processIdentifier && drawnKept.keys.contains { id in windowsHere().contains { $0.id == id && $0.pid == pid } }
        let app = NSRunningApplication(processIdentifier: pid)?.localizedName ?? "the app"
        guard let el = axElement(AXUIElementCreateApplication(keysOwner(pid)), kAXFocusedUIElementAttribute), let x = axRead(el) else {
            return bare ? " into \(app), which draws its own fields and does not say which has the typing cursor" : ", and nothing here has the typing cursor: click the field first"
        }
        let kind = partKind(x) ?? "", name = oneLine(!x.title.isEmpty ? x.title : !x.desc.isEmpty ? x.desc : x.place, 100), called = name.isEmpty ? "" : " \"\(name)\""
        if kind == "password field" { return " into password field\(called)" }
        if kind == "field" { return " into field\(called), which now holds \"\(oneLine(x.value, 80))\"" }
        if bare, kind.isEmpty || kind == "window" { return " into \(app), which draws its own fields and does not say which has the typing cursor" }
        return ", with the typing cursor in no field\(kind.isEmpty ? "" : " (it is on \(kind)\(called))"): if the page did not take them, click the field first"
    }

    // MARK: the browser

    static func browserApp() -> URL? {
        let fm = FileManager.default
        if let p = env["CODOPUS_SCREEN_BROWSER"], fm.fileExists(atPath: p) { return URL(fileURLWithPath: p) }
        // The person's own Google Chrome, as a second Chrome of its own with the screen's kept profile, so theirs keeps its
        // windows: started as a person starts it, with no remote debugging and no automation switch, so Google's sign-in and
        // captchas take it for the Chrome it is (7 Dec: Google refused to sign the person in on the Chrome that was driven through
        // its debugging port, and an hCaptcha would not pass). Then another Chromium browser of theirs; never Chrome for Testing
        for app in ["Google Chrome", "Brave Browser", "Microsoft Edge", "Chromium"] {
            for root in ["/Applications", NSHomeDirectory() + "/Applications"] where fm.fileExists(atPath: "\(root)/\(app).app") { return URL(fileURLWithPath: "\(root)/\(app).app") }
        }
        return nil
    }

    /// Start an app without it coming to the front; if it comes anyway, the app that was in front is put back.
    private func launch(_ url: URL, args: [String], isNew: Bool, hides: Bool) async throws -> NSRunningApplication {
        let front = NSWorkspace.shared.frontmostApplication
        let cfg = NSWorkspace.OpenConfiguration()
        cfg.activates = false; cfg.addsToRecentItems = false; cfg.arguments = args; cfg.createsNewApplicationInstance = isNew; cfg.hides = hides
        let app = try await NSWorkspace.shared.openApplication(at: url, configuration: cfg)
        Task { @MainActor in
            for _ in 0..<40 {
                try? await Task.sleep(nanoseconds: 100_000_000)
                if let f = front, !f.isTerminated, NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier { f.activate() }
            }
        }
        return app
    }

    /// The browser's own profiles here, each a person of its own to every site: its folder, the name Chrome shows for it, the
    /// Google account it is signed in to, and the other Google accounts signed in beside that one.
    private func chromeProfiles() -> [(dir: String, name: String, email: String, others: [String])] {
        let root = profile.isEmpty ? "\(screensDir)/chrome" : profile
        func json(_ path: String) -> [String: Any] { (FileManager.default.contents(atPath: path).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:] }
        let cache = (json(root + "/Local State")["profile"] as? [String: Any])?["info_cache"] as? [String: [String: Any]] ?? [:]
        let kept = json(root + "/codopus-profiles.json") as? [String: String] ?? [:]
        var out: [(dir: String, name: String, email: String, others: [String])] = []
        for (dir, v) in cache.sorted(by: { $0.key < $1.key }) {
            let email = v["user_name"] as? String ?? ""
            let all = (json("\(root)/\(dir)/Preferences")["account_info"] as? [[String: Any]] ?? []).compactMap { $0["email"] as? String }
            out.append((dir, v["name"] as? String ?? dir, email.isEmpty ? (kept.first { $0.value == dir }?.key ?? "") + "" : email, all.filter { $0.lowercased() != email.lowercased() }))
        }
        for (email, dir) in kept where !out.contains(where: { $0.dir == dir }) { out.append((dir, dir, email, [])) }
        return out
    }
    private func signedIn(_ dir: String) -> Bool {
        let root = profile.isEmpty ? "\(screensDir)/chrome" : profile
        let cache = ((FileManager.default.contents(atPath: root + "/Local State").flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any])?["profile"] as? [String: Any])?["info_cache"] as? [String: [String: Any]] ?? [:]
        return !((cache[dir]?["user_name"] as? String) ?? "").isEmpty
    }
    private func accounts() -> String {
        let ps = chromeProfiles()
        if ps.isEmpty { return "its browser has not been opened yet, so it is signed in to nothing: `screen \(name) browser URL` opens it" }
        return "its browser's Chrome profiles, each a person of its own to every site, kept from task to task:\n" + ps.map { p in
            "  \"\(p.name)\": " + (p.email.isEmpty ? "signed in to no Google account" : signedIn(p.dir) ? "signed in to Google as \(p.email)" : "kept for \(p.email), not signed in to Google yet") + (p.others.isEmpty ? "" : ", and beside it \(p.others.joined(separator: ", "))") + (p.dir == lastProfile ? " (the one last opened)" : "")
        }.joined(separator: "\n") + "\n`screen \(name) browser URL --as EMAIL` opens a page as one of them, or in a new profile kept for an account that has none yet"
    }
    /// The profile for the account or profile a task names, and the Google account to ask a Google page for: one signed in
    /// to it, one that has it beside its own, or a new one kept for it from now on.
    private func profileFor(_ who: String) throws -> (dir: String, said: String, email: String) {
        let want = who.lowercased(), ps = chromeProfiles()
        if let p = ps.first(where: { $0.email.lowercased() == want }) ?? ps.first(where: { $0.name.lowercased() == want || $0.dir.lowercased() == want }) {
            return (p.dir, p.email.isEmpty ? "in its Chrome profile \"\(p.name)\"" : signedIn(p.dir) ? "as \(p.email)" : "in the Chrome profile kept for \(p.email), which is not signed in to Google yet: sign in there once, asking the person for what only they have, and it stays signed in from task to task", p.email)
        }
        if let p = ps.first(where: { $0.others.contains { $0.lowercased() == want } }) { return (p.dir, "as \(who), signed in beside \(p.email)", who) }
        guard want.contains("@") else { throw Trouble("its browser has no profile or account \"\(who)\". " + accounts()) }
        let root = profile.isEmpty ? "\(screensDir)/chrome" : profile
        var n = 1
        while ps.contains(where: { $0.dir == "Profile \(n)" }) || FileManager.default.fileExists(atPath: "\(root)/Profile \(n)") { n += 1 }
        let dir = "Profile \(n)", path = root + "/codopus-profiles.json"
        var kept = (FileManager.default.contents(atPath: path).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: String]) ?? [:]
        kept[want] = dir
        try? FileManager.default.createDirectory(atPath: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        if let d = try? JSONSerialization.data(withJSONObject: kept) { FileManager.default.createFile(atPath: path, contents: d, attributes: [.posixPermissions: 0o600]) }
        return (dir, "in a new Chrome profile kept for \(who), which is signed in to nothing yet: sign in to Google there once, asking the person for what only they have, and it stays signed in from task to task", who)
    }

    private func openBrowser(_ url: String?, isNew: Bool, as who: String = "") async throws -> String {
        guard AXIsProcessTrusted() else { throw Trouble("this app may not control other apps: allow it in System Settings, Privacy & Security, Accessibility") }
        let fm = FileManager.default
        if browser == nil || browser!.isTerminated {
            guard let app = Screen.browserApp() else { throw Trouble("no browser to open here: install Google Chrome") }
            browserApp = app
            // one kept profile holds the sign-ins from task to task; a second screen at the same time gets a copy of it, as a
            // browser shares its profile with no second one: the same sign-ins, and what is signed in there goes with the copy
            // (never a copy of the person's own Chrome folder: Chrome keeps the cookies and passwords of a data folder of its
            // own under another key than its usual folder's, "v11" for "v10", so that nothing can lift a person's sign-ins out
            // of their Chrome, and it drops every one it cannot read as it starts. Tried 8 Dec: 3,866 cookies copied, 4 left.
            // What the person's Chrome has saved comes here through their Google account's sync instead, passwords and all)
            let kept = "\(screensDir)/chrome"
            mark("browser: asked")
            usesKept = !isAlive(profileHolder(kept))
            profile = usesKept ? kept : "\(screensDir)/\(name).browser"
            if usesKept {
                takeUpCopy()
                for f in ["SingletonLock", "SingletonCookie", "SingletonSocket"] { try? fm.removeItem(atPath: "\(kept)/\(f)") }
                // the profile the screens used before, driven through a debugging port, goes once nothing uses it: Google would
                // not sign anyone in there
                let old = "\(screensDir)/browser"
                if fm.fileExists(atPath: old), !isAlive(profileHolder(old)) { try? fm.removeItem(atPath: old) }
            }
            if !usesKept, fm.fileExists(atPath: kept + "/Default") {
                // (8 Dec, the person: "can't you just open more browsers? ... it's still my Chrome, it's still the same accounts".
                // The disk copies nothing until a file changes, and the tabs the kept one had open stay its own)
                // (copied whole in one step by the disk itself: file by file it took a second or more of a browser's start)
                discard(profile)
                if clonefile(kept, profile, 0) != 0 { try? fm.removeItem(atPath: profile); try? fm.copyItem(atPath: kept, toPath: profile) }
                for f in ["SingletonLock", "SingletonCookie", "SingletonSocket", "Default/Sessions"] { try? fm.removeItem(atPath: "\(profile)/\(f)") }
            }
            try? fm.createDirectory(atPath: profile + "/Default", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            allowScripts(profile)
            freesMemory(profile)
            var url = url, asWho = ""
            mark("browser: profile ready")
            var dirArg: [String] = []
            if !who.isEmpty {
                let p = try profileFor(who)
                try? fm.createDirectory(atPath: "\(profile)/\(p.dir)", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
                allowScripts(profile, dir: p.dir)
                dirArg = ["--profile-directory=\(p.dir)"]; lastProfile = p.dir; asWho = ", " + p.said
                url = url.map { forAccount($0, p.email) }
            }
            let b = bounds
            let w = Int(min(size.width - 40, 1400)), h = Int(min(size.height - 70, 1000))
            var args = ["--user-data-dir=\(profile)", "--no-first-run", "--no-default-browser-check", "--window-position=\(Int(b.minX) + 20),\(Int(b.minY) + 45)", "--window-size=\(w),\(h)"] + dirArg
            // and no offer to restore pages after an end it took for a crash (10 Dec, a friend's Mac: a screen's browser opened on
            // Chrome's Restore box, which the task had to close before it could start)
            args.append("--hide-crash-restore-bubble")
            // every page is read whole from its first moment: without this a browser just started tells a page's parts only
            // in part for most of a minute (no range of a slider, no row that takes a press), then all of them
            args.append("--force-renderer-accessibility=complete")
            // what its pages write to their consoles is kept in a file, as a developer reads it in the browser's own tools
            // (not a switch a site can see, and no remote control: `log` reads the file)
            args += ["--enable-logging", "--log-file=\(logPath)"]
            logRead = 0; logged = []
            browserArgs = args
            if let url { args.append(url) }
            try await startBrowser(app, args: args)
            say("Opened its browser on the screen")
            return "its browser, \(browser?.localizedName ?? "Chrome"), is open on the screen\(url.map { ", at \($0)" } ?? "")\(asWho)"
        }
        guard var url else { return "its browser is open on the screen" }
        if !who.isEmpty {
            // another profile's page opens in a window of that profile's own, which the browser makes when it has none
            let p = try profileFor(who)
            try? fm.createDirectory(atPath: "\(profile)/\(p.dir)", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            if !fm.fileExists(atPath: "\(profile)/\(p.dir)/Preferences") { allowScripts(profile, dir: p.dir) }
            url = forAccount(url, p.email)
            try handOver(url, dir: p.dir)
            lastProfile = p.dir
            for _ in 0..<30 { try? await Task.sleep(nanoseconds: 100_000_000); pull(browser!) }
            focus = .app(browser!.processIdentifier)
            warm()
            say("Went to a page in its browser")
            return "its browser is at \(url), \(p.said)"
        }
        if isNew || pull(browser!) == 0 { try handOver(url) } else { try appleEvent("core", "setd", direct: prop("URL ", of: activeTab()), params: ["data": NSAppleEventDescriptor(string: url)]) }
        focus = .app(browser!.processIdentifier)
        warm()
        say("Went to a page in its browser")
        return "its browser is at \(url)"
    }

    private var browserArgs: [String] = []
    /// Starts the browser with what it is started with, and waits until its window is on this screen and its page read.
    private func startBrowser(_ app: URL, args: [String]) async throws {
        let a = try await launch(app, args: args, isNew: true, hides: false)
        browser = a
        mark("browser: launched")
        // it names the parts of its pages to accessibility from the start, so the task's presses find them
        Task { @MainActor in for _ in 0..<20 { try? await Task.sleep(nanoseconds: 250_000_000); if a.isTerminated { return }; nameParts(a.processIdentifier) } }
        savePids(); save()
        // its window comes up on this screen; one that comes up elsewhere is brought here, and so is each window it opens later
        var shown = false
        // (looked for every 25 ms, not every 100: the wait is the browser's own start and nothing more)
        for _ in 0..<600 {
            try? await Task.sleep(nanoseconds: 25_000_000)
            if a.isTerminated { break }
            if pull(a) > 0 { shown = true; break }
        }
        guard shown else { throw Trouble("its browser started with no window") }
        mark("browser: window pulled")
        for _ in 0..<120 where !windowsHere().contains(where: { $0.pid == a.processIdentifier }) { try? await Task.sleep(nanoseconds: 25_000_000) }
        pulls = 20
        focus = .app(a.processIdentifier)
        warm()
        mark("browser: window here")
        // and its first page is there to be read before the task is told it is open
        await wake()
        mark("browser: has keys")
        let readBy = Date().addingTimeInterval(6.5)
        while Date() < readBy { _ = await parts(within: 1); if !ownBars.isEmpty { break }; try? await Task.sleep(nanoseconds: 50_000_000) }
        mark("browser: read")
    }

    // MARK: resting and sleeping
    //
    // (8 Dec, the person: "if it's no longer using the screen, then maybe it should just discard it because it's been looking at
    // the exact same thing for a long time ... make it use few resources as needed at any point in time") Measured that day: a
    // browser left on a page of Stripe's held 2.3 GB for as long as its task ran tests, and one on a page that moves kept a
    // tenth of a processor drawing what nobody saw. So while the task does not use its screen: a page that moves is hidden
    // after a minute, which stops its drawing and nothing else (its scripts and requests go on), and a screen whose picture
    // stands still for ten minutes has its browser closed, to open again with the same pages and sign-ins at the task's next
    // step. One the task typed into waits three times as long. Never while the person has the screen or looks at it.

    /// Looks at the unused screen now and then: hides a browser whose page moves, closes one that stands still long enough.
    private func mind() {
        // (the card says the task is using its screen only while it does: 8 Dec, the person, "sometimes it's using the screen, but
        // it's doing nothing on that screen, so I'm confused")
        guard steps == 0 else { return }
        if !isSaidUnused, !isPersons, window == nil, waiters.isEmpty, Date().timeIntervalSince(usedAt) >= unusedAfter { say("Nothing is using the screen", unused: true) }
        guard let b = browser, !b.isTerminated, asleep == nil, !isPersons, window == nil, waiters.isEmpty, !isEnding, !isMinding, !isClosing else { return }
        if isResting {
            // hidden, it draws nothing, so its picture stands still: it is closed once unused for as long as a still page is
            let unused = Date().timeIntervalSince(usedAt)
            guard sleepAfter > 0, unused >= sleepAfter else { return }
            isMinding = true
            Task { @MainActor in
                defer { isMinding = false }
                let typed = typedAt.map { $0.url == (eye()?.url ?? $0.url) } ?? false
                if unused >= (typed ? sleepAfter * 3 : sleepAfter), isResting { await shut(unused: unused) }
            }
            return
        }
        guard restAfter > 0 || sleepAfter > 0, CGPreflightScreenCaptureAccess() else { return }
        let every = min(60, max(1, (sleepAfter > 0 ? sleepAfter : restAfter) / 5))
        guard Date().timeIntervalSince(usedAt) >= min(every, restAfter > 0 ? restAfter : every), Date().timeIntervalSince(mindedAt) >= every else { return }
        mindedAt = Date(); isMinding = true
        let used = usedAt
        Task { @MainActor in
            defer { isMinding = false }
            let one = await stirs()
            mark("mind: unused \(Int(Date().timeIntervalSince(usedAt))) s, \(one.last == nil ? "no picture of its page" : one.isMoving ? "its page moves" : "its page stands")\(still.map { ", the same for \(Int(Date().timeIntervalSince($0.since))) s" } ?? "")")
            guard usedAt == used, steps == 0, !isPersons, window == nil, let b = one.last else { return }
            if one.isMoving {
                // (what moves goes on moving: a change that is over a moment later was the browser's own, a tab's icon arriving)
                try? await Task.sleep(nanoseconds: 700_000_000)
                let two = await stirs()
                guard usedAt == used, steps == 0, !isPersons, window == nil else { return }
                still = two.isMoving ? nil : two.last.map { ($0, Date()) }
                if two.isMoving {
                    mark("mind: the screen's picture goes on changing")
                    if restAfter > 0, Date().timeIntervalSince(usedAt) >= restAfter { rest() }
                }
                return
            }
            if let s = still, !moved(s.squares, b) {} else { still = (b, Date()) }
            guard sleepAfter > 0, let s = still else { return }
            let unused = Date().timeIntervalSince(usedAt)
            let typed = typedAt.map { $0.url == (eye()?.url ?? $0.url) } ?? false
            let need = typed ? sleepAfter * 3 : sleepAfter
            // (the same for the last third of that time: a page that changed once on the way, a clock in it or a notice, is closed
            // a little later, and one that goes on changing never)
            if unused >= need, Date().timeIntervalSince(s.since) >= need / 3 { await shut(unused: unused) }
        }
    }
    /// Whether the screen's picture changes within a third of a second, and its last picture as squares: six pictures at once,
    /// so a part that flips in an even rhythm is not caught the same way each time, as two pictures a second apart could be.
    /// The screen filmed for a moment, as `watch` films it, and the places where its picture changed.
    private func burst(_ seconds: Double) async -> [Place]? {
        let d = id
        return await withCheckedContinuation { (c: CheckedContinuation<[Place]?, Never>) in
            let once = Once()
            DispatchQueue.global(qos: .utility).async { let places = film(display: d, seconds: seconds, keeps: false).places(); if once.first() { c.resume(returning: places) } }
            DispatchQueue.main.asyncAfter(deadline: .now() + seconds + 3) { if once.first() { c.resume(returning: nil) } }
        }
    }
    /// Where the browser's windows are, in the points of the screen's picture: only what changes there is the browser's doing
    /// (the desktop behind them has a life of its own: a clock, a picture that changes).
    private func browserArea() -> [CGRect] {
        guard let b = browser else { return [] }
        let o = bounds
        let wins = windowsHere().filter { $0.pid == b.processIdentifier && $0.layer == 0 }.map { $0.r.offsetBy(dx: -o.minX, dy: -o.minY) }
        // (the page itself where its place is known, else the windows without their top, where the browser's own tabs and bar
        // are, which change by themselves: an icon that arrives, a notice of the browser's)
        if let a = pageArea?.r.offsetBy(dx: 0, dy: 0), wins.contains(where: { $0.intersects(a) }) { return [a] }
        return wins.map { CGRect(x: $0.minX, y: $0.minY + 90, width: $0.width, height: max(0, $0.height - 90)) }.filter { $0.height > 0 }
    }
    /// Whether the browser's picture changes within a third of a second (more than a typing cursor's blink), and its picture
    /// as squares, those outside its windows left blank. Filmed, as two pictures a moment apart catch a part that flips in an
    /// even rhythm the same way each time.
    private func stirs() async -> (isMoving: Bool, last: [UInt64]?) {
        let area = browserArea()
        guard !area.isEmpty else { return (false, nil) }
        func inside(_ r: CGRect) -> Bool { area.contains { $0.intersects(r) } }
        var moving = false
        if !grabsOutside, let places = await burst(0.35) { moving = places.filter { inside($0.box) }.reduce(0) { $0 + $1.box.width * $1.box.height } >= 768 }
        let img = grabsOutside ? await pictureNow() : quickPicture()
        guard let img, var q = squares(img) else { return (moving, nil) }
        let cols = (img.width + 15) / 16
        for i in q.indices where !inside(CGRect(x: (i % cols) * 16, y: (i / cols) * 16, width: 16, height: 16)) { q[i] = 0 }
        return (moving, q)
    }
    private func rest() {
        // (not with a Mac app open beside it: shown again, the browser would come in front of that app's windows)
        guard let b = browser, !b.isTerminated, !isResting, apps.allSatisfy({ $0.isTerminated || $0.processIdentifier == b.processIdentifier }) else { return }
        isResting = true
        b.hide()
        say("Its browser rests while nothing uses the screen: View screen or the task's next step brings it back", unused: true)
    }
    /// Closes the browser of a screen nobody uses, as its own Quit does but asking nothing (a page's "Leave site?" would
    /// keep it open): it writes down its pages and sign-ins, and `rouse` starts it again with them.
    private func shut(unused: Double) async {
        guard let b = browser, !b.isTerminated, !isClosing else { return }
        isClosing = true
        defer { isClosing = false }
        let url = eye()?.url ?? (try? appleEvent("core", "getd", direct: prop("URL ", of: activeTab())).stringValue).flatMap { $0 } ?? ""
        kill(b.processIdentifier, SIGTERM)
        for _ in 0..<50 where !b.isTerminated { try? await Task.sleep(nanoseconds: 100_000_000) }
        if !b.isTerminated { b.forceTerminate(); for _ in 0..<20 where !b.isTerminated { try? await Task.sleep(nanoseconds: 100_000_000) } }
        // (the kept profile stays this screen's while its browser is closed: another screen's browser takes a copy)
        if usesKept {
            try? FileManager.default.removeItem(atPath: "\(profile)/SingletonLock")
            try? FileManager.default.createSymbolicLink(atPath: "\(profile)/SingletonLock", withDestinationPath: "\(ProcessInfo.processInfo.hostName)-\(getpid())")
        }
        asleep = (unused, url); still = nil; lastEye = nil; lastLook = nil; isResting = false
        savePids(); save()
        say("Closed its browser, unused for \(spell(unused)) with nothing on it changing: it opens again with its pages at the task's next step", unused: true)
    }
    private var isRousing = false
    /// What bringing the browser back behind the person's window told, for the task's next step
    private var rousedNote = ""
    private func spell(_ seconds: Double) -> String { seconds >= 90 ? "\(Int((seconds / 60).rounded())) minutes" : "\(Int(seconds.rounded())) seconds" }

    /// The browser as the task left it, before its next step: shown again, or started again with the pages it had. What it
    /// says is told beside the step's answer.
    private func rouse(startsIt: Bool = true) async -> String {
        // (one at a time: the person's window brings it back while the task's next step may come)
        while isClosing || isRousing { try? await Task.sleep(nanoseconds: 50_000_000) }
        isRousing = true
        defer { isRousing = false }
        if isResting {
            isResting = false
            guard let b = browser, !b.isTerminated else { return "" }
            b.unhide()
            for _ in 0..<60 where !windowsHere().contains(where: { $0.pid == b.processIdentifier }) { try? await Task.sleep(nanoseconds: 25_000_000) }
            pullAll()
            await wake()
            // (its page draws itself again)
            try? await Task.sleep(nanoseconds: 150_000_000)
            return ""
        }
        guard startsIt, let was = asleep else { return "" }
        asleep = nil
        do {
            guard let app = browserApp ?? Screen.browserApp(), !browserArgs.isEmpty else { throw Trouble("no browser to open") }
            for f in ["SingletonLock", "SingletonCookie", "SingletonSocket"] { try? FileManager.default.removeItem(atPath: "\(profile)/\(f)") }
            allowScripts(profile); if lastProfile != "Default" { allowScripts(profile, dir: lastProfile) }
            logRead = 0
            // (in the profile it was in: asked for none, a browser with several shows its list of them and opens no page)
            var args = browserArgs
            if !args.contains(where: { $0.hasPrefix("--profile-directory=") }) {
                let known = ((FileManager.default.contents(atPath: profile + "/Local State").flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any])?["profile"] as? [String: Any])
                args.append("--profile-directory=\((known?["last_active_profiles"] as? [String])?.first ?? known?["last_used"] as? String ?? "Default")")
            }
            let dir = String(args.last { $0.hasPrefix("--profile-directory=") }?.dropFirst(20) ?? "")
            try await startBrowser(app, args: args + ["--restore-last-session"])
            // its pages come back by the browser's own doing, a moment after its window: the one in front is waited for, and
            // opened again if it did not come
            func front() -> String? { (try? appleEvent("core", "getd", direct: prop("URL ", of: activeTab())).stringValue).flatMap { $0 } }
            for _ in 0..<50 where front() == nil { try? await Task.sleep(nanoseconds: 100_000_000) }
            if front() == nil {
                // (it brought no window of pages back: the page in front is handed to it as a new one)
                try? handOver(was.url.isEmpty ? "about:blank" : was.url, dir: dir)
                for _ in 0..<50 where front() == nil { try? await Task.sleep(nanoseconds: 100_000_000) }
            }
            mark("browser: its page is back")
            let e = await settle(most: 6, least: 0.3)
            let at = e?.url ?? front() ?? ""
            if !was.url.isEmpty, at.isEmpty || at.hasPrefix("chrome://") || at == "about:blank" {
                try? appleEvent("core", "setd", direct: prop("URL ", of: activeTab()), params: ["data": NSAppleEventDescriptor(string: was.url)])
                await settle(most: 6, least: 0.5)
            }
            _ = await parts(within: 2)
            say("Opened its browser again with its pages")
            return "its browser had been closed, unused for \(spell(was.unused)), and is open again with the same pages and sign-ins, each page loaded afresh: what was typed into one and not sent is gone, so look before you go on"
        } catch {
            return "its browser had been closed, unused for \(spell(was.unused)), and did not open again (\(error)): `screen \(name) browser URL` opens it"
        }
    }
    /// The screen's timers run twice a second while it is used or looked at, and every two seconds otherwise.
    private func pace() {
        let fast = Date().timeIntervalSince(usedAt) < 30 || window != nil || isPersons || pulls > 0
        guard fast != paceFast else { return }
        paceFast = fast
        for t in timers { t.schedule(deadline: .now() + (fast ? 0.5 : 2), repeating: fast ? 0.5 : 2, leeway: .milliseconds(fast ? 100 : 500)) }
    }

    // MARK: what went wrong in the page

    /// Reads what the browser wrote to its log of its pages' consoles since last read.
    private func readConsole() {
        guard let h = FileHandle(forReadingAtPath: logPath) else { return }
        defer { try? h.close() }
        let size = (try? h.seekToEnd()) ?? 0
        if size < logRead { logRead = 0 }
        guard size > logRead else { return }
        if size - logRead > 1_000_000 { logRead = size - 1_000_000 }
        try? h.seek(toOffset: logRead)
        var text = String(decoding: h.readData(ofLength: Int(size - logRead)), as: UTF8.self)
        // (a line the browser is still writing is read next time)
        guard let end = text.range(of: "\n", options: .backwards) else { return }
        text = String(text[..<end.upperBound])
        logRead += UInt64(text.utf8.count)
        guard let re = try? NSRegularExpression(pattern: #"\[\d+:\d+:(\d\d)(\d\d)/(\d\d)(\d\d)(\d\d)\.(\d+):[A-Z]+:CONSOLE[:(](\d+)\)?\] "(.*?)", source: (.*?) \((\d+)\)\n"#, options: [.dotMatchesLineSeparators]) else { return }
        let ns = text as NSString, cal = Calendar.current, year = cal.component(.year, from: Date())
        for m in re.matches(in: text, range: NSRange(location: 0, length: ns.length)) {
            func part(_ i: Int) -> String { ns.substring(with: m.range(at: i)) }
            let said = part(8), source = part(9), line = part(10)
            var c = DateComponents(); c.year = year; c.month = Int(part(1)); c.day = Int(part(2)); c.hour = Int(part(3)); c.minute = Int(part(4)); c.second = Int(part(5))
            let at = (cal.date(from: c) ?? Date()).addingTimeInterval((Double("0." + part(6)) ?? 0))
            // (a script of the screen's own that was no expression: not the page's doing)
            if said.hasPrefix("Uncaught SyntaxError"), ownNoise.contains(where: { at >= $0.from && at <= $0.to }) { continue }
            let file = String((source.split(separator: "?").first ?? "").split(separator: "/").last ?? "")
            let from = source.isEmpty ? "" : (file.isEmpty ? oneLine(source, 60) : file) + ":" + line
            if let l = logged.last, l.text == said, l.from == from { logged[logged.count - 1].times += 1; logged[logged.count - 1].told = 0; continue }
            logged.append(Logged(text: said, from: from, at: at, isBad: readsAsError(said)))
        }
        if logged.count > 400 { logged.removeFirst(logged.count - 400) }
    }
    private func short(_ url: String, on page: String) -> String {
        guard let u = URLComponents(string: url), let host = u.host else { return oneLine(url, 100) }
        let path = u.path + (u.query.map { "?" + $0 } ?? "")
        return oneLine(URLComponents(string: page)?.host == host ? (path.isEmpty ? "/" : path) : host + path, 100)
    }
    private func failed(_ n: [String: Any], on page: String) -> String {
        let status = (n["s"] as? NSNumber)?.intValue ?? 0, ms = (n["ms"] as? NSNumber)?.intValue ?? 0, kind = n["k"] as? String ?? ""
        return (status > 0 ? "\(status)" : "did not load") + " " + short(n["u"] as? String ?? "", on: page) + " (" + (kind.isEmpty ? "a request" : kind) + (ms >= 1000 ? String(format: ", %.1f s", Double(ms) / 1000) : "") + ")"
    }
    private func jumped(_ j: [String: Any]) -> String {
        func n(_ k: String) -> Int { (j[k] as? NSNumber)?.intValue ?? 0 }
        let dx = n("dx"), dy = n("dy"), what = j["what"] as? String ?? "", others = n("n") - 1
        let way = [dy != 0 ? "\(abs(dy)) px \(dy > 0 ? "down" : "up")" : nil, dx != 0 ? "\(abs(dx)) px \(dx > 0 ? "right" : "left")" : nil].compactMap { $0 }.joined(separator: " and ")
        return (what.isEmpty ? "a part" : what) + " moved " + (way.isEmpty ? "a little" : way) + (others > 0 ? ", \(others) more part\(others == 1 ? "" : "s") with it" : "") + String(format: ", %.1f s after the page loaded", Double(n("t")) / 1000)
    }
    /// What went wrong in the page since the task's last step, as a developer would have seen in the browser's own tools and
    /// a person looking at the page would not: lines of its console that read as errors, requests that failed, parts that
    /// jumped with no press, a page that froze; and once for a page, that something on it keeps moving. (8 Dec, the person:
    /// "the goal ultimately is that AI is better than a human at using the screen")
    private var isNetTold = false
    /// The biggest jump of the page told so far: a page that goes on jumping is told again only of a bigger one (`log` has all)
    private var jumpTold: (url: String, most: Double) = ("", 0)
    private func news(_ e: Eye?) async -> String {
        guard let b = browser, !b.isTerminated else { return "" }
        var s = ""
        readConsole()
        let bad = logged.indices.filter { logged[$0].isBad && logged[$0].told & 1 == 0 }
        for i in logged.indices { logged[i].told |= 1 }
        if !bad.isEmpty {
            s += "\nthe page's console says:" + bad.suffix(3).map { "\n  \"\(oneLine(logged[$0].text, 240))\"" + (logged[$0].from.isEmpty ? "" : " (\(logged[$0].from))") + (logged[$0].times > 1 ? ", \(logged[$0].times) times" : "") }.joined()
            if bad.count > 3 { s += "\n  and \(bad.count - 3) more such lines before those" }
        }
        if let e {
            // (a site with no icon of its own answers 404 for the one every browser asks for: in `log`, never news)
            let net = e.net.filter { !(($0["u"] as? String ?? "").split(separator: "?").first ?? "").hasSuffix("/favicon.ico") }
            if !net.isEmpty { s += "\nrequests failed: " + net.suffix(4).map { failed($0, on: e.url) }.joined(separator: "; ") + (net.count > 4 ? "; and \(net.count - 4) more" : "") }
            isNetTold = !net.isEmpty
            if let j = e.shifts.max(by: { (($0["v"] as? NSNumber)?.doubleValue ?? 0) < (($1["v"] as? NSNumber)?.doubleValue ?? 0) }),
               jumpTold.url != e.url || ((j["v"] as? NSNumber)?.doubleValue ?? 0) > jumpTold.most {
                jumpTold = (e.url, (j["v"] as? NSNumber)?.doubleValue ?? 0)
                s += "\nthe page jumped by itself: " + jumped(j) + (e.shifts.count > 1 ? " (and \(e.shifts.count - 1) more such jumps)" : "")
            }
            if let f = e.slow.max(by: { (($0["ms"] as? NSNumber)?.intValue ?? 0) < (($1["ms"] as? NSNumber)?.intValue ?? 0) }) {
                s += String(format: "\nthe page froze for %.1f s", Double((f["ms"] as? NSNumber)?.intValue ?? 0) / 1000) + (e.slow.count > 1 ? ", and \(e.slow.count - 1) more times" : "")
            }
            // whether it keeps moving, said once for a page: two pictures a moment apart, more than a typing cursor's blink
            if movingTold != e.url, !grabsOutside {
                movingTold = e.url
                // (a part that is still changing at the end of the moment: what only settled after the step is over by then)
                let filmed = await burst(0.35)
                mark("news: filmed \(filmed.map { "\($0.count) places" + $0.prefix(3).map { " \(Int($0.box.width))x\(Int($0.box.height)) \($0.when.count) times, last \(String(format: "%.2f", $0.last))" }.joined(separator: ";") } ?? "nothing")")
                if let d = filmed?.first(where: { $0.when.count >= 3 && $0.last >= 0.2 && $0.box.width > 4 && $0.box.width * $0.box.height >= 256 })?.box {
                    s += "\nsomething on the screen keeps moving, around \(Int(d.midX)),\(Int(d.midY)) (\(Int(d.width)) x \(Int(d.height))): `screen \(name) watch` says what moves, how often and by how much"
                }
            }
        }
        if !bad.isEmpty || (e != nil && isNetTold) { s += "\n(`screen \(name) log` reads the page's console and its failed requests whole)" }
        return s
    }
    /// The page's log, read whole: every line of its console since the task last read it (all of them with `all`), those
    /// that read as errors marked, then the requests that failed, the jumps and the freezes.
    private func pageLog(all: Bool, words: String) -> String {
        readConsole()
        let e = eye(dev: all ? 3 : 2), want = words.lowercased()
        var out: [String] = []
        let lines = logged.indices.filter { (all || logged[$0].told & 2 == 0) && (want.isEmpty || logged[$0].text.lowercased().contains(want)) }
        for i in logged.indices { logged[i].told |= 3 }
        if !lines.isEmpty {
            out.append("the page's console\(all ? "" : ", since you last read it") (! marks a line that reads as an error: the browser does not say how a page logged it):")
            out += lines.suffix(40).map { "  \(logged[$0].isBad ? "!" : " ") \"\(oneLine(logged[$0].text, 300))\"" + (logged[$0].from.isEmpty ? "" : " (\(logged[$0].from))") + (logged[$0].times > 1 ? ", \(logged[$0].times) times" : "") }
            if lines.count > 40 { out.insert("  \(lines.count - 40) lines before these are left out: `screen \(name) log WORDS` keeps those that hold WORDS", at: 1) }
        }
        if let e {
            let net = e.net.filter { want.isEmpty || ($0["u"] as? String ?? "").lowercased().contains(want) }
            if !net.isEmpty { out.append("requests that failed:"); out += net.map { "  " + failed($0, on: e.url) } }
            if want.isEmpty {
                if !e.shifts.isEmpty { out.append("the page jumped by itself (no press or key before it):"); out += e.shifts.suffix(6).map { "  " + jumped($0) } }
                if !e.slow.isEmpty { out.append("the page froze: " + e.slow.suffix(6).map { String(format: "%.1f s, %.1f s after it loaded", Double(($0["ms"] as? NSNumber)?.intValue ?? 0) / 1000, Double(($0["t"] as? NSNumber)?.intValue ?? 0) / 1000) }.joined(separator: "; ")) }
            }
        }
        if out.isEmpty { return want.isEmpty ? "nothing new in the page's console, no request failed, nothing jumped and nothing froze\(all ? "" : " since you last read it: `screen \(name) log --all` reads all of it again")" : "nothing in the page's console or among its failed requests holds \"\(words)\"" }
        return out.joined(separator: "\n")
    }

    // MARK: watching it move

    /// What a watch of the screen saw, in a few lines: the places whose picture changed and how, what the page itself says
    /// moved and by how much, and how evenly the page drew.
    private func watched(_ w: Watch, _ page: [String: Any], strip: String, which: Int) throws -> String {
        let places = w.places(), span = (w.times.last ?? 0) - (w.times.first ?? 0)
        guard w.times.count >= 2 else { throw Trouble("the Mac gave no pictures of the screen to watch: `screen \(name) shot OUT.png` takes one") }
        let seen = partsNow(within: 2).parts.filter { $0.isShown && $0.kind != "window" && !$0.name.isEmpty }
        func area(_ r: CGRect) -> CGFloat { r.isNull ? 0 : r.width * r.height }
        func named(_ box: CGRect) -> String {
            if let p = seen.filter({ area($0.r.intersection(box)) >= 0.6 * area(box) }).min(by: { area($0.r) < area($1.r) }) { return ", on \(p.kind) \"\(oneLine(p.name, 50))\"" }
            if let p = seen.filter({ box.contains($0.at) }).max(by: { area($0.r) < area($1.r) }) { return ", around \(p.kind) \"\(oneLine(p.name, 50))\"" }
            return ""
        }
        var out = [String(format: "watched the screen for %.1f s, %d pictures: ", span, w.times.count) + (places.isEmpty ? "nothing on it changed" : places.count == 1 ? "its picture changed in one place" : "its picture changed in \(places.count) places")]
        for (i, p) in places.prefix(6).enumerated() {
            out.append("  \(i + 1)  at \(Int(p.box.midX)),\(Int(p.box.midY)), \(Int(p.box.width)) x \(Int(p.box.height))\(named(p.box)): \(w.says(p))")
        }
        if places.count > 6 { out.append("  and \(places.count - 6) smaller places") }
        // what the page itself says of it
        func int(_ o: [String: Any], _ k: String) -> Int { (o[k] as? NSNumber)?.intValue ?? 0 }
        func pair(_ o: [String: Any], _ k: String) -> (Double, Double) { let a = o[k] as? [NSNumber] ?? []; return (a.first?.doubleValue ?? 0, a.last?.doubleValue ?? 0) }
        func px(_ v: Double) -> String { v == v.rounded() ? String(Int(v)) : String(format: "%.1f", v) }
        func spot(_ m: [String: Any]) -> String {
            guard let a = pageArea else { return "" }
            let to = pair(m, "to"), size = pair(m, "size")
            return " at \(Int(a.r.minX + CGFloat(to.0 + size.0 / 2) * a.scale)),\(Int(a.r.minY + CGFloat(to.1 + size.1 / 2) * a.scale))"
        }
        let movers = page["moved"] as? [[String: Any]] ?? []
        var lines: [String] = [], jumps: [String: [[String: Any]]] = [:], order: [String] = []
        for m in movers {
            let n = int(m, "n"), x = pair(m, "x"), y = pair(m, "y"), wd = pair(m, "w"), ht = pair(m, "h"), op = pair(m, "op"), vis = int(m, "vis"), t = pair(m, "t"), from = pair(m, "from"), to = pair(m, "to")
            let dx = x.1 - x.0, dy = y.1 - y.0, mx = to.0 - from.0, my = to.1 - from.1
            // parts that moved once, together and by as much, are one jump
            if n == 1, vis == 0, abs(mx) >= 0.5 || abs(my) >= 0.5 {
                let key = "\(Int(t.0 / 60)) \(px(mx)) \(px(my))"
                if jumps[key] == nil { order.append(key) }
                jumps[key, default: []].append(m); continue
            }
            var bits: [String] = []
            if vis > 0 { bits.append(vis == 1 ? (int(m, "shown") == 1 ? "came to show" : "was hidden") : "is hidden and shown again and again") }
            if dx >= 0.5 || dy >= 0.5 {
                if n == 1 || int(m, "rev") == 0 {
                    bits.append((n == 1 ? "moved " : "slides ") + [abs(mx) >= 0.5 ? "\(px(abs(mx))) px \(mx > 0 ? "right" : "left")" : nil, abs(my) >= 0.5 ? "\(px(abs(my))) px \(my > 0 ? "down" : "up")" : nil].compactMap { $0 }.joined(separator: " and "))
                } else {
                    bits.append("shakes " + [dx >= 0.5 ? "left and right by \(px(dx)) px" : nil, dy >= 0.5 ? "up and down by \(px(dy)) px" : nil].compactMap { $0 }.joined(separator: " and "))
                }
            }
            if wd.1 - wd.0 >= 0.5 || ht.1 - ht.0 >= 0.5 { bits.append("its size goes between \(px(wd.0)) x \(px(ht.0)) and \(px(wd.1)) x \(px(ht.1))") }
            if vis == 0, op.1 - op.0 >= 0.1 { bits.append("fades between \(op.0) and \(op.1)") }
            guard !bits.isEmpty else { continue }
            let often = n > 1 ? ", \(n) times" + (t.1 > t.0 ? ", about every \(max(10, Int(((t.1 - t.0) / Double(n - 1) / 10).rounded()) * 10)) ms" : "") : String(format: ", once, %.1f s in", t.0 / 1000)
            lines.append("  \(m["d"] as? String ?? "a part")\(spot(m)) \(bits.joined(separator: ", "))\(often)")
        }
        let came = (page["came"] as? [[String: Any]] ?? [])
        for key in order {
            guard let g = jumps[key], let m = g.first else { continue }
            let from = pair(m, "from"), to = pair(m, "to"), mx = to.0 - from.0, my = to.1 - from.1, t = pair(m, "t").0
            let way = [abs(my) >= 0.5 ? "\(px(abs(my))) px \(my > 0 ? "down" : "up")" : nil, abs(mx) >= 0.5 ? "\(px(abs(mx))) px \(mx > 0 ? "right" : "left")" : nil].compactMap { $0 }.joined(separator: " and ")
            let cause = came.first { abs(Double(int($0, "t")) - t) < 120 }.map { ", as \($0["d"] as? String ?? "a part") came in" } ?? ""
            lines.append("  " + (g.count == 1 ? "\(m["d"] as? String ?? "a part")\(spot(m)) moved \(way)" : "\(g.count) parts jumped \(way) at once (\(g.prefix(2).map { $0["d"] as? String ?? "a part" }.joined(separator: "; "))\(g.count > 2 ? "; and \(g.count - 2) more" : ""))") + String(format: ", %.1f s in", t / 1000) + cause)
        }
        if !lines.isEmpty {
            out.append("the page says:")
            out += lines.prefix(10)
            let more = lines.count - min(lines.count, 10) + int(page, "more")
            if more > 0 { out.append("  and \(more) more parts changed") }
        }
        if int(page, "frames") > 0 {
            let late = (page["late"] as? [[String: Any]] ?? []).map { String(format: "%d ms at %.1f s", int($0, "ms"), Double(int($0, "t")) / 1000) }
            out.append("the page drew \(int(page, "frames")) frames in \(String(format: "%.1f", Double(int(page, "ms")) / 1000)) s, one about every \(int(page, "mid")) ms" + (late.isEmpty ? ", none late" : "; it froze for " + late.joined(separator: ", ")))
        }
        if !strip.isEmpty, places.isEmpty {
            out.append("no picture was written, as nothing changed")
        } else if !strip.isEmpty {
            guard places.indices.contains(which - 1) else { throw Trouble("there is no place \(which): the places are 1 to \(places.count)") }
            guard let img = w.strip(of: places[which - 1]), writePicture(img, to: strip) else { throw Trouble("could not write \(strip)") }
            out.append("wrote \(strip) \(img.width)x\(img.height): place \(which) picture by picture, from the one before it first changed, each with when it was taken")
        } else if !places.isEmpty {
            out.append("`screen \(name) watch --strip OUT.png` draws place 1 picture by picture, side by side (--place N: another place)")
        }
        return out.joined(separator: "\n")
    }

    /// Asks the browser what is in its page now and then for a few seconds: it names a page's parts to accessibility only once
    /// asked, so the task's first press finds them.
    private func warm() {
        guard let b = browser else { return }
        let app = AXUIElementCreateApplication(b.processIdentifier), at = CGPoint(x: bounds.midX, y: bounds.midY)
        Task { @MainActor in
            for _ in 0..<8 {
                try? await Task.sleep(nanoseconds: 400_000_000)
                var hit: AXUIElement?
                nameParts(b.processIdentifier)
                AXUIElementCopyElementAtPosition(app, Float(at.x), Float(at.y), &hit)
            }
        }
    }

    /// A new tab at URL, through the browser itself as a second start of it would: it hands the address to the one running.
    /// A Google page asked for as one of the accounts signed in, which Google takes from the address.
    private func forAccount(_ url: String, _ email: String) -> String {
        guard !email.isEmpty, var c = URLComponents(string: url), let host = c.host, host == "google.com" || host.hasSuffix(".google.com"), !(c.queryItems ?? []).contains(where: { $0.name == "authuser" }) else { return url }
        c.queryItems = (c.queryItems ?? []) + [URLQueryItem(name: "authuser", value: email)]
        return c.string ?? url
    }
    private func handOver(_ url: String, dir: String = "") throws {
        guard let app = browserApp, let exe = Bundle(url: app)?.executableURL else { throw Trouble("its browser is not open") }
        let p = Process()
        p.executableURL = exe; p.arguments = ["--user-data-dir=\(profile)"] + (dir.isEmpty ? [] : ["--profile-directory=\(dir)"]) + [url]
        p.standardInput = FileHandle.nullDevice; p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
        try p.run(); p.waitUntilExit()
        pulls = 20
    }

    // the browser's own scripting, as an AppleScript would use it, sent to the screen's browser alone by its process
    private func activeTab() -> NSAppleEventDescriptor {
        prop("acTa", of: objectSpecifier("cwin", form: "indx", NSAppleEventDescriptor(int32: 1), in: nil))
    }
    private func prop(_ code: String, of container: NSAppleEventDescriptor) -> NSAppleEventDescriptor {
        objectSpecifier("prop", form: "prop", NSAppleEventDescriptor(typeCode: fourCC(code)), in: container)
    }
    private func objectSpecifier(_ cls: String, form: String, _ data: NSAppleEventDescriptor, in container: NSAppleEventDescriptor?) -> NSAppleEventDescriptor {
        let r = NSAppleEventDescriptor.record()
        r.setDescriptor(NSAppleEventDescriptor(typeCode: fourCC(cls)), forKeyword: fourCC("want"))
        r.setDescriptor(NSAppleEventDescriptor(enumCode: fourCC(form)), forKeyword: fourCC("form"))
        r.setDescriptor(data, forKeyword: fourCC("seld"))
        r.setDescriptor(container ?? NSAppleEventDescriptor.null(), forKeyword: fourCC("from"))
        return r.coerce(toDescriptorType: fourCC("obj ")) ?? r
    }
    @discardableResult private func appleEvent(_ cls: String, _ id: String, direct: NSAppleEventDescriptor, params: [String: NSAppleEventDescriptor] = [:], timeout: TimeInterval = 20) throws -> NSAppleEventDescriptor {
        guard let b = browser, !b.isTerminated else { throw Trouble("its browser is not open: `screen \(name) browser URL` opens it") }
        let e = NSAppleEventDescriptor(eventClass: fourCC(cls), eventID: fourCC(id), targetDescriptor: NSAppleEventDescriptor(processIdentifier: b.processIdentifier),
                                       returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
        e.setParam(direct, forKeyword: fourCC("----"))
        for (k, v) in params { e.setParam(v, forKeyword: fourCC(k)) }
        let reply: NSAppleEventDescriptor
        do { reply = try e.sendEvent(options: [.waitForReply], timeout: timeout) } catch {
            let n = (error as NSError).code
            if n == -1743 { throw Trouble("this Mac does not let it script its browser: allow it in System Settings, Privacy & Security, Automation") }
            throw Trouble("its browser did not answer (\(n))")
        }
        if let n = reply.paramDescriptor(forKeyword: fourCC("errn")), n.int32Value != 0 {
            throw Trouble(reply.paramDescriptor(forKeyword: fourCC("errs"))?.stringValue ?? "its browser refused (\(n.int32Value))")
        }
        return reply.paramDescriptor(forKeyword: fourCC("----")) ?? NSAppleEventDescriptor.null()
    }

    /// JavaScript in the page that shows, as the browser's own scripting runs it: what it gives back, as words or JSON. An
    /// expression's promise is waited for; statements give their last value.
    private func script(_ code: String) async throws -> String {
        func run(_ js: String) throws -> NSAppleEventDescriptor { try appleEvent("CrSu", "ExJa", direct: activeTab(), params: ["JvSc": NSAppleEventDescriptor(string: js)]) }
        let wrapped = """
        (()=>{const s=v=>typeof v==='string'?v:(JSON.stringify(v)??'');const v=(
        \(code)
        );if(v&&typeof v.then==='function'){window.__codopusScreen=undefined;v.then(r=>window.__codopusScreen=['\u{1}'+s(r)],e=>window.__codopusScreen=['\u{2}'+String(e)]);return '\u{3}'}return '\u{1}'+s(v)})()
        """
        let began = Date()
        var got = try run(wrapped).stringValue ?? ""
        if got == "\u{3}" {
            for _ in 0..<150 {
                try? await Task.sleep(nanoseconds: 100_000_000)
                if let r = try run("window.__codopusScreen?window.__codopusScreen[0]:''").stringValue, !r.isEmpty { got = r; break }
            }
            if got == "\u{3}" { throw Trouble("the script's promise did not settle in 15 seconds") }
        }
        if got.hasPrefix("\u{1}") { return String(got.dropFirst()) }
        if got.hasPrefix("\u{2}") { throw Trouble(String(got.dropFirst())) }
        // not an expression: run as statements, their last value given back
        ownNoise.append((began.addingTimeInterval(-0.05), Date().addingTimeInterval(0.5)))
        if ownNoise.count > 20 { ownNoise.removeFirst() }
        return words(of: try run(code))
    }
    private func words(of d: NSAppleEventDescriptor) -> String {
        if d.descriptorType == fourCC("list") {
            return "[" + (0..<d.numberOfItems).compactMap { d.atIndex($0 + 1) }.map { words(of: $0) }.joined(separator: ",") + "]"
        }
        if d.descriptorType == fourCC("msng") || d.descriptorType == fourCC("null") { return "" }
        return d.stringValue ?? ""
    }

    // MARK: apps

    private func openApp(_ app: String, args: [String]) async throws -> String {
        guard AXIsProcessTrusted() else { throw Trouble("this app may not control other apps: allow it in System Settings, Privacy & Security, Accessibility") }
        guard let url = appURL(app) else { throw Trouble("no app \"\(app)\" on this Mac") }
        let bundle = Bundle(url: url)?.bundleIdentifier
        // (the Finder is the person's, always open on their desktop, and runs once: a second copy would draw a second desktop)
        if bundle == "com.apple.finder" { throw Trouble(finderStays) }
        // an app the person already has open keeps its windows where they are: the task gets a copy of its own
        let isOpen = bundle != nil && NSWorkspace.shared.runningApplications.contains { $0.bundleIdentifier == bundle }
        let had = Set(NSWorkspace.shared.runningApplications.map { $0.processIdentifier })
        let a = try await launch(url, args: args, isNew: isOpen, hides: true)
        // an app that runs only once gave the copy that was already open, another task's or the person's: its windows stay where
        // they are, and nothing of it is brought here or pressed from here
        if had.contains(a.processIdentifier) {
            throw Trouble("\(appName(url)) runs only once on this Mac, and \(isAnothersScreen(a.processIdentifier) ? "another task has it open on its own screen" : "the person has it open on their own desktop"), where it stays: nothing of it was brought here. Do this step another way, or once it has been closed there")
        }
        apps.append(a)
        savePids()
        // it starts hidden, its windows are moved here, and only then shown: nothing shows on the person's screen
        var moved = 0
        for _ in 0..<200 {
            try? await Task.sleep(nanoseconds: 25_000_000)
            moved = pull(a)
            if moved > 0 { break }
        }
        mark("app: window here")
        a.unhide()
        pulls = 20
        focus = .app(a.processIdentifier)
        // and it is told it has the keys, so it works as the app in front would from the first step, menus and shortcuts too,
        // while the Mac's own app in front stays the person's (8 Dec: Logic Pro greyed out Save and Bounce until it was made the
        // Mac's active app, and the task asked the person to keep off the keyboard meanwhile)
        // (once its window shows here, a moment after it is no longer hidden)
        if moved > 0 {
            for _ in 0..<20 where !windowsHere().contains(where: { $0.pid == a.processIdentifier && $0.layer == 0 }) { try? await Task.sleep(nanoseconds: 50_000_000) }
            await holdKeys(a.processIdentifier)
        }
        let nameShown = a.localizedName ?? app
        // (said open on the screen only once a window of it shows there: a window it could not move, or none yet, is said as it is)
        let shows = windowsHere().contains { $0.pid == a.processIdentifier && (0..<20).contains($0.layer) }
        say(shows ? "Opened \(nameShown) on the screen" : "Started \(nameShown)")
        let elsewhere = awaySaid()
        return (shows ? "\(nameShown) is open on the screen" : elsewhere.isEmpty ? "\(nameShown) started, with no window yet: one it opens comes to the screen (`screen \(name) look --wait 30` waits for it)" : "\(nameShown) started") + elsewhere + route(url, bundle: bundle, name: nameShown)
    }

    /// The surer way into an app than pressing at spots, said as it opens: the app's own AppleScript where
    /// it takes some (its own commands named), else its menus, which stay where they are. (9 Dec, a review: "Prefer AppleScript
    /// or command-line routes for apps like Logic and Finder before clicking.")
    private func route(_ url: URL, bundle: String?, name: String) -> String {
        let info = Bundle(url: url)?.infoDictionary ?? [:]
        let enabled = info["NSAppleScriptEnabled"]
        let scripted = info["OSAScriptingDefinition"] != nil || (enabled as? Bool) == true || (enabled as? String)?.uppercased() == "YES"
        // (with a second copy of it open, the person's or another task's, AppleScript told to the app by name or id may reach that
        // one, and a file opened with `open -a` goes to either: this screen's copy is worked through the screen alone)
        if let id = bundle, NSWorkspace.shared.runningApplications.filter({ $0.bundleIdentifier == id && !$0.isTerminated }).count > 1 {
            return "\n\(name) is open more than once on this Mac (the person's own copy or another task's is the other), so AppleScript told to it by name, and `open -a`, may reach the other copy: work this one through its screen alone, by its menus (`screen \(self.name) menu` lists them, File > Open for a file) and their shortcuts"
        }
        guard scripted, let id = bundle else {
            return "\n\(name) takes no AppleScript: choose from its menus (`screen \(self.name) menu` lists them) and their shortcuts before pressing at spots, as a menu item stays where it is"
        }
        // its own commands, from its dictionary, those every app has left out
        let p = Process(), out = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/sdef"); p.arguments = [url.path]
        p.standardOutput = out; p.standardError = FileHandle.nullDevice; p.standardInput = FileHandle.nullDevice
        var names: [String] = []
        if (try? p.run()) != nil {
            let killer = DispatchWorkItem { if p.isRunning { p.terminate() } }
            DispatchQueue.global().asyncAfter(deadline: .now() + 3, execute: killer)
            let d = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit(); killer.cancel()
            let every: Set<String> = ["open", "close", "save", "print", "quit", "count", "delete", "duplicate", "exists", "make", "move", "get", "set", "run", "reopen", "activate", "launch", "open location"]
            if let re = try? NSRegularExpression(pattern: "<command name=\"([^\"]+)\""), let s = String(data: d, encoding: .utf8) {
                for m in re.matches(in: s, range: NSRange(s.startIndex..., in: s)) {
                    if let r = Range(m.range(at: 1), in: s) { let n = String(s[r]); if !every.contains(n), !names.contains(n) { names.append(n) } }
                }
            }
        }
        return "\n\(name) takes AppleScript, which is surer than pressing at spots: try `osascript -e 'tell application id \"\(id)\" to …'` first, making no window visible and never `activate`" + (names.isEmpty ? "" : " (its own commands: \(names.prefix(14).joined(separator: ", "))\(names.count > 14 ? ", …" : ""); `sdef '\(url.path)'` lists all)") + ". A script that sends, pays or deletes waits for the person's press as a click does"
    }

    /// Move an app's windows that are not on this screen onto it. Returns how many windows it has here.
    @discardableResult private func pull(_ app: NSRunningApplication) -> Int {
        guard !app.isTerminated else { return 0 }
        let pid = app.processIdentifier
        let el = AXUIElementCreateApplication(pid)
        var wins: [AXUIElement] = axValue(el, kAXWindowsAttribute) ?? []
        // and its window with the keys, which is the one a question of the app's own is in ("GarageBand has auto-saved a version
        // of project…" as it opens): left out of its windows while it is on a desktop that does not show
        if let f = axElement(el, kAXFocusedWindowAttribute), let n = windowNumber(f), !wins.contains(where: { windowNumber($0) == n }) { wins.append(f) }
        // a window the app opened on a desktop of the person's that does not show (theirs is a full-screen app's) is one a
        // screen reader is not told of: it is looked for by its number, out of the way of the screen's answers, and brought
        // here unseen (8 Dec: a Mac app's new window stayed on the person's hidden desktop, and the task's screen showed nothing)
        let known = Set(wins.compactMap { windowNumber($0) })
        // (whenever the screen looks at its apps, every two seconds or so, and not only for a while after a step of the task's: an
        // app can take minutes to open what it was asked to. 9 Dec, Logic Pro opened a song's window a minute after the task's
        // step, on the person's desktop behind their full-screen app, and View screen showed only the screen's empty desktop while
        // the task said the song was open there. Each window is looked for a few times, less often each time, so it costs little)
        // (not the browser's: it opens where it is told, and the windows it keeps out of sight are its own business)
        let lost = pid == browser?.processIdentifier ? Set<Int>() : strays(pid).subtracting(known).filter(isHuntable)
        if !lost.isEmpty, !hunting.contains(pid) {
            hunting.insert(pid)
            DispatchQueue.global(qos: .userInitiated).async {
                let found = unseenWindows(pid, lost)
                DispatchQueue.main.async {
                    MainActor.assumeIsolated {
                        self.hunting.remove(pid)
                        // (an app busy opening what it was asked to answers nothing: looked for again in a moment, no try counted)
                        guard let found else { for id in lost { self.hunts[id] = (self.hunts[id]?.tries ?? 0, Date().addingTimeInterval(2)) }; return }
                        // each window is looked for a few times at most, less often each time (one made a moment ago is not yet
                        // known by number), for about a minute, then left for good: an app keeps windows of its own that never show,
                        // and looking for them again and again kept a quarter of a processor busy. One found to be no window a person
                        // uses is left at once
                        for id in lost {
                            let t = found.others.contains(id) ? Screen.notAWindow : (self.hunts[id]?.tries ?? 0) + 1
                            self.hunts[id] = (t, Date().addingTimeInterval(min(pow(2, Double(t)) / 2, 15)))
                        }
                        for (i, w) in found.found.enumerated() { self.bringHere(w, i) }
                        // one a screen reader has never been told of (born on a desktop of the person's that does not show, behind
                        // their full-screen app) is not found by its number: it is chosen from the app's Window menu, as the person
                        // would choose it there, which gives it the app's keys, and so the screen is told of it and brings it here
                        // (9 Dec, the task itself chose Logic Pro's Window > Move to Task screen to bring its song's window over)
                        let got = Set(found.found.compactMap { windowNumber($0) })
                        for id in lost.subtracting(found.others).subtracting(got) {
                            if let t = self.allWindows.list.first(where: { ($0[kCGWindowNumber as String] as? Int) == id })?[kCGWindowName as String] as? String,
                               self.chooseFromWindowMenu(pid, t) { self.pulls = max(self.pulls, 8) }
                        }
                    }
                }
            }
        }
        var n = 0
        for (i, w) in wins.enumerated() where bringHere(w, i) { n += 1 }
        return n
    }
    /// One window of an app moved onto this screen, made to fit it; false for one that is not a window with a place.
    @discardableResult private func bringHere(_ w: AXUIElement, _ i: Int) -> Bool {
        guard let p = axPoint(w, kAXPositionAttribute), var s = axSize(w, kAXSizeAttribute) else { return false }
        let b = bounds
        if b.contains(CGRect(origin: p, size: s)) { return true }
        s.width = min(s.width, b.width - 40); s.height = min(s.height, b.height - 70)
        var to = CGPoint(x: b.minX + 20 + CGFloat(i % 5) * 24, y: b.minY + 45 + CGFloat(i % 5) * 24)
        // (moved first, then made to fit, then put in place again: a window larger than this screen is kept on its own by the Mac)
        for step in 0..<3 {
            if step == 1 { if let v = AXValueCreate(.cgSize, &s) { AXUIElementSetAttributeValue(w, kAXSizeAttribute as CFString, v) } }
            else if let v = AXValueCreate(.cgPoint, &to) { AXUIElementSetAttributeValue(w, kAXPositionAttribute as CFString, v) }
        }
        return true
    }
    private var hunting = Set<pid_t>()
    private var allWindows: (at: Date, list: [[String: Any]]) = (.distantPast, [])
    private var hunts: [Int: (tries: Int, next: Date)] = [:]
    private func isHuntable(_ id: Int) -> Bool { hunts[id].map { $0.tries < Screen.huntTries && Date() >= $0.next } ?? true }
    static let huntTries = 8, notAWindow = 99
    /// A window of an app's chosen by its name from the app's Window menu (where the Mac lists each of its windows), so it has the
    /// app's keys; never another menu's item of the same name. True when chosen.
    private func chooseFromWindowMenu(_ pid: pid_t, _ title: String) -> Bool {
        guard !title.isEmpty else { return false }
        let app = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(app, 1)
        guard let bar: AXUIElement = axElement(app, kAXMenuBarAttribute) else { return false }
        func items(_ el: AXUIElement) -> [AXUIElement] {
            let kids: [AXUIElement] = axValue(el, kAXChildrenAttribute) ?? []
            if kids.count == 1, (axValue(kids[0], kAXRoleAttribute) as String?) == "AXMenu" { return axValue(kids[0], kAXChildrenAttribute) ?? [] }
            return kids
        }
        func named(_ el: AXUIElement) -> String { (axValue(el, kAXTitleAttribute) as String?) ?? "" }
        // (the Window menu: by its name, or by the Mac's own items in it that move a window to a display)
        for top in items(bar).dropFirst(2).reversed() {
            let inside = items(top)
            guard named(top) == "Window" || inside.contains(where: { let n = named($0); return n.hasPrefix("Move to ") || n.hasPrefix("Move & Resize") }),
                  let item = inside.first(where: { named($0) == title }) else { continue }
            return AXUIElementPerformAction(item, kAXPressAction as CFString) == .success
        }
        return false
    }
    /// The windows of the screen's apps that are not on it, by app and name: on the person's display or a desktop of theirs that
    /// does not show, while the screen brings them here (not one long looked for and never found, nor one that is no window a
    /// person uses)
    private func away() -> [(app: String, name: String)] {
        var out: [(app: String, name: String)] = []
        for a in apps where !a.isTerminated && a.processIdentifier != browser?.processIdentifier {
            let ids = strays(a.processIdentifier).filter { hunts[$0].map { $0.tries < Screen.huntTries } ?? true }
            // (a window with a name: one with none is the app's own, never shown, such as its menus' frames)
            for w in allWindows.list where ids.contains(w[kCGWindowNumber as String] as? Int ?? -1) {
                if let n = w[kCGWindowName as String] as? String, !n.isEmpty { out.append((a.localizedName ?? "an app", n)) }
            }
        }
        return out
    }
    /// Said where the screen shows less than the task may think: an app's window that is not on it yet
    private func awaySaid() -> String {
        let w = away()
        guard !w.isEmpty else { return "" }
        let names = w.prefix(4).map { "\($0.app)'s window \"\($0.name)\"" }.joined(separator: ", ")
        return "\n\(names) \(w.count == 1 ? "is" : "are") not on the screen yet, so View screen does not show \(w.count == 1 ? "it" : "them"): the screen brings \(w.count == 1 ? "it" : "them") here as soon as the app answers (`screen \(name) windows` says when)"
    }
    /// The helper process that draws what is in a window of an app's, and its own window for it, when the Mac runs one for the
    /// app there (an app's Save and Open box is drawn inside the app's window by a helper, which alone takes a hand's press,
    /// wheel and keys for it, in a window of its own of the same size that never shows): else nil.
    private func helperOf(_ pid: pid_t, _ frame: CGRect) -> (pid: pid_t, id: Int, frame: CGRect)? {
        guard pid != browser?.processIdentifier, let responsibleFor else { return nil }
        let list = CGWindowListCopyWindowInfo([.optionAll], kCGNullWindowID) as? [[String: Any]] ?? []
        for w in list {
            guard let owner = w[kCGWindowOwnerPID as String] as? Int32, owner != pid, (w[kCGWindowOwnerName as String] as? String ?? "").contains("Panel Service"),
                  let n = w[kCGWindowNumber as String] as? Int, let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary),
                  abs(r.width - frame.width) < 3, abs(r.height - frame.height) < 3, responsibleFor(owner) == pid else { continue }
            helpers.insert(owner)
            return (owner, n, r)
        }
        return nil
    }
    private var helpers = Set<pid_t>()
    private func pullAll() {
        apps.removeAll { $0.isTerminated }
        for a in apps { pull(a) }
        if let b = browser, !b.isTerminated { pull(b) }
    }

    /// The windows of an app's own (not its menus, not a part of a window) that are not on this screen, by number: those it
    /// opened elsewhere, a desktop of the person's that shows or one that does not.
    private func strays(_ pid: pid_t) -> Set<Int> {
        // (one list of the Mac's windows serves every app of the screen at one look)
        if Date().timeIntervalSince(allWindows.at) > 0.2 { allWindows = (Date(), CGWindowListCopyWindowInfo([.optionAll], kCGNullWindowID) as? [[String: Any]] ?? []) }
        let list = allWindows.list
        let b = bounds
        var out = Set<Int>()
        // (a document's window, a panel that floats over it, a dialog: their levels are under the Mac's own bars and menus)
        for w in list where (w[kCGWindowOwnerPID as String] as? Int32) == pid && (0..<20).contains(w[kCGWindowLayer as String] as? Int ?? -1) {
            guard let id = w[kCGWindowNumber as String] as? Int, let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary),
                  r.width >= 120, r.height >= 80, !b.contains(r), (w[kCGWindowAlpha as String] as? Double ?? 1) > 0 else { continue }
            out.insert(id)
        }
        return out
    }
    /// Whether any app of the screen has a window of its own elsewhere still to bring here: looked at twice a second for a while
    /// after each step of the task's, so a window an app opens on the person's screen comes here at once.
    private func hasStrays() -> Bool { Date().timeIntervalSince(actedAt) < 15 && apps.contains { !$0.isTerminated && strays($0.processIdentifier).contains(where: isHuntable) } }


    // MARK: hands

    /// An event to one app alone, as the Mac gives it a hand's: the window it is for is named, so it lands there though the app
    /// is not the one in front, and nothing moves the person's own pointer or changes their app in front.
    private func post(_ e: CGEvent, to pid: pid_t, window: Int? = nil, frame: CGRect? = nil) {
        if let window {
            e.setIntegerValueField(CGEventField(rawValue: 91)!, value: Int64(window))
            e.setIntegerValueField(CGEventField(rawValue: 92)!, value: Int64(window))
        }
        // where in its window, which the Mac fills in for a hand's event: without it an app takes the press as at its corner
        if let frame { CGEventSetWindowLocation(e, CGPoint(x: e.location.x - frame.minX, y: e.location.y - frame.minY)) }
        e.postToPid(pid)
    }

    /// Whether a part is of a page, not of the browser's own bars.
    private func inPage(_ part: AXUIElement) -> Bool {
        var el = part
        for _ in 0..<40 {
            guard let up = axElement(el, kAXParentAttribute) else { return false }
            if (axValue(up, kAXRoleAttribute) as String?) == "AXWebArea" { return true }
            el = up
        }
        return false
    }
    /// Whether an app's window takes a hand's mouse while it is not in front: the browser's do.
    private func takesHand(_ pid: pid_t) -> Bool { hasHand && (pid == browser?.processIdentifier || (env["CODOPUS_SCREEN_APP_READER"] == nil && (helpers.contains(pid) || apps.contains { $0.processIdentifier == pid && !$0.isTerminated }))) }
    /// Before a gesture of a hand's: its window is told it has the keys, so the press counts and the typing after it goes there.
    private func reach(_ pid: pid_t, _ id: Int) async {
        keysAt = id; keysSince = Date()
        giveKeys(pid, window: id)
        try? await Task.sleep(nanoseconds: 50_000_000)
    }

    /// The task's hands as the Mac's own mouse, for the few things that read the mouse itself and take nothing sent to one
    /// app (a slider that asks which button is down, a drag between two parts of a page): the person's pointer is borrowed for
    /// the moment it takes and put back, and so is their app in front.
    private func borrowed(at p: CGPoint, _ play: () -> Bool) async throws {
        guard case .window(let pid, _, _, _, _) = spot(p) else { throw Trouble("nothing is open at \(Int(p.x)),\(Int(p.y))") }
        // only at a moment when the person's own mouse and keys are still, so their pointer is not taken mid-move; with them
        // at work for seconds on end it says so, and the task tries again (a key of theirs meanwhile is kept theirs: KeyGuard)
        var busy = 0
        while CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: CGEventType(rawValue: ~0)!) < 0.5 {
            busy += 1
            if busy > 60 { throw Trouble("the person is using their mouse and keyboard now, and this borrows their pointer for a moment: try it again shortly, or without --pointer") }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        let front = NSWorkspace.shared.frontmostApplication
        func isFront(_ q: pid_t) -> Bool { NSWorkspace.shared.frontmostApplication?.processIdentifier == q }
        // the Mac's own mouse goes to the app in front: the screen's app is put there first, and the person's back after
        isBorrowing = true
        defer { isBorrowing = false }
        bringFront(pid)
        for _ in 0..<30 where !isFront(pid) { try? await Task.sleep(nanoseconds: 20_000_000) }
        let done = play()
        try? await Task.sleep(nanoseconds: 80_000_000)
        if let f = front, !f.isTerminated, f.processIdentifier != pid {
            for n in 0..<40 where !isFront(f.processIdentifier) || n < 3 {
                if n % 5 == 0 { bringFront(f.processIdentifier, app: f) }
                try? await Task.sleep(nanoseconds: 25_000_000)
            }
        }
        guard done else { throw Trouble("nothing is open there") }
    }

    /// A press off the window's edge, which lands on nothing: a window that has just got the keys (a new tab, a popup closed)
    /// takes its first press only as that, and this is the one it takes so, so the press that follows counts.
    private func primer(_ pid: pid_t, _ id: Int, _ r: CGRect) async {
        let off = CGPoint(x: -1, y: -1)
        hand(.leftMouseDown, at: off, pid: pid, window: id, frame: r, isPrimer: true)
        try? await Task.sleep(nanoseconds: 2_000_000)
        hand(.leftMouseUp, at: off, pid: pid, window: id, frame: r, isPrimer: true)
        try? await Task.sleep(nanoseconds: 100_000_000)
    }

    /// A spot on a Mac app's window's title bar, in the window's own X and Y, where a press brings it in front and does
    /// nothing else: nil for a window with no title bar of the Mac's own (no close button), or one a toolbar shares.
    private func titleBar(_ pid: pid_t, _ r: CGRect) -> (AXUIElement, CGPoint)? {
        let wins: [AXUIElement] = axValue(AXUIElementCreateApplication(pid), kAXWindowsAttribute) ?? []
        guard let w = wins.first(where: { axPoint($0, kAXPositionAttribute).map { abs($0.x - r.minX) < 2 && abs($0.y - r.minY) < 2 } ?? false }),
              let close = axElement(w, kAXCloseButtonAttribute), let c = axPoint(close, kAXPositionAttribute), let cs = axSize(close, kAXSizeAttribute) else { return nil }
        // (not where a toolbar shares the bar, whose buttons a press there would reach)
        let kids: [AXUIElement] = axValue(w, kAXChildrenAttribute) ?? []
        guard !kids.contains(where: { axRole($0) == "AXToolbar" || axRole($0) == "AXTabGroup" }) else { return nil }
        // beside its buttons, at their height
        return (w, CGPoint(x: c.x - r.minX + cs.width + 90, y: c.y - r.minY + cs.height / 2))
    }

    private func click(_ p: CGPoint, right: Bool, count: Int, reader: Bool = false, pointer: Bool = false, flags: CGEventFlags = []) async throws -> String {
        glass?.show(p)
        defer { pointerAt = p }
        if pointer {
            var said = ""
            try await borrowed(at: p) { said = personClick(p, right: right, count: count, asTask: true); return said.hasPrefix("clicked") }
            return said
        }
        guard case .window(let host, let hostWindow, let g0, let owner, let r0) = spot(p) else {
            throw Trouble("nothing is open at \(Int(p.x)),\(Int(p.y)): the bar along the top and the bare screen take no clicks")
        }
        focus = .app(host)
        // (a Save or Open box takes the press in its helper's own window, at the same spot of it)
        var pid = host, id = hostWindow, g = g0, r = r0
        if let h = helperOf(host, r) { g = CGPoint(x: g.x - r.minX + h.frame.minX, y: g.y - r.minY + h.frame.minY); pid = h.pid; id = h.id; r = h.frame }
        // the browser gets a hand's press at that very spot, whatever is there. A right click it takes only as a left one, so
        // that stays a screen reader's
        if takesHand(pid), !right, !reader {
            // a list of choices would open its menu as the Mac's own, which brings the browser in front and takes the person's
            // keys: it gets the typing cursor instead, and the choice is typed
            var hit: AXUIElement?
            // a page new to the browser names its parts a moment after it is asked: all there is at the point till then is the page
            for n in 0..<3 {
                if n > 0 { nameParts(pid); try? await Task.sleep(nanoseconds: 150_000_000) }
                guard AXUIElementCopyElementAtPosition(AXUIElementCreateApplication(pid), Float(g.x), Float(g.y), &hit) == .success, let el = hit, (axValue(el, kAXRoleAttribute) as String?) == "AXWebArea",
                      ((axValue(el, kAXChildrenAttribute) as [AXUIElement]?) ?? []).isEmpty else { break }
            }
            // (the list's own choice lies over it and is hit first; a button of the page that opens a menu of the page's is pressed)
            if let item = hit, (axValue(item, kAXRoleAttribute) as String?) == "AXMenuItem", let up = axElement(item, kAXParentAttribute) { hit = up }
            if let el = hit, (axValue(el, kAXRoleAttribute) as String?) == "AXPopUpButton", inPage(el),
               ((axValue(el, kAXChildrenAttribute) as [AXUIElement]?) ?? []).contains(where: { (axValue($0, kAXRoleAttribute) as String?) == "AXMenuItem" }) || !((axValue(el, kAXValueAttribute) as String?) ?? "").isEmpty
                || inPage(p).flatMap({ v in inPage(js: "(()=>{const e=document.elementFromPoint(\(v.x),\(v.y));return e&&e.closest('select')?'select':''})()") }) == "select" {
                AXUIElementSetAttributeValue(el, kAXFocusedAttribute as CFString, kCFBooleanTrue)
                say("Put the typing cursor on a list of choices in \(owner)")
                return "put the typing cursor on a list of choices, which opens no menu here: `screen \(name) set NAME CHOICE` chooses one, or type the first letters of the choice you want"
            }
            let isSame = isQuick && quickAt.map { $0.pid == pid && $0.id == id } == true, hadKeys = keysAt == id
            if !isSame { await reach(pid, id) }
            hand(.mouseMoved, at: g, pid: pid, window: id, frame: r)
            try? await Task.sleep(nanoseconds: isSame ? 8_000_000 : 20_000_000)
            if !isSame { await primer(pid, id, r) }
            // a Mac app's window that has not had the keys yet takes its first press only as being brought in front, with no
            // press off its edge counting as that (Blender's Save As window): it is given one on its title bar, which does nothing
            // more (10 Dec: in Blender's file window the first click on its folder field only made the window the one in front)
            if !isSame, !hadKeys, pid != browser?.processIdentifier, let (win, bar) = titleBar(pid, r) {
                AXUIElementSetAttributeValue(win, kAXMainAttribute as CFString, kCFBooleanTrue)
                let gb = CGPoint(x: r.minX + bar.x, y: r.minY + bar.y)
                hand(.mouseMoved, at: gb, pid: pid, window: id, frame: r)
                hand(.leftMouseDown, at: gb, pid: pid, window: id, frame: r)
                try? await Task.sleep(nanoseconds: 30_000_000)
                hand(.leftMouseUp, at: gb, pid: pid, window: id, frame: r)
                try? await Task.sleep(nanoseconds: 120_000_000)
                hand(.mouseMoved, at: g, pid: pid, window: id, frame: r)
                try? await Task.sleep(nanoseconds: 30_000_000)
            }
            if isQuick { quickAt = (pid, id) }
            for n in 1...max(count, 1) {
                if n > 1 { try? await Task.sleep(nanoseconds: 80_000_000) }
                hand(.leftMouseDown, at: g, pid: pid, window: id, frame: r, clicks: n, flags: flags)
                try? await Task.sleep(nanoseconds: 30_000_000)
                hand(.leftMouseUp, at: g, pid: pid, window: id, frame: r, clicks: n, flags: flags)
            }
            try? await Task.sleep(nanoseconds: isQuick ? 15_000_000 : 60_000_000)
            say("Clicked at \(Int(p.x)), \(Int(p.y)) in \(owner)")
            return "\(count > 2 ? "triple-clicked" : count > 1 ? "double-clicked" : "clicked") at \(Int(p.x)),\(Int(p.y)) in \(owner)"
        }
        // elsewhere what is there is pressed through accessibility, as a screen reader presses it: every app takes that while it
        // is not the one in front, and the person's own pointer and app in front stay theirs
        if let done = press(at: g, in: pid, right: right, count: count) {
            say("\(done.capitalizedFirst) in \(owner)")
            return "\(done) in \(owner)"
        }
        if pid == browser?.processIdentifier {
            throw Trouble("nothing at \(Int(p.x)),\(Int(p.y)) in its browser takes \(right ? "a right click" : "a screen reader's press"): \(right ? "it opens a menu only on a link, button, box or field" : "click there without --reader")")
        }
        // a Mac app's own spot that names no part: the click as a hand's, for the apps that take it in the background
        if let e = CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: g, mouseButton: .left) { post(e, to: pid, window: id, frame: r) }
        let (down, up, btn): (CGEventType, CGEventType, CGMouseButton) = right ? (.rightMouseDown, .rightMouseUp, .right) : (.leftMouseDown, .leftMouseUp, .left)
        for n in 1...count {
            for t in [down, up] {
                guard let e = CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: g, mouseButton: btn) else { continue }
                e.setIntegerValueField(.mouseEventClickState, value: Int64(n))
                post(e, to: pid, window: id, frame: r)
                try? await Task.sleep(nanoseconds: 40_000_000)
            }
        }
        say("Clicked at \(Int(p.x)), \(Int(p.y)) in \(owner)")
        return "clicked at \(Int(p.x)),\(Int(p.y)) in \(owner)"
    }

    /// Presses the part of an app at a point through accessibility: the part there, or the nearest part holding it that takes a
    /// press; a field there gets the typing cursor. Nil when nothing there takes one.
    private func press(at g: CGPoint, in pid: pid_t, right: Bool, count: Int) -> String? {
        let app = AXUIElementCreateApplication(pid)
        // a browser draws its own parts and names them only once it is asked to, and a page a moment after that: until then all
        // there is at the point is the page itself, so it is asked again for up to three seconds
        if pid == browser?.processIdentifier { nameParts(pid) }
        let action = right ? "AXShowMenu" : kAXPressAction as String
        for n in 0..<12 {
            if n > 0 { usleep(250_000) }
            var hit: AXUIElement?
            guard AXUIElementCopyElementAtPosition(app, Float(g.x), Float(g.y), &hit) == .success, var el = hit else { continue }
            for _ in 0..<12 {
                let role: String = axValue(el, kAXRoleAttribute) ?? ""
                if role == "AXWindow" { if let done = pressWithin(el, at: g, action: action) { return done }; break }
                if ["AXWebArea", "AXApplication", "AXScrollArea", "AXSplitGroup"].contains(role) { break }
                if !right, ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField", "AXSecureTextField"].contains(role) {
                    AXUIElementSetAttributeValue(el, kAXFocusedAttribute as CFString, kCFBooleanTrue)
                    return "put the typing cursor in a field"
                }
                var names: CFArray?
                AXUIElementCopyActionNames(el, &names)
                if (names as? [String] ?? []).contains(action), AXUIElementPerformAction(el, action as CFString) == .success {
                    for _ in 1..<max(count, 1) { usleep(60_000); AXUIElementPerformAction(el, action as CFString) }
                    let label: String = [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute].lazy.compactMap { (k: String) -> String? in axValue(el, k) }.first { !$0.isEmpty } ?? ""
                    let what = role.hasPrefix("AX") ? String(role.dropFirst(2)).lowercased() : "part"
                    return "\(right ? "opened the menu of" : "pressed") \(what == "group" || what == "unknown" ? "the part" : what == "statictext" ? "the words" : what)\(label.isEmpty ? "" : " \"\(label.prefix(60))\"")"
                }
                guard let parent = axElement(el, kAXParentAttribute) else { break }
                el = parent
            }
            // a Mac app's own window answers at once: only a browser's page is asked again
            if pid != browser?.processIdentifier { return nil }
        }
        return nil
    }

    /// The smallest part of a window at a point that takes the press, looked for among all its parts but a page's: what a window
    /// draws itself (a browser's tabs, its bubbles) is not always found by asking what is at the point.
    private func pressWithin(_ window: AXUIElement, at g: CGPoint, action: String) -> String? {
        var queue = [window], best: (AXUIElement, CGFloat)?, seen = 0
        while !queue.isEmpty, seen < 3000 {
            let el = queue.removeFirst(); seen += 1
            let role: String = axValue(el, kAXRoleAttribute) ?? ""
            if role == "AXWebArea" { continue }
            if role != "AXWindow", let p = axPoint(el, kAXPositionAttribute), let z = axSize(el, kAXSizeAttribute), z.width > 0 {
                guard CGRect(origin: p, size: z).contains(g) else { continue }
                var names: CFArray?
                AXUIElementCopyActionNames(el, &names)
                if (names as? [String] ?? []).contains(action), best == nil || z.width * z.height < best!.1 { best = (el, z.width * z.height) }
            }
            queue += (axValue(el, kAXChildrenAttribute) as [AXUIElement]?) ?? []
        }
        guard let (el, _) = best, AXUIElementPerformAction(el, action as CFString) == .success else { return nil }
        let label: String = [kAXTitleAttribute, kAXDescriptionAttribute].lazy.compactMap { (k: String) -> String? in axValue(el, k) }.first { !$0.isEmpty } ?? ""
        let role: String = axValue(el, kAXRoleAttribute) ?? ""
        return "\(action == "AXShowMenu" ? "opened the menu of" : "pressed") \(role == "AXRadioButton" || role == "AXTab" ? "tab" : role.hasPrefix("AX") ? String(role.dropFirst(2)).lowercased() : "part")\(label.isEmpty ? "" : " \"\(label.prefix(60))\"")"
    }

    /// One mouse step (mouseMoved, mousePressed, mouseReleased) at a point of the screen. While a button is down, the steps go to
    /// the window it went down in, as a hand's drag does.
    private func pointer(_ kind: String, at p: CGPoint, buttons: Int, right: Bool = false, count: Int = 1, flags: CGEventFlags = []) async throws {
        let g = CGPoint(x: bounds.minX + p.x, y: bounds.minY + p.y)
        var target: (pid: pid_t, id: Int, frame: CGRect)?
        if kind != "mousePressed", buttons != 0 || kind == "mouseReleased", let held = pressedAt { target = held }
        else if case .window(let pid, let id, _, _, let r) = spot(p) { target = (pid, id, r) }
        if kind == "mouseReleased" { pressedAt = nil }
        guard let target else { return }
        if kind == "mousePressed" { focus = .app(target.pid); pressedAt = target }
        let t: CGEventType = kind == "mousePressed" ? (right ? .rightMouseDown : .leftMouseDown) : kind == "mouseReleased" ? (right ? .rightMouseUp : .leftMouseUp)
            : buttons != 0 ? (right ? .rightMouseDragged : .leftMouseDragged) : .mouseMoved
        if takesHand(target.pid) {
            // (at a plan's pace a window already pressed in is not told again that it has the keys)
            let isSame = isQuick && quickAt.map { $0.pid == target.pid && $0.id == target.id } == true
            if !isSame, kind != "mouseReleased", buttons == 0 || kind == "mousePressed" { await reach(target.pid, target.id) }
            if kind == "mousePressed" { if !isSame { await primer(target.pid, target.id, target.frame) }; if isQuick { quickAt = (target.pid, target.id) } }
            hand(t, at: g, pid: target.pid, window: target.id, frame: target.frame, clicks: count, button: right ? .right : .left, flags: flags)
            return
        }
        guard let e = CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: g, mouseButton: right ? .right : .left) else { return }
        e.setIntegerValueField(.mouseEventClickState, value: Int64(count))
        if !flags.isEmpty { e.flags = flags }
        post(e, to: target.pid, window: target.id, frame: target.frame)
    }

    private func scroll(at p: CGPoint, dx: CGFloat, dy: CGFloat) async throws {
        guard case .window(let host, let hostWindow, var g, _, var r) = spot(p) else { return }
        var pid = host, id = hostWindow
        if let h = helperOf(host, r) { g = CGPoint(x: g.x - r.minX + h.frame.minX, y: g.y - r.minY + h.frame.minY); pid = h.pid; id = h.id; r = h.frame }
        if takesHand(pid) {
            // the wheel turns over the point, in steps as a hand's does, so what is under it scrolls: a frame, a list, a popup
            await reach(pid, id)
            hand(.mouseMoved, at: g, pid: pid, window: id, frame: r)
            try? await Task.sleep(nanoseconds: 15_000_000)
            var left = CGPoint(x: dx, y: dy)
            while left.x != 0 || left.y != 0 {
                // (a long way goes in longer steps, or the end of a long list would take a minute)
                let most = max(120, min(3000, max(abs(left.x), abs(left.y)) / 12))
                let step = CGPoint(x: max(-most, min(most, left.x)), y: max(-most, min(most, left.y)))
                hand(.scrollWheel, at: g, pid: pid, window: id, frame: r, wheel: step)
                left.x -= step.x; left.y -= step.y
                try? await Task.sleep(nanoseconds: 25_000_000)
            }
            try? await Task.sleep(nanoseconds: 200_000_000)
            return
        }
        if pid == browser?.processIdentifier {
            // the page scrolls the part under the point that scrolls, as a wheel there would
            _ = try await script("""
            (()=>{const x=\(g.x)-screenX-(outerWidth-innerWidth)/2,y=\(g.y)-screenY-(outerHeight-innerHeight);let e=document.elementFromPoint(x,y);
            while(e&&e!==document.body&&!(e.scrollHeight>e.clientHeight&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)||e.scrollWidth>e.clientWidth&&/(auto|scroll)/.test(getComputedStyle(e).overflowX)))e=e.parentElement;
            (e&&e!==document.body?e:document.scrollingElement||document.body).scrollBy(\(dx),\(dy));return ''})()
            """)
            return
        }
        guard let e = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: Int32(-dy), wheel2: Int32(-dx), wheel3: 0) else { return }
        e.location = g
        post(e, to: pid, window: id, frame: r)
    }

    /// The part under a point that scrolls, sent to its top, its end, or so many hundredths of its way (`to`: top, end, 40%).
    private func scroll(at p: CGPoint, to: String) async throws {
        let part = to == "top" ? 0 : to == "end" ? 1 : (Double(to.dropLast()) ?? 0) / 100
        if let v = inPage(p), inPage(js: """
            (()=>{let e=document.elementFromPoint(\(v.x),\(v.y));if(!e||e.tagName=='IFRAME')return'';
            while(e&&e!==document.body&&e!==document.documentElement&&!(e.scrollHeight>e.clientHeight+8&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)))e=e.parentElement;
            e=(e&&e!==document.body&&e!==document.documentElement)?e:(document.scrollingElement||document.body);e.scrollTo(0,(e.scrollHeight-e.clientHeight)*\(part));return 'ok'})()
            """) == "ok" { return }
        guard to == "top" || to == "end" else { throw Trouble("a frame of another site, or an app, scrolls to its top or end, or by so many pixels: not to \(to)") }
        try await scroll(at: p, dx: 0, dy: to == "end" ? 60000 : -60000)
    }
    /// Scrolls what is under a point, a view at a time, until a part by those words shows: for a long list that builds only
    /// the rows in view, where what is further down is not there to read until it is scrolled to.
    private func scroll(at p: CGPoint, until words: String, up: Bool) async throws -> String {
        let want = oneLine(words, 200).lowercased()
        func found() async -> Part? { await parts(within: 2.5).parts.first { $0.kind != "window" && $0.isShown && $0.calls.contains { $0.contains(want) } } }
        var steps = 0
        while true {
            if let hit = await found() { return "scrolled \(steps == 0 ? "nowhere: it shows already" : "\(steps) views \(up ? "up" : "down")"), and this shows now:\n  \(hit.line)" }
            guard steps < 60 else { throw Trouble("60 views \(up ? "up" : "down") and nothing reads \"\(words)\" yet: `scroll X Y 50%` goes to a place in a long list at once, then scroll from there") }
            // a view less a little, so no row is passed over between two readings
            let view = lastEye.flatMap { e in e.items.compactMap { o -> CGFloat? in
                guard o["k"] as? String == "scroll", let a = pageArea, let box = (o["box"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), box.count == 4 else { return nil }
                let r = CGRect(x: a.r.minX + box[0] * a.scale, y: a.r.minY + box[1] * a.scale, width: box[2] * a.scale, height: box[3] * a.scale)
                return r.contains(p) ? r.height : nil
            }.min() } ?? (pageArea?.r.height ?? 500)
            let old = quickPicture()
            try await scroll(at: p, dx: 0, dy: (up ? -1 : 1) * max(60, (view * 0.8).rounded()))
            try? await Task.sleep(nanoseconds: 250_000_000)
            steps += 1
            if let old, let new = quickPicture(), pictureChange(old, new) == nil {
                if let hit = await found() { return "scrolled \(steps) views \(up ? "up" : "down"), and this shows now:\n  \(hit.line)" }
                throw Trouble("scrolled to its \(up ? "top" : "end"), \(steps - 1) views \(up ? "up" : "down"), and nothing there reads \"\(words)\"")
            }
        }
    }

    /// The pointer moved to a spot and left to rest there, so a page shows what it shows under a pointer.
    private func hover(_ p: CGPoint) async throws {
        glass?.show(p)
        guard case .window(let pid, let id, let g, _, let r) = spot(p) else { throw Trouble("nothing is open at \(Int(p.x)),\(Int(p.y))") }
        // (8 Dec: a browser that is not the app in front takes no move of a pointer sent to it alone, with no button down, in
        // any of the ways tried. So the page is told the pointer is there: the events a pointer's coming gives, and its own
        // rules for a part under a pointer switched on for that part and what holds it, until the task's next press or move)
        // the pointer goes there along the way a hand moves it, from where it last rested, not in one jump: an app that closes
        // what it opened once the pointer leaves it, or keeps it open while the pointer heads towards it, reads that way
        // (10 Dec: Blender's colour picker stayed open after the pointer was put far away from it)
        let from = pointerAt.flatMap { q -> CGPoint? in
            guard case .window(let qp, let qid, let qg, _, _) = spot(q), qp == pid, qid == id else { return nil }
            return qg
        }
        let path: [CGPoint] = from.map { f in (1...8).map { i in CGPoint(x: f.x + (g.x - f.x) * CGFloat(i) / 8, y: f.y + (g.y - f.y) * CGFloat(i) / 8) } } ?? [g]
        if takesHand(pid) { await reach(pid, id) }
        for q in path {
            if takesHand(pid) { hand(.mouseMoved, at: q, pid: pid, window: id, frame: r) }
            else if let e = CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: q, mouseButton: .left) { post(e, to: pid, window: id, frame: r) }
            if path.count > 1 { try? await Task.sleep(nanoseconds: 12_000_000) }
        }
        pointerAt = p
        if pid == browser?.processIdentifier, let v = inPage(p) { isOver = inPage(js: hoverScript(v)) != nil }
        try? await Task.sleep(nanoseconds: 150_000_000)
    }
    /// The pointer has gone from where `hover` rested it: what the page showed under it closes, as when a hand moves on.
    private func unhover() {
        guard isOver else { return }
        isOver = false
        _ = inPage(js: """
        (()=>{const was=window.__codopusOver||[];window.__codopusOver=[];const o={bubbles:true,cancelable:true,composed:true,view:window};
        if(was[0]&&was[0].isConnected){was[0].dispatchEvent(new PointerEvent('pointerout',o));was[0].dispatchEvent(new MouseEvent('mouseout',o))}
        for(const n of was){n.classList.remove('codopus-hover');if(n.isConnected){n.dispatchEvent(new PointerEvent('pointerleave',{...o,bubbles:false}));n.dispatchEvent(new MouseEvent('mouseleave',{...o,bubbles:false}))}}return ''})()
        """)
    }
    private func hoverScript(_ v: (x: Double, y: Double)) -> String {
        """
        (()=>{const x=\(v.x),y=\(v.y);let e=document.elementFromPoint(x,y);for(let i=0;i<5&&e&&e.shadowRoot;i++){const d=e.shadowRoot.elementFromPoint(x,y);if(!d||d===e)break;e=d}
        if(!e)return'';
        if(!window.__codopusHoverCss){window.__codopusHoverCss=1;let css='';
         const take=rules=>{for(const r of rules){try{if(css.length>400000)return;
          if(r.selectorText){if(r.selectorText.includes(':hover'))css+=r.selectorText.replace(/:hover/g,'.codopus-hover')+'{'+r.style.cssText+'} '}
          else if(r.cssRules&&(!r.media||matchMedia(r.media.mediaText).matches))take(r.cssRules)}catch(_){}}};
         for(const s of document.styleSheets){try{take(s.cssRules)}catch(_){}}
         if(css){const st=document.createElement('style');st.textContent=css;(document.head||document.documentElement).appendChild(st)}}
        const up=n=>{const a=[];for(;n&&n.nodeType==1;n=n.parentElement||(n.getRootNode()&&n.getRootNode().host))a.push(n);return a};
        const now=up(e),was=window.__codopusOver||[],o={bubbles:true,cancelable:true,composed:true,clientX:x,clientY:y,view:window};
        const quiet={...o,bubbles:false};
        if(was[0]&&was[0]!==e&&was[0].isConnected){was[0].dispatchEvent(new PointerEvent('pointerout',o));was[0].dispatchEvent(new MouseEvent('mouseout',{...o,relatedTarget:e}));
         for(const n of was)if(!now.includes(n)&&n.isConnected){n.dispatchEvent(new PointerEvent('pointerleave',quiet));n.dispatchEvent(new MouseEvent('mouseleave',quiet))}}
        if(was[0]!==e){e.dispatchEvent(new PointerEvent('pointerover',o));e.dispatchEvent(new MouseEvent('mouseover',o));
         for(const n of [...now].reverse())if(!was.includes(n)){n.dispatchEvent(new PointerEvent('pointerenter',quiet));n.dispatchEvent(new MouseEvent('mouseenter',quiet))}}
        for(const n of was)if(!now.includes(n))n.classList.remove('codopus-hover');for(const n of now)n.classList.add('codopus-hover');
        e.dispatchEvent(new PointerEvent('pointermove',o));e.dispatchEvent(new MouseEvent('mousemove',o));window.__codopusOver=now;return e.tagName})()
        """
    }
    private func dropScript(_ a: (x: Double, y: Double), _ b: (x: Double, y: Double)) -> String {
        """
        (()=>{const s0=document.elementFromPoint(\(a.x),\(a.y)),t=document.elementFromPoint(\(b.x),\(b.y));if(!s0||!t)return'';const s=s0.closest('[draggable=true]');if(!s)return'';
        const dt=new DataTransfer();const ev=(k,n,x,y)=>n.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,composed:true,clientX:x,clientY:y,dataTransfer:dt,view:window}));
        ev('dragstart',s,\(a.x),\(a.y));ev('drag',s,\(a.x),\(a.y));ev('dragenter',t,\(b.x),\(b.y));ev('dragover',t,\(b.x),\(b.y));ev('drop',t,\(b.x),\(b.y));ev('dragend',s,\(b.x),\(b.y));return 'dropped'})()
        """
    }

    /// Sets a part to a value, as a person would with fewer steps, and reads back how it stands: a field typed over, a box
    /// ticked or cleared, a slider moved to a number, a choice taken in a list, a date or a time filled in.
    private func set(_ words: String, to value: String, _ before: Seen) async throws -> String {
        let f = try await find(words, in: before.parts)
        guard let p = f.part else { throw Trouble("\(f.said) is no field, box, slider, list or date to set: click it instead") }
        let want = value.lowercased()
        func again() -> Read? { p.el.flatMap { axRead($0) } }
        switch p.kind {
        case "field", "password field":
            _ = try await click(f.at, right: false, count: 1)
            try? await Task.sleep(nanoseconds: 120_000_000)
            try await press(stroke("cmd+a")!)
            if value.isEmpty { try await press(stroke("backspace")!) } else { try await type(value) }
            return "typed over what it held," + (await typedInto()).replacingOccurrences(of: ", and nothing", with: " and nothing")
        case "checkbox", "switch":
            let on = ["on", "yes", "true", "ticked", "tick", "checked", "1"].contains(want), off = ["off", "no", "false", "not ticked", "untick", "unticked", "unchecked", "0"].contains(want)
            guard on || off else { throw Trouble("a \(p.kind) is set on or off: `screen \(name) set \(words) on`") }
            if (p.state.hasPrefix(", ticked") || p.state.hasPrefix(", on")) == on { return "\(p.words): it is so already" }
            _ = try await click(f.at, right: false, count: 1)
            try? await Task.sleep(nanoseconds: 150_000_000)
            guard let x = again() else { return "\(p.kind) \"\(p.name)\": pressed" }
            return "\(p.kind) \"\(p.name)\" is now \(p.kind == "switch" ? (x.isOn ? "on" : "off") : (x.isOn ? "ticked" : "not ticked"))" + (x.isOn == on ? "" : ": the page did not take the press")
        case "choice", "tab":
            _ = try await click(f.at, right: false, count: 1)
            return "\(p.words): pressed"
        case "slider":
            guard let target = Double(value.replacingOccurrences(of: ",", with: ".")) else { throw Trouble("a slider is set to a number: `screen \(name) set \(words) 70`") }
            return try await setSlider(p, to: target)
        case "list of choices":
            guard let el = p.el else { throw Trouble("\(p.words) cannot be set from here: click it") }
            func shows() -> String { (again()?.value ?? "").lowercased() }
            if shows() == want { return "\(p.words): it shows that already" }
            // the page's own list is asked for the choice by its words; a list in a frame of another site takes its first letters
            var got = inPage(f.at).flatMap { v in inPage(js: """
                (()=>{let e=document.elementFromPoint(\(v.x),\(v.y));e=e&&e.closest('select');if(!e)return'';const w=\(jsWords(want)),os=[...e.options],t=o=>o.text.trim().toLowerCase();
                const o=os.find(o=>t(o)==w)||os.find(o=>t(o).startsWith(w))||os.find(o=>t(o).includes(w))||os.find(o=>o.value.toLowerCase()==w);
                if(!o)return'none:'+os.slice(0,40).map(o=>o.text.trim()).join(' | ');if(o.disabled)return'none:that choice is greyed out';
                e.value=o.value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return'set'})()
                """) } ?? ""
            if got.hasPrefix("none:") { throw Trouble("\(p.kind) \"\(p.name)\" has no choice \"\(value)\". It has: \(got.dropFirst(5))") }
            if got != "set" {
                AXUIElementSetAttributeValue(el, kAXFocusedAttribute as CFString, kCFBooleanTrue)
                if let b = browser { focus = .app(b.processIdentifier) }
                try? await Task.sleep(nanoseconds: 120_000_000)
                try await type(value)
                got = "typed"
            }
            try? await Task.sleep(nanoseconds: 200_000_000)
            let now = again()?.value ?? ""
            return "\(p.kind) \"\(p.name)\" now shows \"\(oneLine(now, 60))\"" + (now.lowercased().contains(want) || want.contains(now.lowercased()) ? "" : ": that is not \"\(value)\", which it may not hold")
        case "date field", "time field":
            guard let el = p.el else { throw Trouble("\(p.words) cannot be set from here: click it and type") }
            func match(_ re: String) -> [Int]? {
                guard let r = try? NSRegularExpression(pattern: re), let m = r.firstMatch(in: value, range: NSRange(value.startIndex..., in: value)) else { return nil }
                return (1..<m.numberOfRanges).map { Range(m.range(at: $0), in: value).flatMap { Int(value[$0]) } ?? -1 }
            }
            let date = match("(\\d{4})-(\\d{1,2})-(\\d{1,2})"), time = match("(\\d{1,2}):(\\d{2})(?::(\\d{2}))?")
            guard date != nil || time != nil else { throw Trouble("a date is set as 2026-12-25, a time as 14:30, both as 2026-12-25 14:30") }
            // its day, month and year (hours, minutes) are fields of their own, in the order of the person's country: each is
            // pressed and typed into, told apart by how high it goes
            var segs: [(el: AXUIElement, x: Read)] = [], queue = [el], n = 0
            while !queue.isEmpty, n < 40 {
                let e = queue.removeFirst(); n += 1
                guard let y = axRead(e) else { continue }
                if y.role == "AXIncrementor" { segs.append((e, y)) } else if y.role != "AXPopUpButton" { queue = y.kids + queue }
            }
            guard !segs.isEmpty else { throw Trouble("\(p.words) shows no day, month or year to fill in: click it and type") }
            var hasMonth = false, minutes = 0, typed = 0
            let b = bounds, hasDay = segs.contains { Int(Double($0.x.high) ?? 0) == 31 }
            for s in segs {
                let high = Int(Double(s.x.high) ?? 0)
                var text: String?
                if high > 59, high != 999, let d = date { text = String(format: "%04d", d[0]) }
                else if high == 31, let d = date { text = String(format: "%02d", d[2]) }
                else if high == 12, !hasMonth, hasDay || time == nil, let d = date { text = String(format: "%02d", d[1]); hasMonth = true }
                else if high == 23, let t = time { text = String(format: "%02d", t[0]) }
                else if high == 12, let t = time { text = String(format: "%02d", t[0] % 12 == 0 ? 12 : t[0] % 12) }
                else if high == 59, let t = time { text = minutes == 0 ? String(format: "%02d", t[1]) : t[2] >= 0 ? String(format: "%02d", t[2]) : nil; minutes += 1 }
                else if high <= 2, let t = time { text = t[0] >= 12 ? "p" : "a" }
                guard let text, !s.x.r.isNull else { continue }
                _ = try await click(CGPoint(x: s.x.r.midX - b.minX, y: s.x.r.midY - b.minY), right: false, count: 1)
                try? await Task.sleep(nanoseconds: 90_000_000)
                try await type(text)
                try? await Task.sleep(nanoseconds: 90_000_000)
                typed += 1
            }
            guard typed > 0 else { throw Trouble("\(p.words) takes \(p.kind == "date field" ? "a date, as 2026-12-25" : "a time, as 14:30")") }
            return "\(p.kind) \"\(p.name)\" now holds \"\(dateWords(el))\""
        default:
            throw Trouble("\(p.words) is not set but pressed: `screen \(name) click \(words)`. What is set: a field, a box to tick, a switch, a slider, a list of choices, a date or a time")
        }
    }
    private func jsWords(_ s: String) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: [s]), let t = String(data: d, encoding: .utf8) else { return "''" }
        return String(t.dropFirst().dropLast())
    }
    /// A slider moved to a number: as a screen reader sets it; failing that a press on its track where that number lies, then
    /// step by step, by a screen reader's steps or the arrow keys, until it stands there. Said as it then stands.
    private func setSlider(_ p: Part, to target: Double) async throws -> String {
        guard let el = p.el, let x0 = axRead(el), Double(x0.value) != nil else { throw Trouble("\(p.words) tells no number to set: drag its knob, `screen \(name) drag X1 Y1 X2 Y2`") }
        let low = Double(x0.low) ?? 0, high = Double(x0.high) ?? 100
        guard high <= low || (target >= low && target <= high) else { throw Trouble("\(p.kind) \"\(p.name)\" goes from \(x0.low) to \(x0.high)") }
        func value() -> Double? { axRead(el).flatMap { Double($0.value) } }
        func isThere() -> Bool { value().map { abs($0 - target) < 0.0001 } ?? false }
        AXUIElementSetAttributeValue(el, kAXValueAttribute as CFString, NSNumber(value: target))
        try? await Task.sleep(nanoseconds: 120_000_000)
        if !isThere(), high > low {
            let f = CGFloat((target - low) / (high - low)), flat = p.r.width >= p.r.height
            _ = try await click(flat ? CGPoint(x: p.r.minX + f * p.r.width, y: p.r.midY) : CGPoint(x: p.r.midX, y: p.r.maxY - f * p.r.height), right: false, count: 1)
            try? await Task.sleep(nanoseconds: 150_000_000)
        }
        for way in 0..<2 where !isThere() {
            if way == 1 { AXUIElementSetAttributeValue(el, kAXFocusedAttribute as CFString, kCFBooleanTrue); try? await Task.sleep(nanoseconds: 80_000_000) }
            var stuck = 0, turns = 0, wasUp: Bool?
            for _ in 0..<400 {
                guard let v = value(), abs(v - target) >= 0.0001 else { break }
                let goesUp = v < target
                // (past it and back again: it moves in steps, and the number is between two of them)
                if let w = wasUp, w != goesUp { turns += 1; if turns > 1 { break } }
                wasUp = goesUp
                if way == 0 { AXUIElementPerformAction(el, (goesUp ? "AXIncrement" : "AXDecrement") as CFString) } else { try await press(stroke(goesUp ? "right" : "left")!) }
                try? await Task.sleep(nanoseconds: 25_000_000)
                if value() == v { stuck += 1; if stuck > 2 { break } } else { stuck = 0 }
            }
        }
        guard let end = value() else { return "\(p.kind) \"\(p.name)\": moved, and it tells no number now" }
        func words(_ v: Double) -> String { v == v.rounded() ? String(Int(v)) : String(v) }
        return "\(p.kind) \"\(p.name)\" is now at \(words(end))" + (isThere() ? "" : ": it moves in steps, and \(words(target)) is none of them, or the page did not take it")
    }

    /// The app that keys go to: the one last clicked or opened here.
    private func keysGo() throws -> pid_t {
        if case .app(let pid) = focus, isAlive(pid) { return pid }
        if let b = browser, !b.isTerminated { return b.processIdentifier }
        throw Trouble("nothing here takes typing yet: open the browser or an app and click where the words go")
    }

    /// Before keys go to the browser its window is told it has them, as before a press: a page takes typing only in a window
    /// that has, and once the person's app has been in front again (they handed the screen back, the task borrowed their
    /// pointer) the browser's has not. (8 Dec: after Hand back typing went nowhere until the next click.)
    private func holdKeys(_ pid: pid_t) async {
        guard takesHand(pid) else { return }
        let here = windowsHere().filter { $0.pid == pid && $0.layer == 0 }
        guard let w = here.first(where: { $0.id == keysAt }) ?? here.first else { return }
        // (a Mac app is told again each time, which costs nothing: it then takes itself for the app in front, its menus and
        // shortcuts working, while the Mac's own app in front, the person's or another screen's, stays as it is)
        if keysAt == w.id, keysSince > yielded { if pid != browser?.processIdentifier { giveKeys(pid, window: w.id) }; return }
        await reach(pid, w.id)
        // and it takes them with its first press, which lands on nothing
        await primer(pid, w.id, w.r)
    }

    /// A browser whose window has never had the keys draws its page late and names none of its parts, so there is no picture
    /// of it and nothing to read until the first press: it is given the keys as it opens, and again when a page reads as nothing.
    /// (8 Dec: a page opened in a browser just started read as nothing for fifteen seconds, until the task typed.)
    private func wake() async {
        guard let b = browser, !b.isTerminated else { return }
        keysSince = .distantPast
        await holdKeys(b.processIdentifier)
    }

    /// The process an app's keys are for: the app itself, or the helper that draws the part of its window with the typing cursor
    /// (an app's Save and Open box is drawn inside the app's window by a process the Mac runs for it, and takes its own keys).
    private func keysOwner(_ pid: pid_t) -> pid_t {
        // (its window in front is that box: the helper is told it has the keys, as the app was)
        if let w = windowsHere().first(where: { $0.pid == pid && (0..<20).contains($0.layer) }) {
            if let h = helperOf(pid, w.r) { giveKeys(h.pid, window: h.id); return h.pid }
        }
        guard let el = axElement(AXUIElementCreateApplication(pid), kAXFocusedUIElementAttribute) else { return pid }
        var owner: pid_t = 0
        guard AXUIElementGetPid(el, &owner) == .success, owner > 0, owner != pid else { return pid }
        return owner
    }

    private func type(_ text: String) async throws {
        let pid = try keysGo()
        await holdKeys(pid)
        let to = keysOwner(pid)
        for c in text {
            if c == "\n" || c == "\r\n" { await send(namedKeys["enter"]!, to: to) }
            else if c == "\t" { await send(namedKeys["tab"]!, to: to) }
            else { let (k, shift, alt) = charKey(c, shift: false); await send(Key(mac: k.mac, key: k.key, text: String(c)), shift: shift, alt: alt, to: to) }
            try? await Task.sleep(nanoseconds: 8_000_000)
        }
    }

    /// A key down and up to one app as the keyboard gives it: the modifiers it is pressed with go down first as keys of their
    /// own, and up after it, so an app that keeps which are down from their own presses (Blender) knows them; the key is its
    /// number on the layout in use, with the character it types and the marks the Mac gives it.
    private func send(_ key: Key, cmd: Bool = false, shift: Bool = false, alt: Bool = false, ctrl: Bool = false, to pid: pid_t) async {
        let want = modifierKeys.filter { m in (m.flag == .maskCommand && cmd) || (m.flag == .maskShift && shift) || (m.flag == .maskAlternate && alt) || (m.flag == .maskControl && ctrl) }
        var held = CGEventFlags(), side: UInt64 = 0
        func flags(_ more: CGEventFlags = []) -> CGEventFlags { CGEventFlags(rawValue: held.rawValue | more.rawValue | side | 0x100) }
        func modifier(_ m: (code: CGKeyCode, flag: CGEventFlags, side: UInt64), _ down: Bool) {
            if down { held.insert(m.flag); side |= m.side } else { held.remove(m.flag); side &= ~m.side }
            guard let e = CGEvent(keyboardEventSource: nil, virtualKey: m.code, keyDown: down) else { return }
            e.type = .flagsChanged
            e.flags = flags()
            e.postToPid(pid)
        }
        for m in want { modifier(m, true); try? await Task.sleep(nanoseconds: 2_000_000) }
        for down in [true, false] {
            guard let e = CGEvent(keyboardEventSource: nil, virtualKey: key.mac == 0xFFFF ? 0 : key.mac, keyDown: down) else { continue }
            e.flags = flags(key.flags)
            if let t = key.text, !t.isEmpty { var u = Array(t.utf16); e.keyboardSetUnicodeString(stringLength: u.count, unicodeString: &u) }
            e.postToPid(pid)
            try? await Task.sleep(nanoseconds: down ? 6_000_000 : 2_000_000)
        }
        for m in want.reversed() { modifier(m, false); try? await Task.sleep(nanoseconds: 2_000_000) }
    }

    /// A shortcut with ⌘ is its app's menu item: an app that is not the one in front takes it only as a press of that item.
    private func menuItem(_ st: Stroke, in pid: pid_t) -> AXUIElement? {
        guard st.cmd || st.ctrl, let bar: AXUIElement = axElement(AXUIElementCreateApplication(pid), kAXMenuBarAttribute) else { return nil }
        let want = (st.key.text ?? st.key.key).uppercased()
        let mods = (st.shift ? 1 : 0) | (st.alt ? 2 : 0) | (st.ctrl ? 4 : 0) | (st.cmd ? 0 : 8)
        func look(_ el: AXUIElement, _ depth: Int) -> AXUIElement? {
            guard depth < 4, let kids: [AXUIElement] = axValue(el, kAXChildrenAttribute) else { return nil }
            for k in kids {
                if let c: String = axValue(k, kAXMenuItemCmdCharAttribute), c.uppercased() == want, (axValue(k, kAXMenuItemCmdModifiersAttribute) as NSNumber?)?.intValue == mods,
                   (axValue(k, kAXEnabledAttribute) as Bool?) != false { return k }
                if let f = look(k, depth + 1) { return f }
            }
            return nil
        }
        return look(bar, 0)
    }

    /// The menus of the app last worked in, along its menu bar: with no path, each menu and what is in it; with one, as in
    /// File > Export > Song, that item pressed through accessibility, as the app takes it while it is not the one in front
    /// (its menu bar is not the one the person sees, which stays their app's).
    private func menu(_ path: [String]) async throws -> String {
        let pid = try keysGo()
        // an app that is not told it has the keys greys out much of its menus (Logic Pro's Save and Bounce): it is told first
        await holdKeys(pid)
        let owner = NSRunningApplication(processIdentifier: pid)?.localizedName ?? "the app"
        guard let bar: AXUIElement = axElement(AXUIElementCreateApplication(pid), kAXMenuBarAttribute) else { throw Trouble("\(owner) has no menus") }
        func title(_ el: AXUIElement) -> String { (axValue(el, kAXTitleAttribute) as String?) ?? "" }
        func items(_ el: AXUIElement) -> [AXUIElement] {
            // a menu bar's item and a menu item that opens more hold their menu, which holds the items
            let kids: [AXUIElement] = axValue(el, kAXChildrenAttribute) ?? []
            if kids.count == 1, (axValue(kids[0], kAXRoleAttribute) as String?) == "AXMenu" { return axValue(kids[0], kAXChildrenAttribute) ?? [] }
            return kids
        }
        func plain(_ s: String) -> String { s.lowercased().replacingOccurrences(of: "…", with: "").replacingOccurrences(of: "...", with: "").trimmingCharacters(in: .whitespaces) }
        func listed(_ el: AXUIElement) -> String {
            items(el).compactMap { k -> String? in
                let t = title(k)
                guard !t.isEmpty else { return nil }
                let off = (axValue(k, kAXEnabledAttribute) as Bool?) == false ? " (greyed out)" : ""
                let more = items(k).isEmpty ? "" : " >"
                let on = ((axValue(k, kAXMenuItemMarkCharAttribute) as String?) ?? "").isEmpty ? "" : " (ticked)"
                return t + more + on + off
            }.joined(separator: ", ")
        }
        let tops = items(bar).filter { !title($0).isEmpty && title($0) != "Apple" }
        if path.isEmpty {
            return "\(owner)'s menus (`screen \(name) menu File > New` presses one):\n" + tops.map { "  \(title($0)): \(listed($0))" }.joined(separator: "\n")
        }
        var at = bar, walked: [String] = []
        for (i, want) in path.enumerated() {
            let here = i == 0 ? tops : items(at)
            guard let next = here.first(where: { plain(title($0)) == plain(want) }) ?? here.first(where: { plain(title($0)).hasPrefix(plain(want)) }) else {
                throw Trouble("no \"\(want)\" in \(walked.isEmpty ? "\(owner)'s menu bar" : walked.joined(separator: " > ")): there are \(i == 0 ? tops.map(title).joined(separator: ", ") : listed(at))")
            }
            walked.append(title(next)); at = next
        }
        let inside = items(at)
        if !inside.isEmpty { return "\(walked.joined(separator: " > ")) holds: \(listed(at))" }
        guard (axValue(at, kAXEnabledAttribute) as Bool?) != false else { throw Trouble("\(walked.joined(separator: " > ")) is greyed out: \(owner) takes it only once what it acts on is chosen") }
        guard AXUIElementPerformAction(at, kAXPressAction as CFString) == .success else { throw Trouble("\(owner) did not take \(walked.joined(separator: " > "))") }
        focus = .app(pid)
        say("Chose \(walked.joined(separator: " > ")) in \(owner)")
        return "chose \(walked.joined(separator: " > ")) in \(owner)"
    }

    private func press(_ st: Stroke) async throws {
        let pid = try keysGo()
        await holdKeys(pid)
        let to = keysOwner(pid)
        if st.cmd, !st.alt, !st.ctrl, !st.shift {
            let k = st.key.key.lowercased()
            // select all and paste act on what has the typing cursor, which an app not in front keeps to itself: done through
            // accessibility, and the clipboard's words typed in
            if k == "a", let el = axElement(AXUIElementCreateApplication(to), kAXFocusedUIElementAttribute), let v: String = axValue(el, kAXValueAttribute) {
                var r = CFRange(location: 0, length: (v as NSString).length)
                if let range = AXValueCreate(.cfRange, &r), AXUIElementSetAttributeValue(el, kAXSelectedTextRangeAttribute as CFString, range) == .success { return }
            }
            if k == "v", let words = NSPasteboard.general.string(forType: .string) { try await type(words); return }
        }
        // (while a helper's box is up the app's own menus are not what the keys are for)
        if to == pid, let item = menuItem(st, in: pid), AXUIElementPerformAction(item, kAXPressAction as CFString) == .success { return }
        await send(st.key, cmd: st.cmd, shift: st.shift, alt: st.alt, ctrl: st.ctrl, to: to)
        try? await Task.sleep(nanoseconds: 4_000_000)
    }

    // MARK: the person's window

    /// Taking control leaves every window on the screen: the person works it through their window onto it, which shows over
    /// everything on their display. Their clicks, scrolls and drags there are played at the matching point of the screen as
    /// the Mac's own (an app takes those as a hand's, where one sent to it in the background was never delivered, 7 Dec). Their
    /// keys go to the screen's app, which is put in front, only from their own press into that window: on its picture, or on
    /// Take control there. A window opened for them by a question, by itself for a fingerprint too, takes no key of theirs
    /// until then (8 Dec, the person, typing in their chat as one opened: "it feels as if the Enter goes to that screen rather
    /// than to where I am typing"). Handing back puts their own app in front again.
    /// (7 Dec: moving the windows to the person put them on another desktop when their Claude was full screen.)
    func give(toPerson: Bool, isClosed: Bool = false) {
        guard isPersons != toPerson else { return }
        isPersons = toPerson
        if toPerson {
            let front = NSWorkspace.shared.frontmostApplication
            if let front, front.processIdentifier != getpid(), !taskApps().contains(where: { $0.processIdentifier == front.processIdentifier }) { frontBefore = front }
            // pressed by them in their window, their keys go to the task's app at once: the one it last worked in
            var to = browser
            if case .app(let pid) = focus, let a = taskApps().first(where: { $0.processIdentifier == pid }) { to = a }
            if isOwnPress(), let to, !to.isTerminated { hasKeys = true; bringFront(to.processIdentifier) }
        } else {
            hasKeys = false
            // the app they had in front before is in front again, where the screen's app still is
            let mine = taskApps().map { $0.processIdentifier } + [getpid()]
            if let f = frontBefore, !f.isTerminated, let now = NSWorkspace.shared.frontmostApplication, mine.contains(now.processIdentifier) { bringFront(f.processIdentifier, app: f) }
        }
        yielded = Date()
        say(toPerson ? "The person took the screen" : "The task has the screen back")
        // (their window closed is no hand back: what waits for one is told so, exit 6, and the question it was opened for stays)
        if !toPerson { for w in waiters { w(isClosed ? ["ok": false, "code": 6, "text": "the person closed their window before handing the screen back"] : ["ok": true, "text": "the person handed the screen back"]) }; waiters = [] }
        dress(); save()
        // a window opened for their hands closes as they hand back; one opened to watch goes on watching
        if !toPerson, forHands { window?.close() }
    }

    /// An app came in front. The person's own is remembered, and with it in front their keys are no longer the screen's; the
    /// screen's, come there with no press of theirs into their window (a menu the task opened, a page it was sent to, a window
    /// it opened by itself an hour later, the Mac's own choice as another app quit), gives way to the person's again at
    /// once, so their keys stay theirs.
    private func cameFront(_ app: NSRunningApplication?) {
        guard let app, app.processIdentifier != getpid() else { return }
        let isMine = taskApps().contains(where: { $0.processIdentifier == app.processIdentifier })
        // another task's screen, or its browser, in front for a moment as that task works is not the person turning to another
        // app: their window stays as it is, and that app is never taken for theirs (8 Dec, the person, watching one task's
        // screen while another's browser worked: "the screen window, it keeps flashing on and off")
        if !isMine, isAnothersScreen(app.processIdentifier) { return }
        // (the person's window onto the screen is a window like any other of theirs: it stays where it is in the order of their
        // windows, on the one desktop it is on, as they turn to other apps; 9 Dec, the person: "it's always detached and above
        // every app even if lower apps are clicked")
        // (a sheet of the Mac's own in front, as Touch ID's, is not the person turning to another app: their keys stay where
        // they put them)
        guard isMine else { personsFront = app; if app.activationPolicy == .regular { hasKeys = false } else { guardKeys() }; yielded = Date(); return }
        guardKeys()
        guard !hasKeys, !isBorrowing, env["CODOPUS_SCREEN_FRONT"] == nil else { return }
        // (the screen's copy in front while a copy started for the person is starting: that copy handed itself to the screen's
        // and ended, or is about to, as an app that runs only once does. 9 Dec, Logic Pro: their press on it in the Dock started
        // a second Logic, which handed itself back, again and again, and their display flashed between their desktop and their
        // full-screen app "like crazy". Such an app is shown to them on the screen, from now on at once)
        let key = app.bundleIdentifier ?? app.bundleURL?.path ?? ""
        let handedBack = startedFor[key].map { $0.app.isTerminated && Date().timeIntervalSince($0.at) < 20 } ?? false
        if launching.contains(key) || handedBack { runsOnce.insert(key); startedFor[key] = nil; return showScreen() }
        let isTheirs = isTheirSwitch()
        // turned to by the person themselves (its icon in their Dock, ⌘ Tab, a launcher), what they get is that app on their
        // own desktop, in a copy of their own, never the screen's (9 Dec, the person: "I want them to open on my own desktop...
        // I'm clicking on Terminal, and it doesn't open Terminal"); their own app is not put in front first, as that only
        // flips their display back for a moment before their copy comes
        record(["do": "front", "app": app.localizedName ?? key], ["ok": true, "text": isTheirs ? "the person turned to it themselves: their own copy is brought in front on their desktop" : "it came in front by itself: the person's own app is put back in front"])
        if isTheirs { openTheirs(app) } else { giveWay() }
    }
    /// Apps found to run only once, by bundle: the person turning to one of the screen's sees it on the screen
    private var runsOnce = Set<String>()
    /// The copy last started for the person, by bundle, and when
    private var startedFor: [String: (app: NSRunningApplication, at: Date)] = [:]

    /// Whether the person turned to an app themselves just now, as far as can be told: within the last second they pressed
    /// on something that is no window of an app of theirs (its icon in their Dock, a launcher's list), let go of ⌘ (⌘ Tab), or
    /// pressed Return (in a launcher). Never during a step of the task's or for two seconds after, when a page it pressed may
    /// bring the browser in front itself (a popup, a new window); nor while the task opens an app or a page, which may come in
    /// front by itself as it starts; nor as one of the person's apps quits or hides (⌘ Q, ⌘ H), when the Mac itself puts the
    /// next app in front. (10 Dec, the person, at work in another app while a task clicked on its screen: "it opens my Chrome
    /// and navigates to it". Until then any press of theirs anywhere, a modifier key too, read as them turning to the screen's
    /// browser, and their own Chrome was brought in front.)
    private func isTheirSwitch() -> Bool {
        if forceTheirs { return true }
        guard starting == 0, Date().timeIntervalSince(startedAt) > 3, Date().timeIntervalSince(leftAt) > 1.5 else { return false }
        guard acting == 0, Date().timeIntervalSince(actedAt) > 2 else { return false }
        func ago(_ t: Date) -> Double { Date().timeIntervalSince(t) }
        guard let h = keyGuard.hands() else {
            // (nothing watching their hands: as the Mac counts them)
            func since(_ t: CGEventType) -> Double { CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: t) }
            return min(since(.leftMouseDown), since(.flagsChanged), since(.keyDown)) < 1
        }
        if ago(h.down) < 1, !isOnTheirWindow(h.at) { return true }
        return min(ago(h.cmdUp), ago(h.enter)) < 1
    }
    /// Whether a press at that point of the person's display landed on a window of one of their own apps (which turns them to
    /// that app, never to one of the screen's), rather than on their Dock, a launcher or nothing.
    private func isOnTheirWindow(_ p: CGPoint) -> Bool {
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        let mine = Set(taskApps().map { $0.processIdentifier } + [getpid()])
        // (front to back: the first window under it that a press reaches)
        for w in list {
            guard let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary), r.contains(p),
                  (w[kCGWindowAlpha as String] as? Double ?? 1) > 0, let pid = w[kCGWindowOwnerPID as String] as? Int32 else { continue }
            let layer = w[kCGWindowLayer as String] as? Int ?? 0
            let app = NSRunningApplication(processIdentifier: pid)
            if app?.bundleIdentifier == "com.apple.dock", layer > 0 { return false }
            guard layer == 0 else { continue }
            return !mine.contains(pid) && !isAnothersScreen(pid) && app?.activationPolicy == .regular
        }
        return false
    }
    private var forceTheirs = false
    private var starting = 0, startedAt = Date.distantPast, leftAt = Date.distantPast
    private var redirected: [String: Date] = [:]
    private var launching = Set<String>()
    private var rescues: [pid_t: Date] = [:]

    /// The person turned to an app of the screen themselves: they get it on their own desktop, in front. Their own copy, when
    /// one runs, comes in front, its windows brought to their display from any task's screen they were put on, and is asked to
    /// show one as their Dock asks; with none running, a copy of its own is started for them. The screen's copy keeps its
    /// windows where they are. An app that will not run twice (its second copy hands itself to the first and ends) shows them
    /// their window onto the screen instead, where that app is.
    private func openTheirs(_ app: NSRunningApplication) {
        let key = app.bundleIdentifier ?? app.bundleURL?.path ?? ""
        guard let url = app.bundleURL, !key.isEmpty else { return showScreen() }
        // (a window the screen's copy opened at the Dock's ask comes back to the screen at once)
        pulls = 20
        let mine = Set(taskApps().map { $0.processIdentifier })
        if let theirs = NSWorkspace.shared.runningApplications.first(where: { ($0.bundleIdentifier ?? $0.bundleURL?.path) == key && !mine.contains($0.processIdentifier) && !$0.isTerminated && !isAnothersScreen($0.processIdentifier) }) {
            say("The person asked for \(theirs.localizedName ?? "an app") of the screen: their own copy of it is in front on their desktop", unused: isSaidUnused)
            return bringTheirs(theirs, isNew: false)
        }
        // (the screen's copy in front again while theirs is starting is the same ask; a copy started for them that ended at
        // once is an app that runs only once: the screen is what they get)
        if launching.contains(key) { return }
        if runsOnce.contains(key) { return showScreen() }
        if let at = redirected[key], Date().timeIntervalSince(at) < 6 { return showScreen() }
        redirected[key] = Date()
        launching.insert(key)
        Task { @MainActor in
            defer { self.launching.remove(key) }
            let cfg = NSWorkspace.OpenConfiguration()
            cfg.activates = true; cfg.createsNewApplicationInstance = true; cfg.addsToRecentItems = false
            let a: NSRunningApplication
            do { a = try await NSWorkspace.shared.openApplication(at: url, configuration: cfg) } catch {
                self.say("The person asked for \(app.localizedName ?? "an app") of the screen, and a copy of their own would not start (\(error.localizedDescription)): their window onto the screen shows it", unused: self.isSaidUnused)
                return self.showScreen()
            }
            for _ in 0..<200 where !a.isFinishedLaunching && !a.isTerminated { try? await Task.sleep(nanoseconds: 50_000_000) }
            // (and until it shows a window, or ends having handed itself to the screen's copy, for a few seconds at most: a
            // heavy app ends only once it has started)
            func showsOne() -> Bool { (CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []).contains { ($0[kCGWindowOwnerPID as String] as? Int32) == a.processIdentifier && ($0[kCGWindowLayer as String] as? Int) == 0 } }
            for _ in 0..<80 where !a.isTerminated && !showsOne() && !self.runsOnce.contains(key) { try? await Task.sleep(nanoseconds: 100_000_000) }
            guard !a.isTerminated, !self.runsOnce.contains(key) else {
                self.runsOnce.insert(key)
                self.say("The person asked for \(app.localizedName ?? "an app") of the screen, which runs only once: their window onto the screen shows it", unused: self.isSaidUnused)
                return self.showScreen()
            }
            self.startedFor[key] = (a, Date())
            self.say("The person asked for \(a.localizedName ?? "an app") of the screen: a copy of their own is open on their desktop", unused: self.isSaidUnused)
            self.bringTheirs(a, isNew: true)
        }
    }
    private func bringTheirs(_ a: NSRunningApplication, isNew: Bool) {
        rescues[a.processIdentifier] = Date().addingTimeInterval(5)
        sendHome()
        bringFront(a.processIdentifier, app: a)
        // (a copy just started takes it only once it answers a screen reader: asked again for a moment until it is in front)
        let pid = a.processIdentifier
        Task { @MainActor [weak self] in
            for _ in 0..<30 {
                try? await Task.sleep(nanoseconds: 100_000_000)
                guard let self, !a.isTerminated else { return }
                if NSWorkspace.shared.frontmostApplication?.processIdentifier == pid { return }
                self.sendHome()
                self.bringFront(pid, app: a)
            }
        }
        // (asked as their Dock asks, so a copy with no window shows one)
        if !isNew {
            let e = NSAppleEventDescriptor(eventClass: AEEventClass(kCoreEventClass), eventID: AEEventID(kAEReopenApplication), targetDescriptor: NSAppleEventDescriptor(processIdentifier: a.processIdentifier),
                                           returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
            _ = try? e.sendEvent(options: [.noReply], timeout: 2)
        }
    }

    /// The person's own windows stay on their displays. A window of an app of theirs found on this screen goes to the display
    /// their pointer is on, at the same place there: an app of theirs opens its next window where its copy on a screen last
    /// left one (9 Dec: the person's Terminal opened its windows on a task's screen, out of their sight, at each press on its
    /// Dock icon). For a while after the person asked for an app, its windows on any task's screen come to them too.
    private func sendHome() {
        rescues = rescues.filter { $0.value > Date() }
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        let mine = Set(taskApps().map { $0.processIdentifier }).union(helpers).union([getpid()])
        let b = bounds
        var others: [CGRect]?
        var moved = 0, judged: [pid_t: Bool] = [:]
        for w in list where (w[kCGWindowLayer as String] as? Int) == 0 {
            guard let pid = w[kCGWindowOwnerPID as String] as? Int32, !mine.contains(pid), let id = w[kCGWindowNumber as String] as? Int,
                  let rd = w[kCGWindowBounds as String], let r = CGRect(dictionaryRepresentation: rd as! CFDictionary), r.width >= 40, r.height >= 40 else { continue }
            let mid = CGPoint(x: r.midX, y: r.midY)
            var from: CGRect?
            if b.contains(mid) { from = b }
            else if rescues[pid] != nil { from = (others ?? { let o = taskDisplays(); others = o; return o }()).first { $0.contains(mid) } }
            guard let from else { continue }
            // (only a regular app's, the person's own: not another screen's, nor a helper the Mac runs for an app of this one)
            let isTheirs = judged[pid] ?? {
                let a = NSRunningApplication(processIdentifier: pid)
                let ok = a?.activationPolicy == .regular && !isAnothersScreen(pid) && !(responsibleFor.map { mine.contains($0(pid)) } ?? false)
                judged[pid] = ok
                return ok
            }()
            guard isTheirs, let to = homeDisplay() else { continue }
            let ax: [AXUIElement] = axValue(AXUIElementCreateApplication(pid), kAXWindowsAttribute) ?? []
            guard let el = ax.first(where: { windowNumber($0) == id }) else { continue }
            let top: CGFloat = 40
            var p = CGPoint(x: to.minX + (r.minX - from.minX) + CGFloat(moved % 5) * 24, y: to.minY + max(top, r.minY - from.minY) + CGFloat(moved % 5) * 24)
            p.x = max(to.minX, min(p.x, to.maxX - min(r.width, to.width)))
            p.y = max(to.minY + top, min(p.y, to.maxY - min(r.height, to.height - top)))
            if let v = AXValueCreate(.cgPoint, &p), AXUIElementSetAttributeValue(el, kAXPositionAttribute as CFString, v) == .success {
                moved += 1
                say("A window of the person's \(w[kCGWindowOwnerName as String] as? String ?? "app") was on a task's screen: it is on their own display now", unused: isSaidUnused)
            }
        }
    }
    /// Where every task's screen is, this one's too.
    private func taskDisplays() -> [CGRect] {
        var n: UInt32 = 0; CGGetOnlineDisplayList(0, nil, &n)
        var ids = [CGDirectDisplayID](repeating: 0, count: Int(n)); CGGetOnlineDisplayList(n, &ids, &n)
        return ids.filter { CGDisplayVendorNumber($0) == 0xC0D0 || $0 == id }.map { CGDisplayBounds($0) }
    }
    /// The person's display their pointer is on, or their main one: never a task's screen.
    private func homeDisplay() -> CGRect? {
        var n: UInt32 = 0; CGGetOnlineDisplayList(0, nil, &n)
        var ids = [CGDirectDisplayID](repeating: 0, count: Int(n)); CGGetOnlineDisplayList(n, &ids, &n)
        let real = ids.filter { CGDisplayVendorNumber($0) != 0xC0D0 && $0 != id }.map { CGDisplayBounds($0) }
        let p = CGEvent(source: nil)?.location ?? .zero
        return real.first { $0.contains(p) } ?? (real.contains(CGDisplayBounds(CGMainDisplayID())) ? CGDisplayBounds(CGMainDisplayID()) : real.first)
    }
    /// The person's window onto the screen, to watch, over the app they were in.
    private func showScreen() {
        if let f = personsFront, !f.isTerminated, f.activationPolicy == .regular { frontBefore = f }
        Task { @MainActor in try? await self.view(control: false) }
    }

    /// Whether this is the person's own press in their window, just now: its Take control button.
    private func isOwnPress() -> Bool {
        guard let e = NSApp.currentEvent, e.type == .leftMouseUp, let w = window, e.window === w else { return false }
        return ProcessInfo.processInfo.systemUptime - e.timestamp < 0.3
    }
    /// What the key guard goes by, told again whenever it changes: the screen's apps, whether the person pressed into their
    /// window, and their own app.
    private func guardKeys() {
        let back = [personsFront, frontBefore].compactMap { $0 }.first { !$0.isTerminated }?.processIdentifier ?? 0
        keyGuard.set(apps: Set(taskApps().map { $0.processIdentifier }), isOpen: hasKeys, theirs: back)
    }
    /// Twice a second: the guard learns the apps opened since, and an app of the screen that is in front with no press of the
    /// person's into their window gives way to theirs, however it came there.
    private func keepKeys() {
        guardKeys()
        // (not while a copy is starting for the person, which comes in front itself)
        guard !hasKeys, !isBorrowing, launching.isEmpty, env["CODOPUS_SCREEN_FRONT"] == nil, let now = NSWorkspace.shared.frontmostApplication, taskApps().contains(where: { $0.processIdentifier == now.processIdentifier }) else { return }
        giveWay()
    }
    /// The person's own app in front again: the one they had there, or with that one gone, the app of theirs whose window is
    /// on top, or the Finder.
    private func giveWay() {
        if let f = [personsFront, frontBefore].compactMap({ $0 }).first(where: { !$0.isTerminated && $0.activationPolicy == .regular }) { return bringFront(f.processIdentifier, app: f) }
        let mine = Set(taskApps().map { $0.processIdentifier } + [getpid()])
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        for w in list where (w[kCGWindowLayer as String] as? Int) == 0 {
            guard let pid = w[kCGWindowOwnerPID as String] as? Int32, !mine.contains(pid), !isAnothersScreen(pid), let a = NSRunningApplication(processIdentifier: pid), a.activationPolicy == .regular else { continue }
            return bringFront(pid, app: a)
        }
        if let finder = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.finder").first { bringFront(finder.processIdentifier, app: finder) }
    }

    /// Whether a program is another screen, or an app on one: each screen writes its own to its `.pids` file.
    private func isAnothersScreen(_ pid: pid_t) -> Bool {
        for f in (try? FileManager.default.contentsOfDirectory(atPath: screensDir)) ?? [] where f.hasSuffix(".pids") && f != "\(name).pids" {
            let text = (try? String(contentsOfFile: "\(screensDir)/\(f)", encoding: .utf8)) ?? ""
            if text.split(whereSeparator: { !$0.isNumber }).contains(where: { Int32($0) == pid }) { return true }
        }
        return false
    }
    private func taskApps() -> [NSRunningApplication] { (apps + [browser].compactMap { $0 }).filter { !$0.isTerminated } }

    /// An app put in front as a person's click would, so keys go to it: through accessibility, as the Mac refuses a program in
    /// the background that asks to bring another forward (macOS 14).
    private func bringFront(_ pid: pid_t, app: NSRunningApplication? = nil) {
        if AXUIElementSetAttributeValue(AXUIElementCreateApplication(pid), kAXFrontmostAttribute as CFString, kCFBooleanTrue) != .success {
            (app ?? NSRunningApplication(processIdentifier: pid))?.activate()
        }
    }

    /// The person's hands, as the Mac's own: events from the hardware's side, which let the person's own mouse and keyboard
    /// go on at once after each.
    private lazy var hands: CGEventSource? = {
        let s = CGEventSource(stateID: .hidSystemState)
        s?.localEventsSuppressionInterval = 0
        for st in [CGEventSuppressionState.eventSuppressionStateSuppressionInterval, .eventSuppressionStateRemoteMouseDrag] {
            s?.setLocalEventsFilterDuringSuppressionState([.permitLocalMouseEvents, .permitLocalKeyboardEvents, .permitSystemDefinedEvents], state: st)
        }
        return s
    }()
    private func hid(_ t: CGEventType, _ g: CGPoint, _ btn: CGMouseButton = .left, count: Int = 1) {
        guard let e = CGEvent(mouseEventSource: hands, mouseType: t, mouseCursorPosition: g, mouseButton: btn) else { return }
        e.setIntegerValueField(.mouseEventClickState, value: Int64(count))
        e.post(tap: .cghidEventTap)
    }
    /// Plays the person's hands on the screen and puts their pointer back where it was, over their window.
    private func asPerson(at p: CGPoint, keys: Bool = true, _ play: (CGPoint) -> Void) -> String? {
        guard case .window(let pid, _, let g, let owner, _) = spot(p) else { return nil }
        let back = CGEvent(source: nil)?.location ?? .zero
        // the app under the press comes in front first, so the keys that follow reach it: the person's own press into their
        // window is what gives their keys to the screen (the wheel over it does not, nor the task's press with their pointer)
        if keys {
            if isPersons, !isBorrowing { hasKeys = true }
            if NSWorkspace.shared.frontmostApplication?.processIdentifier != pid { bringFront(pid) }
        }
        focus = .app(pid)
        play(g)
        usleep(25_000)
        CGWarpMouseCursorPosition(back); CGAssociateMouseAndMouseCursorPosition(1)
        return owner
    }
    @discardableResult func personClick(_ p: CGPoint, right: Bool, count: Int, asTask: Bool = false) -> String {
        let owner = asPerson(at: p) { g in
            let (down, up, btn): (CGEventType, CGEventType, CGMouseButton) = right ? (.rightMouseDown, .rightMouseUp, .right) : (.leftMouseDown, .leftMouseUp, .left)
            hid(.mouseMoved, g)
            usleep(15_000)
            hid(down, g, btn, count: count); usleep(30_000); hid(up, g, btn, count: count)
        }
        guard let owner else { return "nothing is open there" }
        if !asTask { keep("click \(Int(p.x)) \(Int(p.y))" + (right ? " --right" : count == 2 ? " --double" : count >= 3 ? " --triple" : "")) }
        say("\(asTask ? "Clicked" : "The person clicked") at \(Int(p.x)), \(Int(p.y)) in \(owner)")
        return "clicked at \(Int(p.x)),\(Int(p.y)) in \(owner)"
    }
    @discardableResult func personDrag(_ points: [CGPoint], asTask: Bool = false) -> Bool {
        guard let a = points.first, let b = points.last else { return false }
        if !asTask {
            // the way it went, a point every 6 pixels or so, at most 200
            var kept = [a]
            for q in points.dropFirst() where hypot(q.x - kept.last!.x, q.y - kept.last!.y) >= 6 { kept.append(q) }
            if kept.last != b { kept.append(b) }
            let step = max(1, kept.count / 200)
            var way = stride(from: 0, to: kept.count, by: step).map { kept[$0] }
            if way.last != kept.last { way.append(kept.last!) }
            keep("stroke " + way.map { "\(Int($0.x)),\(Int($0.y))" }.joined(separator: " "))
        }
        let g0 = CGPoint(x: bounds.minX, y: bounds.minY)
        return nil != asPerson(at: a) { g in
            hid(.mouseMoved, g); usleep(15_000)
            hid(.leftMouseDown, g); usleep(30_000)
            let step = max(1, points.count / 30)
            for q in stride(from: 1, to: points.count, by: step).map({ points[$0] }) + [b] {
                hid(.leftMouseDragged, CGPoint(x: g0.x + q.x, y: g0.y + q.y)); usleep(12_000)
            }
            hid(.leftMouseUp, CGPoint(x: g0.x + b.x, y: g0.y + b.y))
        }
    }
    func personScroll(_ p: CGPoint, dx: CGFloat, dy: CGFloat, precise: Bool) {
        // a trackpad's small steps add up until they make a whole one
        wheel.x += dx; wheel.y += dy
        let wx = Int32(wheel.x.rounded(.towardZero)), wy = Int32(wheel.y.rounded(.towardZero))
        guard wx != 0 || wy != 0 else { return }
        wheel.x -= CGFloat(wx); wheel.y -= CGFloat(wy)
        if recorded != nil {
            let head = "scroll \(Int(p.x)) \(Int(p.y)) "
            if let l = recorded!.last, l.1.hasPrefix(head), Date().timeIntervalSince(l.0) < 1.5, let was = Int(l.1.dropFirst(head.count)) { recorded![recorded!.count - 1] = (Date(), head + String(was - Int(wy) * (precise ? 1 : 40))) }
            else { keep(head + String(-Int(wy) * (precise ? 1 : 40))) }
        }
        _ = asPerson(at: p, keys: false) { g in
            CGWarpMouseCursorPosition(g)
            guard let e = CGEvent(scrollWheelEvent2Source: hands, units: precise ? .pixel : .line, wheelCount: 2, wheel1: wy, wheel2: wx, wheel3: 0) else { return }
            e.location = g
            e.post(tap: .cghidEventTap)
        }
    }

    /// The display the person's pointer is on, not this screen.
    private func personsScreen() -> NSScreen? {
        // (CODOPUS_SCREEN_VIEW_ON, for a measure: the display their window is put on, so it is opened out of their sight)
        if let d = env["CODOPUS_SCREEN_VIEW_ON"].flatMap({ UInt32($0) }), let s = NSScreen.screens.first(where: { ($0.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value == d }) { return s }
        let mouse = NSEvent.mouseLocation
        let theirs = NSScreen.screens.filter { ($0.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value != id }
        return theirs.first(where: { NSMouseInRect(mouse, $0.frame, false) }) ?? theirs.first
    }
    /// The window, about 80% of that display's room, in its middle, the screen's shape kept.
    private func place(_ win: NSWindow, barHeight: CGFloat) {
        guard let scr = personsScreen() else { return }
        let f = scr.visibleFrame
        let title = win.frame.height - win.contentLayoutRect.height
        var w = f.width * 0.8, h = w * size.height / size.width + barHeight
        if h + title > f.height * 0.8 { h = f.height * 0.8 - title; w = (h - barHeight) * size.width / size.height }
        let frame = win.frameRect(forContentRect: NSRect(x: 0, y: 0, width: w.rounded(), height: h.rounded()))
        // (a step right and down for each screen there is beside it, so the windows onto two tasks' screens never lie one exactly
        // over the other: 10 Dec, the person opened two and took both tasks to be on one screen)
        let step = CGFloat((env["CODOPUS_SCREEN_PLACE"].flatMap { Int(($0 as NSString).lastPathComponent) } ?? 0) % 4) * 36
        win.setFrame(NSRect(x: (f.midX - frame.width / 2).rounded() + step, y: (f.midY - frame.height / 2).rounded() - step, width: frame.width, height: frame.height), display: true)
    }

    private func dress() {
        word?.stringValue = isPersons ? "You have control. The task waits." : "Watching. The task is working here."
        button?.title = isPersons ? "Hand back" : "Take control"
        button?.bezelColor = isPersons ? .systemPurple : nil
        window?.title = (title.isEmpty ? "Task" : title) + " · its screen"
    }
    @objc private func pressed() { give(toPerson: !isPersons) }

    private func view(control: Bool, isAgain: Bool = false) async throws {
        let front = NSWorkspace.shared.frontmostApplication
        if front?.processIdentifier != getpid(), !taskApps().contains(where: { $0.processIdentifier == front?.processIdentifier }) { frontBefore = front }
        let barHeight: CGFloat = 44
        if window == nil {
            // the picture comes first and the window with it in it, so it never opens black; it is drawn again and again from
            // then on (startDrawing)
            var first = try await picture()
            if isDark(first) {
                // a screen all black is the Mac's displays asleep: it is woken as a touch of the keyboard wakes it, and read again
                var woke: IOPMAssertionID = 0
                IOPMAssertionDeclareUserActivity("A task's own screen" as CFString, kIOPMUserActiveLocal, &woke)
                try? await Task.sleep(nanoseconds: 300_000_000)
                first = (try? await picture()) ?? first
            }
            guard window == nil else { return try await view(control: control, isAgain: isAgain) }
            forHands = forHands || control
            let w: CGFloat = 960, h = (960 * size.height / size.width).rounded()
            let win = PersonsPanel(contentRect: NSRect(x: 0, y: 0, width: w, height: h + barHeight), styleMask: [.titled, .closable, .resizable, .nonactivatingPanel], backing: .buffered, defer: false)
            // a window like any other of the person's: on the desktop it opens on (a full-screen app's too), moved to another in
            // Mission Control, and behind the app they click (9 Dec, the person: "there's also no ability to move it to another
            // desktop... and it's always detached and above every app even if lower apps are clicked")
            win.collectionBehavior = [.managed, .participatesInCycle, .fullScreenAuxiliary]
            win.level = .normal; win.isFloatingPanel = false; win.hidesOnDeactivate = false; win.isReleasedWhenClosed = false; win.delegate = self
            win.becomesKeyOnlyIfNeeded = true
            win.contentAspectRatio = NSSize(width: w, height: h + barHeight)
            let content = NSView(frame: NSRect(x: 0, y: 0, width: w, height: h + barHeight))
            let g = Glass(frame: NSRect(x: 0, y: 0, width: w, height: h)); g.screen = self; g.autoresizingMask = [.width, .height]
            let label = NSTextField(labelWithString: ""); label.frame = NSRect(x: 14, y: h + 13, width: w - 170, height: 18); label.autoresizingMask = [.width, .minYMargin]
            label.font = .systemFont(ofSize: 13, weight: .medium); label.lineBreakMode = .byTruncatingTail
            let b = FirstButton(title: "Take control", target: self, action: #selector(pressed)); b.bezelStyle = .rounded; b.keyEquivalent = ""
            b.frame = NSRect(x: w - 146, y: h + 7, width: 134, height: 30); b.autoresizingMask = [.minXMargin, .minYMargin]
            content.addSubview(g); content.addSubview(label); content.addSubview(b)
            win.contentView = content
            window = win; glass = g; word = label; button = b
            place(win, barHeight: barHeight)
            g.layer?.contents = first; drawnAt = Date()
            mark("view: window made with its picture")
            startDrawing()
            say("The person is looking at the screen")
        } else if let win = window, let scr = personsScreen(), win.screen != scr {
            // opened again with the person on another display: it comes to them there
            place(win, barHeight: barHeight)
        }
        if control { give(toPerson: true) }
        dress(); save()
        // in front of their windows as it opens, without this program or its window taking their keys
        NSApp.unhide(nil)
        window?.orderFrontRegardless()
        // a window that is there and still does not show (8 Dec, the person: "when I pressed "View Screen," the screen didn't
        // show up in front of Claude", of one opened earlier that the Mac no longer drew on any desktop) is made anew, once
        try? await Task.sleep(nanoseconds: 150_000_000)
        guard let win = window, !isAgain, !isDrawn(win) else { return }
        stopDrawing()
        win.delegate = nil; win.close()
        window = nil; glass = nil; word = nil; button = nil
        try await view(control: control, isAgain: true)
    }
    /// Whether the Mac draws a window on a display now.
    private func isDrawn(_ win: NSWindow) -> Bool {
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
        return list.contains { ($0[kCGWindowNumber as String] as? Int) == win.windowNumber }
    }
    func windowWillClose(_ note: Notification) {
        stopDrawing()
        window = nil; glass = nil; word = nil; button = nil
        say("The person closed their window onto the screen")
        let closed = closers; closers = []
        for w in closed { w(["ok": true, "text": "the person's window is closed"]) }
        // closing their window while they have control gives the task its screen, so it can look, but is not their Hand back
        // (8 Dec, the person: "when I closed it, it assumed that I'm giving the control back to it ... Until it got what it
        // needed, I still didn't give it back")
        if isPersons { forHands = false; give(toPerson: false, isClosed: true) }
        forHands = false
        save()
    }

    /// The person's window shows this screen and no other: it is drawn from pictures of this screen's own display, read by its
    /// number, about twelve times a second while it is open. Never from the Mac's stream of the screen: 10 Dec, the person opened
    /// View screen on the task setting up Google Workspace and saw another task's Paint page. The Mac gave three task screens one
    /// number among its displays (CGDisplayUnitNumber 7) and its stream of each sent the pictures of the first of them, while a
    /// picture read by the display's own number was right every time; a stream that sends nothing while a page stands still had
    /// let the right picture show in between, so the window seemed to change hands.
    private func startDrawing() {
        drawer?.invalidate()
        let t = Timer(timeInterval: 1.0 / 12, repeats: true) { [weak self] _ in MainActor.assumeIsolated { self?.keepDrawn() } }
        RunLoop.main.add(t, forMode: .common)
        drawer = t
    }
    private func stopDrawing() { drawer?.invalidate(); drawer = nil }

    /// The person's window never stands black or still: it is drawn again as soon as the last picture is in, and the display is
    /// woken when it reads all black. Where the Mac gives this program no picture and each is read by a copy of it started for
    /// that one picture, twice a second.
    private func keepDrawn() {
        guard glass != nil, window != nil, !isReading, Date().timeIntervalSince(drawnAt) > (grabsOutside ? 0.5 : 0.07) else { return }
        isReading = true
        let asked = Date()
        Task { @MainActor in
            defer { isReading = false }
            guard let img = await pictureNow(), let g = glass, window != nil, drawnAt < asked else { return }
            g.layer?.contents = img; drawnAt = Date()
            if isDark(img) { var woke: IOPMAssertionID = 0; IOPMAssertionDeclareUserActivity("A task's own screen" as CFString, kIOPMUserActiveLocal, &woke) }
        }
    }
    private var isReading = false
    /// Whether a picture of the screen is all black, as a display asleep is: no desktop, page or app draws that.
    private func isDark(_ img: CGImage) -> Bool {
        var px = [UInt8](repeating: 0, count: 16 * 16 * 4)
        guard let ctx = CGContext(data: &px, width: 16, height: 16, bitsPerComponent: 8, bytesPerRow: 64, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }
        ctx.interpolationQuality = .low
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: 16, height: 16))
        return !stride(from: 0, to: px.count, by: 4).contains { px[$0] > 6 || px[$0 + 1] > 6 || px[$0 + 2] > 6 }
    }

}

// MARK: - A press that can't be undone waits for the person's own
//
// A task's press that would pay, send or delete something on a money, email or account page goes through only once the person
// confirmed exactly that press on a card. Codopus's hooks ask what the press would hit (`aim`, which presses nothing), show the
// card, and on the person's press write a sealed grant for it in admin-grants, which the press takes as it goes; without one the
// press is held, exit 7. One decision serves both, so the card shows the very press that is held.

// (8 Dec, then 9 Dec, a review: "the confirmation before Send, Pay or Delete only works inside its browser. In Mail, Messages,
// Finder or Logic nothing stops a wrong press, and there's no list of allowed apps or folders") A press in any Mac app of the
// screen is judged the same way: a press, a key, Enter or a menu item that sends from an email or messaging app, pays, empties
// the Trash, deletes for good, throws away unsaved work or replaces a file. And a screen opens only the apps and the folders on
// the person's list: another waits for their press on a card that allows it, once, for good.
enum Press { case click(CGPoint), key([String]), type(String), js(String), menu([String]), open(String, [String]), page(String) }

/// What a press would hit, as `aim` says it.
struct Aim {
    var need = false, site = "", url = "", title = "", button = "", how = "", why = ""
    var amounts: [String] = [], lines: [String] = []
    /// Where on the screen the part it presses is drawn, for the picture on the person's card that marks it (`shot --box`).
    var box: CGRect?
    /// A press in a Mac app rather than a page; an app, a folder or a single file not on the person's list ("app", "folder",
    /// "file"), and its name in that list (a bundle's id, a folder's or a file's path)
    var isApp = false, allow = "", allowed = ""
    /// For a folder or a file to allow: the file it opens (the home shown as ~) and the app that opens it, for the card's plain words
    var file = "", using = ""
    /// What a grant names: the site, the button and the sums, so a grant for one press counts for no other; for an app or a
    /// folder to allow, that app or folder.
    var fingerprint: String { !allow.isEmpty ? "allow\n\(allow)\n\(allowed)" : site + "\n" + (button.isEmpty ? "script" : button.lowercased()) + "\n" + amounts.joined(separator: ",") }
    var dict: [String: Any] {
        guard need else { return ["need": false] }
        var o: [String: Any] = ["need": true, "site": site, "url": url, "title": title, "button": button, "how": how, "why": why, "amounts": amounts, "lines": lines, "print": fingerprint]
        if let b = box { o["box"] = [b.minX, b.minY, b.width, b.height].map { Int($0.rounded()) } }
        if isApp { o["app"] = true }
        if !allow.isEmpty { o["allow"] = allow }
        if !file.isEmpty { o["file"] = file }
        if !using.isEmpty { o["using"] = using }
        return o
    }
    var json: String {
        guard need else { return "{\"need\":false}" }
        func j(_ v: Any) -> String { (try? JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed, .withoutEscapingSlashes])).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\"" }
        let order = ["need", "site", "url", "title", "button", "how", "why", "amounts", "lines", "print", "box", "app", "allow", "file", "using"], d = dict
        return "{" + order.compactMap { k in d[k].map { "\"\(k)\":\(j($0))" } }.joined(separator: ",") + "}"
    }
}

// MARK: - The apps and folders a screen may use

/// The person's home folder, from the user database: nothing in the environment points it elsewhere.
let ownHome: String = { guard let pw = getpwuid(getuid()), let h = pw.pointee.pw_dir else { return NSHomeDirectory() }; return String(cString: h) }()
/// Apps a screen opens without asking: its browser, and apps that hold no mail, messages, money or files of others
let builtInApps: Set<String> = ["com.google.Chrome", "com.google.Chrome.beta", "com.google.Chrome.canary", "com.google.chrome.for.testing", "org.chromium.Chromium",
                                "com.apple.TextEdit", "com.apple.Preview", "com.apple.calculator", "com.apple.QuickTimePlayerX", "com.apple.logic10", "com.apple.garageband10",
                                "com.apple.FinalCut", "com.apple.iWork.Pages", "com.apple.iWork.Numbers", "com.apple.iWork.Keynote", "com.apple.iphonesimulator", "com.apple.dt.Xcode"]
/// Folders a screen opens files in without asking: the person's own documents, music, films and pictures, downloads, the
/// desktop, the system's temporary folders (a task's scratch folder) and where apps are kept
let builtInFolders: [String] = ["Documents", "Desktop", "Downloads", "Music", "Movies", "Pictures"].map { ownHome + "/" + $0 }
    + ["/private/tmp", "/tmp", "/private/var/folders", "/var/folders", "/Applications", "/System/Applications", "/Users/Shared"]
/// The list the person added to with their presses: each entry sealed with the key in this Mac's keychain, so only their press
/// on a card adds one (screen-allowed.json in the memory folder).
let allowedPath = memoryFolder(ownHome) + "/screen-allowed.json"
func fullPath(_ p: String) -> String { URL(fileURLWithPath: (p as NSString).expandingTildeInPath).standardizedFileURL.resolvingSymlinksInPath().path }
func tilde(_ p: String) -> String { p == ownHome ? "~" : p.hasPrefix(ownHome + "/") ? "~" + p.dropFirst(ownHome.count) : p }
func isUnder(_ p: String, _ folder: String) -> Bool { p == folder || p.hasPrefix(folder.hasSuffix("/") ? folder : folder + "/") }

/// The key Codopus's hooks seal grants with (bin/keyring, as `takeGrant` reads it), or nil where there is none yet.
func gateKey() -> String? {
    let exe = URL(fileURLWithPath: Bundle.main.executablePath ?? CommandLine.arguments[0]).resolvingSymlinksInPath()
    let keyring = exe.deletingLastPathComponent().appendingPathComponent("../bin/keyring").standardizedFileURL
    let p = Process(), out = Pipe()
    p.executableURL = keyring; p.arguments = ["get", "claudopus-admin-gate", "seal"]
    p.standardInput = FileHandle.nullDevice; p.standardOutput = out; p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return nil }
    let d = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
    let k = (String(data: d, encoding: .utf8) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    return p.terminationStatus == 0 && !k.isEmpty ? k : nil
}
func allowSeal(_ kind: String, _ value: String, key: String) -> String {
    let mac = HMAC<SHA256>.authenticationCode(for: Data("screen-allow\n\(kind)\n\(value)".utf8), using: SymmetricKey(data: Data(key.utf8)))
    return mac.map { String(format: "%02x", $0) }.joined()
}
/// What the person allowed, each entry checked against its seal; read again when the file changes.
var allowedRead: (at: Date, apps: Set<String>, folders: [String], files: Set<String>) = (.distantPast, [], [], [])
func personAllowed() -> (apps: Set<String>, folders: [String], files: Set<String>) {
    let at = ((try? FileManager.default.attributesOfItem(atPath: allowedPath))?[.modificationDate] as? Date) ?? .distantPast
    if at == allowedRead.at { return (allowedRead.apps, allowedRead.folders, allowedRead.files) }
    var apps = Set<String>(), folders: [String] = [], files = Set<String>()
    if let d = FileManager.default.contents(atPath: allowedPath), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let key = gateKey() {
        for (v, seal) in o["apps"] as? [String: String] ?? [:] where seal == allowSeal("app", v, key: key) { apps.insert(v) }
        // (a folder too wide for one file counts for nothing, though a card once asked for it: 15 Dec, a press on a web page's
        // reload button asked to allow / and the person allowed it)
        for (v, seal) in o["folders"] as? [String: String] ?? [:] where seal == allowSeal("folder", v, key: key) && !isWide(v) { folders.append(v) }
        for (v, seal) in o["files"] as? [String: String] ?? [:] where seal == allowSeal("file", v, key: key) { files.insert(v) }
    }
    allowedRead = (at, apps, folders, files)
    return (apps, folders, files)
}
/// Adds an app, a folder or a single file to the person's list, sealed; on their press on the card that allowed it (`held`).
@discardableResult func allow(_ kind: String, _ value: String) -> Bool {
    guard ["app", "folder", "file"].contains(kind), let key = gateKey() else { return false }
    var o = (FileManager.default.contents(atPath: allowedPath).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    var list = o[kind + "s"] as? [String: String] ?? [:]
    list[value] = allowSeal(kind, value, key: key)
    o[kind + "s"] = list
    guard let d = try? JSONSerialization.data(withJSONObject: o, options: [.prettyPrinted, .sortedKeys]) else { return false }
    try? FileManager.default.createDirectory(atPath: (allowedPath as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
    guard (try? d.write(to: URL(fileURLWithPath: allowedPath), options: .atomic)) != nil else { return false }
    chmod(allowedPath, 0o600)
    allowedRead.at = .distantPast
    return true
}
/// Takes an app or a folder off the person's list (`screen allowed --forget`): nothing is needed for that.
func forget(_ value: String) -> Bool {
    guard var o = FileManager.default.contents(atPath: allowedPath).flatMap({ try? JSONSerialization.jsonObject(with: $0) }) as? [String: Any] else { return false }
    var gone = false
    for k in ["apps", "folders", "files"] { if var l = o[k] as? [String: String] { for v in l.keys where v == value || v == fullPath(value) { l[v] = nil; gone = true }; o[k] = l } }
    if gone, let d = try? JSONSerialization.data(withJSONObject: o, options: [.prettyPrinted, .sortedKeys]) { try? d.write(to: URL(fileURLWithPath: allowedPath), options: .atomic) }
    return gone
}
/// A folder too wide to allow for one file: the disk's top or a folder right under it (/, /etc, /Users), a disk (/Volumes/X),
/// a home folder or its Library. Opening a file there allows that one file, never all of it.
func isWide(_ p: String) -> Bool {
    // (/etc is /private/etc once its link is followed)
    let parts = (p.hasPrefix("/private/") ? String(p.dropFirst(8)) : p).split(separator: "/")
    return parts.count <= 1 || p == ownHome || p == ownHome + "/Library" || (parts.count == 2 && ["Volumes", "Users"].contains(String(parts[0])))
}
/// What opening a file or a folder on a screen needs the person to allow: nil when it is on a list (built in, or theirs), else
/// the folder it is in ("folder"), or the file alone ("file") where that folder is too wide, or where the path names nothing
/// that is there and no folder of it is either. Never more than the path asks for.
func toAllowPath(_ path: String) -> (kind: String, value: String)? {
    let p = fullPath(path), mine = personAllowed()
    if builtInFolders.contains(where: { isUnder(p, $0) }) || mine.folders.contains(where: { isUnder(p, $0) }) || mine.files.contains(p) { return nil }
    var isDir: ObjCBool = false
    let exists = FileManager.default.fileExists(atPath: p, isDirectory: &isDir)
    let folder = exists && isDir.boolValue ? p : (p as NSString).deletingLastPathComponent
    var parentIsDir: ObjCBool = false
    if isWide(folder) || !(FileManager.default.fileExists(atPath: folder, isDirectory: &parentIsDir) && parentIsDir.boolValue) { return ("file", p) }
    return ("folder", folder)
}
/// The path a window's document names, only where it is a file on this Mac: a browser's window names its page's address (15 Dec,
/// a press on Chrome's reload button read http://127.0.0.1:8765/form.html as the file /form.html and asked to allow the whole disk)
func documentPath(_ doc: String?) -> String {
    guard let doc, let u = URL(string: doc), u.isFileURL else { return "" }
    return u.path
}
/// An app a task built itself, to try what it made: kept in a folder on the list, out of /Applications, and signed by no one
/// (or only for this Mac), so it is no copy of an app of the person's.
func isOwnBuild(_ url: URL) -> Bool {
    let p = fullPath(url.path)
    guard !isUnder(p, "/Applications"), !isUnder(p, "/System"), toAllowPath(p) == nil else { return false }
    var code: SecStaticCode?
    guard SecStaticCodeCreateWithPath(url as CFURL, [], &code) == errSecSuccess, let code else { return true }
    var info: CFDictionary?
    guard SecCodeCopySigningInformation(code, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess, let d = info as? [String: Any] else { return true }
    let flags = (d[kSecCodeInfoFlags as String] as? NSNumber)?.uint32Value ?? 0
    return d[kSecCodeInfoIdentifier as String] == nil || flags & 0x2 != 0
}
/// The app a name, a bundle's id or a path names on this Mac, as `app` opens it.
/// (the Finder is the person's, always open on their desktop, and runs once: a second copy would draw a second desktop)
let finderStays = "the Finder stays the person's and is not opened on a screen: for files the shell is surer (mv, cp, ditto, open, mdfind, ls); Finder's own AppleScript works too (`osascript -e 'tell application \"Finder\" to …'`), opening no window; emptying the Trash waits for the person's press"
func appURL(_ app: String) -> URL? {
    let fm = FileManager.default
    if app.hasPrefix("/") || app.hasPrefix("~") { let u = URL(fileURLWithPath: (app as NSString).expandingTildeInPath); return fm.fileExists(atPath: u.path) ? u : nil }
    if app.contains("."), !app.hasSuffix(".app"), let u = NSWorkspace.shared.urlForApplication(withBundleIdentifier: app) { return u }
    let file = app.hasSuffix(".app") ? app : app + ".app"
    for root in ["/Applications", "/System/Applications", "/System/Applications/Utilities", "/Applications/Utilities", NSHomeDirectory() + "/Applications"] where fm.fileExists(atPath: "\(root)/\(file)") { return URL(fileURLWithPath: "\(root)/\(file)") }
    return nil
}
func appName(_ url: URL) -> String { (Bundle(url: url)?.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String) ?? (Bundle(url: url)?.object(forInfoDictionaryKey: "CFBundleName") as? String) ?? url.deletingPathExtension().lastPathComponent }

// MARK: - What a press in a Mac app does

let mailApps: Set<String> = ["com.apple.mail", "com.microsoft.Outlook", "com.readdle.smartemail-Mac", "it.bloop.airmail2", "com.mimestream.Mimestream", "com.superhuman.electron", "com.google.Gmail"]
let chatApps: Set<String> = ["com.apple.MobileSMS", "com.tinyspeck.slackmacgap", "net.whatsapp.WhatsApp", "desktop.WhatsApp", "ru.keepcoder.Telegram", "org.telegram.desktop", "com.hnc.Discord",
                             "org.whispersystems.signal-desktop", "com.microsoft.teams2", "com.microsoft.teams", "com.facebook.archon", "us.zoom.xos", "com.apple.FaceTime"]
func appKind(_ bundle: String) -> String {
    mailApps.contains(bundle) ? "an email app" : chatApps.contains(bundle) ? "a messaging app" : bundle == "com.apple.finder" ? "a file manager" : "an app"
}
/// Whether a press of that label in an app of that kind can't be undone; `inBox`: it is in a sheet or dialog that asks.
func appCommits(_ label: String, kind: String, inBox: Bool) -> Bool {
    let l = labelWords(label)
    if l.isEmpty || rx(l, "^(cancel|close|back|ok|done|keep|save|undo)$") { return false }
    if isStrong(l) || rx(l, "\\b(empty (the )?(trash|bin)|delete immediately|erase|permanently|delete forever)\\b") { return true }
    if rx(l, "\\b(pay|buy|purchase|subscribe|transfer|place (my )?order|check ?out|send money)\\b"), !rx(l, notCommitStart) { return true }
    if inBox, rx(l, "^(don.?t save|discard|replace|overwrite|delete|remove)\\b") { return true }
    if ["an email app", "a messaging app"].contains(kind), rx(l, "^(send|post|delete|remove)\\b"), !rx(l, "^send (me )?(a |the )?(new )?(code|link)") { return true }
    return rx(l, "^(send|publish)$")
}

let moneySites = ["slash.com", "stripe.com", "mercury.com", "wise.com", "paypal.com", "venmo.com", "cash.app", "brex.com", "ramp.com", "revolut.com", "chase.com", "bankofamerica.com", "wellsfargo.com", "citi.com", "capitalone.com", "americanexpress.com", "schwab.com", "fidelity.com", "robinhood.com", "coinbase.com", "kraken.com", "binance.com", "plaid.com", "squareup.com", "payoneer.com", "relayfi.com", "novo.co", "bluevine.com", "usbank.com", "ally.com", "sofi.com", "monzo.com", "n26.com", "gusto.com", "deel.com", "rippling.com", "bill.com", "expensify.com", "intuit.com", "xero.com"]
let mailSites = ["mail.google.com", "outlook.live.com", "outlook.office.com", "outlook.office365.com", "mail.yahoo.com", "app.fastmail.com", "mail.proton.me", "superhuman.com"]
let consoleSites = ["console.cloud.google.com", "console.aws.amazon.com", "portal.azure.com", "dash.cloudflare.com", "vercel.com", "supabase.com", "github.com", "gitlab.com", "app.netlify.com", "fly.io", "heroku.com", "digitalocean.com"]
let riskySegment = "^(checkout|payments?|pay|billing|transfers?|payouts?|withdraw|invoices?|subscriptions?|cart|orders?|send|settings|account|accounts|security|admin|members|team|api-?keys|tokens|domains|danger)$"
let moneyWords = "\\b(payment|transfer|recipient|payee|balance|checkout|order total|total due|wire|ach|send money|beneficiary)\\b"
let signInWords = "\\b(verification code|one-time code|sign in|log in|two-factor|2fa|enter the code)\\b"
let notCommitStart = "^(cancel|close|back|next|continue|review|edit|done|ok|sign ?in|log ?in|sign ?up|verify|resend|send (me )?(a |the )?(new )?(code|link)|send again|show|view|see|search|filter|add)\\b"
// (what the commit words name by name is never taken back by the start above: "Close my account", "Cancel subscription")
let namedCommitStart = "^(close (my |the |this )?account|cancel (my |the |this )?(subscription|plan|account|membership))\\b"
let commitWords = "\\b(send|pay|confirm|submit|transfer|withdraw|approve|authori[sz]e|place (my )?order|buy|purchase|check ?out|delete|remove|close (my |the |this )?account|cancel (my |the |this )?(subscription|plan|account|membership)|deactivate|revoke|publish|deploy|subscribe|upgrade|wire|complete (purchase|order|payment|transfer))\\b"
let strongWords = "\\b(delete|close|deactivate|cancel) (my |the |this )?(account|workspace|organi[sz]ation|project|repository|team)\\b|\\bpermanently delete\\b|\\bdelete forever\\b"
// (a press that agrees to terms or creates an account is the person's to say yes to, on any site: 10 Dec, Stripe's "Agree and
// continue" on its debit terms, which the task pressed for and the person was asked about in words they could not follow)
let agreeWords = "^(i )?agree\\b|\\bagree (and|&|to)\\b|\\baccept (and |& )?(the |these |our |all )?(terms|agreement|conditions)\\b|^accept (and|&) continue\\b|\\bcreate (my |an |your )?account\\b"
func isAgree(_ label: String) -> Bool { rx(labelWords(label), agreeWords) }
let scriptActs = "\\.click\\s*\\(|\\.submit\\s*\\(|requestSubmit|dispatchEvent\\s*\\(\\s*new\\s+(Mouse|Pointer|Keyboard|Submit)Event|new\\s+Event\\s*\\(\\s*['\"](click|submit)|fetch\\s*\\([\\s\\S]*method\\s*:\\s*['\"](POST|PUT|PATCH|DELETE)|XMLHttpRequest|sendBeacon"
let amountPattern = "[$€£]\\s?\\d[\\d,]*(\\.\\d{1,2})?|\\d[\\d,]*(\\.\\d{1,2})?\\s?(USD|EUR|GBP|CAD|AUD)"
let pressRoles = ["AXButton", "AXLink", "AXMenuItem", "AXMenuButton", "AXPopUpButton", "AXRadioButton", "AXCheckBox"]
let fieldRoles = ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField", "AXSecureTextField"]

func rx(_ s: String, _ pattern: String) -> Bool { s.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil }
func labelWords(_ s: String) -> String { oneLine(s, 100).lowercased() }
func isStrong(_ label: String) -> Bool { rx(labelWords(label), strongWords) }
/// Whether a button's words commit something: pay, send, confirm, delete and the like, not a step on the way to it.
func isCommit(_ label: String) -> Bool {
    let l = labelWords(label)
    if l.isEmpty { return false }
    if rx(l, agreeWords) { return true }
    if rx(l, notCommitStart), !isStrong(l), !rx(l, namedCommitStart) { return false }
    return rx(l, commitWords)
}
func hostIs(_ host: String, _ sites: [String]) -> Bool { sites.contains { host == $0 || host.hasSuffix("." + $0) } }
func axRole(_ el: AXUIElement) -> String { axValue(el, kAXRoleAttribute) ?? "" }
/// A part's own words: its title, else its description, else what it holds as words.
func ownText(_ el: AXUIElement) -> String {
    oneLine([kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute].lazy.compactMap { (k: String) -> String? in axValue(el, k) }.first { !oneLine($0, 100).isEmpty } ?? "", 100)
}
/// The words inside a part, three levels down.
func textWithin(_ el: AXUIElement, _ depth: Int = 3) -> String {
    guard depth > 0 else { return "" }
    let kids: [AXUIElement] = axValue(el, kAXChildrenAttribute) ?? []
    return oneLine(kids.map { k in let t = ownText(k); return t.isEmpty ? textWithin(k, depth - 1) : t }.filter { !$0.isEmpty }.joined(separator: " "), 100)
}
/// What a press on a part says it does: the button, link or menu item it is in (up to 8 above it), by its words.
func pressLabel(_ hit: AXUIElement) -> String {
    var el: AXUIElement? = hit
    for _ in 0...8 {
        guard let e = el else { break }
        let role = axRole(e)
        if role == "AXWebArea" { break }
        if pressRoles.contains(role) { let t = ownText(e); return t.isEmpty ? textWithin(e) : t }
        el = axElement(e, kAXParentAttribute)
    }
    return axRole(hit) == "AXWebArea" ? "" : ownText(hit)
}
/// The pages a part is in, the nearest first: a frame's page, then the page holding it.
func pagesHolding(_ part: AXUIElement) -> [AXUIElement] {
    var out: [AXUIElement] = [], el: AXUIElement? = part
    for _ in 0..<80 { guard let e = el else { break }; if axRole(e) == "AXWebArea" { out.append(e) }; el = axElement(e, kAXParentAttribute) }
    return out
}
/// A page's address, its host without www. and its path, lowercased.
func address(_ page: AXUIElement) -> (url: String, host: String, path: String) {
    var v: CFTypeRef?, s = ""
    if AXUIElementCopyAttributeValue(page, "AXURL" as CFString, &v) == .success, let v {
        if CFGetTypeID(v) == CFURLGetTypeID() { s = ((v as! CFURL) as URL).absoluteString } else if let t = v as? String { s = t }
    }
    let u = URL(string: s)
    var host = (u?.host ?? "").lowercased()
    if host.hasPrefix("www.") { host = String(host.dropFirst(4)) }
    return (s, host, (u?.path ?? "").lowercased())
}
/// What makes a page one where a press can't be undone, by its address alone, or "".
func siteKind(host: String, path: String) -> String {
    let risky = path.split(separator: "/").contains { rx(String($0), riskySegment) }
    if hostIs(host, moneySites) { return "a money site" }
    if hostIs(host, mailSites) { return "an email site" }
    if hostIs(host, consoleSites) { return risky ? "an account console" : "" }
    return risky ? "a money or account page" : ""
}
func amounts(in text: String) -> [String] {
    guard let re = try? NSRegularExpression(pattern: amountPattern) else { return [] }
    var out: [String] = []
    for m in re.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
        guard let r = Range(m.range, in: text) else { continue }
        let a = String(text[r])
        if !out.contains(a) { out.append(a) }
        if out.count >= 12 { break }
    }
    return out
}
/// The words a script holds in quotes.
func quoted(_ code: String) -> [String] {
    guard let re = try? NSRegularExpression(pattern: "'((?:[^'\\\\\\n]|\\\\.)*)'|\"((?:[^\"\\\\\\n]|\\\\.)*)\"|`((?:[^`\\\\]|\\\\.)*)`") else { return [] }
    return re.matches(in: code, range: NSRange(code.startIndex..., in: code)).compactMap { m in
        (1...3).lazy.compactMap { Range(m.range(at: $0), in: code).map { String(code[$0]) } }.first
    }.filter { !$0.isEmpty }
}
/// Quoted words that pick a part rather than name a button: a tag, an event's name, a selector ('button', 'click', '#send').
func isSelector(_ s: String) -> Bool {
    s.range(of: "^[a-z0-9_\\-#.\\[\\]=:>~+*\\s\"'(),^$|]+$", options: .regularExpression) != nil || s.hasPrefix("#") || s.hasPrefix(".") || s.hasPrefix("[")
        || (!s.contains(where: { $0.isWhitespace }) && s.contains(where: { "#.[]=:>".contains($0) }))
}
/// The request `screen NAME aim VERB ...` sends: the same fields as that verb's own. Nil for wrong words.
func aimRequest(_ words: [String]) -> [String: Any]? {
    guard let verb = words.first else { return nil }
    var left = Array(words.dropFirst()), req: [String: Any] = ["do": "aim", "verb": verb]
    for f in ["right", "double", "reader", "pointer", "quiet"] where verb == "click" || f == "quiet" {
        if let i = left.firstIndex(of: "--" + f) { left.remove(at: i); req[f] = true }
    }
    guard !left.isEmpty else { return nil }
    switch verb {
    case "click":
        if let i = left.firstIndex(of: "--near"), i + 1 < left.count { req["near"] = left[i + 1]; left.removeSubrange(i...i + 1) }
        for f in ["shift", "cmd", "alt", "ctrl", "triple"] { left.removeAll { $0 == "--" + f } }
        if left.count == 2, left.allSatisfy({ Double($0) != nil }) { req["x"] = Double(left[0])!; req["y"] = Double(left[1])! }
        else if !left.isEmpty, Double(left[0]) == nil { req["words"] = left.joined(separator: " ") } else { return nil }
    case "key": req["keys"] = left
    case "type": req["text"] = left.joined(separator: " ")
    case "js": req["code"] = left.joined(separator: " ")
    case "menu":
        let line = left.joined(separator: " ")
        req["path"] = line.contains(">") ? line.split(separator: ">").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } : left
    case "app": req["app"] = left[0]; req["args"] = Array(left.dropFirst())
    case "browser":
        left.removeAll { $0 == "--new" }
        if let i = left.firstIndex(of: "--as"), i + 1 < left.count { left.removeSubrange(i...i + 1) }
        guard let u = left.first else { return nil }
        req["url"] = u.contains(":") ? u : "https://" + u
    default: return nil
    }
    return req
}

@MainActor extension Screen {
    /// `aim`: what the press a request names would hit, as one line of JSON. It presses, focuses and types nothing.
    func aimAnswer(_ req: [String: Any]) async throws -> [String: Any] {
        func num(_ k: String) -> CGFloat { CGFloat((req[k] as? NSNumber)?.doubleValue ?? 0) }
        let press: Press
        var landed: Part?
        switch req["verb"] as? String ?? "" {
        case "click":
            var p = CGPoint(x: num("x"), y: num("y"))
            if let words = req["words"] as? String { let f = try await find(words, in: nil); p = f.at; landed = f.part }
            press = .click(p)
        case "key": press = .key(req["keys"] as? [String] ?? [])
        case "type": press = .type(req["text"] as? String ?? "")
        case "js": press = .js(req["code"] as? String ?? "")
        case "menu": press = .menu(req["path"] as? [String] ?? [])
        case "app": press = .open(req["app"] as? String ?? "", req["args"] as? [String] ?? [])
        case "browser": press = .page(req["url"] as? String ?? "")
        default: return ["ok": false, "code": 2, "text": "aim takes what click, key, type, js, menu, app or browser would take, as in: screen \(name) aim click Send"]
        }
        let a = await aim(press)
        // A press that needs no confirmation still says what it lands on and where, for a card that shows it to the person (a
        // command of the task's that Claude Code stopped: "Press “Agree and continue” on dashboard.stripe.com?")
        if !a.need, let part = landed, !part.name.isEmpty {
            var o: [String: Any] = ["need": false, "button": part.name, "kind": part.kind]
            if part.r.width > 0 { o["box"] = [part.r.minX, part.r.minY, part.r.width, part.r.height].map { Int($0.rounded()) } }
            if let el = part.el, let page = pagesHolding(el).last { let at = address(page); o["site"] = at.host; o["url"] = at.url }
            return ["ok": true, "text": jsonLine(o)]
        }
        return ["ok": true, "text": a.json]
    }

    /// Before a press: held, with what to say, when it would pay, send or delete something that can't be undone, or open an app
    /// or a folder not on the person's list, and the person has not confirmed it; nil to go on. A grant for it is taken as it
    /// goes, and an app or a folder it allows goes on their list for good.
    func held(_ press: Press, read: [Part]? = nil) async -> [String: Any]? {
        let a = await aim(press, read: read)
        guard a.need else { return nil }
        if takeGrant(a.fingerprint) {
            if !a.allow.isEmpty { allow(a.allow, a.allowed) }
            record(["do": "confirmed", "what": a.allow.isEmpty ? "\(a.button) in \(a.site)" : "\(a.allow) \(a.allowed) allowed"], ["ok": true, "text": "the person confirmed it on a card"])
            return nil
        }
        if !a.allow.isEmpty {
            say("Held for the person's press: \(a.site) is not on their list")
            let what = a.allow == "app" ? "the app \(a.site) is not on the person's list of apps a task's screen may open" : a.allow == "file" ? "the file \(a.site) is not on the person's list of files a task's screen may open" : "\(a.site) is not on the person's list of folders a task's screen may open files in"
            return ["ok": false, "code": 7, "aim": a.dict, "text": "Codopus holds this: \(what), so it waits for their press on a card that allows it, once, for good. Run the same command again through your Bash tool, where Codopus asks them; it goes through once they allow it. Where there is another way that needs nothing outside the list, take that instead."]
        }
        let does = a.why == "an agreement" ? "accepts terms or creates an account in the person's name"
            : rx(a.button, "\\b(delete|remove|close|cancel|deactivate|revoke|erase|empty|discard|don.?t save|replace|overwrite)\\b") ? "deletes or overwrites something that can't be undone"
            : ["an email site", "an email app"].contains(a.why) ? "sends something that can't be undone"
            : a.why == "a messaging app" ? "sends a message that can't be taken back"
            : ["a money site", "a page about money"].contains(a.why) ? "pays or moves money, which can't be undone"
            : "pays, sends or deletes something that can't be undone"
        let what = a.button.isEmpty ? "a script that presses or submits" : "“\(a.button)”"
        let place = a.isApp ? "in \(a.site)" : "on \(a.site.isEmpty ? "this page" : a.site)"
        say("Held a press for the person's confirmation: \(a.button.isEmpty ? "a script" : a.button) \(a.isApp ? "in" : "on") \(a.site.isEmpty ? "a page" : a.site)")
        return ["ok": false, "code": 7, "aim": a.dict, "text": "Codopus holds this press: \(what) \(place) \(does), so it waits for the person's own press on a confirmation card. Run the same command again through your Bash tool, where Codopus asks them; it goes through once they confirm."]
    }

    /// An app, a folder or a file off the person's list that a press would open; nil where all it opens is on it.
    func toAllow(_ press: Press) -> Aim? {
        var a = Aim(); a.need = true; a.how = "open"
        func path(_ p: String, by app: String) -> Aim? {
            guard let g = toAllowPath(p) else { return nil }
            a.allow = g.kind; a.allowed = g.value; a.site = tilde(g.value); a.url = g.value; a.button = "Open \(tilde(g.value))"
            a.why = g.kind == "file" ? "a file not on your list" : "a folder not on your list"; a.file = tilde(fullPath(p)); a.using = app
            return a
        }
        switch press {
        case .open(let app, let args):
            guard let url = appURL(app) else { return nil }
            let bundle = Bundle(url: url)?.bundleIdentifier ?? fullPath(url.path)
            if !builtInApps.contains(bundle), !personAllowed().apps.contains(bundle), !isOwnBuild(url) {
                a.allow = "app"; a.allowed = bundle; a.site = appName(url); a.url = url.path; a.button = "Open \(a.site)"; a.why = "an app not on your list"
                return a
            }
            for arg in args where arg.hasPrefix("/") || arg.hasPrefix("~") || arg.hasPrefix("file:") {
                let p = arg.hasPrefix("file:") ? (URL(string: arg)?.path ?? arg) : arg
                if let one = path(p, by: appName(url)) { return one }
            }
            return nil
        case .page(let u):
            guard u.lowercased().hasPrefix("file:"), let p = URL(string: u)?.path else { return nil }
            return path(p, by: "the browser")
        default: return nil
        }
    }

    /// The decision for a press in a Mac app of the screen (not its browser): nil when the press is not for one. A press on a
    /// window whose document is in a folder off the list waits to allow that folder; one that sends from an email or messaging
    /// app, pays, empties the Trash, deletes for good, throws away unsaved work or replaces a file waits for the person's press.
    func appAim(_ press: Press, read: [Part]?) -> Aim? {
        let bpid = browser.flatMap { $0.isTerminated ? nil : $0.processIdentifier }
        var pid: pid_t = 0, label = "", how = "", hit: AXUIElement?, box: CGRect?
        func focused(_ pid: pid_t) -> AXUIElement? { axElement(AXUIElementCreateApplication(keysOwner(pid)), kAXFocusedUIElementAttribute) }
        func defaultButton(_ el: AXUIElement?, _ pid: pid_t) -> AXUIElement? {
            let win = el.flatMap { axElement($0, kAXWindowAttribute) } ?? axElement(AXUIElementCreateApplication(keysOwner(pid)), kAXFocusedWindowAttribute)
            guard let win else { return nil }
            if let sheet = (axValue(win, kAXChildrenAttribute) as [AXUIElement]?)?.first(where: { axRole($0) == "AXSheet" }), let b = axElement(sheet, kAXDefaultButtonAttribute) { return b }
            return axElement(win, kAXDefaultButtonAttribute)
        }
        /// Enter on what has the keys: a button is pressed; in a messaging app's field it sends; elsewhere it presses the
        /// window's default button (a dialog's Empty Trash, Replace, Delete)
        func enter(_ pid: pid_t, kind: String) {
            let el = focused(pid), role = el.map(axRole) ?? ""
            if let el, pressRoles.contains(role) { hit = el; label = pressLabel(el); return }
            if let el, fieldRoles.contains(role), kind == "a messaging app", role != "AXSearchField", (axValue(el, kAXSubroleAttribute) as String?) != "AXSearchField" { hit = el; label = "Send"; return }
            if role == "AXTextArea" { return }
            if let b = defaultButton(el, pid) { hit = b; label = pressLabel(b) }
        }
        func bundle(_ pid: pid_t) -> String { NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? "" }
        switch press {
        case .js, .open, .page: return nil
        case .click(let p):
            guard case .window(let wpid, _, let g, _, _) = spot(p), wpid != bpid else { return nil }
            pid = helpers.contains(wpid) ? (responsibleFor?(wpid) ?? wpid) : wpid
            guard taskApps().contains(where: { $0.processIdentifier == pid }) else { return nil }
            var el: AXUIElement?
            if AXUIElementCopyElementAtPosition(AXUIElementCreateApplication(wpid), Float(g.x), Float(g.y), &el) == .success, let el { hit = el; label = pressLabel(el) }
            box = CGRect(x: p.x - 14, y: p.y - 14, width: 28, height: 28)
            how = "click"
        case .key(let keys):
            guard let k = try? keysGo(), k != bpid else { return nil }
            pid = k
            for w in keys {
                guard let st = stroke(w) else { continue }
                if let item = menuItem(st, in: pid) { hit = item; label = ownText(item); how = "key"; break }
                if st.key.key == "Enter" { enter(pid, kind: appKind(bundle(pid))); how = "enter"; break }
                if st.key.key == " ", let el = focused(pid), pressRoles.contains(axRole(el)) { hit = el; label = pressLabel(el); how = "enter"; break }
            }
        case .type(let text):
            guard text.contains("\n") || text.contains("\r"), let k = try? keysGo(), k != bpid else { return nil }
            pid = k; enter(pid, kind: appKind(bundle(pid))); how = "enter"
        case .menu(let path):
            guard !path.isEmpty, let k = try? keysGo(), k != bpid else { return nil }
            pid = k; label = path.last ?? ""; how = "menu"
        }
        let app = NSRunningApplication(processIdentifier: pid), kind = appKind(app?.bundleIdentifier ?? "")
        let win = hit.flatMap { axElement($0, kAXWindowAttribute) } ?? axElement(AXUIElementCreateApplication(pid), kAXFocusedWindowAttribute)
        let doc = documentPath(win.flatMap { axValue($0, kAXDocumentAttribute) as String? })
        var a = Aim()
        a.isApp = true; a.site = app?.localizedName ?? "an app"; a.url = doc; a.title = win.map { oneLine(ownText($0), 100) } ?? ""; a.how = how; a.box = box
        if !doc.isEmpty, let g = toAllowPath(doc) {
            a.need = true; a.allow = g.kind; a.allowed = g.value; a.using = a.site; a.file = tilde(doc); a.site = tilde(g.value); a.url = g.value; a.button = "Open \(tilde(g.value))"
            a.why = g.kind == "file" ? "a file not on your list" : "a folder not on your list"; a.how = "open"
            return a
        }
        var inBox = false, up = hit
        for _ in 0..<12 { guard let u = up else { break }; let r = axRole(u); if r == "AXSheet" || (r == "AXWindow" && ["AXDialog", "AXSystemDialog"].contains(axValue(u, kAXSubroleAttribute) as String? ?? "")) { inBox = true; break }; up = axElement(u, kAXParentAttribute) }
        label = oneLine(label, 100)
        guard appCommits(label, kind: kind, inBox: inBox) else { return Aim() }
        a.need = true; a.button = label; a.why = kind
        let ps = read ?? partsNow(within: 2.5).parts
        if let w = win, let i = ps.firstIndex(where: { $0.kind == "window" && $0.el == w }) {
            a.lines = ps[(i + 1)...].prefix { $0.kind != "window" }.prefix(200).map { String($0.words.prefix(160)) }
        }
        a.amounts = amounts(in: a.lines.joined(separator: "\n"))
        // where the part pressed is drawn, for the picture on the card: the smallest part that takes a press there
        let pressable = ["button", "link", "menu item", "tab", "choice", "checkbox", "switch", "list of choices"]
        if let h = hit, let r = ps.first(where: { $0.el == h && $0.r.width > 0 })?.r { a.box = r }
        else if let b = a.box, let r = ps.filter({ pressable.contains($0.kind) && $0.r.contains(CGPoint(x: b.midX, y: b.midY)) && $0.r.width > 0 }).min(by: { $0.r.width * $0.r.height < $1.r.width * $1.r.height })?.r { a.box = r }
        return a
    }

    /// The decision: whether a press lands in a page of the screen's browser on a button that commits something, on a page where
    /// that can't be undone (or deletes an account or the like anywhere), and what the person is shown of it; for a press in a Mac
    /// app, `appAim`; for an app or a folder to open, whether it is on the person's list.
    func aim(_ press: Press, read: [Part]? = nil) async -> Aim {
        let none = Aim()
        if let a = toAllow(press) { return a }
        if let a = appAim(press, read: read) { return a }
        guard let b = browser, !b.isTerminated else { return none }
        let pid = b.processIdentifier, app = AXUIElementCreateApplication(pid)
        var seen = read
        func all() -> [Part] { if seen == nil { seen = partsNow(within: 2.5).parts }; return seen! }
        /// The parts of the window a page is in, after that window's own line, and the window's name.
        func inWindow(_ page: AXUIElement) -> (title: String, parts: [Part]) {
            let ps = all(), win = axElement(page, "AXWindow")
            guard let win, let i = ps.firstIndex(where: { $0.kind == "window" && $0.el == win }) else {
                return (win.map { oneLine(ownText($0), 100) } ?? "", ps.filter { $0.kind != "window" })
            }
            let after = ps[(i + 1)...]
            return (ps[i].name, Array(after.prefix { $0.kind != "window" }))
        }
        var pages: [AXUIElement] = [], label = "", isScript = false, how = ""
        // where the part pressed is drawn: the smallest part that takes a press there, else the press's own spot
        var box: CGRect?
        func boxOf(_ el: AXUIElement?) -> CGRect? { el.flatMap { e in all().first { $0.el == e && $0.r.width > 0 && $0.r.height > 0 }?.r } }
        switch press {
        case .click(let p):
            guard case .window(let wpid, _, let g, _, _) = spot(p), wpid == pid else { return none }
            var hit: AXUIElement?
            // the browser finds what is at a point after it is asked, giving the page itself till then, and a page new to it
            // names its parts a moment later still
            for n in 0..<5 {
                if n > 0 { nameParts(pid); try? await Task.sleep(nanoseconds: 150_000_000) }
                hit = nil
                guard AXUIElementCopyElementAtPosition(app, Float(g.x), Float(g.y), &hit) == .success, let el = hit, axRole(el) == "AXWebArea" else { break }
            }
            if let el = hit { pages = pagesHolding(el); label = pressLabel(el) }
            // and the part a screen reader reads there, should the browser's answer name no button that commits
            if !isCommit(label), let part = all().filter({ ["button", "link", "menu item", "tab", "choice", "checkbox", "switch", "list of choices"].contains($0.kind) && $0.r.contains(p) }).min(by: { $0.r.width * $0.r.height < $1.r.width * $1.r.height }),
               isCommit(part.name), let pe = part.el, !pagesHolding(pe).isEmpty {
                pages = pagesHolding(pe); label = part.name
            }
            let pressable = ["button", "link", "menu item", "tab", "choice", "checkbox", "switch", "list of choices"]
            box = all().filter { pressable.contains($0.kind) && $0.r.contains(p) && $0.r.width > 0 }.min(by: { $0.r.width * $0.r.height < $1.r.width * $1.r.height })?.r
                ?? CGRect(x: p.x - 14, y: p.y - 14, width: 28, height: 28)
            how = "click"
        case .key, .type:
            var isEnter = false
            if case .key(let keys) = press {
                let ks = keys.map { $0.lowercased() }
                isEnter = ks.contains { $0.contains("enter") || $0.contains("return") }
                guard isEnter || ks.contains("space") else { return none }
            } else if case .type(let text) = press {
                guard text.contains("\n") || text.contains("\r") else { return none }
                isEnter = true
            }
            guard (try? keysGo()) == pid else { return none }
            var el = axElement(app, kAXFocusedUIElementAttribute)
            if el.map({ !(pressRoles + fieldRoles).contains(axRole($0)) }) ?? true, let f = all().first(where: { $0.hasCursor && $0.kind != "window" }) { el = f.el }
            guard let el else { return none }
            pages = pagesHolding(el)
            guard let page = pages.last else { return none }
            let role = axRole(el)
            if pressRoles.contains(role) { label = pressLabel(el); box = boxOf(el) }
            else if isEnter, fieldRoles.contains(role) {
                // Enter in a field sends its form: as the form's button that commits would
                guard let button = inWindow(page).parts.first(where: { $0.kind == "button" && isCommit($0.name) }) else { return none }
                label = button.name; box = button.r.width > 0 ? button.r : boxOf(el)
            } else { return none }
            how = "enter"
        case .js(let code):
            guard rx(code, scriptActs) else { return none }
            let wins: [AXUIElement] = axValue(app, kAXWindowsAttribute) ?? []
            guard let win = axElement(app, kAXMainWindowAttribute) ?? wins.first else { return none }
            var queue = [win], n = 0
            while !queue.isEmpty, n < 3000, pages.isEmpty {
                let el = queue.removeFirst(); n += 1
                if axRole(el) == "AXWebArea" { pages = [el] } else { queue += (axValue(el, kAXChildrenAttribute) as [AXUIElement]?) ?? [] }
            }
            let words = quoted(code)
            if let l = words.first(where: { isCommit($0) }) { label = oneLine(l, 100) }
            else if words.contains(where: { !isSelector($0) }), !rx(code, "submit") { return none }
            isScript = true; how = "script"
        case .menu, .open, .page: return none
        }
        guard let page = pages.last else { return none }
        label = oneLine(label, 100)
        guard isScript ? (label.isEmpty || isCommit(label)) : isCommit(label) else { return none }
        var a = Aim()
        if box == nil, !label.isEmpty { box = all().first { $0.kind == "button" && $0.name == label && $0.r.width > 0 }?.r }
        a.box = box
        let at = address(page)
        a.url = at.url; a.site = at.host; a.button = label; a.how = how
        var why = ""
        for p in pages.reversed() { let x = address(p); why = siteKind(host: x.host, path: x.path); if !why.isEmpty { break } }
        let (title, ps) = inWindow(page)
        a.title = title
        a.lines = ps.prefix(200).map { String($0.words.prefix(160)) }
        let text = a.lines.joined(separator: "\n")
        a.amounts = amounts(in: text)
        if why.isEmpty, !a.amounts.isEmpty, rx(text, moneyWords) { why = "a page about money" }
        let isSignIn = (ps.contains { $0.kind == "password field" } || rx(text, signInWords)) && a.amounts.isEmpty
        let strong = isStrong(label)
        let agrees = isAgree(label)
        guard (!why.isEmpty && !isSignIn) || strong || agrees else { return none }
        a.why = agrees ? "an agreement" : why.isEmpty ? "a deletion that can't be undone" : why
        a.need = true
        return a
    }

    /// Takes the person's grant for this press, when there is one: written by Codopus's hooks on their press on the card, under
    /// ten minutes old, naming this screen and this very press, sealed with the key in this Mac's keychain, and removed as it is
    /// taken, so it lets one press through. The same check as bin/admin's; nothing in the environment points it elsewhere.
    func takeGrant(_ fingerprint: String) -> Bool {
        // (a screen's own copy of the program has the runners beside it as the program itself does: `asItsOwn`)
        let exe = URL(fileURLWithPath: Bundle.main.executablePath ?? CommandLine.arguments[0]).resolvingSymlinksInPath()
        let keyring = exe.deletingLastPathComponent().appendingPathComponent("../bin/keyring").standardizedFileURL
        guard let pw = getpwuid(getuid()), let home = pw.pointee.pw_dir else { return false }
        let grants = memoryFolder(String(cString: home)) + "/admin-grants"
        let check = """
        my $k = <STDIN>; $k = "" unless defined $k; chomp $k;
        my ($grants, $host, $command) = @ARGV;
        my $read = sub { my $text = do { local $/; open(my $f, "<", $_[0]) or return {}; <$f> }; my $j = eval { decode_json($text) }; ref $j eq "HASH" ? $j : {} };
        my $bytes = sub { my $v = shift; return "" if !defined $v || ref $v; $v = "$v"; utf8::encode($v); $v };
        my $ok = 0;
        if (length $k && opendir(my $d, $grants)) {
          for my $name (sort grep { /\\.json$/ } readdir $d) {
            my $g = $read->("$grants/$name");
            my ($id, $at) = ($bytes->($g->{id}), $bytes->($g->{at}));
            next unless $at =~ /^\\d+$/ && abs(time() * 1000 - $at) <= 600_000;
            next unless $bytes->($g->{host}) eq $host && $bytes->($g->{command}) eq $command;
            next unless $bytes->($g->{seal}) eq hmac_sha256_hex("confirm-grant\\n$id\\n$at\\n$host\\n$command", $k);
            next unless rename("$grants/$name", "$grants/$name.$$");
            unlink "$grants/$name.$$";
            $ok = 1;
            last;
          }
        }
        print($ok ? "granted" : "refused");
        """
        let key = Process(), perl = Process(), between = Pipe(), out = Pipe()
        key.executableURL = keyring; key.arguments = ["get", "claudopus-admin-gate", "seal"]
        key.standardInput = FileHandle.nullDevice; key.standardOutput = between; key.standardError = FileHandle.nullDevice
        perl.executableURL = URL(fileURLWithPath: "/usr/bin/perl")
        perl.arguments = ["-MJSON::PP", "-MDigest::SHA=hmac_sha256_hex", "-e", check, grants, "screen:" + name, fingerprint]
        perl.standardInput = between; perl.standardOutput = out; perl.standardError = FileHandle.nullDevice
        // (a program that never started is not stopped: that raises, and what is raised here leaves the screen answering nothing)
        do { try key.run(); try perl.run() } catch { if key.isRunning { key.terminate() }; return false }
        try? between.fileHandleForWriting.close(); try? between.fileHandleForReading.close()
        let said = out.fileHandleForReading.readDataToEndOfFile()
        key.waitUntilExit(); perl.waitUntilExit()
        return perl.terminationStatus == 0 && String(data: said, encoding: .utf8) == "granted"
    }
}

/// True the first time it is asked, from whichever thread.
final class Once: @unchecked Sendable {
    private var isDone = false; private let lock = NSLock()
    func first() -> Bool { lock.lock(); defer { lock.unlock() }; if isDone { return false }; isDone = true; return true }
}

// MARK: - The browser's profile

func fourCC(_ s: String) -> FourCharCode { s.utf8.reduce(0) { ($0 << 8) | FourCharCode($1) } }

/// The process that has a browser profile open, from the lock the browser leaves in it.
/// A screen's copy of the kept profile, as its browser ends: what was signed in to there is not lost (8 Dec: the person gave
/// three fingerprints and an authenticator's code into a copy, which went with it). With no browser holding the kept profile
/// the copy, the newer of the two, takes its place, and the one it replaces stays beside it until the next such change; while
/// one holds it the copy stays where it is, and the next browser that finds the kept profile free takes it up (`takeUpCopy`).
/// A folder of a browser's that is no longer wanted, a gigabyte and thousands of files: out of the way under another name at
/// once, and removed behind the screen's work, never while a task waits for its browser (8 Dec: 0.8 s of a browser's start).
func discard(_ path: String) {
    let fm = FileManager.default
    guard fm.fileExists(atPath: path) else { return }
    let gone = "\(path).\(getpid()).\(Int(Date().timeIntervalSince1970 * 1000)).gone"
    guard (try? fm.moveItem(atPath: path, toPath: gone)) != nil else { try? fm.removeItem(atPath: path); return }
    DispatchQueue.global(qos: .utility).async { try? FileManager.default.removeItem(atPath: gone) }
}
func keepCopy(_ copy: String, isStaying: Bool = false) {
    let fm = FileManager.default, kept = "\(screensDir)/chrome"
    guard fm.fileExists(atPath: copy + "/Local State") else { if isStaying { discard(copy) } else { try? fm.removeItem(atPath: copy) }; return }
    guard !isAlive(profileHolder(kept)) else { return }
    if isStaying { discard(kept + ".before") } else { try? fm.removeItem(atPath: kept + ".before") }
    if fm.fileExists(atPath: kept) { guard (try? fm.moveItem(atPath: kept, toPath: kept + ".before")) != nil else { return } }
    if (try? fm.moveItem(atPath: copy, toPath: kept)) == nil { try? fm.moveItem(atPath: kept + ".before", toPath: kept); return }
    for f in ["SingletonLock", "SingletonCookie", "SingletonSocket"] { try? fm.removeItem(atPath: "\(kept)/\(f)") }
}
/// The copies left by screens that ended while another held the kept profile: the newest takes its place, the others go.
func takeUpCopy() {
    let fm = FileManager.default
    var left: [(path: String, at: Date)] = []
    for f in (try? fm.contentsOfDirectory(atPath: screensDir)) ?? [] where f.hasSuffix(".browser") {
        let name = String(f.dropLast(8)), path = "\(screensDir)/\(f)"
        if let st = readState(name), let pid = st["pid"] as? Int, isAlive(Int32(pid)) { continue }
        if isAlive(profileHolder(path)) { continue }
        let at = ((try? fm.attributesOfItem(atPath: path + "/Local State"))?[.modificationDate] as? Date) ?? .distantPast
        left.append((path, at))
    }
    left.sort { $0.at > $1.at }
    if let newest = left.first { keepCopy(newest.path, isStaying: true) }
    for l in left.dropFirst() { discard(l.path) }
    // (and what a screen that ended meanwhile left half removed)
    let stale = ((try? fm.contentsOfDirectory(atPath: screensDir)) ?? []).filter { $0.hasSuffix(".gone") && !$0.contains(".\(getpid()).") }.map { "\(screensDir)/\($0)" }
    if !stale.isEmpty { DispatchQueue.global(qos: .utility).async { for p in stale { try? FileManager.default.removeItem(atPath: p) } } }
}
func profileHolder(_ dir: String) -> Int32 {
    let lock = (try? FileManager.default.destinationOfSymbolicLink(atPath: "\(dir)/SingletonLock")) ?? ""
    return Int32(lock.split(separator: "-").last ?? "") ?? 0
}

/// Lets the screen's browser run the JavaScript its own scripting sends (`js`), a setting of its profile, and marks its last
/// end as a clean one.
func allowScripts(_ profile: String, dir: String = "Default") {
    let path = profile + "/\(dir)/Preferences"
    var o = (FileManager.default.contents(atPath: path).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    var b = o["browser"] as? [String: Any] ?? [:]
    var p = o["profile"] as? [String: Any] ?? [:]
    if b["allow_javascript_apple_events"] as? Bool == true, p["exit_type"] as? String == "Normal" { return }
    b["allow_javascript_apple_events"] = true; o["browser"] = b
    // and it asks nobody to restore pages after a browser that was closed with its screen, or copied while open
    p["exit_type"] = "Normal"; p["exited_cleanly"] = true; o["profile"] = p
    if let out = try? JSONSerialization.data(withJSONObject: o) { FileManager.default.createFile(atPath: path, contents: out, attributes: [.posixPermissions: 0o600]) }
}

/// Chrome's own Memory Saver, on unless someone turned it off there: a tab the task left behind gives its memory back after a
/// while, and is loaded again when it comes in front (10 Dec: a screen's browser held about 1.4 GB with two pages open, and
/// the Mac runs three such screens at once). It is Chrome's, kept in its Local State, so a change made in its settings stays.
func freesMemory(_ profile: String) {
    // (only into a Local State the browser made: one made here for a new profile, holding nothing else, opened Chrome on its
    // profile picker instead of the page; a new profile has it from its second start)
    let path = profile + "/Local State"
    guard let data = FileManager.default.contents(atPath: path), var o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any], o["profile"] != nil else { return }
    var t = o["performance_tuning"] as? [String: Any] ?? [:]
    var m = t["high_efficiency_mode"] as? [String: Any] ?? [:]
    guard m["state"] == nil else { return }
    m["state"] = 2; t["high_efficiency_mode"] = m; o["performance_tuning"] = t
    if let out = try? JSONSerialization.data(withJSONObject: o) { FileManager.default.createFile(atPath: path, contents: out, attributes: [.posixPermissions: 0o600]) }
}

// MARK: - A program of its own for each screen
//
// The Mac lets all the programs started from one file hold a single recording of the screen between them. Two screens at once
// took each other's pictures away: the second one's never came, a picture of either could wait for ever, and each kept a
// third of a processor busy asking again (measured 8 Dec, the day pictures were first read the Mac's older way: three
// screens, nothing open, 98% of a processor; each from a copy of the file, 0.4%). So a screen is served by a copy of this
// program at a place of its own, which the disk makes without copying a byte.
/// Where the copies are, each in a folder of its own, screens/own/<sum>/screen/screen-<sum>, with the mod's runners beside it as
/// they are beside the program itself (own/<sum>/bin, a link to them): what the program looks for beside itself, it finds from
/// its copy too, and nothing in the environment says where.
func real(_ path: String) -> String { URL(fileURLWithPath: path).resolvingSymlinksInPath().path }
let ownDir = real(screensDir) + "/own"
/// This program's own file when it is such a copy.
let ownProgram: String? = { let p = real(Bundle.main.executablePath ?? CommandLine.arguments[0]); return p.hasPrefix(ownDir + "/") ? p : nil }()
/// Removes a copy with its folder.
func removeOwn(_ program: String) {
    let dir = URL(fileURLWithPath: program).deletingLastPathComponent().deletingLastPathComponent().path
    guard dir.hasPrefix(ownDir + "/"), dir.count > ownDir.count + 1 else { return }
    try? FileManager.default.removeItem(atPath: dir)
}
/// The file of every program running on the Mac now.
func runningPrograms() -> Set<String> {
    var pids = [pid_t](repeating: 0, count: 16384)
    let n = Int(proc_listallpids(&pids, Int32(pids.count * MemoryLayout<pid_t>.size)))
    var out = Set<String>(), buf = [CChar](repeating: 0, count: 4096)
    for p in pids.prefix(max(0, n)) where p > 0 { if proc_pidpath(p, &buf, UInt32(buf.count)) > 0 { out.insert(String(cString: buf)) } }
    return out
}
func asItsOwn(_ name: String) {
    guard ownProgram == nil, let exe = Bundle.main.executablePath.map(real) else { return }
    if let st = readState(name), let pid = st["pid"] as? Int, isAlive(Int32(pid)) { return }
    let fm = FileManager.default
    try? fm.createDirectory(atPath: ownDir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    // (a copy of its own for each start, not for each name: 10 Dec, a task's screen started again under its name was served
    // from the same place as the one before, and that one's end removed the file the new one ran from)
    var h: UInt32 = 2166136261
    for b in (name + "\n" + screensDir + "\n" + String(getpid())).utf8 { h = (h ^ UInt32(b)) &* 16777619 }
    let sum = String(h, radix: 36), dir = "\(ownDir)/\(sum)", copy = "\(dir)/screen/screen-\(sum)"
    // (the copies of screens that ended with the Mac and not by themselves go: none that a program still runs from, and none
    // made in the last minutes, whose screen may be starting)
    let others = ((try? fm.contentsOfDirectory(atPath: ownDir)) ?? []).filter { $0 != sum }
    if !others.isEmpty {
        let running = runningPrograms()
        for d in others where !running.contains(where: { $0.hasPrefix("\(ownDir)/\(d)/") }) {
            var st = stat()
            if lstat("\(ownDir)/\(d)", &st) == 0, time(nil) - st.st_ctimespec.tv_sec > 300 { try? fm.removeItem(atPath: "\(ownDir)/\(d)") }
        }
    }
    try? fm.removeItem(atPath: dir)
    let beside = URL(fileURLWithPath: exe).deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("bin").path
    guard (try? fm.createDirectory(atPath: "\(dir)/screen", withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])) != nil,
          clonefile(exe, copy, 0) == 0 || (try? fm.copyItem(atPath: exe, toPath: copy)) != nil,
          (try? fm.createSymbolicLink(atPath: "\(dir)/bin", withDestinationPath: beside)) != nil else { try? fm.removeItem(atPath: dir); return }
    chmod(copy, 0o700)
    var argv: [UnsafeMutablePointer<CChar>?] = ([copy] + CommandLine.arguments.dropFirst()).map { strdup($0) } + [nil]
    execv(copy, &argv)
    // (it could not be run: this program serves the screen itself)
    try? fm.removeItem(atPath: dir)
}


/// A picture read from a file; nil when there is none there.
func loadPicture(_ path: String) -> CGImage? {
    guard !path.isEmpty, let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}
/// The picture with another laid faintly over a part of it.
func overlaid(_ img: CGImage, _ ref: CGImage, _ box: CGRect, alpha: CGFloat, scale: CGFloat = 1) -> CGImage? {
    let W = img.width, H = img.height
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
    ctx.setAlpha(max(0.05, min(alpha, 1)))
    ctx.draw(ref, in: CGRect(x: box.minX * scale, y: CGFloat(H) - box.maxY * scale, width: box.width * scale, height: box.height * scale))
    return ctx.makeImage()
}
/// Two pictures side by side, the second at the first's height.
func besides(_ img: CGImage, _ ref: CGImage) -> CGImage? {
    let H = img.height, rw = Int((CGFloat(ref.width) * CGFloat(H) / CGFloat(max(ref.height, 1))).rounded()), gap = 12, W = img.width + gap + rw
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    ctx.interpolationQuality = .high
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: img.width, height: H))
    ctx.draw(ref, in: CGRect(x: img.width + gap, y: 0, width: rw, height: H))
    return ctx.makeImage()
}

// MARK: - Plans, strokes, skills, colours, checkpoints and recording

/// The words of a line of a plan, as a shell splits them: spaces part them, quotes keep spaces in one.
func planWords(_ s: String) -> [String] {
    var out: [String] = [], cur = "", quote: Character? = nil, has = false
    for c in s {
        if let q = quote { if c == q { quote = nil } else { cur.append(c) }; continue }
        if c == "\"" || c == "'" { quote = c; has = true; continue }
        if c == " " || c == "\t" { if has || !cur.isEmpty { out.append(cur); cur = ""; has = false }; continue }
        cur.append(c)
    }
    if has || !cur.isEmpty { out.append(cur) }
    return out
}

/// What a site or an app is known to need, kept as a file of its own and shared by every task: plain notes, and steps of its
/// own (`def NAME ARGS ... end`) that a plan runs by their name. The person's copy (screens/skills, which tasks add to) wins
/// over the one Codopus ships (screen/skills).
struct Skill {
    var name: String, path: String
    var notes: [String] = []
    var defs: [String: (args: [String], about: String, body: [String])] = [:]
    var order: [String] = []
    init(name: String, path: String, text: String) {
        self.name = name; self.path = path
        var open: String?
        for raw in text.components(separatedBy: "\n") {
            let t = raw.trimmingCharacters(in: .whitespaces)
            if open == nil, t.hasPrefix("def ") {
                let w = planWords(t)
                guard w.count >= 2 else { continue }
                open = w[1]; defs[w[1]] = (Array(w.dropFirst(2)), "", []); order.append(w[1])
                continue
            }
            if let n = open, var d = defs[n] {
                if t == "end" { open = nil; continue }
                if t.hasPrefix("#") { if d.body.isEmpty, d.about.isEmpty { d.about = t.dropFirst().trimmingCharacters(in: .whitespaces) } }
                else if !t.isEmpty { d.body.append(t) }
                defs[n] = d
                continue
            }
            notes.append(raw)
        }
        while notes.last?.trimmingCharacters(in: .whitespaces).isEmpty == true { notes.removeLast() }
    }
    var said: String {
        var s = notes.joined(separator: "\n")
        if !order.isEmpty {
            s += "\n\nIts own steps, for a plan (`screen NAME do`), each a line of its own:\n" + order.map { n in
                let d = defs[n]!
                return "  \(([n] + d.args).joined(separator: " "))" + (d.about.isEmpty ? "" : "   \(d.about)")
            }.joined(separator: "\n")
        }
        return s
    }
}
let ownSkills = "\(screensDir)/skills"
let shippedSkills = env["CODOPUS_SCREEN_SKILLS"] ?? URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath().deletingLastPathComponent().appendingPathComponent("skills").path
func skillKey(_ s: String) -> String {
    var k = s.lowercased().trimmingCharacters(in: .whitespaces)
    if k.hasPrefix("www.") { k = String(k.dropFirst(4)) }
    return k.replacingOccurrences(of: "/", with: "-")
}
/// (the film's pictures are written one at a time, away from the screen's own work)
let filmQueue = DispatchQueue(label: "film", qos: .utility)
/// The skill kept under that name (a site's host, as jspaint.app, or an app's name), the person's copy first.
func skillNamed(_ name: String) -> Skill? {
    let key = skillKey(name)
    guard !key.isEmpty else { return nil }
    for dir in [ownSkills, shippedSkills] {
        let files = (try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? []
        if let f = files.first(where: { $0.lowercased() == key + ".skill" }), let t = try? String(contentsOfFile: "\(dir)/\(f)", encoding: .utf8) {
            return Skill(name: String(f.dropLast(6)), path: "\(dir)/\(f)", text: t)
        }
    }
    return nil
}
func allSkills() -> [(name: String, own: Bool)] {
    var seen = Set<String>(), out: [(String, Bool)] = []
    for (dir, own) in [(ownSkills, true), (shippedSkills, false)] {
        for f in ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? []).sorted() where f.hasSuffix(".skill") {
            let n = String(f.dropLast(6))
            if seen.insert(n.lowercased()).inserted { out.append((n, own)) }
        }
    }
    return out
}

/// A step of a plan that waits for the person's press on a card: it is run again on its own, where Codopus asks them.
struct PlanHeld: Error, CustomStringConvertible { let res: [String: Any]; var description: String { res["text"] as? String ?? "it waits for the person's press" } }
/// A step that could not go, with why.
struct PlanStop: Error, CustomStringConvertible { let why: String; var description: String { why } }

/// The person's keys, while the screen keeps what they do as steps (`record`): each key that went to an app of the screen, and
/// whether a password field had the typing cursor, so nothing typed there is kept.
struct KeptKey { let at: Date; let code: CGKeyCode; let flags: CGEventFlags; let text: String; let isSecret: Bool }

extension Screen {
    /// Where the points of a step count from, given as a plan's `in` takes it (css SELECTOR, e12, words, X,Y).
    func originOf(_ spec: String) async throws -> CGPoint {
        var o = CGPoint.zero, s: Skill? = nil
        _ = try await planStep(["in"] + planWords(spec), origin: &o, skill: &s, depth: 0)
        return o
    }
    // MARK: where a plan's points are

    /// A part of the page by CSS, as the page lays it out, on the screen: the Nth of those that show (1 the first), with an
    /// optional `::text(WORDS)` at the end keeping those whose words hold WORDS.
    func cssBox(_ selector: String, nth: Int = 1) async throws -> CGRect {
        var sel = selector, words = ""
        if let r = sel.range(of: "::text("), sel.hasSuffix(")") { words = String(sel[r.upperBound..<sel.index(before: sel.endIndex)]); sel = String(sel[..<r.lowerBound]) }
        let code = "(()=>{let v;try{v=[...document.querySelectorAll(\(jsQuote(sel)))]}catch(e){return 'bad'}const w=\(jsQuote(words.lowercased()));v=v.filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&(!w||(e.innerText||e.value||e.title||'').toLowerCase().includes(w))});const e=v[\(max(nth, 1) - 1)];if(!e)return 'none '+v.length;e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].join(',')})()"
        guard let got = inPage(js: code) else { throw PlanStop(why: "the page took no script, so `css \(selector)` finds nothing: a browser's own page, or none is open") }
        if got == "bad" { throw PlanStop(why: "`\(selector)` is no CSS selector") }
        if got.hasPrefix("none") { let n = Int(got.dropFirst(5)) ?? 0; throw PlanStop(why: n == 0 ? "nothing in the page shows for `css \(selector)`" : "only \(n) parts show for `css \(selector)`, not \(nth)") }
        let n = got.split(separator: ",").compactMap { Double($0) }
        if pageArea == nil { _ = partsNow(within: 1.5) }
        guard n.count == 4, let a = pageArea else { throw PlanStop(why: "where the page is on the screen is not known yet: `look` once, then again") }
        return CGRect(x: a.r.minX + CGFloat(n[0]) * a.scale, y: a.r.minY + CGFloat(n[1]) * a.scale, width: CGFloat(n[2]) * a.scale, height: CGFloat(n[3]) * a.scale)
    }
    func jsQuote(_ s: String) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: [s]), let t = String(data: d, encoding: .utf8) else { return "''" }
        return String(t.dropFirst().dropLast())
    }
    /// One point given in a plan's words, from `i` on: `X,Y`, `X Y`, a short name (e12), `css SELECTOR [#N]`, or the words of a
    /// part (up to a word that begins with --). Numbers count from the plan's origin (`in`); the rest are where they are drawn.
    func planPoint(_ w: [String], _ i: inout Int, origin: CGPoint, rect: inout CGRect?) async throws -> CGPoint {
        guard i < w.count else { throw PlanStop(why: "a point is missing") }
        let a = w[i]
        let xy = a.split(separator: ",")
        if xy.count == 2, let x = Double(xy[0]), let y = Double(xy[1]) { i += 1; return CGPoint(x: origin.x + x, y: origin.y + y) }
        if let x = Double(a), i + 1 < w.count, let y = Double(w[i + 1]) { i += 2; return CGPoint(x: origin.x + x, y: origin.y + y) }
        if a == "css" {
            guard i + 1 < w.count else { throw PlanStop(why: "css takes a selector") }
            var nth = 1, hasNth = false
            if i + 2 < w.count, w[i + 2].hasPrefix("#"), let n = Int(w[i + 2].dropFirst()) { nth = n; hasNth = true }
            let r = try await cssBox(w[i + 1], nth: nth)
            i += hasNth ? 3 : 2
            rect = r
            return CGPoint(x: r.midX, y: r.midY)
        }
        var words: [String] = []
        while i < w.count, !w[i].hasPrefix("--"), w[i] != "to" { words.append(w[i]); i += 1 }
        let f = try await find(words.joined(separator: " "), in: planParts())
        rect = f.part?.r
        return f.at
    }
    /// Several points, as `X,Y X,Y ...` or `X Y X Y ...`, from `i` on to the end or the first word that begins with --.
    func planPoints(_ w: [String], from i: Int, origin: CGPoint) throws -> [CGPoint] {
        let ws = Array(w[i...].prefix { !$0.hasPrefix("--") })
        if ws.allSatisfy({ $0.split(separator: ",").count == 2 && $0.split(separator: ",").allSatisfy { Double($0) != nil } }) {
            return ws.map { let p = $0.split(separator: ",").map { Double($0)! }; return CGPoint(x: origin.x + p[0], y: origin.y + p[1]) }
        }
        let n = ws.compactMap { Double($0) }
        guard n.count == ws.count, n.count % 2 == 0 else { throw PlanStop(why: "points are X,Y each, or X Y pairs") }
        return stride(from: 0, to: n.count, by: 2).map { CGPoint(x: origin.x + n[$0], y: origin.y + n[$0 + 1]) }
    }
    /// The parts as a screen reader reads them, read once and kept until a step changes what is on the screen.
    func planParts() async -> [Part] {
        if let p = planRead { return p }
        let p = await parts(within: 2.5).parts
        planRead = p
        return p
    }

    // MARK: hands at a plan's pace

    /// A press pressed out of a plan: what would need the person's press waits for it (exit 7); in its browser a press whose part
    /// names nothing that sends, pays, deletes or agrees is let through with no reading of the whole page, as aim would find
    /// nothing to hold there.
    func planClick(_ p: CGPoint, right: Bool, count: Int) async throws {
        var needsAim = true
        if !right, let b = browser, !b.isTerminated, case .window(let wpid, _, let g, _, _) = spot(p), wpid == b.processIdentifier {
            var hit: AXUIElement?, commits = false
            if AXUIElementCopyElementAtPosition(AXUIElementCreateApplication(wpid), Float(g.x), Float(g.y), &hit) == .success {
                var el = hit
                for _ in 0..<10 {
                    guard let e = el else { break }
                    if isCommit(pressLabel(e)) || isStrong(pressLabel(e)) { commits = true; break }
                    if axRole(e) == "AXWebArea" { break }
                    el = axElement(e, kAXParentAttribute)
                }
            }
            needsAim = commits
        }
        if needsAim, let refused = await held(.click(p), read: nil) { throw PlanHeld(res: refused) }
        _ = try await click(p, right: right, count: count)
    }
    /// A held press dragged along points: down at the first, through each in small steps, up at the last. `smooth` draws a curve
    /// through the points instead of straight lines between them.
    func strokeAlong(_ given: [CGPoint], smooth: Bool) async throws {
        guard given.count >= 2 else { throw PlanStop(why: "a stroke takes two points or more") }
        var pts = given
        if smooth, given.count >= 3 {
            // a curve through every point (Catmull-Rom), eight steps between two
            pts = []
            for k in 0..<(given.count - 1) {
                let p0 = given[max(k - 1, 0)], p1 = given[k], p2 = given[k + 1], p3 = given[min(k + 2, given.count - 1)]
                for s in 0..<8 {
                    let t = CGFloat(s) / 8, t2 = t * t, t3 = t2 * t
                    func c(_ a: CGFloat, _ b: CGFloat, _ c: CGFloat, _ d: CGFloat) -> CGFloat { 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3) }
                    pts.append(CGPoint(x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y)))
                }
            }
            pts.append(given.last!)
        }
        let wasQuick = isQuick
        isQuick = true
        defer { isQuick = wasQuick }
        try await pointer("mouseMoved", at: pts[0], buttons: 0)
        try? await Task.sleep(nanoseconds: 15_000_000)
        try await pointer("mousePressed", at: pts[0], buttons: 1)
        try? await Task.sleep(nanoseconds: 40_000_000)
        var last = pts[0]
        for q in pts.dropFirst() {
            let n = max(1, Int((hypot(q.x - last.x, q.y - last.y) / 6).rounded(.up)))
            for s in 1...n {
                let f = CGFloat(s) / CGFloat(n)
                try await pointer("mouseMoved", at: CGPoint(x: last.x + (q.x - last.x) * f, y: last.y + (q.y - last.y) * f), buttons: 1)
                try? await Task.sleep(nanoseconds: 4_000_000)
            }
            last = q
        }
        try? await Task.sleep(nanoseconds: 25_000_000)
        try await pointer("mouseReleased", at: last, buttons: 0)
        try? await Task.sleep(nanoseconds: 15_000_000)
        glass?.show(last)
    }
    /// The screen's picture once a step has drawn: taken again a moment later, twice, while nothing seems changed, as a page
    /// draws a frame or two after the press. With the part that changed, nil when nothing did.
    func drawnSince(_ before: CGImage?, whole: Bool = false) async -> (img: CGImage?, box: CGRect?) {
        var img: CGImage?
        // (within the part the plan draws in, when it named one: a tool's button lit up is no drawing; a press is looked for
        // anywhere on the screen)
        let kx = CGFloat(before?.width ?? 1) / max(1, size.width)
        let area = whole ? nil : planArea.map { CGRect(x: $0.minX * kx, y: $0.minY * kx, width: $0.width * kx, height: $0.height * kx).integral }
        func part(_ i: CGImage) -> CGImage? { area.flatMap { i.cropping(to: $0) } ?? i }
        for wait in [40, 160, 450] as [UInt64] {
            try? await Task.sleep(nanoseconds: wait * 1_000_000)
            img = quickPicture()
            guard let before, let img, let a = part(before), let b = part(img) else { return (img, nil) }
            if let d = pictureChange(a, b, threshold: 6), d.count > 0 { return (img, d.box.offsetBy(dx: area?.minX ?? 0, dy: area?.minY ?? 0)) }
        }
        return (img, nil)
    }

    // MARK: colours

    /// The colour at points of the screen, from its picture.
    func coloursAt(_ pts: [CGPoint]) async throws -> [(r: Int, g: Int, b: Int)] {
        var got = quickPicture()
        if got == nil { got = try? await picture() }
        guard let img = got else { throw PlanStop(why: "the Mac gave no picture of the screen") }
        guard let px = pixels(img) else { throw PlanStop(why: "the picture could not be read") }
        let kx = CGFloat(img.width) / max(1, size.width), ky = CGFloat(img.height) / max(1, size.height)
        return try pts.map { p in
            let x = Int(p.x * kx), y = Int(p.y * ky)
            guard x >= 0, y >= 0, x < img.width, y < img.height else { throw PlanStop(why: "\(Int(p.x)),\(Int(p.y)) is off the screen") }
            let i = (y * img.width + x) * 4
            return (Int(px[i]), Int(px[i + 1]), Int(px[i + 2]))
        }
    }
    func hex(_ c: (r: Int, g: Int, b: Int)) -> String { String(format: "#%02x%02x%02x", c.r, c.g, c.b) }
    func colourWords(_ s: String) -> (r: Int, g: Int, b: Int)? {
        var t = s.lowercased()
        if t.hasPrefix("#") { t = String(t.dropFirst()) }
        if t.count == 6, let v = Int(t, radix: 16) { return ((v >> 16) & 255, (v >> 8) & 255, v & 255) }
        let n = s.split(separator: ",").compactMap { Int($0) }
        return n.count == 3 ? (n[0], n[1], n[2]) : nil
    }

    // MARK: skills

    /// The skill of what the task works in now: the page's site, or the Mac app it last pressed in.
    func skillHere() -> Skill? {
        if case .app(let pid) = focus, pid != browser?.processIdentifier, let a = NSRunningApplication(processIdentifier: pid) { return skillNamed(a.localizedName ?? "") }
        guard let url = (lastEye ?? eye()).flatMap({ URL(string: $0.url) }), let host = url.host else { return nil }
        return skillNamed(host)
    }
    /// A line for an answer that opened a site or an app with a skill kept for it, once a screen.
    func skillNote(_ for: String) -> String {
        guard let s = skillNamed(`for`), skillsTold.insert(s.name.lowercased()).inserted else { return "" }
        return "\na skill is kept for \(s.name), what tasks learned there and steps of its own a plan runs by name (\(s.order.joined(separator: ", "))): `screen \(name) skill` reads it"
    }
    func skillAnswer(_ words: [String]) throws -> String {
        let first = words.first ?? ""
        if first == "list" {
            let all = allSkills()
            return all.isEmpty ? "no skill is kept yet: `screen \(name) skill edit SITE` makes one" : "skills kept (the person's own copy where one is marked *):\n" + all.map { "  \($0.name)\($0.own ? " *" : "")" }.joined(separator: "\n")
        }
        if first == "edit" {
            // (with none named, the app worked in, or the site in front: 10 Dec, `skill edit` in Blender asked for its name)
            var app = ""
            if case .app(let pid) = focus, pid != browser?.processIdentifier { app = NSRunningApplication(processIdentifier: pid)?.localizedName ?? "" }
            let here = words.count > 1 ? words[1] : (skillHere()?.name ?? (app.isEmpty ? nil : app) ?? (lastEye ?? eye()).flatMap { URL(string: $0.url)?.host } ?? "")
            guard !skillKey(here).isEmpty else { throw PlanStop(why: "skill edit takes the site or app it is for, as in: skill edit jspaint.app") }
            let path = ownSkillPath(here)
            return """
            \(path)
            is the person's copy of the skill for \(skillKey(here)), which every task's screen reads: write in it what you learned \
            there, with your own tools. Plain lines are notes. `def NAME ARGS` ... `end` is a step of its own, its lines a plan's \
            (click, drag, stroke, set, key, type, wait, expect, js, in), $1 $2 its words, $-1 the last, $3..-2 those from the third \
            to the one before the last (a line whose words are none is skipped), $* all of them; a line under `def` that begins \
            with # says what it does.
            """
        }
        guard let s = first.isEmpty ? skillHere() : skillNamed(first) else {
            if first.isEmpty { return "no skill is kept for what is in front: `screen \(name) skill edit` makes one, and `skill list` names those there are" }
            throw PlanStop(why: "no skill is kept for \(first): `screen \(name) skill list` names those there are")
        }
        return "the skill for \(s.name) (\(s.path)):\n" + s.said
    }
    /// A step of a skill's own, its words put in: nil for a line whose words are none ($3..-2 of three words).
    func expanded(_ line: String, _ args: [String], step: String) throws -> String? {
        let rx = try! NSRegularExpression(pattern: #"\$(\*|-?\d+(?:\.\.-?\d*)?)"#)
        var out = "", last = line.startIndex, isEmpty = false
        for m in rx.matches(in: line, range: NSRange(line.startIndex..., in: line)) {
            guard let r = Range(m.range, in: line), let g = Range(m.range(at: 1), in: line) else { continue }
            out += line[last..<r.lowerBound]; last = r.upperBound
            let spec = String(line[g])
            func at(_ n: Int) -> Int { n < 0 ? args.count + n : n - 1 }
            var got: [String]
            if spec == "*" { got = args }
            else if spec.contains("..") {
                let ends = spec.components(separatedBy: "..")
                let a = at(Int(ends[0]) ?? 1), b = ends[1].isEmpty ? args.count - 1 : at(Int(ends[1]) ?? -1)
                got = a <= b && a >= 0 && b < args.count ? Array(args[a...b]) : []
            } else {
                let i = at(Int(spec) ?? 0)
                guard args.indices.contains(i) else { throw PlanStop(why: "\(step) takes more words: its line `\(line)` wants $\(spec)") }
                got = [args[i]]
            }
            if got.isEmpty { isEmpty = true }
            out += got.joined(separator: " ")
        }
        out += line[last...]
        return isEmpty ? nil : out
    }

    // MARK: checkpoints

    func checkpoint(_ mark: String) async throws -> String {
        guard let b = browser, !b.isTerminated, let e = lastEye ?? eye() else {
            throw PlanStop(why: "a checkpoint keeps a page's pictures and fields, and no page is open: in a Mac app its own Undo (`key cmd+z`) goes back")
        }
        let sealed = await pageHoldsSealed()
        let code = "(()=>{const o={c:[],f:[]};[...document.querySelectorAll('canvas')].forEach((c,i)=>{if(c.width*c.height>=4096&&c.width*c.height<=16e6){try{o.c.push({i,w:c.width,h:c.height,d:c.toDataURL()})}catch(e){}}});\(sealed ? "" : "[...document.querySelectorAll('input,textarea,select')].forEach((f,i)=>{if(f.type==='password'||f.type==='file'||f.type==='hidden')return;o.f.push({i,v:(f.type==='checkbox'||f.type==='radio')?f.checked:f.value})});")return JSON.stringify(o)})()"
        guard let got = inPage(js: code), let o = (try? JSONSerialization.jsonObject(with: Data(got.utf8))) as? [String: Any] else { throw PlanStop(why: "the page took no script, so nothing of it was kept") }
        let c = (o["c"] as? [Any])?.count ?? 0, f = (o["f"] as? [Any])?.count ?? 0
        checkpoints[mark] = (e.url, got)
        return "kept \"\(mark)\" of \(oneLine(e.url, 100)): \(c) drawn area\(c == 1 ? "" : "s") and \(f) field\(f == 1 ? "" : "s")\(sealed ? " (not the fields, as the page holds details the person typed)" : ""). `restore \(mark)` puts them back as they are now"
    }
    func restore(_ mark: String) async throws -> String {
        guard let kept = checkpoints[mark] else { throw PlanStop(why: "no checkpoint \"\(mark)\" is kept: \(checkpoints.isEmpty ? "none is" : "there are \(checkpoints.keys.sorted().map { "\"\($0)\"" }.joined(separator: ", "))")") }
        guard let e = lastEye ?? eye(), e.url == kept.url else { throw PlanStop(why: "\"\(mark)\" was kept on \(oneLine(kept.url, 100)), and another page shows now") }
        let code = "(async()=>{const s=\(kept.data);const cs=[...document.querySelectorAll('canvas')];let n=0,m=0;for(const k of s.c){const c=cs[k.i];if(!c)continue;if(c.width!==k.w||c.height!==k.h){c.width=k.w;c.height=k.h}const img=new Image();img.src=k.d;await img.decode();const x=c.getContext('2d');x.save();x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='copy';x.drawImage(img,0,0);x.restore();n++}const fs=[...document.querySelectorAll('input,textarea,select')];for(const k of s.f){const f=fs[k.i];if(!f)continue;if(typeof k.v==='boolean'){if(f.checked!==k.v){f.checked=k.v;f.dispatchEvent(new Event('change',{bubbles:true}));m++}}else if(f.value!==k.v){f.value=k.v;f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}));m++}}return n+','+m})()"
        let got = try await script(code)
        let n = got.split(separator: ",").map { Int($0) ?? 0 }
        planRead = nil
        return "back to \"\(mark)\": \(n.first ?? 0) drawn area\((n.first ?? 0) == 1 ? "" : "s") put back, \(n.count > 1 ? n[1] : 0) field\((n.count > 1 ? n[1] : 0) == 1 ? "" : "s") set again. The page's own Undo knows nothing of it"
    }

    // MARK: one step of a plan

    /// Runs one line of a plan and says what came of it, in a few words; throws PlanStop, PlanHeld or the step's own trouble.
    func planStep(_ w: [String], origin: inout CGPoint, skill: inout Skill?, depth: Int) async throws -> String {
        guard let verb = w.first?.lowercased() else { return "" }
        var rest = Array(w.dropFirst())
        func flag(_ f: String) -> Bool { if let i = rest.firstIndex(of: f) { rest.remove(at: i); return true }; return false }
        var rect: CGRect?
        switch verb {
        case "in":
            if rest.first == "screen" || rest.isEmpty { origin = .zero; if depth == 0 { planArea = nil }; return "points count from the screen's top left" }
            var i = 0, r: CGRect? = nil
            let p = try await planPoint(rest, &i, origin: .zero, rect: &r)
            origin = r?.origin ?? p
            if depth == 0 { planArea = r }
            return "points count from \(Int(origin.x)),\(Int(origin.y))"
        case "use":
            guard let n = rest.first, let s = skillNamed(n) else { throw PlanStop(why: "no skill is kept for \(rest.first ?? "nothing"): `screen \(name) skill list` names them") }
            skill = s
            return "steps of the skill for \(s.name)"
        case "click":
            let right = flag("--right"), count = flag("--triple") ? 3 : flag("--double") ? 2 : 1
            if let many = try? planPoints(rest, from: 0, origin: origin), many.count >= 1 {
                for p in many { try await planClick(p, right: right, count: count) }
                return many.count == 1 ? "clicked at \(Int(many[0].x)),\(Int(many[0].y))" : "clicked at \(many.count) points"
            }
            var i = 0
            let p = try await planPoint(rest, &i, origin: origin, rect: &rect)
            try await planClick(p, right: right, count: count)
            return "clicked at \(Int(p.x)),\(Int(p.y))"
        case "drag", "stroke":
            let smooth = flag("--smooth")
            var pts: [CGPoint]
            if let ps = try? planPoints(rest, from: 0, origin: origin), ps.count >= 2 { pts = ps }
            else if let t = rest.firstIndex(of: "to"), verb == "drag" {
                var i = 0, j = t + 1, r2: CGRect? = nil
                pts = [try await planPoint(Array(rest[..<t]), &i, origin: origin, rect: &rect), try await planPoint(rest, &j, origin: origin, rect: &r2)]
            } else { throw PlanStop(why: "\(verb) takes two points or more: X,Y X,Y ...") }
            if let a = planArea, !pts.contains(where: { a.insetBy(dx: -1, dy: -1).contains($0) }) {
                throw PlanStop(why: "every point of this \(verb) is outside the part `in` named, which is \(Int(a.width)) x \(Int(a.height)): an app may show an error and nothing is drawn. Keep a point inside it, or begin with `in screen`")
            }
            try await strokeAlong(pts, smooth: smooth)
            return "\(verb == "drag" ? "dragged" : "stroked") through \(pts.count) points"
        case "hover":
            var i = 0
            let p = try await planPoint(rest, &i, origin: origin, rect: &rect)
            try await hover(p)
            return "rested the pointer at \(Int(p.x)),\(Int(p.y))"
        case "key":
            guard !rest.isEmpty else { throw PlanStop(why: "key takes keys, as enter or cmd+a") }
            if let refused = await held(.key(rest)) { throw PlanHeld(res: refused) }
            for k in rest { guard let st = stroke(k) else { throw PlanStop(why: "no key \"\(k)\": a key is \(keyNamesSaid)") }; try await press(st) }
            return "pressed \(rest.joined(separator: " "))"
        case "type":
            let text = rest.joined(separator: " ")
            if let refused = await held(.type(text)) { throw PlanHeld(res: refused) }
            try await type(text)
            return "typed \(text.count) characters"
        case "set":
            guard rest.count >= 2 else { throw PlanStop(why: "set takes a part and what to set it to") }
            let value = rest.removeLast()
            if rest.first == "css" || (rest.count == 1 && rest[0].contains(",")) || (rest.count == 2 && Double(rest[0]) != nil) {
                var i = 0
                let p = try await planPoint(rest, &i, origin: origin, rect: &rect)
                try await planClick(p, right: false, count: 1)
                try? await Task.sleep(nanoseconds: 60_000_000)
                try await press(stroke("cmd+a")!)
                if value.isEmpty { try await press(stroke("backspace")!) } else { try await type(value) }
                // read back from the page where it is a field of it, and set the page's own way when typing did not take
                if rest.first == "css" {
                    let sel = rest[1], nth = rest.count > 2 && rest[2].hasPrefix("#") ? Int(rest[2].dropFirst()) ?? 1 : 1
                    let read = "(()=>{const v=[...document.querySelectorAll(\(jsQuote(sel)))].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});const e=v[\(nth - 1)];return e?String(e.value):''})()"
                    if inPage(js: read) != value {
                        _ = inPage(js: "(()=>{const v=[...document.querySelectorAll(\(jsQuote(sel)))].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});const e=v[\(nth - 1)];if(!e)return '';const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value');d&&d.set?d.set.call(e,\(jsQuote(value))):(e.value=\(jsQuote(value)));e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value})()")
                        guard inPage(js: read) == value else { throw PlanStop(why: "the field took \"\(inPage(js: read) ?? "")\", not \"\(value)\"") }
                    }
                }
                return "set to \"\(oneLine(value, 40))\""
            }
            let said = try await set(rest.joined(separator: " "), to: value, Seen(parts: await planParts(), isWhole: true, eye: lastEye, image: nil))
            return oneLine(said, 120)
        case "scroll":
            let n = rest.compactMap { Double($0) }
            guard !n.isEmpty, n.count == rest.count else { throw PlanStop(why: "scroll takes DY, or X Y DY") }
            let p = n.count >= 3 ? CGPoint(x: origin.x + n[0], y: origin.y + n[1]) : (pageArea.map { CGPoint(x: $0.r.midX, y: $0.r.midY) } ?? CGPoint(x: size.width / 2, y: size.height / 2))
            try await scroll(at: p, dx: 0, dy: CGFloat(n.last!))
            return "scrolled \(Int(n.last!))"
        case "wait", "gone":
            // wait S; wait WORDS [S]; wait css SELECTOR [S]; gone WORDS [S]
            if verb == "wait", rest.count == 1, let s = Double(rest[0]) { try? await Task.sleep(nanoseconds: UInt64(min(s, 60) * 1e9)); return "waited \(s) s" }
            var secs = 10.0
            if let l = rest.last, let s = Double(l), rest.count > 1 { secs = min(s, 60); rest.removeLast() }
            let until = Date().addingTimeInterval(secs)
            while true {
                var shows: Bool
                if rest.first == "css" { shows = (try? await cssBox(rest.count > 1 ? rest[1] : "")) != nil }
                else { shows = await look(rest.joined(separator: " "), all: false) != nil }
                if shows == (verb == "wait") { planRead = nil; return verb == "wait" ? "it shows" : "it is gone" }
                if Date() >= until { throw PlanStop(why: verb == "wait" ? "\"\(rest.joined(separator: " "))\" did not show in \(Int(secs)) seconds" : "\"\(rest.joined(separator: " "))\" still shows, \(Int(secs)) seconds on") }
                try? await Task.sleep(nanoseconds: 150_000_000)
            }
        case "expect":
            // expect [shows] WORDS | gone WORDS | changes [PLACE] | same PLACE | value PART TEXT | colour POINT #rrggbb [TOL],
            // checked against the screen as it was before the step above it
            return try await expectation(rest, before: stepBefore, origin: origin)
        case "colour-at", "color-at":
            var pts = (try? planPoints(rest, from: 0, origin: origin)) ?? []
            var at = pts.map { CGPoint(x: $0.x - origin.x, y: $0.y - origin.y) }
            if pts.isEmpty { var i = 0; let p = try await planPoint(rest, &i, origin: origin, rect: &rect); pts = [p]; at = [p] }
            let got = try await coloursAt(pts)
            return zip(at, got).map { "\(Int($0.x)),\(Int($0.y)) \(hex($1)) (\($1.r),\($1.g),\($1.b))" }.joined(separator: "; ")
        case "js":
            let code = rest.joined(separator: " ")
            if let refused = await held(.js(code)) { throw PlanHeld(res: refused) }
            if await pageHoldsSealed() { throw PlanStop(why: "this page holds details the person typed in a form of their own, so `js` waits until the page has sent or cleared them") }
            return "gave " + oneLine(try await script(code), 300)
        case "menu":
            let path = rest.joined(separator: " ").split(separator: ">").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
            if let refused = await held(.menu(path)) { throw PlanHeld(res: refused) }
            return try await menu(path)
        case "shot":
            guard let path = rest.first else { throw PlanStop(why: "shot takes the picture's file") }
            var req: [String: Any] = ["do": "shot", "path": path.hasPrefix("/") ? path : FileManager.default.currentDirectoryPath + "/" + path]
            if let z = rest.firstIndex(of: "--zoom") { req["zoom"] = rest[(z + 1)...].prefix(4).compactMap { Double($0) } }
            if rest.contains("--changed") { req["changed"] = true }
            if rest.contains("--full") { req["full"] = true }
            let r = await act(req)
            guard r["ok"] as? Bool == true else { throw PlanStop(why: r["text"] as? String ?? "no picture") }
            return oneLine(r["text"] as? String ?? "", 200)
        case "checkpoint": return try await checkpoint(rest.first ?? "start")
        case "restore": return try await restore(rest.first ?? "start")
        default:
            // a step of the skill's own
            guard depth < 8 else { throw PlanStop(why: "steps of a skill call each other more than eight deep") }
            guard let s = skill ?? skillHere(), let d = s.defs[w[0]] ?? s.defs[verb] else {
                throw PlanStop(why: "no such step: \(w[0]). A plan's steps are click, drag, stroke, hover, key, type, set, scroll, wait, gone, expect, colour-at, js, menu, shot, checkpoint, restore, in and use\((skill ?? skillHere()).map { ", and the skill for \($0.name)'s own: \($0.order.joined(separator: ", "))" } ?? "")")
            }
            var own = origin, ownSkill: Skill? = s
            var n = 0
            for line in d.body {
                guard let filled = try expanded(line, Array(w.dropFirst()), step: w[0]) else { continue }
                _ = try await planStep(planWords(filled), origin: &own, skill: &ownSkill, depth: depth + 1)
                n += 1
            }
            return "\(w[0]): \(n) steps"
        }
    }

    // MARK: what a step is meant to do

    /// The place a check is about, from `i` on: X,Y,W,H; two corners X,Y X,Y; a part (e12, css SELECTOR, its words), as much
    /// of the screen as it covers; or `screen`, or nothing, for the whole screen (nil).
    func planRegion(_ w: [String], _ i: inout Int, origin: CGPoint) async throws -> CGRect? {
        guard i < w.count else { return nil }
        if w[i] == "screen" { i += 1; return nil }
        let a = w[i].split(separator: ",").map { Double($0) }
        if a.count == 4, a.allSatisfy({ $0 != nil }) { i += 1; return CGRect(x: origin.x + a[0]!, y: origin.y + a[1]!, width: a[2]!, height: a[3]!) }
        if a.count == 2, a.allSatisfy({ $0 != nil }), i + 1 < w.count {
            let b = w[i + 1].split(separator: ",").map { Double($0) }
            if b.count == 2, b.allSatisfy({ $0 != nil }) {
                i += 2
                return CGRect(x: origin.x + min(a[0]!, b[0]!), y: origin.y + min(a[1]!, b[1]!), width: abs(a[0]! - b[0]!), height: abs(a[1]! - b[1]!))
            }
        }
        var r: CGRect?
        let p = try await planPoint(w, &i, origin: origin, rect: &r)
        return r ?? CGRect(x: p.x - 20, y: p.y - 20, width: 40, height: 40)
    }
    /// Where the picture changed from one to the other, within a place of the screen (all of it when nil), in the screen's X
    /// and Y: nil when it did not.
    func change(from a: CGImage, to b: CGImage, in place: CGRect?) -> CGRect? {
        let k = CGFloat(a.width) / max(1, size.width)
        var x = a, y = b
        if let p = place {
            let px = CGRect(x: p.minX * k, y: p.minY * k, width: p.width * k, height: p.height * k).integral
            guard let ca = a.cropping(to: px), let cb = b.cropping(to: px) else { return nil }
            x = ca; y = cb
        }
        guard let d = pictureChange(x, y, threshold: 6), d.count > 0 else { return nil }
        return CGRect(x: (place?.minX ?? 0) + d.box.minX / k, y: (place?.minY ?? 0) + d.box.minY / k, width: d.box.width / k, height: d.box.height / k)
    }
    func placeWords(_ r: CGRect?) -> String { r.map { "\(Int($0.minX)),\(Int($0.minY)),\(Int($0.width)),\(Int($0.height))" } ?? "the screen" }
    /// What the step did instead, said when it did not do what it was meant to: where the screen changed and what is drawn
    /// there now, or that nothing changed.
    func didInstead(_ before: CGImage?) -> String {
        guard let before, let now = quickPicture() else { return "" }
        guard let d = change(from: before, to: now, in: nil) else { return ". Nothing on the screen changed: the step reached nothing, or went where it does nothing" }
        var s = ". Instead the screen changed around \(Int(d.midX)),\(Int(d.midY)) (\(Int(d.width)) x \(Int(d.height)))"
        if d.width * d.height < size.width * size.height * 0.6 {
            let lines = wordsDrawn(now, in: d.insetBy(dx: -8, dy: -8)).prefix(6)
            if !lines.isEmpty { s += "; drawn there now: " + lines.map { "\"\(oneLine($0.text, 60))\" at \(Int($0.r.midX)),\(Int($0.r.midY))" }.joined(separator: ", ") }
        }
        return s
    }

    /// Checks that a step did what it was meant to, given as a plan's `=> ...` after the step or an `expect` line after it:
    ///   [shows] WORDS     a part or words drawn on the screen read WORDS (`shows button Save` names what it is too)
    ///   gone WORDS        nothing reads WORDS any more
    ///   changes [PLACE]   the picture changed (in PLACE: X,Y,W,H, two corners, or a part)
    ///   same PLACE        the picture of PLACE did not change: what the step must leave alone
    ///   value PART TEXT   a part (e12, "its name", X,Y,W,H) holds or reads TEXT
    ///   colour POINT #rrggbb [TOL]
    /// Each waits up to --within S (3) for it to come true; the one that does not stops the plan, saying what happened instead.
    func expectation(_ given: [String], before: CGImage?, origin: CGPoint) async throws -> String {
        var w = given
        var secs = 3.0
        if let i = w.firstIndex(of: "--within"), i + 1 < w.count, let s = Double(w[i + 1]) { secs = min(max(s, 0), 60); w.removeSubrange(i...(i + 1)) }
        let kind = (w.first ?? "").lowercased()
        if ["shows", "show", "gone", "changes", "changed", "same", "unchanged", "value", "colour", "color"].contains(kind) { w.removeFirst() }
        let until = Date().addingTimeInterval(secs)
        var rect: CGRect?
        switch kind {
        case "colour", "color":
            var tol = 12
            if let l = w.last, let t = Int(l), w.count >= 3, colourWords(w[w.count - 2]) != nil { tol = t; w.removeLast() }
            guard let want = w.last.flatMap(colourWords) else { throw PlanStop(why: "expect colour takes a point and a colour, as #3a6ea5 or 58,110,165") }
            w.removeLast()
            var i = 0
            let p = try await planPoint(w, &i, origin: origin, rect: &rect)
            while true {
                try? await Task.sleep(nanoseconds: 60_000_000)
                let got = try await coloursAt([p])[0]
                if abs(got.r - want.r) <= tol, abs(got.g - want.g) <= tol, abs(got.b - want.b) <= tol { return "\(Int(p.x)),\(Int(p.y)) is \(hex(got))" }
                if Date() >= until { throw PlanStop(why: "\(Int(p.x)),\(Int(p.y)) is \(hex(got)) (\(got.r),\(got.g),\(got.b)), not \(hex(want)) (\(want.r),\(want.g),\(want.b))") }
                try? await Task.sleep(nanoseconds: 100_000_000)
            }
        case "changes", "changed", "same", "unchanged":
            var i = 0
            let place = try await planRegion(w, &i, origin: origin)
            guard let before else { throw PlanStop(why: "there is no picture from before the step to hold it against: put `=> \(kind) ...` on the step's own line") }
            if kind.hasPrefix("change") {
                while true {
                    if let now = quickPicture(), change(from: before, to: now, in: place) != nil { planRead = nil; return "\(placeWords(place)) changed" }
                    if Date() >= until { throw PlanStop(why: "nothing changed in \(placeWords(place))" + didInstead(before)) }
                    try? await Task.sleep(nanoseconds: 120_000_000)
                }
            }
            // (what must stay is looked at once the step has had its moment to show)
            try? await Task.sleep(nanoseconds: UInt64(min(secs, 0.4) * 1e9))
            guard let now = quickPicture() else { return "no picture to hold it against" }
            if let d = change(from: before, to: now, in: place) {
                var why = "\(placeWords(place)) changed, around \(Int(d.midX)),\(Int(d.midY)) (\(Int(d.width)) x \(Int(d.height)))"
                let lines = wordsDrawn(now, in: d.insetBy(dx: -8, dy: -8)).prefix(4)
                if !lines.isEmpty { why += "; drawn there now: " + lines.map { "\"\(oneLine($0.text, 60))\"" }.joined(separator: ", ") }
                throw PlanStop(why: why)
            }
            return "\(placeWords(place)) is as it was"
        case "value":
            guard w.count >= 2 else { throw PlanStop(why: "expect value takes a part and what it should hold: value e12 1.3, value \"Location X\" 1.3, value X,Y,W,H 1.3") }
            let want = w.dropFirst().joined(separator: " ").trimmingCharacters(in: .whitespaces)
            func plain(_ s: String) -> String { s.lowercased().replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "\u{2212}", with: "-").replacingOccurrences(of: "\u{2013}", with: "-") }
            var got = ""
            while true {
                planRead = nil
                var i = 0, el: AXUIElement?
                let spec = [w[0]]
                if let r = try? await planRegion(spec, &i, origin: origin), spec[0].split(separator: ",").count == 4 { rect = r }
                else { let f = try await find(w[0], in: nil); rect = f.part?.r ?? CGRect(x: f.at.x - 80, y: f.at.y - 12, width: 160, height: 24); el = f.part?.el }
                got = el.flatMap(axRead).map { $0.value } ?? ""
                // (a field an app draws itself is read off the picture, drawn large, as its small type is otherwise misread)
                if got.isEmpty, let r = rect, let img = quickPicture() {
                    let k = CGFloat(img.width) / max(1, size.width), px = r.insetBy(dx: -4, dy: -4).applying(CGAffineTransform(scaleX: k, y: k)).integral
                    got = img.cropping(to: px).map { phrasesDrawn($0).map(\.text).joined(separator: " ") } ?? ""
                }
                // (a number is the same number however it is drawn: 2.000 for 2, 1,000 where the picture reads a point as a comma)
                func number(_ t: String) -> Double? {
                    let n = plain(t).replacingOccurrences(of: #"(\d),(\d)"#, with: "$1.$2", options: .regularExpression)
                    guard let r = n.range(of: #"-?\d+(\.\d+)?"#, options: .regularExpression) else { return nil }
                    return Double(n[r])
                }
                let holds = number(want).map { a in number(got).map { abs($0 - a) < 0.0005 } ?? false } ?? plain(got).contains(plain(want))
                if holds { return "\(w[0]) holds \"\(oneLine(got, 60))\"" }
                if Date() >= until { break }
                try? await Task.sleep(nanoseconds: 200_000_000)
            }
            throw PlanStop(why: "\(w[0]) \(got.isEmpty ? "reads nothing" : "holds \"\(oneLine(got, 80))\""), not \"\(want)\"")
        default:
            let words = w.joined(separator: " ")
            guard !words.isEmpty else { throw PlanStop(why: "expect takes what should show: expect WORDS, gone WORDS, changes PLACE, same PLACE, value PART TEXT or colour POINT #rrggbb") }
            while true {
                if kind == "gone" ? await look(words, all: false) == nil : await look(words, all: false) != nil { planRead = nil; return kind == "gone" ? "\"\(words)\" is gone" : "\"\(words)\" shows" }
                if Date() >= until { throw PlanStop(why: kind == "gone" ? "\"\(words)\" still shows, \(Int(secs)) s on" : "nothing on the screen reads \"\(words)\"" + didInstead(before)) }
                try? await Task.sleep(nanoseconds: 150_000_000)
            }
        }
    }

    // MARK: a plan

    /// Many steps in one ask: each line of the plan a step, pressed at a plan's pace with no reading of the page between them,
    /// and one account at the end. A step that draws (drag, stroke, a skill's own) and changes nothing on the screen stops it,
    /// as does one that fails or waits for the person's press, saying which line.
    func runPlan(_ req: [String: Any]) async -> [String: Any] {
        let text = req["plan"] as? String ?? "", from = max(1, (req["from"] as? NSNumber)?.intValue ?? 1), keepGoing = req["keep"] as? Bool == true
        let lines = text.components(separatedBy: "\n")
        let steps = lines.enumerated().filter { $0.offset + 1 >= from && !$0.element.trimmingCharacters(in: .whitespaces).isEmpty && !$0.element.trimmingCharacters(in: .whitespaces).hasPrefix("#") }
        guard !steps.isEmpty else { return ["ok": false, "code": 2, "text": "the plan has no steps\(from > 1 ? " from line \(from)" : ""): one step a line, as `click 120 300`, `stroke 10,10 40,30 80,20`"] }
        let progress = "\(screensDir)/\(name).plan"
        let began = Date()
        let isQuiet = req["quiet"] as? Bool == true
        let before = isQuiet ? nil : await snap()
        planFrom = before?.image ?? quickPicture()
        var last = planFrom, origin = CGPoint.zero, skill: Skill? = nil, done = 0, worked = 0, met = 0, nothing: [Int] = [], gave: [String] = []
        isQuick = true; quickAt = nil; planRead = before?.parts; planArea = nil
        defer { isQuick = false; quickAt = nil; planRead = nil; planArea = nil; try? FileManager.default.removeItem(atPath: progress) }
        say("Runs a plan of \(steps.count) steps")
        func told(_ n: Int, _ line: String, _ why: String) -> String {
            "stopped at line \(n) (`\(oneLine(line.trimmingCharacters(in: .whitespaces), 120))`), \(done) of \(steps.count) steps done: \(why)"
        }
        // (from a later line, the lines before it that say where points count from and whose steps are meant still hold)
        for (i, raw) in lines.prefix(from - 1).enumerated() {
            let w = planWords(raw.trimmingCharacters(in: .whitespaces))
            guard let v = w.first?.lowercased(), v == "in" || v == "use" else { continue }
            do { _ = try await planStep(w, origin: &origin, skill: &skill, depth: 0) }
            catch { return ["ok": false, "text": told(i + 1, raw, "\(error)") + "\nFix that line, then run the plan again"] }
        }
        for (k, (i, raw)) in steps.enumerated() {
            // (what the step is meant to do follows it, each after a =>)
            let n = i + 1, line = raw.trimmingCharacters(in: .whitespaces), segs = line.components(separatedBy: " => ")
            let w = planWords(segs[0].trimmingCharacters(in: .whitespaces))
            let expects = segs.dropFirst().map { planWords($0.trimmingCharacters(in: .whitespaces)) }.filter { !$0.isEmpty }
            let nextChecks = k + 1 < steps.count && planWords(steps[k + 1].element.trimmingCharacters(in: .whitespaces)).first?.lowercased() == "expect"
            try? "\(k)/\(steps.count)\n".write(toFile: progress, atomically: true, encoding: .utf8)
            if isPersons { return ["ok": false, "code": 3, "text": told(n, line, "the person has the screen now. Once they hand it back (`screen \(name) wait`), run the plan again with --from \(n)")] }
            let verb = w.first?.lowercased() ?? ""
            if verb == "use", let n = w.dropFirst().first { skill = skillNamed(n) ?? skill }
            let draws = ["drag", "stroke"].contains(verb) || (!builtInSteps.contains(verb) && (skill ?? skillHere()).map { drawsIn($0, w[0], depth: 0) } == true)
            // (a press, typing or a field set is looked at too: each says whether it did anything)
            let checks = draws || ["click", "type", "set"].contains(verb)
            if checks, last == nil { last = quickPicture() }
            if !expects.isEmpty || nextChecks { stepBefore = (checks ? last : nil) ?? quickPicture() }
            do {
                let said = try await planStep(w, origin: &origin, skill: &skill, depth: 0)
                if ["js", "colour-at", "color-at"].contains(verb) { gave.append("line \(n): \(said)") }
            } catch let h as PlanHeld {
                var r = h.res
                r["text"] = told(n, line, "it waits for the person's press on a card. Run that step on its own through your Bash tool (`screen \(name) \(line)`), where Codopus asks them, then the rest with `screen \(name) do PLAN --from \(n + 1)`.\n" + (h.res["text"] as? String ?? ""))
                r["code"] = 7
                return r
            } catch let s as PlanStop {
                return ["ok": false, "text": told(n, line, s.why) + "\nFix that line, then run the plan again with --from \(n)"]
            } catch {
                return ["ok": false, "text": told(n, line, "\(error)") + "\nFix that line, then run the plan again with --from \(n)"]
            }
            done += 1
            if !expects.isEmpty {
                for e in expects {
                    let why: String
                    do { _ = try await expectation(e, before: stepBefore, origin: origin); continue }
                    catch let s as PlanStop { why = s.why } catch { why = "\(error)" }
                    filmFrame(line)
                    return ["ok": false, "text": told(n, line, "the step ran, but did not do what the line says it should (`=> \(oneLine(e.joined(separator: " "), 80))`): \(why)") + "\nPut right what it did if need be (the app's own undo, key cmd+z), fix that line, then run the plan again with --from \(n)"]
                }
                met += 1; last = nil; planRead = nil; filmFrame(line)
                continue
            }
            if checks {
                let (img, box) = await drawnSince(last, whole: !draws)
                last = img
                if !draws { planRead = nil }
                filmFrame(line, img)
                if box == nil, last != nil {
                    nothing.append(n)
                    let why = draws ? "it changed nothing on the screen. A shape off the drawing, a point on its very edge, the wrong tool or the same colour as what is under it does that"
                        : "it changed nothing on the screen: the press missed what it was meant for, or what it sets was so already"
                    if !keepGoing { return ["ok": false, "text": told(n, line, why) + "\nFix that line, then run the plan again with --from \(n); --keep-going only lists such lines"] }
                } else { worked += 1 }
            } else {
                last = nil
                if !["in", "use", "colour-at", "color-at", "expect", "wait", "gone", "shot", "checkpoint"].contains(verb) { planRead = nil; filmFrame(line) }
            }
        }
        let secs = Date().timeIntervalSince(began)
        var s = "ran \(done) step\(done == 1 ? "" : "s") in \(secs < 10 ? String(format: "%.1f", secs) : String(Int(secs.rounded()))) s"
        if !nothing.isEmpty { s += "\nchanged nothing on the screen: line\(nothing.count == 1 ? "" : "s") \(nothing.map(String.init).joined(separator: ", "))" }
        else if worked > 0 { s += "\neach of the \(worked) press\(worked == 1 ? "" : "es"), typings and drawings looked at changed the screen" }
        if met > 0 { s += "\n\(met == 1 ? "the step" : "each of the \(met) steps") with a => did what its line says" }
        if let job = req["save"] as? String, !job.isEmpty, nothing.isEmpty {
            do { s += "\n" + (try saveJob(job, lines: lines, for: skill?.name)) } catch { s += "\nnot kept: \(error)" }
        }
        if !gave.isEmpty { s += "\n" + gave.joined(separator: "\n") }
        if let a = planFrom, let b = quickPicture(), let d = pictureChange(a, b) {
            s += "\nthe plan changed the screen around \(Int(d.box.midX)),\(Int(d.box.midY)) (\(Int(d.box.width)) x \(Int(d.box.height))): `screen \(name) shot OUT.png --changed` draws that part large"
        }
        if let path = req["shot"] as? String, !path.isEmpty {
            let r = await act(["do": "shot", "path": path, "changed": true])
            s += "\n" + (r["text"] as? String ?? "")
        }
        if let before { isQuick = false; s += await changes(since: before, nothing: "no named part changed") }
        return ["ok": true, "text": s]
    }

    // MARK: the person's own screen kept out of it

    /// The steps that press, type or move on the screen: after each, the person's own screen is looked at.
    var guardedVerbs: Set<String> { ["click", "hover", "set", "drag", "stroke", "do", "restore", "scroll", "type", "key", "js", "menu", "tab", "back"] }
    /// After a step of the task's: whether it reached the person's own screen, an app of the screen's brought in front of theirs
    /// or their pointer taken onto the task's screen. Each is put back, and said.
    func personGuard(_ frontBefore: NSRunningApplication?, _ pointerBefore: CGPoint?) -> String? {
        var said: [String] = []
        let mine = Set(taskApps().map { $0.processIdentifier })
        if let now = NSWorkspace.shared.frontmostApplication, mine.contains(now.processIdentifier), let was = frontBefore,
           was.processIdentifier != now.processIdentifier, !mine.contains(was.processIdentifier), !was.isTerminated {
            bringFront(was.processIdentifier, app: was)
            said.append("\(now.localizedName ?? "an app of the screen") came in front of the person's own app, \(was.localizedName ?? "theirs"): it was put back")
        }
        if let a = pointerBefore, let b = CGEvent(source: nil)?.location, hypot(a.x - b.x, a.y - b.y) > 1, bounds.contains(b), !bounds.contains(a) {
            CGWarpMouseCursorPosition(a); CGAssociateMouseAndMouseCursorPosition(1)
            said.append("the person's pointer was taken onto the task's screen: it was put back where it was")
        }
        if said.isEmpty { return nil }
        say("A step reached the person's own screen, and was put back")
        return "the step reached the person's own screen: " + said.joined(separator: "; ") + ". Say so in your report"
    }

    // MARK: the film

    /// A small picture of the screen after a step, kept with the step's line in the screen's film (the newest 3000).
    func filmFrame(_ line: String, _ given: CGImage? = nil) {
        guard let img = given ?? quickPicture() else { return }
        if filmDir == nil {
            let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd-HHmmss"
            let root = "\(screensDir)/films"
            try? FileManager.default.createDirectory(atPath: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            // (the newest 20 films kept)
            let old = ((try? FileManager.default.contentsOfDirectory(atPath: root)) ?? []).sorted { a, b in
                let da = (try? FileManager.default.attributesOfItem(atPath: "\(root)/\(a)"))?[.modificationDate] as? Date ?? .distantPast
                let db = (try? FileManager.default.attributesOfItem(atPath: "\(root)/\(b)"))?[.modificationDate] as? Date ?? .distantPast
                return da > db
            }
            for d in old.dropFirst(19) { try? FileManager.default.removeItem(atPath: "\(root)/\(d)") }
            filmDir = "\(root)/\(name)-\(f.string(from: Date()))"
        }
        guard let dir = filmDir else { return }
        filmCount += 1
        let n = filmCount, at = ISO8601DateFormatter().string(from: Date()), text = oneLine(line, 200)
        filmQueue.async {
            try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            let w = max(1, img.width / 2), h = max(1, img.height / 2)
            guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return }
            ctx.interpolationQuality = .medium
            ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
            guard let small = ctx.makeImage(), let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: String(format: "%@/%05d.jpg", dir, n)) as CFURL, "public.jpeg" as CFString, 1, nil) else { return }
            CGImageDestinationAddImage(d, small, [kCGImageDestinationLossyCompressionQuality: 0.6] as CFDictionary)
            CGImageDestinationFinalize(d)
            let index = "\(dir)/index.tsv", row = "\(n)\t\(at)\t\(text.replacingOccurrences(of: "\t", with: " "))\n"
            if !FileManager.default.fileExists(atPath: index) { FileManager.default.createFile(atPath: index, contents: nil, attributes: [.posixPermissions: 0o600]) }
            if let fh = FileHandle(forWritingAtPath: index) { fh.seekToEndOfFile(); fh.write(row.data(using: .utf8)!); try? fh.close() }
            if n > 3000 { try? FileManager.default.removeItem(atPath: String(format: "%@/%05d.jpg", dir, n - 3000)) }
        }
    }
    /// The film's page: each picture with its step and time, a slider and the arrow keys to go through them.
    func filmAnswer() throws -> String {
        guard let dir = filmDir else { throw PlanStop(why: "no step has been taken on this screen yet, so its film is empty") }
        filmQueue.sync {}
        let rows = ((try? String(contentsOfFile: "\(dir)/index.tsv", encoding: .utf8)) ?? "").split(separator: "\n").compactMap { r -> [String]? in
            let c = r.split(separator: "\t", maxSplits: 2).map(String.init)
            guard c.count == 3, let n = Int(c[0]), FileManager.default.fileExists(atPath: String(format: "%@/%05d.jpg", dir, n)) else { return nil }
            return [String(format: "%05d.jpg", n), c[1], c[2]]
        }
        guard let data = try? JSONSerialization.data(withJSONObject: rows), let list = String(data: data, encoding: .utf8) else { throw PlanStop(why: "the film could not be read") }
        let page = """
        <!doctype html><meta charset=utf-8><title>\(name): what the task did</title>
        <style>body{margin:0;font:14px -apple-system,system-ui;background:#1d1d1f;color:#f5f5f7}header{display:flex;gap:12px;align-items:center;padding:10px 14px}input{flex:1}img{display:block;max-width:100%;margin:0 auto}#t{opacity:.7;white-space:nowrap}#l{padding:0 14px 10px;font-family:ui-monospace,monospace}</style>
        <header><span id=n></span><input id=s type=range min=0 value=0><span id=t></span></header><div id=l></div><img id=i>
        <script>const f=\(list),s=document.getElementById('s');s.max=Math.max(0,f.length-1);
        function show(k){const r=f[k];if(!r)return;i.src=r[0];l.textContent=r[2];t.textContent=new Date(r[1]).toLocaleTimeString();n.textContent=(k+1)+' of '+f.length;s.value=k}
        s.oninput=()=>show(+s.value);onkeydown=e=>{if(e.key=='ArrowRight')show(Math.min(f.length-1,+s.value+1));if(e.key=='ArrowLeft')show(Math.max(0,+s.value-1))};show(f.length-1)</script>
        """
        let path = "\(dir)/index.html"
        try page.write(toFile: path, atomically: true, encoding: .utf8)
        return "\(path)\nis the film of this screen: \(rows.count) picture\(rows.count == 1 ? "" : "s"), one after each step, with its line and time; a slider and the arrow keys go through them. It stays after the screen is stopped (the newest 20 films are kept)"
    }

    // MARK: jobs kept

    /// The person's own copy of the skill for a site or app, made from the shipped one or a start when there is none yet.
    func ownSkillPath(_ here: String) -> String {
        let path = "\(ownSkills)/\(skillKey(here)).skill"
        if !FileManager.default.fileExists(atPath: path) {
            try? FileManager.default.createDirectory(atPath: ownSkills, withIntermediateDirectories: true)
            let start = skillNamed(here).flatMap { try? String(contentsOfFile: $0.path, encoding: .utf8) } ?? """
            # \(skillKey(here))
            What a task learned here, in plain lines: where things are, what goes wrong and how to get past it.

            def example X Y
            # what the step does, in a few words
              click $1 $2
            end

            """
            FileManager.default.createFile(atPath: path, contents: start.data(using: .utf8), attributes: [.posixPermissions: 0o600])
        }
        return path
    }
    /// A plan that worked, kept as a step of its own in the skill of the site or app in front, which any later task runs by
    /// its name with no reading or thinking between its steps (a step of that name kept before is replaced).
    func saveJob(_ job: String, lines: [String], for named: String? = nil) throws -> String {
        guard job.range(of: "^[A-Za-z][A-Za-z0-9_-]*$", options: .regularExpression) != nil, !builtInSteps.contains(job.lowercased()) else {
            throw PlanStop(why: "a job's name is one word of letters, digits, - and _, and not a plan's own step such as click")
        }
        let here = named ?? skillHere()?.name ?? (lastEye ?? eye()).flatMap { URL(string: $0.url)?.host } ?? ""
        guard !skillKey(here).isEmpty else { throw PlanStop(why: "no site or app is in front to keep it for") }
        let path = ownSkillPath(here)
        var kept = ((try? String(contentsOfFile: path, encoding: .utf8)) ?? "").components(separatedBy: "\n")
        if let a = kept.firstIndex(where: { planWords($0.trimmingCharacters(in: .whitespaces)).prefix(2) == ["def", job] }) {
            let b = kept[a...].firstIndex { $0.trimmingCharacters(in: .whitespaces) == "end" } ?? (kept.count - 1)
            kept.removeSubrange(a...b)
        }
        let f = DateFormatter(); f.dateFormat = "d MMM yyyy"
        // (the plan's own `use` of this skill is no step of it)
        let body = lines.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty && !$0.hasPrefix("#") && planWords($0).first?.lowercased() != "use" }
        while kept.last?.isEmpty == true { kept.removeLast() }
        kept += ["", "def \(job)", "# a job that worked here, kept \(f.string(from: Date()))"] + body.map { "  " + $0 } + ["end", ""]
        try kept.joined(separator: "\n").write(toFile: path, atomically: true, encoding: .utf8)
        return "kept as the step `\(job)` of the skill for \(skillKey(here)): `screen \(name) replay \(job)` runs it again, its steps checked as a plan's, with no thinking between them"
    }

    /// The steps a plan knows by themselves; any other is a step of a skill's own.
    var builtInSteps: Set<String> { ["in", "use", "click", "drag", "stroke", "hover", "key", "type", "set", "scroll", "wait", "gone", "expect", "colour-at", "color-at", "js", "menu", "shot", "checkpoint", "restore"] }
    /// Whether a skill's own step draws: drags or strokes, or presses at the points it is given ($1), itself or through
    /// another of its steps. Only such a step is looked at to see whether it changed anything.
    func drawsIn(_ s: Skill, _ step: String, depth: Int) -> Bool {
        guard depth < 8, let d = s.defs[step] ?? s.defs[step.lowercased()] else { return false }
        return d.body.contains { line in
            let w = planWords(line), v = w.first?.lowercased() ?? ""
            if ["drag", "stroke"].contains(v) { return true }
            if v == "click" { return w.dropFirst().contains { $0.hasPrefix("$") } }
            return !builtInSteps.contains(v) && drawsIn(s, w.first ?? "", depth: depth + 1)
        }
    }

    // MARK: recording

    /// A step for the plan being recorded, as the screen's own words say it.
    func keep(_ line: String) {
        guard recorded != nil else { return }
        recorded!.append((Date(), line))
    }
    func recordAnswer(_ words: [String]) throws -> String {
        let first = words.first ?? ""
        if first == "start" {
            recorded = []; keyGuard.record(true)
            return "recording: each step the person takes on the screen with their hands on it (View screen's Take control), and each of yours, is kept as a line of a plan until `screen \(name) record stop FILE`, which writes it. Typing into a password field is never kept"
        }
        if first == "stop" {
            guard let got = recorded else { throw PlanStop(why: "nothing is being recorded: `screen \(name) record start` starts it") }
            let keys = keyGuard.record(false)
            recorded = nil
            var all = got.map { (at: $0.0, line: $0.1) }
            // the person's keys: letters run together as one `type`, other keys each a `key`, a password field's never kept
            var run = "", runAt = Date.distantPast
            func flush() { if !run.isEmpty { all.append((runAt, "type \(planQuote(run))")); run = "" } }
            for k in keys {
                if k.isSecret { flush(); if all.last?.line.hasPrefix("# typed into a password field") != true { all.append((k.at, "# typed into a password field: not kept")) }; continue }
                let mods = k.flags.intersection([.maskCommand, .maskControl, .maskAlternate])
                if mods.isEmpty, let name = keyName(k.code) { flush(); all.append((k.at, "key \(name)")); continue }
                if mods.isEmpty, !k.text.isEmpty, k.text.unicodeScalars.allSatisfy({ $0.value >= 32 }) { if run.isEmpty { runAt = k.at }; run += k.text; continue }
                flush()
                var combo = [String]()
                if k.flags.contains(.maskCommand) { combo.append("cmd") }; if k.flags.contains(.maskControl) { combo.append("ctrl") }
                if k.flags.contains(.maskAlternate) { combo.append("alt") }; if k.flags.contains(.maskShift) { combo.append("shift") }
                let base = keyName(k.code) ?? (k.text.isEmpty ? "" : k.text.lowercased())
                if !base.isEmpty { all.append((k.at, "key \((combo + [base]).joined(separator: "+"))")) }
            }
            flush()
            all.sort { $0.at < $1.at }
            let body = ["# Recorded on the screen \(name), \(ISO8601DateFormatter().string(from: Date())): `screen NAME do FILE` runs it again.", "# Points are the screen's own; put `in css SELECTOR` first and change them to the page's own to make it a skill's step."] + all.map(\.line)
            guard words.count > 1 else { return body.joined(separator: "\n") }
            let path = words[1].hasPrefix("/") ? words[1] : FileManager.default.currentDirectoryPath + "/" + words[1]
            try? FileManager.default.createDirectory(atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
            guard FileManager.default.createFile(atPath: path, contents: (body.joined(separator: "\n") + "\n").data(using: .utf8)) else { throw PlanStop(why: "could not write \(path)") }
            return "wrote \(path): \(all.count) step\(all.count == 1 ? "" : "s")"
        }
        return recorded == nil ? "not recording: `screen \(name) record start` starts it" : "recording, \(recorded!.count) steps kept so far: `screen \(name) record stop FILE` writes them"
    }
    func planQuote(_ s: String) -> String { s.contains("\"") ? "'" + s + "'" : "\"" + s + "\"" }
    func keyName(_ code: CGKeyCode) -> String? {
        [36: "enter", 76: "enter", 48: "tab", 53: "escape", 51: "backspace", 117: "delete", 123: "left", 124: "right", 125: "down", 126: "up", 115: "home", 119: "end", 116: "pageup", 121: "pagedown"][Int(code)]
    }
    /// The line a step of the task's own is kept as while recording.
    func lineOf(_ req: [String: Any]) -> String? {
        func n(_ k: String) -> String { let v = (req[k] as? NSNumber)?.doubleValue ?? 0; return v == v.rounded() ? String(Int(v)) : String(v) }
        let words = req["words"] as? String
        switch req["do"] as? String ?? "" {
        case "click": return "click " + (words.map(planQuote) ?? "\(n("x")) \(n("y"))") + (req["double"] as? Bool == true ? " --double" : req["triple"] as? Bool == true ? " --triple" : "") + (req["right"] as? Bool == true ? " --right" : "")
        case "drag": return req["from"] != nil ? "drag \(planQuote(req["from"] as? String ?? "")) to \(planQuote(req["to"] as? String ?? ""))" : "drag \(n("x")),\(n("y")) \(n("x2")),\(n("y2"))"
        case "stroke": return "stroke " + ((req["points"] as? [[NSNumber]]) ?? []).map { "\($0[0]),\($0[1])" }.joined(separator: " ") + (req["smooth"] as? Bool == true ? " --smooth" : "")
        case "type": return req["quiet"] as? Bool == true ? "# typed a saved detail: not kept" : "type \(planQuote(req["text"] as? String ?? ""))"
        case "key": return "key " + (req["keys"] as? [String] ?? []).joined(separator: " ")
        case "set": return req["quiet"] as? Bool == true ? "# set a saved detail: not kept" : "set \(planQuote(words ?? "")) \(planQuote(req["value"] as? String ?? ""))"
        case "hover": return "hover " + (words.map(planQuote) ?? "\(n("x")) \(n("y"))")
        case "menu": return "menu " + (req["path"] as? [String] ?? []).joined(separator: " > ")
        case "js": return "js " + (req["code"] as? String ?? "")
        default: return nil
        }
    }
}

// MARK: - Start

var args = Array(CommandLine.arguments.dropFirst())
// (--json anywhere, but for words to type or a script, where only a last one counts)
if let i = args.lastIndex(of: "--json"), i == args.count - 1 || !(args.count > 1 && ["type", "js"].contains(args[1])) { args.remove(at: i); asJSON = true }
if args.isEmpty || ["-h", "--help", "help"].contains(args[0]) { print(usage); exit(args.isEmpty ? 2 : 0) }
func liveScreens() -> [(name: String, state: [String: Any])] {
    let names = ((try? FileManager.default.contentsOfDirectory(atPath: screensDir)) ?? []).filter { $0.hasSuffix(".json") && $0 != "allowed.json" }.map { String($0.dropLast(5)) }.sorted()
    return names.compactMap { n in readState(n).flatMap { st in (st["pid"] as? Int).map { isAlive(Int32($0)) } == true ? (n, st) : nil } }
}
if args[0] == "list" {
    let live = liveScreens()
    if asJSON { print(jsonLine(["ok": true, "code": 0, "screens": live.map { ["name": $0.name, "width": $0.state["width"] ?? 0, "height": $0.state["height"] ?? 0, "has": $0.state["has"] ?? "task"] }])); exit(0) }
    for (n, st) in live { print("\(n)\t\(st["width"] ?? 0)x\(st["height"] ?? 0)\t\(st["has"] ?? "task")") }
    exit(0)
}
// stop-all: every task screen of this Mac stopped at once, as the person's Stop all screens in the panel does; each task is told
// the person stopped it
if args[0] == "stop-all" {
    var stopped: [String] = []
    for (n, st) in liveScreens() {
        if request(n, ["do": "stop", "by": "person"]).res != nil { stopped.append(n) }
        else if let pid = st["pid"] as? Int { kill(Int32(pid), SIGTERM); stopped.append(n) }
    }
    let said = stopped.isEmpty ? "no task screen was open" : "stopped \(stopped.count) task screen\(stopped.count == 1 ? "" : "s"): \(stopped.joined(separator: ", "))"
    if asJSON { print(jsonLine(["ok": true, "code": 0, "text": said, "stopped": stopped])) } else { print(said) }
    exit(0)
}
// actions [N] [--screen NAME]: the last N things done on the task screens (20), from their saved log; NAME actions [N] is one
// screen's (10 Dec: a task's `screen NAME actions 300` was refused as a verb the screen does not know)
if args.count >= 2, args[1] == "actions", isName(args[0]) { args = ["actions"] + args.dropFirst(2) + ["--screen", args[0]] }
if args[0] == "actions" {
    var rest = Array(args.dropFirst()), only = ""
    if let i = rest.firstIndex(of: "--screen"), i + 1 < rest.count { only = rest[i + 1]; rest.removeSubrange(i...i + 1) }
    let most = Int(rest.first ?? "") ?? 20
    let text = ((try? String(contentsOfFile: "\(screensDir)/actions.1.log", encoding: .utf8)) ?? "") + ((try? String(contentsOfFile: "\(screensDir)/actions.log", encoding: .utf8)) ?? "")
    let all = text.split(separator: "\n").compactMap { (try? JSONSerialization.jsonObject(with: Data($0.utf8))) as? [String: Any] }.filter { only.isEmpty || $0["screen"] as? String == only }
    let last = Array(all.suffix(max(1, most)))
    if asJSON { print(jsonLine(["ok": true, "code": 0, "actions": last])); exit(0) }
    if last.isEmpty { print("nothing was done on a task screen yet (the log is \(screensDir)/actions.log)"); exit(0) }
    for o in last {
        let what = ["words", "keys", "path", "app", "url", "text", "script", "what", "by"].compactMap { k -> String? in
            guard let v = o[k] else { return nil }
            return (v as? [Any]).map { $0.map { "\($0)" }.joined(separator: k == "path" ? " > " : " ") } ?? "\(v)"
        }.first ?? (o["x"] != nil ? "at \(o["x"]!),\(o["y"] ?? 0)" : "")
        let how = o["code"] as? Int == 7 ? "held for the person's press" : o["ok"] as? Bool == true ? "done" : "failed"
        print("\(o["at"] ?? "")  \(o["screen"] ?? "")  \(o["do"] ?? "") \(oneLine(what, 120))  (\(how)) \(oneLine(o["said"] as? String ?? "", 140))")
    }
    exit(0)
}
// allowed [--forget APP|FOLDER]: the apps and folders a task screen may open without asking, the built-in ones and those the
// person allowed on a card
if args[0] == "allowed" {
    if args.count == 3, args[1] == "--forget" { print(forget(args[2]) ? "\(args[2]) is off the list: a screen asks the person again before it opens it" : "\(args[2]) is not among what the person allowed"); exit(0) }
    let mine = personAllowed()
    if asJSON { print(jsonLine(["ok": true, "code": 0, "apps": builtInApps.sorted(), "folders": builtInFolders, "allowedApps": mine.apps.sorted(), "allowedFolders": mine.folders.sorted(), "allowedFiles": mine.files.sorted()])); exit(0) }
    print("apps a task screen opens without asking: \(builtInApps.sorted().joined(separator: ", ")), and an app a task built itself")
    print("folders it opens files in without asking: \(builtInFolders.map(tilde).joined(separator: ", "))")
    print("allowed by the person: \(mine.apps.isEmpty && mine.folders.isEmpty && mine.files.isEmpty ? "nothing yet" : (mine.apps.sorted() + mine.folders.map(tilde).sorted() + mine.files.map(tilde).sorted()).joined(separator: ", "))")
    print("anything else waits for the person's press on a card that allows it, once, for good")
    exit(0)
}
// person: where the person's own mouse is and which app they have in front, for a test that neither moved
if args[0] == "person" {
    let p = CGEvent(source: nil)?.location ?? .zero
    let front = NSWorkspace.shared.frontmostApplication
    print("mouse \(Int(p.x)),\(Int(p.y)) front \(front?.localizedName ?? "none")")
    print("front-pid \(front?.processIdentifier ?? 0)")
    exit(0)
}
if args[0] == "check" {
    let records = CGPreflightScreenCaptureAccess(), controls = AXIsProcessTrusted(), browser = MainActor.assumeIsolated { Screen.browserApp() }
    print("takes pictures of the screen: \(records ? "yes" : "no, allow it in System Settings, Privacy & Security, Screen & System Audio Recording")")
    print("clicks and types in apps: \(controls ? "yes" : "no, allow it in System Settings, Privacy & Security, Accessibility")")
    print("browser: \(browser?.path ?? "none, install one with `npx playwright install chromium`")")
    // the Mac's own parts it leans on that Apple does not publish: without the virtual display there is no screen; without the
    // others a press goes through accessibility, and a window on a desktop that does not show is not found
    let missing = [("a hand's press sent to one app", postHand != nil && postRecord != nil && setHandField != nil), ("windows on a hidden desktop", axByToken != nil && axWindowOf != nil), ("an app's Save box helper", responsibleFor != nil), ("the virtual display", NSClassFromString("CGVirtualDisplay") != nil)].filter { !$0.1 }.map(\.0)
    print("unpublished Mac parts it uses: \(missing.isEmpty ? "all there" : "missing \(missing.joined(separator: ", "))")")
    exit(records && browser != nil ? 0 : 1)
}
// reap NAME PID: started by `start`, outside its group. Should that program be killed outright, its screen goes with it and
// whatever was open there would land on the person's screen: this closes those apps instead, and clears the screen's files
// `grab DISPLAY`: the picture of one display as it stands, its width and height and then its pixels, written to its output.
// A screen's own program asks a copy of itself for it when the Mac gives that program no picture (see picture()).
if args.first == "grab", args.count == 2, let d = UInt32(args[1]) {
    guard let img = displayImage?(d)?.takeRetainedValue(), img.width > 1 else { exit(1) }
    let w = img.width, h = img.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    guard let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { exit(1) }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    var out = Data("\(w) \(h)\n".utf8); out.append(contentsOf: px)
    FileHandle.standardOutput.write(out)
    exit(0)
}
if args[0] == "reap", args.count == 3, isName(args[1]), let daemon = Int32(args[2]) {
    setsid()
    let kq = kqueue()
    var ev = kevent(ident: UInt(daemon), filter: Int16(EVFILT_PROC), flags: UInt16(EV_ADD | EV_ONESHOT), fflags: UInt32(truncatingIfNeeded: NOTE_EXIT), data: 0, udata: nil)
    if kevent(kq, &ev, 1, nil, 0, nil) == 0 { var out = kevent(); _ = kevent(kq, nil, 0, &out, 1, nil) }
    let pids = ((try? String(contentsOfFile: pidsPath(args[1]), encoding: .utf8)) ?? "").split(separator: "\n").compactMap { Int32($0) }.filter { isAlive($0) }
    for p in pids { kill(p, SIGTERM) }
    for _ in 0..<30 where pids.contains(where: { isAlive($0) }) { usleep(100_000) }
    for p in pids where isAlive(p) { kill(p, SIGKILL) }
    if let st = readState(args[1]), (st["pid"] as? Int).map({ Int32($0) }) == daemon { unlink(statePath(args[1])); unlink(socketPath(args[1])) }
    unlink(pidsPath(args[1])); unlink("\(screensDir)/\(args[1]).console.log")
    if let own = ownProgram { removeOwn(own) }
    keepCopy("\(screensDir)/\(args[1]).browser")
    exit(0)
}
guard args.count >= 2, isName(args[0]) else { fail("screen: say which screen and what to do, as in: screen NAME shot OUT.png\n" + usage, 2) }
let name = args[0], verb = args[1]
var rest = Array(args.dropFirst(2))
func flag(_ f: String) -> Bool { if let i = rest.firstIndex(of: f) { rest.remove(at: i); return true }; return false }
func option(_ f: String) -> String? { if let i = rest.firstIndex(of: f), i + 1 < rest.count { let v = rest[i + 1]; rest.removeSubrange(i...i + 1); return v }; return nil }
func numbers(_ n: Int) -> [Double] {
    guard rest.count >= n, rest.prefix(n).allSatisfy({ Double($0) != nil }) else { fail("screen: \(verb) takes \(n) numbers\n" + usage, 2) }
    return rest.prefix(n).map { Double($0)! }
}
func whole(_ p: String) -> String { p.hasPrefix("/") ? p : FileManager.default.currentDirectoryPath + "/" + p }

switch verb {
case "start":
    var size = CGSize(width: 1280, height: 800)
    if let s = option("--size") {
        let p = s.lowercased().split(separator: "x").compactMap { Double($0) }
        guard p.count == 2, p[0] >= 640, p[0] <= 2560, p[1] >= 480, p[1] <= 1600 else { fail("screen: a size is WIDTHxHEIGHT, from 640x480 to 2560x1600", 2) }
        size = CGSize(width: p[0], height: p[1])
    }
    asItsOwn(name)
    mark("started")
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    mark("an app")
    MainActor.assumeIsolated {
        let screen = Screen(name: name, size: size)
        screen.begin()
        app.run()
    }
case "shot":
    var req: [String: Any] = ["do": "shot", "marks": flag("--marks")]
    if let i = rest.firstIndex(of: "--box") {
        let n = rest[(i + 1)...].prefix(4).prefix(while: { Double($0) != nil }).map { Double($0)! }
        guard n.count == 4 else { fail("screen: --box takes X Y WIDTH HEIGHT, the part to outline", 2) }
        req["box"] = n; rest.removeSubrange(i...(i + 4))
    }
    if let i = rest.firstIndex(of: "--zoom") {
        let n = rest[(i + 1)...].prefix(4).prefix(while: { Double($0) != nil }).map { Double($0)! }
        guard n.count == 2 || n.count == 4 else { fail("screen: --zoom takes X Y, the middle of the part to draw large, and its width and height if not 320 by 200", 2) }
        req["zoom"] = n; rest.removeSubrange(i...(i + n.count))
    }
    if flag("--changed") { req["changed"] = true }
    if flag("--full") { req["full"] = true }
    if let b = option("--beside") { req["beside"] = whole(b) }
    if let i = rest.firstIndex(of: "--over") {
        let n = rest.count > i + 5 ? rest[(i + 2)...(i + 5)].compactMap { Double($0) } : []
        guard n.count == 4 else { fail("screen: --over takes a picture's file and X Y WIDTH HEIGHT, the part of the screen to lay it over", 2) }
        req["over"] = ["path": whole(rest[i + 1]), "box": n]; rest.removeSubrange(i...(i + 5))
    }
    if let o = option("--opacity"), var over = req["over"] as? [String: Any] { over["opacity"] = Double(o) ?? 0.4; req["over"] = over }
    guard rest.count == 1 else { fail("screen: shot takes the picture's file, OUT.png", 2) }
    req["path"] = whole(rest[0])
    ask(name, req)
case "look":
    let all = flag("--all"), gone = flag("--gone"), isWhole = flag("--whole")
    var secs = 0.0
    if let i = rest.firstIndex(of: "--wait") {
        secs = 10; rest.remove(at: i)
        if i < rest.count, let n = Double(rest[i]) { secs = n; rest.remove(at: i) }
    }
    if gone, rest.isEmpty { fail("screen: look --gone takes the words to wait for the going of", 2) }
    ask(name, ["do": "look", "words": rest.joined(separator: " "), "all": all, "wait": secs, "gone": gone, "whole": isWhole])
case "click":
    let right = flag("--right"), double = flag("--double"), triple = flag("--triple"), reader = flag("--reader"), pointer = flag("--pointer"), quiet = flag("--quiet")
    let with = ["shift", "cmd", "alt", "ctrl"].filter { flag("--" + $0) }, near = option("--near") ?? "", inPart = option("--in") ?? ""
    var req: [String: Any] = ["do": "click", "right": right, "double": double, "triple": triple, "reader": reader, "pointer": pointer, "quiet": quiet, "with": with, "near": near, "in": inPart]
    if rest.count == 2, rest.allSatisfy({ Double($0) != nil }) { req["x"] = Double(rest[0])!; req["y"] = Double(rest[1])! }
    else if !rest.isEmpty, Double(rest[0]) == nil { req["words"] = rest.joined(separator: " ") }
    else { fail("screen: click takes X Y, or the name of a part `look` reads\n" + usage, 2) }
    ask(name, req)
case "move":
    let n = numbers(2); ask(name, ["do": "move", "x": n[0], "y": n[1]])
case "hover":
    // (--quiet as click takes it: 10 Dec, `hover X Y --quiet` was refused as no X Y)
    let quiet = flag("--quiet")
    if rest.count == 2, rest.allSatisfy({ Double($0) != nil }) { ask(name, ["do": "hover", "x": Double(rest[0])!, "y": Double(rest[1])!, "quiet": quiet]) }
    guard !rest.isEmpty, Double(rest[0]) == nil else { fail("screen: hover takes X Y, or the name of a part `look` reads", 2) }
    ask(name, ["do": "hover", "words": rest.joined(separator: " "), "quiet": quiet])
case "set":
    // the last word is what it is set to, those before it name the part: set Country Portugal, set "Start date" 2026-12-25
    guard rest.count >= 2 else { fail("screen: set takes the name of a part and what to set it to, as in: set Volume 70, set \"Remember me\" on", 2) }
    ask(name, ["do": "set", "words": rest.dropLast().joined(separator: " "), "value": rest.last!])
case "tabs":
    ask(name, ["do": "tabs"])
case "tab":
    guard !rest.isEmpty else { fail("screen: tab takes a tab's number or words of its name: `screen NAME tabs` lists them", 2) }
    ask(name, ["do": "tab", "words": rest.joined(separator: " ")])
case "drag":
    let pointer = flag("--pointer"), quiet = flag("--quiet"), with = ["shift", "cmd", "alt", "ctrl"].filter { flag("--" + $0) }, inPart = option("--in") ?? ""
    if rest.count == 4, rest.allSatisfy({ Double($0) != nil }) { let n = numbers(4); ask(name, ["do": "drag", "x": n[0], "y": n[1], "x2": n[2], "y2": n[3], "pointer": pointer, "quiet": quiet, "with": with, "in": inPart]) }
    // a stroke through more points: drag X1 Y1 X2 Y2 X3 Y3 ... (a curve, a freehand line, up to 200 points)
    if rest.count >= 6, rest.count % 2 == 0, rest.allSatisfy({ Double($0) != nil }) {
        guard rest.count <= 400 else { fail("screen: a drag goes through at most 200 points: split the stroke in two", 2) }
        let n = rest.map { Double($0)! }
        ask(name, ["do": "drag", "path": stride(from: 0, to: n.count, by: 2).map { [n[$0], n[$0 + 1]] }, "x": n[0], "y": n[1], "x2": n[n.count - 2], "y2": n[n.count - 1], "pointer": pointer, "quiet": quiet, "with": with, "in": inPart])
    }
    // by name: drag "Write report" to Done
    guard let i = rest.firstIndex(of: "to"), i > 0, i < rest.count - 1 else { fail("screen: drag takes X1 Y1 X2 Y2 (more pairs for a stroke through them), or the names of two parts with `to` between them", 2) }
    ask(name, ["do": "drag", "from": rest[..<i].joined(separator: " "), "to": rest[(i + 1)...].joined(separator: " "), "pointer": pointer, "quiet": quiet, "with": with])
case "scroll":
    // scroll X Y DY [DX], or with no X Y the page itself; DY in pixels down, or top, end, 40%; --until WORDS: until they show
    let quiet = flag("--quiet"), until = option("--until") ?? ""
    func isWay(_ w: String) -> Bool { Double(w) != nil || ["top", "end", "up", "down"].contains(w) || (w.hasSuffix("%") && Double(w.dropLast()) != nil) }
    var req: [String: Any] = ["do": "scroll", "quiet": quiet, "until": until]
    if rest.count >= 2, Double(rest[0]) != nil, Double(rest[1]) != nil, rest.count >= 3 || !until.isEmpty { req["x"] = Double(rest[0])!; req["y"] = Double(rest[1])!; rest.removeFirst(2) }
    else {
        // or the list or area to scroll by its name: scroll Customers end
        var over: [String] = []
        while let w = rest.first, !isWay(w) { over.append(w); rest.removeFirst() }
        if !over.isEmpty { req["over"] = over.joined(separator: " ") }
    }
    guard rest.count <= 2, rest.allSatisfy(isWay), !rest.isEmpty || !until.isEmpty else { fail("screen: scroll takes X Y, or the name of the list or area, and how far down in pixels (or top, end, 40%), or only how far for the page itself; --until WORDS scrolls until they show\n" + usage, 2) }
    if let w = rest.first { if let d = Double(w) { req["dy"] = d } else if w == "up" { req["dy"] = -1.0 } else if w != "down" { req["to"] = w } }
    if rest.count > 1, let d = Double(rest[1]) { req["dx"] = d }
    ask(name, req)
case "type":
    let quiet = flag("--quiet")
    guard !rest.isEmpty else { fail("screen: type takes the words to type", 2) }
    ask(name, ["do": "type", "text": rest.joined(separator: " "), "quiet": quiet])
case "key":
    let quiet = flag("--quiet")
    guard !rest.isEmpty else { fail("screen: key takes keys, such as enter or cmd+a", 2) }
    ask(name, ["do": "key", "keys": rest, "quiet": quiet])
case "do":
    // a plan: a file of steps, one a line, or - for one on the input
    let keep = flag("--keep-going"), quiet = flag("--quiet"), from = Int(option("--from") ?? "1") ?? 1, shotTo = option("--shot").map(whole) ?? "", save = option("--save") ?? ""
    guard rest.count == 1 else { fail("screen: do takes a plan's file, or - for one on its input: one step a line, as `click 120 300`, `stroke 10,10 40,30 80,20`, `key enter`\n" + usage, 2) }
    let plan: String
    if rest[0] == "-" { plan = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8) ?? "" }
    else if let t = try? String(contentsOfFile: rest[0], encoding: .utf8) { plan = t }
    else { fail("screen: could not read the plan \(rest[0])", 2) }
    // (how far it has got, a line when that changes, as a long command says it)
    if !asJSON {
        let progress = "\(screensDir)/\(name).plan"
        Thread.detachNewThread {
            var said = ""
            while true {
                usleep(2_000_000)
                if let t = try? String(contentsOfFile: progress, encoding: .utf8), !t.isEmpty, t != said { said = t; print("progress: \(t.trimmingCharacters(in: .whitespacesAndNewlines)) steps of the plan done"); fflush(stdout) }
            }
        }
    }
    ask(name, ["do": "do", "plan": plan, "from": from, "keep": keep, "quiet": quiet, "shot": shotTo, "save": save])
case "replay":
    // a job kept with `do --save`, run again as a plan of one step: the skill's of the site or app in front, or of --on SITE
    let on = option("--on") ?? "", quiet = flag("--quiet")
    guard !rest.isEmpty else { fail("screen: replay takes a job's name, kept with `do PLAN --save NAME`, and its words if it takes any; --on SITE for the skill of a site not in front", 2) }
    ask(name, ["do": "do", "plan": (on.isEmpty ? "" : "use \(on)\n") + rest.joined(separator: " "), "from": 1, "keep": false, "quiet": quiet, "shot": ""])
case "film":
    ask(name, ["do": "film"])
case "stroke":
    let quiet = flag("--quiet")
    guard rest.count >= 2 else { fail("screen: stroke takes two points or more, X,Y X,Y ..., and --smooth for a curve through them, --in PART for points inside a part", 2) }
    ask(name, ["do": "stroke", "words": rest, "quiet": quiet])
case "colour-at", "color-at":
    guard !rest.isEmpty else { fail("screen: colour-at takes points, X,Y X,Y ..., or a part, and --in PART for points inside a part", 2) }
    ask(name, ["do": "colour-at", "words": rest])
case "skill", "record", "checkpoint", "restore":
    ask(name, ["do": verb, "words": rest])
case "accounts":
    ask(name, ["do": "accounts"])
case "browser":
    let isNew = flag("--new"), who = option("--as") ?? ""
    if !who.isEmpty { ask(name, rest.isEmpty ? ["do": "browser", "as": who] : ["do": "browser", "url": rest[0].contains(":") ? rest[0] : "https://" + rest[0], "new": isNew, "as": who]) }
    ask(name, rest.isEmpty ? ["do": "browser"] : ["do": "browser", "url": rest[0].contains(":") ? rest[0] : "https://" + rest[0], "new": isNew])
case "aim":
    guard let req = aimRequest(rest) else { fail("screen: aim takes click, key, type or js and what that takes, as in: screen \(name) aim click Send\n" + usage, 2) }
    ask(name, req)
case "js":
    guard !rest.isEmpty else { fail("screen: js takes the code to run", 2) }
    ask(name, ["do": "js", "code": rest.joined(separator: " ")])
case "menu":
    // menu File > Export > Song, or File Export Song when no item's name has a space: the words between each > are one name
    let quiet = flag("--quiet"), line = rest.joined(separator: " ")
    let path = line.contains(">") ? line.split(separator: ">").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } : rest
    ask(name, ["do": "menu", "path": path, "quiet": quiet])
case "app":
    guard !rest.isEmpty else { fail("screen: app takes the app's name or path", 2) }
    ask(name, ["do": "app", "app": rest[0], "args": Array(rest.dropFirst())])
case "view":
    let control = flag("--control"); let title = option("--title") ?? ""
    ask(name, ["do": "view", "control": control, "title": title])
case "person-sees":
    // for tests: whether the person's window shows the screen and not black, and that picture written to a file when one is named
    ask(name, ["do": "person-sees", "path": rest.first.map(whole) ?? ""])
case "person-click":
    // for tests: a press of the person's on their window's picture, X Y from its top left, played as a real one is
    let right = flag("--right"), double = flag("--double"); let n = numbers(2)
    ask(name, ["do": "person-click", "x": n[0], "y": n[1], "right": right, "double": double])
case "person-type":
    // for tests: the person's own keyboard, typing into the app in front, refused unless that app is the screen's
    guard !rest.isEmpty else { fail("screen: person-type takes the words to type", 2) }
    ask(name, ["do": "person-type", "text": rest.joined(separator: " ")])
case "person-stray":
    // for tests: an app of the screen in front by itself and a key of the person's just then
    ask(name, ["do": verb])
case "person-busy":
    // for tests: the person's own mouse pressed just as an app of the screen comes in front by itself; --elsewhere: not on a
    // window of theirs, during a step of the task's
    ask(name, ["do": verb, "on": flag("--elsewhere") ? "elsewhere" : "theirs"])
case "person-dock":
    // for tests: the person presses the Dock icon of an app of the screen; --hold S keeps what came of it S seconds
    let hold = Double(option("--hold") ?? "") ?? 0
    guard let app = rest.first else { fail("screen: person-dock takes an app's name", 2) }
    ask(name, ["do": verb, "app": app, "hold": hold])
case "log":
    let all = flag("--all")
    ask(name, ["do": "log", "all": all, "words": rest.joined(separator: " ")])
case "watch":
    let strip = option("--strip").map(whole) ?? "", place = Double(option("--place") ?? "1") ?? 1
    guard rest.count <= 1, rest.first.map({ Double($0) != nil }) ?? true else { fail("screen: watch takes how many seconds to watch, 2 when none is given, and --strip OUT.png for one picture of what moved", 2) }
    ask(name, ["do": "watch", "secs": Double(rest.first ?? "2") ?? 2, "strip": strip, "place": place])
case "windows", "info", "wait", "back", "stop", "person-close", "closing", "hide":
    ask(name, ["do": verb])
default:
    fail("screen: no such thing to do: \(verb)\n" + usage, 2)
}

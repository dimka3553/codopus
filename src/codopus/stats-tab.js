// Stats: Claude's records read into what is kept, the Stats tab and the leaderboard (the sums and drawing are in
// ../../mods/codopus/hooks/stats.tsx, which says what is kept and why)
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
var _this = this;
// ---- Stats: reading Claude's records ----
var jqPath = '';
// On Windows jq is no part of Git for Windows: the one on the PATH, else where winget puts the one Codopus's installer offers. Its
// program goes in a file there, as Windows' own quoting of a long argument full of quotes would not reach jq.exe whole
var jqPlaces = function ($) { return __awaiter(_this, void 0, void 0, function () {
    var local, _a;
    var _b;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0:
                if (!isWindows)
                    return [2 /*return*/, ['/usr/bin/jq', '/opt/homebrew/bin/jq', '/usr/local/bin/jq', 'jq']];
                _a = slashed;
                return [4 /*yield*/, $.env.get('LOCALAPPDATA').catch(function () { return undefined; })];
            case 1:
                local = _a.apply(void 0, [((_b = (_c.sent())) !== null && _b !== void 0 ? _b : '').trim()]);
                return [2 /*return*/, __spreadArray(['jq'], (local ? ["".concat(local, "/Microsoft/WinGet/Links/jq.exe")] : []), true)];
        }
    });
}); };
var jqProgram = '';
var jqProgramArgs = function ($) { return __awaiter(_this, void 0, void 0, function () {
    var file, _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                if (!isWindows)
                    return [2 /*return*/, [SUM_JQ]];
                file = "".concat(dir, "/stats/sum.jq");
                _a = jqProgram !== file;
                if (_a) return [3 /*break*/, 2];
                return [4 /*yield*/, readOr($, file)];
            case 1:
                _a = (_b.sent()) !== SUM_JQ;
                _b.label = 2;
            case 2:
                if (!_a) return [3 /*break*/, 5];
                return [4 /*yield*/, runOn($, ['mkdir', '-p', "".concat(dir, "/stats")]).catch(function () { return undefined; })];
            case 3:
                _b.sent();
                return [4 /*yield*/, $.fs.write(file, SUM_JQ)];
            case 4:
                _b.sent();
                jqProgram = file;
                _b.label = 5;
            case 5: return [2 /*return*/, ['-f', file]];
        }
    });
}); };
// No more than six jq at once, whichever chats they sum for: each is a process
var jqLine = [];
var jqBusy = 0;
function sumOf($, path) {
    return __awaiter(this, void 0, void 0, function () {
        var program, _i, _a, _b, jq, r, next;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    if (!(jqBusy >= 6)) return [3 /*break*/, 2];
                    return [4 /*yield*/, new Promise(function (go) { return jqLine.push(go); })];
                case 1:
                    _c.sent();
                    return [3 /*break*/, 3];
                case 2:
                    jqBusy += 1;
                    _c.label = 3;
                case 3:
                    _c.trys.push([3, , 12, 13]);
                    return [4 /*yield*/, jqProgramArgs($)];
                case 4:
                    program = _c.sent();
                    _i = 0;
                    if (!jqPath) return [3 /*break*/, 5];
                    _b = [jqPath];
                    return [3 /*break*/, 7];
                case 5: return [4 /*yield*/, jqPlaces($)];
                case 6:
                    _b = _c.sent();
                    _c.label = 7;
                case 7:
                    _a = _b;
                    _c.label = 8;
                case 8:
                    if (!(_i < _a.length)) return [3 /*break*/, 11];
                    jq = _a[_i];
                    return [4 /*yield*/, runOn($, __spreadArray(__spreadArray([jq, '-cnR', '--argjson', 'gap', String(GAP)], program, true), [path], false)).catch(function () { return undefined; })];
                case 9:
                    r = _c.sent();
                    if (!r || r.exitCode !== 0)
                        return [3 /*break*/, 10];
                    jqPath = jq;
                    return [2 /*return*/, parsed(r.stdout.trim(), { s: [], u: [], d: [] })];
                case 10:
                    _i++;
                    return [3 /*break*/, 8];
                case 11: throw new Error('jq');
                case 12:
                    next = jqLine.shift();
                    if (next)
                        next();
                    else
                        jqBusy -= 1;
                    return [7 /*endfinally*/];
                case 13: return [2 /*return*/];
            }
        });
    });
}
// Where a chat's records are: its own folder under the engine's projects folder (in ~/.claude, or in CLAUDE_CONFIG_DIR when the
// person keeps Claude Code elsewhere: until 0.2.281 only ~/.claude was looked in, and such a Mac counted nothing), found by its id
function chatFolderOf($, chatId) {
    return __awaiter(this, void 0, void 0, function () {
        var root, _a, _i, _b, entry;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    _a = "".concat;
                    return [4 /*yield*/, configDir($)];
                case 1:
                    root = _a.apply("", [_c.sent(), "/projects"]);
                    _i = 0;
                    return [4 /*yield*/, $.fs.list(root).catch(function () { return []; })];
                case 2:
                    _b = _c.sent();
                    _c.label = 3;
                case 3:
                    if (!(_i < _b.length)) return [3 /*break*/, 6];
                    entry = _b[_i];
                    if (entry.kind !== 'dir')
                        return [3 /*break*/, 5];
                    return [4 /*yield*/, $.fs.stat("".concat(root, "/").concat(entry.name, "/").concat(chatId, ".jsonl")).catch(function () { return undefined; })];
                case 4:
                    if (_c.sent())
                        return [2 /*return*/, "".concat(root, "/").concat(entry.name)];
                    _c.label = 5;
                case 5:
                    _i++;
                    return [3 /*break*/, 3];
                case 6: return [2 /*return*/, ''];
            }
        });
    });
}
// The chats the mod has kept work for (finished/<chat id>.json), and this one
function chatsKept($, memory, chatId) {
    return __awaiter(this, void 0, void 0, function () {
        var kept;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, $.fs.list("".concat(memory, "/finished")).catch(function () { return []; })];
                case 1:
                    kept = (_a.sent()).map(function (e) { var _a, _b; return (_b = (_a = /^(.+)\.json$/.exec(e.name)) === null || _a === void 0 ? void 0 : _a[1]) !== null && _b !== void 0 ? _b : ''; }).filter(Boolean);
                    return [2 /*return*/, __spreadArray([], new Set(__spreadArray([chatId], kept, true)), true)];
            }
        });
    });
}
var statsText = function ($, path) { return $.fs.read(path).then(function (text) { return String(text); }, function () { return ''; }); };
// ---- Stats: the kept files ----
// A map kept across files that each stay well under the 4 MB the engine reads and writes whole: <base>.json, then <base>.1.json and
// so on. The first says how many there are and holds what goes with the whole map (`head`). An entry stays in its file while that
// has room, so a change writes one file. `e` is the keeping's own mark (all.json's): a file with another is from a keeping that
// was started over, and reads as empty
var PART_MOST = 1500000;
var partPath = function (base, i) { return (i ? "".concat(base, ".").concat(i, ".json") : "".concat(base, ".json")); };
function shardsRead($, base, epoch, head) {
    return __awaiter(this, void 0, void 0, function () {
        var kept, text, first, rest, parts;
        var _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    kept = { base: base, head: head, of: new Map(), home: new Map(), lens: new Map(), sizes: [0], dirty: new Set(), isBroken: false };
                    return [4 /*yield*/, statsText($, partPath(base, 0))];
                case 1:
                    text = _c.sent();
                    if (!text)
                        return [2 /*return*/, kept];
                    first = parsed(text, undefined);
                    if (!first || typeof first !== 'object')
                        return [2 /*return*/, ((kept.isBroken = true), kept)];
                    if (first.v !== CACHE_V || first.e !== epoch)
                        return [2 /*return*/, kept];
                    return [4 /*yield*/, Promise.all(Array.from({ length: Math.max(0, ((_a = first.n) !== null && _a !== void 0 ? _a : 1) - 1) }, function (_, i) { return statsText($, partPath(base, i + 1)); }))];
                case 2:
                    rest = _c.sent();
                    parts = __spreadArray([first], rest.map(function (one) { return parsed(one, undefined); }), true);
                    if (parts.some(function (one) { return !one || one.v !== CACHE_V || one.e !== epoch; }))
                        return [2 /*return*/, ((kept.isBroken = true), kept)];
                    kept.head = (_b = first.head) !== null && _b !== void 0 ? _b : head;
                    kept.sizes = __spreadArray([text.length], rest.map(function (one) { return one.length; }), true);
                    parts.forEach(function (part, i) {
                        var _a;
                        for (var _i = 0, _b = Object.entries((_a = part === null || part === void 0 ? void 0 : part.of) !== null && _a !== void 0 ? _a : {}); _i < _b.length; _i++) {
                            var _c = _b[_i], key = _c[0], value = _c[1];
                            (kept.of.set(key, value), kept.home.set(key, i));
                        }
                    });
                    return [2 /*return*/, kept];
            }
        });
    });
}
var shardSet = function (kept, key, value) {
    var _a, _b, _c;
    var home = kept.home.get(key);
    var was = kept.of.get(key);
    if (home !== undefined)
        ((kept.sizes[home] = ((_a = kept.sizes[home]) !== null && _a !== void 0 ? _a : 0) - (was === undefined ? 0 : ((_b = kept.lens.get(key)) !== null && _b !== void 0 ? _b : JSON.stringify(was).length + key.length + 4))), kept.dirty.add(home));
    if (value === undefined)
        return void (kept.of.delete(key), kept.home.delete(key), kept.lens.delete(key));
    var len = JSON.stringify(value).length + key.length + 4;
    // Where it was while that file has room, else the first with room (an empty one takes anything), else a new one
    var fits = function (i) { var _a, _b; return ((_a = kept.sizes[i]) !== null && _a !== void 0 ? _a : 0) + len <= PART_MOST || ((_b = kept.sizes[i]) !== null && _b !== void 0 ? _b : 0) < 100; };
    var found = home !== undefined && fits(home) ? home : kept.sizes.findIndex(function (_, i) { return fits(i); });
    var at = found < 0 ? (kept.dirty.add(0), kept.sizes.push(0) - 1) : found;
    (kept.of.set(key, value), kept.home.set(key, at), kept.lens.set(key, len), (kept.sizes[at] = ((_c = kept.sizes[at]) !== null && _c !== void 0 ? _c : 0) + len), kept.dirty.add(at));
};
function shardsWrite($, kept, epoch) {
    return __awaiter(this, void 0, void 0, function () {
        var _i, _a, i, of, _b, _c, _d, key, at;
        return __generator(this, function (_e) {
            switch (_e.label) {
                case 0:
                    _i = 0, _a = __spreadArray([], kept.dirty, true).sort(function (a, b) { return a - b; });
                    _e.label = 1;
                case 1:
                    if (!(_i < _a.length)) return [3 /*break*/, 4];
                    i = _a[_i];
                    of = {};
                    for (_b = 0, _c = kept.home; _b < _c.length; _b++) {
                        _d = _c[_b], key = _d[0], at = _d[1];
                        if (at === i)
                            of[key] = kept.of.get(key);
                    }
                    return [4 /*yield*/, $.fs.write(partPath(kept.base, i), JSON.stringify(i ? { v: CACHE_V, e: epoch, of: of } : { v: CACHE_V, e: epoch, n: kept.sizes.length, head: kept.head, of: of }))];
                case 2:
                    _e.sent();
                    _e.label = 3;
                case 3:
                    _i++;
                    return [3 /*break*/, 1];
                case 4:
                    kept.dirty.clear();
                    return [2 /*return*/];
            }
        });
    });
}
var headNew = function () { return ({ folder: '', cells: {}, months: [] }); };
// stats/all.json: the keeping's mark; when the chats were last looked at, and all of them; where the look at a few quiet chats
// each time has got to; how many chats are counted; the chats changed in the last two days; every whole day's tokens and every
// whole month's sums, each with when its file was last written, so a copy held in a chat is known to be old; and how the months'
// files were made (`mv`): a keeping made before they held each helper's time has them made again from the chats' files, once
// (nothing is summed again)
var MONTHS_V = 2;
var allNew = function (now) { return ({ v: CACHE_V, mv: MONTHS_V, epoch: "".concat(now.toString(36)).concat(Math.floor(Math.random() * 1e9).toString(36)), at: 0, swept: 0, cursor: '', counted: 0, recent: {}, days: {}, months: {} }); };
function allRead($, memory) {
    return __awaiter(this, void 0, void 0, function () {
        var all, _a;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    _a = parsed;
                    return [4 /*yield*/, statsText($, "".concat(memory, "/stats/all.json"))];
                case 1:
                    all = _a.apply(void 0, [_b.sent(), undefined]);
                    return [2 /*return*/, all && all.v === CACHE_V && typeof all.epoch === 'string' && all.days && all.months ? all : undefined];
            }
        });
    });
}
var statsOpen = { epoch: '', days: new Map(), months: new Map() };
var statsOpened = function (open, at, one, most) {
    open.delete(at);
    open.set(at, one);
    for (var _i = 0, _a = open.keys(); _i < _a.length; _i++) {
        var old = _a[_i];
        if (open.size > most)
            open.delete(old);
    }
    return one;
};
// A file all.json counts on that is gone or cut short: the keeping is started over (refreshNow)
var KEPT_BROKEN = 'kept files unreadable';
function dayRead($, memory, all, day) {
    return __awaiter(this, void 0, void 0, function () {
        var rev, open, rows;
        var _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    if (statsOpen.epoch !== all.epoch)
                        ((statsOpen.epoch = all.epoch), statsOpen.days.clear(), statsOpen.months.clear());
                    rev = (_b = (_a = all.days[day]) === null || _a === void 0 ? void 0 : _a.rev) !== null && _b !== void 0 ? _b : 0;
                    open = statsOpen.days.get(day);
                    if (open && open.rev === rev)
                        return [2 /*return*/, open.rows];
                    return [4 /*yield*/, shardsRead($, "".concat(memory, "/stats/days/").concat(day), all.epoch, null)];
                case 1:
                    rows = _c.sent();
                    if (rows.isBroken || (rev && !rows.of.size))
                        throw new Error(KEPT_BROKEN);
                    return [2 /*return*/, statsOpened(statsOpen.days, day, { rev: rev, rows: rows }, 8).rows];
            }
        });
    });
}
function monthRead($, memory, all, month) {
    return __awaiter(this, void 0, void 0, function () {
        var rev, open, kept;
        var _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    if (statsOpen.epoch !== all.epoch)
                        ((statsOpen.epoch = all.epoch), statsOpen.days.clear(), statsOpen.months.clear());
                    rev = (_b = (_a = all.months[month]) === null || _a === void 0 ? void 0 : _a.rev) !== null && _b !== void 0 ? _b : 0;
                    open = statsOpen.months.get(month);
                    if (open && open.rev === rev)
                        return [2 /*return*/, open];
                    return [4 /*yield*/, shardsRead($, "".concat(memory, "/stats/months/").concat(monthName(month)), all.epoch, null)];
                case 1:
                    kept = _c.sent();
                    if (kept.isBroken || (rev && !kept.of.size))
                        throw new Error(KEPT_BROKEN);
                    return [2 /*return*/, statsOpened(statsOpen.months, month, { rev: rev, kept: kept }, 30)];
            }
        });
    });
}
var monthPieces = function (open) { var _a; return ((_a = open.read) !== null && _a !== void 0 ? _a : (open.read = { pieces: __spreadArray([], open.kept.of, true).flatMap(function (_a) {
        var chat = _a[0], one = _a[1];
        return one.p.map(function (row) { return rowPiece(chat, row); });
    }), turns: __spreadArray([], open.kept.of.values(), true).flatMap(function (one) { return one.t; }) })); };
// ---- Stats: Claude's records, looked at again ----
// One chat at a time looks: a folder made in one step, which only one can make, holding when its maker last wrote to it. One left
// by a chat that closed mid-look is taken over after LOCK_STALE
var LOCK_STALE = 90000;
function statsLock($, memory, now) {
    return __awaiter(this, void 0, void 0, function () {
        var lock, take, _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    lock = "".concat(memory, "/stats/lock");
                    take = function () {
                        return runOn($, ['/bin/sh', '-c', 'mkdir -p "$1/chats" "$1/days" "$1/months" && mkdir "$2" 2>/dev/null && printf %s "$3" > "$2/at"', 'sh', "".concat(memory, "/stats"), lock, String(now)], { timeoutMs: 5000 }).then(function (r) { return r.exitCode === 0; }, function () { return false; });
                    };
                    return [4 /*yield*/, take()];
                case 1:
                    if (_c.sent())
                        return [2 /*return*/, true];
                    _a = now;
                    _b = Number;
                    return [4 /*yield*/, statsText($, "".concat(lock, "/at"))];
                case 2:
                    if (_a - _b.apply(void 0, [_c.sent()]) < LOCK_STALE)
                        return [2 /*return*/, false];
                    return [4 /*yield*/, runOn($, ['rm', '-rf', lock], { timeoutMs: 5000 }).catch(function () { return undefined; })];
                case 3:
                    _c.sent();
                    return [2 /*return*/, take()];
            }
        });
    });
}
function whatOf($, f, flowTitle) {
    return __awaiter(this, void 0, void 0, function () {
        var meta, _a;
        var _b, _c, _d;
        return __generator(this, function (_e) {
            switch (_e.label) {
                case 0:
                    if (f.key === 'chat')
                        return [2 /*return*/, { kind: 'chat', parent: '', title: 'This chat', fin: false }];
                    _a = parsed;
                    return [4 /*yield*/, statsText($, f.path.replace(/\.jsonl$/, '.meta.json'))];
                case 1:
                    meta = _a.apply(void 0, [_e.sent(), {}]);
                    if (f.flow)
                        return [2 /*return*/, { kind: 'flow', parent: f.flow, title: flowTitle, fin: Boolean(meta.finished), flow: f.flow }];
                    return [2 /*return*/, { kind: ((_b = meta.spawnDepth) !== null && _b !== void 0 ? _b : 1) > 1 ? 'helper' : 'work', parent: (_c = meta.parentAgentId) !== null && _c !== void 0 ? _c : '', title: (_d = meta.description) !== null && _d !== void 0 ? _d : 'Background task', fin: Boolean(meta.finished) }];
            }
        });
    });
}
// A chat as looked at: its file with what changed put in, the days whose responses changed (each transcript's of that day, or
// none), whether anything of it changed, when its newest transcript was written, and whether it had a thread of its own before
var OLD_KEPT_FOR = 3 * 86400000;
var HOUR = 3600000;
// Looks at one chat's transcripts: one whose file is as it was is not read, and one that changed is summed again, once. A
// transcript no longer there keeps what was kept of it. `isThorough` also reads again what an unfinished one that has been quiet
// for an hour says it was, and looks again for a chat whose records were not found
function chatCheck($_1, memory_1, chatId_1, hint_1, epoch_1, now_1, isThorough_1) {
    return __awaiter(this, arguments, void 0, function ($, memory, chatId, hint, epoch, now, isThorough, isRemade) {
        var index, oldPath, carried, _a, _b, old, checked, head, left, mainAt, folder, main, _i, _c, known, isSought, _d, subs, flowDirs, listed, _e, _f, files, flowTitle, _g, flowDirs_1, name_1, _h, _j, _k, _l, look, at;
        var _this = this;
        var _m;
        if (isRemade === void 0) { isRemade = false; }
        return __generator(this, function (_o) {
            switch (_o.label) {
                case 0: return [4 /*yield*/, shardsRead($, "".concat(memory, "/stats/chats/").concat(chatId), epoch, headNew())
                    // Sums kept the old way (stats/<chat>.json) are carried over the first time: none of what they hold is summed again. The file
                    // is left as it is, as a chat still on an older Codopus goes on reading and writing it, and removed once nothing has for days
                ];
                case 1:
                    index = _o.sent();
                    oldPath = "".concat(memory, "/stats/").concat(chatId, ".json");
                    if (!index.of.size) return [3 /*break*/, 2];
                    _a = undefined;
                    return [3 /*break*/, 4];
                case 2:
                    _b = parsed;
                    return [4 /*yield*/, statsText($, oldPath)];
                case 3:
                    _a = _b.apply(void 0, [_o.sent(), undefined]);
                    _o.label = 4;
                case 4:
                    carried = _a;
                    old = (carried === null || carried === void 0 ? void 0 : carried.v) === 5 ? carried : undefined;
                    checked = { id: chatId, index: index, days: [], isChanged: false, last: 0, hadMain: index.of.has('chat') };
                    head = index.head;
                    if (old && !head.old)
                        ((head.old = 1), index.dirty.add(0));
                    if (!(isThorough && head.old && index.of.size)) return [3 /*break*/, 8];
                    return [4 /*yield*/, $.fs.stat(oldPath).catch(function () { return undefined; })];
                case 5:
                    left = _o.sent();
                    if (!(left && now - left.mtimeMs > OLD_KEPT_FOR)) return [3 /*break*/, 7];
                    return [4 /*yield*/, runOn($, ['rm', '-f', oldPath], { timeoutMs: 5000 }).catch(function () { return undefined; })];
                case 6:
                    _o.sent();
                    _o.label = 7;
                case 7:
                    if (!left || now - left.mtimeMs > OLD_KEPT_FOR)
                        ((head.old = undefined), index.dirty.add(0));
                    _o.label = 8;
                case 8:
                    mainAt = function (folder) { return (folder ? $.fs.stat("".concat(folder, "/").concat(chatId, ".jsonl")).catch(function () { return undefined; }) : Promise.resolve(undefined)); };
                    folder = hint;
                    return [4 /*yield*/, mainAt(folder)];
                case 9:
                    main = _o.sent();
                    _i = 0, _c = [head.folder, (_m = old === null || old === void 0 ? void 0 : old.folder) !== null && _m !== void 0 ? _m : ''];
                    _o.label = 10;
                case 10:
                    if (!(_i < _c.length)) return [3 /*break*/, 13];
                    known = _c[_i];
                    if (!(!main && known && known !== folder)) return [3 /*break*/, 12];
                    return [4 /*yield*/, mainAt((folder = known))
                        // A chat whose records were not found is looked for again a day later, so records that were elsewhere still come to count
                    ];
                case 11:
                    main = _o.sent();
                    _o.label = 12;
                case 12:
                    _i++;
                    return [3 /*break*/, 10];
                case 13:
                    isSought = !main && !head.folder && (isThorough || !head.sought || now - head.sought >= DAY);
                    if (!isSought) return [3 /*break*/, 16];
                    _d = mainAt;
                    return [4 /*yield*/, chatFolderOf($, chatId)];
                case 14: return [4 /*yield*/, _d.apply(void 0, [(folder = _o.sent())])];
                case 15:
                    main = _o.sent();
                    _o.label = 16;
                case 16:
                    if (!main)
                        folder = head.folder;
                    if (!folder) {
                        if (!head.sought || isSought)
                            ((head.sought = now), index.dirty.add(0));
                        return [2 /*return*/, checked];
                    }
                    if (head.folder !== folder || head.sought)
                        ((index.head = __assign(__assign({}, head), { folder: folder, sought: undefined })), index.dirty.add(0));
                    subs = "".concat(folder, "/").concat(chatId, "/subagents");
                    return [4 /*yield*/, $.fs.list("".concat(subs, "/workflows")).catch(function () { return []; })];
                case 17:
                    flowDirs = (_o.sent()).filter(function (e) { return e.kind === 'dir'; }).map(function (e) { return e.name; });
                    _e = [[]];
                    return [4 /*yield*/, $.fs.list(subs).catch(function () { return []; })];
                case 18:
                    _f = [__spreadArray.apply(void 0, _e.concat([(_o.sent()).map(function (e) { return (__assign(__assign({}, e), { dir: subs, flow: '' })); }), true]))];
                    return [4 /*yield*/, Promise.all(flowDirs.map(function (name) { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
                            switch (_a.label) {
                                case 0: return [4 /*yield*/, $.fs.list("".concat(subs, "/workflows/").concat(name)).catch(function () { return []; })];
                                case 1: return [2 /*return*/, (_a.sent()).map(function (e) { return (__assign(__assign({}, e), { dir: "".concat(subs, "/workflows/").concat(name), flow: name })); })];
                            }
                        }); }); }))];
                case 19:
                    listed = __spreadArray.apply(void 0, _f.concat([(_o.sent()).flat(), true])).filter(function (e) { return /^agent-\w+\.jsonl$/.test(e.name); });
                    files = __spreadArray(__spreadArray([], listed.map(function (e) { return ({ key: "".concat(e.flow ? "".concat(e.flow, "/") : '').concat(e.name.slice(0, -6)), path: "".concat(e.dir, "/").concat(e.name), size: e.size, mtime: e.mtimeMs, flow: e.flow }); }), true), (main ? [{ key: 'chat', path: "".concat(folder, "/").concat(chatId, ".jsonl"), size: main.size, mtime: main.mtimeMs, flow: '' }] : []), true);
                    flowTitle = new Map();
                    _g = 0, flowDirs_1 = flowDirs;
                    _o.label = 20;
                case 20:
                    if (!(_g < flowDirs_1.length)) return [3 /*break*/, 23];
                    name_1 = flowDirs_1[_g];
                    _j = (_h = flowTitle).set;
                    _k = [name_1];
                    _l = parsed;
                    return [4 /*yield*/, statsText($, "".concat(memory, "/flows/").concat(name_1, ".json"))];
                case 21:
                    _j.apply(_h, _k.concat([_l.apply(void 0, [_o.sent(), {}]).title || 'Workflow']));
                    _o.label = 22;
                case 22:
                    _g++;
                    return [3 /*break*/, 20];
                case 23:
                    look = function (f) { return __awaiter(_this, void 0, void 0, function () {
                        var was, isSame, what, _a, kept5, sum, _b, _c, kept, rows, _i, _d, day_1, _e, a, b;
                        var _f, _g, _h, _j;
                        return __generator(this, function (_k) {
                            switch (_k.label) {
                                case 0:
                                    was = index.of.get(f.key);
                                    isSame = was !== undefined && was.size === f.size && was.mtime === f.mtime;
                                    if (!(was && isSame && f.key !== 'chat' && (was.fin || (!isThorough && now - f.mtime > HOUR)))) return [3 /*break*/, 1];
                                    _a = __assign({ kind: was.kind, parent: was.parent, title: f.flow ? ((_f = flowTitle.get(f.flow)) !== null && _f !== void 0 ? _f : 'Workflow') : was.title, fin: was.fin }, (was.flow ? { flow: was.flow } : {}));
                                    return [3 /*break*/, 3];
                                case 1: return [4 /*yield*/, whatOf($, f, (_g = flowTitle.get(f.flow)) !== null && _g !== void 0 ? _g : 'Workflow')];
                                case 2:
                                    _a = _k.sent();
                                    _k.label = 3;
                                case 3:
                                    what = _a;
                                    if (was && isSame && was.kind === what.kind) {
                                        if (was.parent !== what.parent || was.title !== what.title || was.fin !== what.fin)
                                            (shardSet(index, f.key, __assign(__assign({}, was), what)), (checked.isChanged = true));
                                        return [2 /*return*/];
                                    }
                                    kept5 = (_h = old === null || old === void 0 ? void 0 : old.files) === null || _h === void 0 ? void 0 : _h[f.path];
                                    if (!(kept5 && kept5.size === f.size && kept5.mtime === f.mtime)) return [3 /*break*/, 4];
                                    _b = kept5.sum;
                                    return [3 /*break*/, 6];
                                case 4: return [4 /*yield*/, sumOf($, f.path)];
                                case 5:
                                    _b = _k.sent();
                                    _k.label = 6;
                                case 6:
                                    sum = _b;
                                    _c = sumKept(sum, what, f.size, f.mtime), kept = _c.kept, rows = _c.rows;
                                    for (_i = 0, _d = new Set(__spreadArray(__spreadArray([], Object.keys((_j = was === null || was === void 0 ? void 0 : was.days) !== null && _j !== void 0 ? _j : {}), true), Object.keys(kept.days), true)); _i < _d.length; _i++) {
                                        day_1 = _d[_i];
                                        _e = [was === null || was === void 0 ? void 0 : was.days[day_1], kept.days[day_1]], a = _e[0], b = _e[1];
                                        if (!a || !b || a[0] !== b[0] || a[1] !== b[1])
                                            checked.days.push({ day: Number(day_1), key: "".concat(chatId, " ").concat(f.key), entry: rows.get(Number(day_1)) });
                                    }
                                    shardSet(index, f.key, kept);
                                    checked.isChanged = true;
                                    return [2 /*return*/];
                            }
                        });
                    }); };
                    at = 0;
                    _o.label = 24;
                case 24:
                    if (!(at < files.length)) return [3 /*break*/, 27];
                    return [4 /*yield*/, Promise.all(files.slice(at, at + 12).map(look))];
                case 25:
                    _o.sent();
                    _o.label = 26;
                case 26:
                    at += 12;
                    return [3 /*break*/, 24];
                case 27:
                    checked.last = files.reduce(function (last, f) { return Math.max(last, f.mtime); }, 0);
                    // (its months made again from what is kept of it)
                    if (isRemade && index.of.size)
                        checked.isChanged = true;
                    return [2 /*return*/, checked];
            }
        });
    });
}
// Puts what a few chats' looks found into the kept files: each changed day's responses and its tokens, each changed month's pieces
// and its sums, then all.json, then the chats' own files, in that order, so a look cut short is only made again
function statsApply($_1, memory_1, all_1, checked_1, now_1) {
    return __awaiter(this, arguments, void 0, function ($, memory, all, checked, now, isRemade) {
        var byDay, _i, checked_2, one, _a, _b, change_1, _c, byDay_1, _d, day_2, changes, rows_1, _e, changes_1, _f, key, entry, whole_1, _loop_1, _g, checked_3, one, months, _h, checked_4, one, _j, pieces, turns, next, _k, _l, month, open_1, _m, _o, month, _p, months_1, month, open_2, _q, pieces, turns, _r, checked_5, one, _s, _t, _u, id, last, _v, checked_6, one;
        var _w, _x, _y, _z, _0;
        if (isRemade === void 0) { isRemade = false; }
        return __generator(this, function (_1) {
            switch (_1.label) {
                case 0:
                    byDay = new Map();
                    for (_i = 0, checked_2 = checked; _i < checked_2.length; _i++) {
                        one = checked_2[_i];
                        for (_a = 0, _b = one.days; _a < _b.length; _a++) {
                            change_1 = _b[_a];
                            byDay.set(change_1.day, __spreadArray(__spreadArray([], ((_w = byDay.get(change_1.day)) !== null && _w !== void 0 ? _w : []), true), [change_1], false));
                        }
                    }
                    _c = 0, byDay_1 = byDay;
                    _1.label = 1;
                case 1:
                    if (!(_c < byDay_1.length)) return [3 /*break*/, 5];
                    _d = byDay_1[_c], day_2 = _d[0], changes = _d[1];
                    return [4 /*yield*/, dayRead($, memory, all, day_2)];
                case 2:
                    rows_1 = _1.sent();
                    for (_e = 0, changes_1 = changes; _e < changes_1.length; _e++) {
                        _f = changes_1[_e], key = _f.key, entry = _f.entry;
                        shardSet(rows_1, key, entry);
                    }
                    whole_1 = Object.fromEntries(rows_1.of);
                    if (rows_1.of.size)
                        all.days[day_2] = { rev: now, c: dayCells(whole_1, day_2) };
                    else
                        delete all.days[day_2];
                    _loop_1 = function (one) {
                        if (!changes.some(function (change) { return change.key.startsWith("".concat(one.id, " ")); }))
                            return "continue";
                        var own = dayCells(whole_1, day_2, -Infinity, one.id);
                        if (Object.keys(own).length)
                            one.index.head.cells[day_2] = own;
                        else
                            delete one.index.head.cells[day_2];
                        one.index.dirty.add(0);
                    };
                    for (_g = 0, checked_3 = checked; _g < checked_3.length; _g++) {
                        one = checked_3[_g];
                        _loop_1(one);
                    }
                    return [4 /*yield*/, shardsWrite($, rows_1, all.epoch)];
                case 3:
                    _1.sent();
                    statsOpened(statsOpen.days, day_2, { rev: (_y = (_x = all.days[day_2]) === null || _x === void 0 ? void 0 : _x.rev) !== null && _y !== void 0 ? _y : 0, rows: rows_1 }, 8);
                    _1.label = 4;
                case 4:
                    _c++;
                    return [3 /*break*/, 1];
                case 5:
                    months = new Set();
                    _h = 0, checked_4 = checked;
                    _1.label = 6;
                case 6:
                    if (!(_h < checked_4.length)) return [3 /*break*/, 12];
                    one = checked_4[_h];
                    // A chat none of whose transcripts are there any more keeps the pieces kept of it
                    if (!one.isChanged || !one.index.of.size)
                        return [3 /*break*/, 11];
                    _j = piecesKept(one.id, Object.fromEntries(one.index.of)), pieces = _j.pieces, turns = _j.turns;
                    next = monthsKept(pieces, turns);
                    _k = 0, _l = new Set(__spreadArray(__spreadArray([], one.index.head.months, true), next.keys(), true));
                    _1.label = 7;
                case 7:
                    if (!(_k < _l.length)) return [3 /*break*/, 10];
                    month = _l[_k];
                    return [4 /*yield*/, monthRead($, memory, all, month)];
                case 8:
                    open_1 = _1.sent();
                    if (JSON.stringify(open_1.kept.of.get(one.id)) === JSON.stringify(next.get(month)))
                        return [3 /*break*/, 9];
                    shardSet(open_1.kept, one.id, next.get(month));
                    open_1.read = undefined;
                    months.add(month);
                    _1.label = 9;
                case 9:
                    _k++;
                    return [3 /*break*/, 7];
                case 10:
                    one.index.head.months = __spreadArray([], next.keys(), true);
                    one.index.dirty.add(0);
                    _1.label = 11;
                case 11:
                    _h++;
                    return [3 /*break*/, 6];
                case 12:
                    // Every month's sums made again, those of chats whose files are gone too
                    if (isRemade)
                        for (_m = 0, _o = Object.keys(all.months); _m < _o.length; _m++) {
                            month = _o[_m];
                            months.add(Number(month));
                        }
                    _p = 0, months_1 = months;
                    _1.label = 13;
                case 13:
                    if (!(_p < months_1.length)) return [3 /*break*/, 17];
                    month = months_1[_p];
                    return [4 /*yield*/, monthRead($, memory, all, month)];
                case 14:
                    open_2 = _1.sent();
                    _q = monthPieces(open_2), pieces = _q.pieces, turns = _q.turns;
                    if (open_2.kept.of.size)
                        all.months[month] = { rev: now, part: partOf(piecesIn(pieces), turns, monthFrom(month), monthFrom(month + 1)) };
                    else
                        delete all.months[month];
                    open_2.rev = (_0 = (_z = all.months[month]) === null || _z === void 0 ? void 0 : _z.rev) !== null && _0 !== void 0 ? _0 : 0;
                    return [4 /*yield*/, shardsWrite($, open_2.kept, all.epoch)];
                case 15:
                    _1.sent();
                    _1.label = 16;
                case 16:
                    _p++;
                    return [3 /*break*/, 13];
                case 17:
                    for (_r = 0, checked_5 = checked; _r < checked_5.length; _r++) {
                        one = checked_5[_r];
                        if (one.index.of.has('chat') !== one.hadMain)
                            all.counted += one.hadMain ? -1 : 1;
                        if (one.last > now - 2 * DAY)
                            all.recent[one.id] = one.last;
                    }
                    for (_s = 0, _t = Object.entries(all.recent); _s < _t.length; _s++) {
                        _u = _t[_s], id = _u[0], last = _u[1];
                        if (last <= now - 2 * DAY)
                            delete all.recent[id];
                    }
                    if (!(byDay.size || months.size || checked.some(function (one) { return one.isChanged; }))) return [3 /*break*/, 19];
                    return [4 /*yield*/, $.fs.write("".concat(memory, "/stats/all.json"), JSON.stringify(all))];
                case 18:
                    _1.sent();
                    _1.label = 19;
                case 19:
                    _v = 0, checked_6 = checked;
                    _1.label = 20;
                case 20:
                    if (!(_v < checked_6.length)) return [3 /*break*/, 23];
                    one = checked_6[_v];
                    if (!one.index.dirty.size) return [3 /*break*/, 22];
                    return [4 /*yield*/, shardsWrite($, one.index, all.epoch)];
                case 21:
                    _1.sent();
                    _1.label = 22;
                case 22:
                    _v++;
                    return [3 /*break*/, 20];
                case 23: return [2 /*return*/];
            }
        });
    });
}
// The chats a look at all of them goes through. Every one the first time, and when `isThorough`. Else this chat, the chats open
// now or since the last look (each writes its beat every few seconds), those changed in the last day, those never looked at, and
// a few of the quiet ones in turn, so that each is looked at again within the hour
var STATS_BATCH = 4;
var SWEEP_EACH = 12;
var SWEEP_EVERY = 10 * 60000;
function chatsDue($, memory, chatId, all, now, isThorough) {
    return __awaiter(this, void 0, void 0, function () {
        var ids, have, _a, open, _b, sorted, after, turn;
        var _c;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0: return [4 /*yield*/, chatsKept($, memory, chatId)];
                case 1:
                    ids = _d.sent();
                    if (isThorough)
                        return [2 /*return*/, ids];
                    _a = Set.bind;
                    return [4 /*yield*/, $.fs.list("".concat(memory, "/stats/chats")).catch(function () { return []; })];
                case 2:
                    have = new (_a.apply(Set, [void 0, (_d.sent()).map(function (e) { var _a, _b; return (_b = (_a = /^(.+?)(?:\.\d+)?\.json$/.exec(e.name)) === null || _a === void 0 ? void 0 : _a[1]) !== null && _b !== void 0 ? _b : ''; }).filter(Boolean)]))();
                    _b = Set.bind;
                    return [4 /*yield*/, $.fs.list("".concat(memory, "/keep")).catch(function () { return []; })];
                case 3:
                    open = new (_b.apply(Set, [void 0, (_d.sent()).filter(function (e) { return e.name.endsWith('.beat') && e.mtimeMs > all.at - 5 * 60000; }).map(function (e) { return e.name.slice(0, -5); })]))();
                    sorted = __spreadArray([], ids, true).sort();
                    after = Math.max(0, sorted.findIndex(function (id) { return id > all.cursor; }));
                    turn = new Set(Array.from({ length: Math.min(SWEEP_EACH, sorted.length) }, function (_, i) { var _a; return (_a = sorted[(after + i) % sorted.length]) !== null && _a !== void 0 ? _a : ''; }));
                    all.cursor = (_c = __spreadArray([], turn, true).at(-1)) !== null && _c !== void 0 ? _c : '';
                    return [2 /*return*/, ids.filter(function (id) { var _a; return id === chatId || open.has(id) || !have.has(id) || ((_a = all.recent[id]) !== null && _a !== void 0 ? _a : 0) > now - DAY || turn.has(id); })];
            }
        });
    });
}
// Looks at Claude's records again and keeps what changed: this chat's alone, or the chats that may have changed. 'busy' when
// another chat is looking: what is kept is as new as that chat makes it
var statsLooking = Promise.resolve();
var statsRefresh = function ($, memory, chatId, hint, scope, now, isLooking) {
    if (isLooking === void 0) { isLooking = false; }
    var next = statsLooking.then(function () { return refreshNow($, memory, chatId, hint, scope, now, isLooking); });
    statsLooking = next.catch(function () { return undefined; });
    return next;
};
function refreshNow($, memory, chatId, hint, scope, now, isLooking) {
    return __awaiter(this, void 0, void 0, function () {
        var pass, had;
        var _this = this;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, statsLock($, memory, now)];
                case 1:
                    if (!(_a.sent()))
                        return [2 /*return*/, 'busy'];
                    pass = function (all, isNew) { return __awaiter(_this, void 0, void 0, function () {
                        var isThorough, isRemade, ids, _a, _b, saidAt, at, checked, clock, _c;
                        return __generator(this, function (_d) {
                            switch (_d.label) {
                                case 0:
                                    isThorough = scope === 'all' && (!all.swept || (isLooking && now - all.swept >= SWEEP_EVERY));
                                    isRemade = all.mv !== MONTHS_V;
                                    if (!isRemade) return [3 /*break*/, 2];
                                    return [4 /*yield*/, chatsKept($, memory, chatId)];
                                case 1:
                                    _a = _d.sent();
                                    return [3 /*break*/, 6];
                                case 2:
                                    if (!(scope === 'all')) return [3 /*break*/, 4];
                                    return [4 /*yield*/, chatsDue($, memory, chatId, all, now, isThorough)];
                                case 3:
                                    _b = _d.sent();
                                    return [3 /*break*/, 5];
                                case 4:
                                    _b = [chatId];
                                    _d.label = 5;
                                case 5:
                                    _a = _b;
                                    _d.label = 6;
                                case 6:
                                    ids = _a;
                                    saidAt = now;
                                    at = 0;
                                    _d.label = 7;
                                case 7:
                                    if (!(at < ids.length)) return [3 /*break*/, 13];
                                    return [4 /*yield*/, Promise.all(ids.slice(at, at + STATS_BATCH).map(function (id) { return chatCheck($, memory, id, id === chatId ? hint : '', all.epoch, now, isThorough || (scope === 'chat' && id === chatId), isRemade); }))];
                                case 8:
                                    checked = _d.sent();
                                    return [4 /*yield*/, statsApply($, memory, all, checked, now, isRemade && at + STATS_BATCH >= ids.length)
                                        // A long look says it is still at it, so no other chat takes it over
                                    ];
                                case 9:
                                    _d.sent();
                                    return [4 /*yield*/, nowOf($)];
                                case 10:
                                    clock = _d.sent();
                                    if (!(clock - saidAt >= LOCK_STALE / 4)) return [3 /*break*/, 12];
                                    (saidAt = clock);
                                    return [4 /*yield*/, $.fs.write("".concat(memory, "/stats/lock/at"), String(clock)).catch(function () { return undefined; })];
                                case 11:
                                    (_d.sent());
                                    _d.label = 12;
                                case 12:
                                    at += STATS_BATCH;
                                    return [3 /*break*/, 7];
                                case 13:
                                    if (!isRemade) return [3 /*break*/, 15];
                                    (all.mv = MONTHS_V);
                                    return [4 /*yield*/, log($, "stats: the months were made again from ".concat(ids.length, " chats, with each helper's time"))];
                                case 14:
                                    (_d.sent());
                                    _d.label = 15;
                                case 15:
                                    if (!(scope !== 'all')) return [3 /*break*/, 18];
                                    _c = (isNew || isRemade);
                                    if (!_c) return [3 /*break*/, 17];
                                    return [4 /*yield*/, $.fs.write("".concat(memory, "/stats/all.json"), JSON.stringify(all))];
                                case 16:
                                    _c = (_d.sent());
                                    _d.label = 17;
                                case 17: return [2 /*return*/, void (_c)];
                                case 18:
                                    ((all.at = now), isThorough && (all.swept = now));
                                    return [4 /*yield*/, $.fs.write("".concat(memory, "/stats/all.json"), JSON.stringify(all))];
                                case 19:
                                    _d.sent();
                                    return [2 /*return*/];
                            }
                        });
                    }); };
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, , 5, 7]);
                    return [4 /*yield*/, allRead($, memory)];
                case 3:
                    had = _a.sent();
                    return [4 /*yield*/, pass(had !== null && had !== void 0 ? had : allNew(now), !had).catch(function (err) { return __awaiter(_this, void 0, void 0, function () {
                            return __generator(this, function (_a) {
                                switch (_a.label) {
                                    case 0:
                                        if (!String(err).includes(KEPT_BROKEN))
                                            throw err;
                                        // Started over under a new mark: every kept file with the old one reads as empty, and every chat is summed again
                                        return [4 /*yield*/, log($, 'stats: a kept file was gone or cut short, so the sums are made again')];
                                    case 1:
                                        // Started over under a new mark: every kept file with the old one reads as empty, and every chat is summed again
                                        _a.sent();
                                        (statsOpen.days.clear(), statsOpen.months.clear());
                                        return [4 /*yield*/, pass(allNew(now), true)];
                                    case 2:
                                        _a.sent();
                                        return [2 /*return*/];
                                }
                            });
                        }); })];
                case 4:
                    _a.sent();
                    return [2 /*return*/, 'done'];
                case 5: return [4 /*yield*/, runOn($, ['rm', '-rf', "".concat(memory, "/stats/lock")], { timeoutMs: 5000 }).catch(function () { return undefined; })];
                case 6:
                    _a.sent();
                    return [7 /*endfinally*/];
                case 7: return [2 /*return*/];
            }
        });
    });
}
function statsFor($, memory, chatId, scope, froms, now, isWhole) {
    return __awaiter(this, void 0, void 0, function () {
        var all, edges, edgesOf, index, _a, pieces, turns, months_2, begins, months, _i, _b, month, _c, _d, _e, _f, cells, parts;
        var _this = this;
        return __generator(this, function (_g) {
            switch (_g.label) {
                case 0: return [4 /*yield*/, allRead($, memory)];
                case 1:
                    all = _g.sent();
                    if (!all || (scope === 'all' && !all.swept))
                        return [2 /*return*/, undefined];
                    edges = new Map();
                    edgesOf = function (cells) { return __awaiter(_this, void 0, void 0, function () {
                        var _i, froms_1, from, day_3, _a, _b, _c, _d, _e;
                        return __generator(this, function (_f) {
                            switch (_f.label) {
                                case 0:
                                    _i = 0, froms_1 = froms;
                                    _f.label = 1;
                                case 1:
                                    if (!(_i < froms_1.length)) return [3 /*break*/, 4];
                                    from = froms_1[_i];
                                    day_3 = dayNo(from);
                                    if (!(cells[day_3] && from > day_3 * DAY && !edges.has(day_3))) return [3 /*break*/, 3];
                                    _b = (_a = edges).set;
                                    _c = [day_3];
                                    _e = (_d = Object).fromEntries;
                                    return [4 /*yield*/, dayRead($, memory, all, day_3)];
                                case 2:
                                    _b.apply(_a, _c.concat([_e.apply(_d, [(_f.sent()).of])]));
                                    _f.label = 3;
                                case 3:
                                    _i++;
                                    return [3 /*break*/, 1];
                                case 4: return [2 /*return*/];
                            }
                        });
                    }); };
                    if (!(scope === 'chat')) return [3 /*break*/, 4];
                    return [4 /*yield*/, shardsRead($, "".concat(memory, "/stats/chats/").concat(chatId), all.epoch, headNew())];
                case 2:
                    index = _g.sent();
                    _a = piecesKept(chatId, Object.fromEntries(index.of)), pieces = _a.pieces, turns = _a.turns;
                    months_2 = new Map(__spreadArray([], monthsKept(pieces, turns), true).map(function (_a) {
                        var month = _a[0], one = _a[1];
                        return [month, { pieces: one.p.map(function (row) { return rowPiece(chatId, row); }), turns: one.t }];
                    }));
                    return [4 /*yield*/, edgesOf(index.head.cells)];
                case 3:
                    _g.sent();
                    return [2 /*return*/, { kept: { cells: index.head.cells, edge: function (day, from) { var _a; return dayCells((_a = edges.get(day)) !== null && _a !== void 0 ? _a : {}, day, from, chatId); }, parts: {}, months: months_2, first: chatId }, chats: 1, all: all }];
                case 4: return [4 /*yield*/, edgesOf(all.days)];
                case 5:
                    _g.sent();
                    begins = froms.map(function (from) { return monthNo(Math.max(0, from)); });
                    months = new Map();
                    _i = 0, _b = Object.keys(all.months).map(Number);
                    _g.label = 6;
                case 6:
                    if (!(_i < _b.length)) return [3 /*break*/, 9];
                    month = _b[_i];
                    if (!(isWhole ? month >= Math.min.apply(Math, begins) : begins.includes(month) || month >= monthNo(now - GAP))) return [3 /*break*/, 8];
                    _d = (_c = months).set;
                    _e = [month];
                    _f = monthPieces;
                    return [4 /*yield*/, monthRead($, memory, all, month)];
                case 7:
                    _d.apply(_c, _e.concat([_f.apply(void 0, [_g.sent()])]));
                    _g.label = 8;
                case 8:
                    _i++;
                    return [3 /*break*/, 6];
                case 9:
                    cells = Object.fromEntries(Object.entries(all.days).map(function (_a) {
                        var day = _a[0], one = _a[1];
                        return [day, one.c];
                    }));
                    parts = Object.fromEntries(Object.entries(all.months).map(function (_a) {
                        var month = _a[0], one = _a[1];
                        return [month, one.part];
                    }));
                    return [2 /*return*/, { kept: { cells: cells, edge: function (day, from) { var _a; return dayCells((_a = edges.get(day)) !== null && _a !== void 0 ? _a : {}, day, from); }, parts: parts, months: months, first: chatId }, chats: all.counted, all: all }];
            }
        });
    });
}
// The figures the tab shows, added up from what is kept: today, 7 and 30 days each time, all time once it has been asked for
function statsShow($, scope, memory, chatId, now) {
    return __awaiter(this, void 0, void 0, function () {
        var was, ranges, got, shown, _i, ranges_1, range;
        var _a, _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    was = held.get(scope);
                    ranges = RANGES.filter(function (range) { return range !== 'all' || statsShown.range === 'all' || (was === null || was === void 0 ? void 0 : was.shown.all); });
                    return [4 /*yield*/, statsFor($, memory, chatId, scope, ranges.map(function (range) { return rangeFrom(range, now); }), now, true)];
                case 1:
                    got = _c.sent();
                    if (!got)
                        return [2 /*return*/, false];
                    shown = {};
                    for (_i = 0, ranges_1 = ranges; _i < ranges_1.length; _i++) {
                        range = ranges_1[_i];
                        shown[range] = statsFrom(got.kept, rangeFrom(range, now), now);
                    }
                    held.set(scope, { shown: shown, svgs: new Map(), chats: got.chats, at: (_b = (_a = held.get(scope)) === null || _a === void 0 ? void 0 : _a.at) !== null && _b !== void 0 ? _b : 0 });
                    return [2 /*return*/, true];
            }
        });
    });
}
// The tab's figures: drawn at once from what is kept, then Claude's records are looked at again, at most once a minute, and the
// figures drawn again from what that changed
// (the memory's sizes, a count of every file under it: as the tab is first read, then at most once in MEMORY_EVERY)
var MEMORY_EVERY = 30 * 60000;
var memoryReadAt = 0;
function loadStats($, scope, memory, chatId, hint, now) {
    return __awaiter(this, void 0, void 0, function () {
        var was, isDue, look, drew, _a, looked, err_1;
        var _b, _c;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0:
                    if (reading.has(scope) || !chatId)
                        return [2 /*return*/];
                    was = held.get(scope);
                    isDue = !was || now - was.at >= READ_EVERY;
                    if (!isDue && was.shown[statsShown.range])
                        return [2 /*return*/];
                    reading.add(scope);
                    look = function () { var _a, _b, _c; return JSON.stringify([(_a = held.get(scope)) === null || _a === void 0 ? void 0 : _a.shown, (_b = held.get(scope)) === null || _b === void 0 ? void 0 : _b.chats, (_c = held.get(scope)) === null || _c === void 0 ? void 0 : _c.error]); };
                    drew = look();
                    _d.label = 1;
                case 1:
                    _d.trys.push([1, 6, 7, 8]);
                    if (now - memoryReadAt >= MEMORY_EVERY)
                        ((memoryReadAt = now), void loadMemorySizes($, memory).then(function (isMoved) { return isMoved && drawAgain($); }, function () { return undefined; }));
                    _a = !(was === null || was === void 0 ? void 0 : was.shown[statsShown.range]);
                    if (!_a) return [3 /*break*/, 3];
                    return [4 /*yield*/, statsShow($, scope, memory, chatId, now)];
                case 2:
                    _a = (_d.sent());
                    _d.label = 3;
                case 3:
                    if (_a)
                        ((drew = look()), drawAgain($));
                    if (!isDue)
                        return [2 /*return*/];
                    return [4 /*yield*/, statsRefresh($, memory, chatId, hint, scope, now, true)];
                case 4:
                    looked = _d.sent();
                    return [4 /*yield*/, statsShow($, scope, memory, chatId, now)
                        // While another chat is looking, this one asks again in a few seconds
                    ];
                case 5:
                    _d.sent();
                    // While another chat is looking, this one asks again in a few seconds
                    held.set(scope, __assign(__assign({}, ((_b = held.get(scope)) !== null && _b !== void 0 ? _b : { shown: {}, svgs: new Map(), chats: 0 })), { at: looked === 'busy' ? now - READ_EVERY + 5000 : now, error: undefined }));
                    if (looked === 'busy')
                        $.clock.after(5000, function () { return drawAgain($); });
                    return [3 /*break*/, 8];
                case 6:
                    err_1 = _d.sent();
                    held.set(scope, __assign(__assign({}, ((_c = held.get(scope)) !== null && _c !== void 0 ? _c : { shown: {}, svgs: new Map(), chats: 0 })), { at: now, error: String(err_1).includes('jq') ? "Codopus couldn\u2019t read Claude\u2019s logs because jq isn\u2019t installed on ".concat(thisMac(), ". Install jq, then open Stats again.") : "Codopus couldn\u2019t read Claude\u2019s logs: ".concat(String(err_1), ". Open Stats again to try once more.") }));
                    return [3 /*break*/, 8];
                case 7:
                    reading.delete(scope);
                    if (look() !== drew)
                        drawAgain($);
                    return [7 /*endfinally*/];
                case 8: return [2 /*return*/];
            }
        });
    });
}
function loadMemorySizes($, memory) {
    return __awaiter(this, void 0, void 0, function () {
        var names, du, kb, index, subjects, reports, parts, _a, _b, bytes, was;
        var _c, _d, _e, _f, _g, _h;
        var _this = this;
        var _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
        return __generator(this, function (_u) {
            switch (_u.label) {
                case 0:
                    names = function (folder) { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
                        switch (_a.label) {
                            case 0: return [4 /*yield*/, $.fs.list("".concat(memory, "/").concat(folder)).catch(function () { return []; })];
                            case 1: return [2 /*return*/, (_a.sent()).filter(function (e) { return !e.name.startsWith('.'); })
                                // Sizes as the disk counts them, the whole of each folder
                            ];
                        }
                    }); }); };
                    return [4 /*yield*/, runOn($, __spreadArray(['du', '-skL'], ['index.md', 'streams', 'words', 'asks', 'reports', 'finished', 'flows', 'stats', 'thumbs'].map(function (one) { return "".concat(memory, "/").concat(one); }), true)).catch(function () { return undefined; })];
                case 1:
                    du = _u.sent();
                    kb = new Map(((_j = du === null || du === void 0 ? void 0 : du.stdout) !== null && _j !== void 0 ? _j : '').split('\n').map(function (row) { return row.split('\t'); }).filter(function (_a) {
                        var n = _a[0], path = _a[1];
                        return n && path;
                    }).map(function (_a) {
                        var n = _a[0], path = _a[1];
                        return [String(path).slice(memory.length + 1), Number(n) * 1024];
                    }));
                    return [4 /*yield*/, $.fs.read("".concat(memory, "/index.md")).catch(function () { return ''; })];
                case 2:
                    index = _u.sent();
                    subjects = index.split('\n').filter(function (row) { return row.startsWith('- '); }).length;
                    return [4 /*yield*/, names('reports')];
                case 3:
                    reports = _u.sent();
                    _a = [{ name: 'Topics', count: subjects, bytes: (_k = kb.get('index.md')) !== null && _k !== void 0 ? _k : 0 }];
                    _c = { name: 'Topic notes' };
                    return [4 /*yield*/, names('streams')];
                case 4:
                    _a = _a.concat([
                        (_c.count = (_u.sent()).length, _c.bytes = (_l = kb.get('streams')) !== null && _l !== void 0 ? _l : 0, _c)
                    ]);
                    _d = { name: 'Your words, by chat' };
                    return [4 /*yield*/, names('words')];
                case 5:
                    _a = _a.concat([
                        (_d.count = (_u.sent()).length, _d.bytes = (_m = kb.get('words')) !== null && _m !== void 0 ? _m : 0, _d)
                    ]);
                    _e = { name: 'Questions and answers, by chat' };
                    return [4 /*yield*/, names('asks')];
                case 6:
                    _a = _a.concat([
                        (_e.count = (_u.sent()).length, _e.bytes = (_o = kb.get('asks')) !== null && _o !== void 0 ? _o : 0, _e),
                        { name: 'Results', count: reports.filter(function (e) { return e.kind === 'dir'; }).length, bytes: (_p = kb.get('reports')) !== null && _p !== void 0 ? _p : 0 }
                    ]);
                    _f = { name: 'Finished tasks, by chat' };
                    return [4 /*yield*/, names('finished')];
                case 7:
                    _a = _a.concat([
                        (_f.count = (_u.sent()).length, _f.bytes = (_q = kb.get('finished')) !== null && _q !== void 0 ? _q : 0, _f)
                    ]);
                    _g = { name: 'Workflows' };
                    return [4 /*yield*/, names('flows')];
                case 8:
                    _a = _a.concat([
                        (_g.count = (_u.sent()).length, _g.bytes = (_r = kb.get('flows')) !== null && _r !== void 0 ? _r : 0, _g)
                    ]);
                    _h = { name: 'Picture previews and Stats' };
                    return [4 /*yield*/, names('thumbs')];
                case 9:
                    _b = (_u.sent()).length;
                    return [4 /*yield*/, names('stats')];
                case 10:
                    parts = _a.concat([
                        (_h.count = _b + (_u.sent()).length, _h.bytes = ((_s = kb.get('thumbs')) !== null && _s !== void 0 ? _s : 0) + ((_t = kb.get('stats')) !== null && _t !== void 0 ? _t : 0), _h)
                    ]);
                    bytes = __spreadArray([], kb.values(), true).reduce(function (sum, n) { return sum + n; }, 0);
                    was = JSON.stringify(memoryHeld.now);
                    memoryHeld.now = { parts: parts, bytes: bytes };
                    return [2 /*return*/, JSON.stringify(memoryHeld.now) !== was];
            }
        });
    });
}
// Stats: what the work added up to, under the Progress tab's switch
var statsHint = function ($) { return __awaiter(_this, void 0, void 0, function () { var _a, _b; return __generator(this, function (_c) {
    switch (_c.label) {
        case 0:
            _a = projectDirOf;
            _b = [$, cwd];
            return [4 /*yield*/, read($, me)];
        case 1: return [2 /*return*/, _a.apply(void 0, _b.concat([(_c.sent()).id]))];
    }
}); }); };
var statsRead = function ($, scope) { return __awaiter(_this, void 0, void 0, function () {
    var id, _a, _b;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0: return [4 /*yield*/, read($, me)];
            case 1:
                id = (_c.sent()).id;
                _a = loadStats;
                _b = [$, scope, dir, id];
                return [4 /*yield*/, statsHint($)];
            case 2:
                _b = _b.concat([_c.sent()]);
                return [4 /*yield*/, nowOf($)];
            case 3: return [4 /*yield*/, _a.apply(void 0, _b.concat([_c.sent()]))];
            case 4:
                _c.sent();
                return [2 /*return*/];
        }
    });
}); };
// ---- The leaderboard on codopus.ai ----
// Opt in: nothing about the person leaves this Mac until they join from the leaderboard with a username nobody has. Joining returns a secret
// kept in leaderboard.json in the memory folder; with it Codopus sends the person's sums (never a title, a path or a word anyone
// wrote: boardRange) every few minutes and only what changed, from one chat at a time, and Leave takes the row off the board at once. The board is a Supabase
// project's lb_* functions (leaderboard.sql in Codopus's private services repository), reached with its publishable key, which is public by design
var BOARD_SITE = 'https://codopus.ai/leaderboard';
var BOARD_API = 'https://wezffxcyofkyhoowwjwi.supabase.co/rest/v1/rpc';
var BOARD_KEY = 'sb_publishable_uUNtBu-IkFqW09L45yy4ig_Ap9KqT-U';
var BOARD_EVERY = 3 * 60000;
// `code`: the last code made here to link another account, shown with a Copy until it is 30 minutes old
var boardNow = { file: {}, said: '', isBusy: false, waiting: 0, turn: Promise.resolve(), code: { text: '', at: 0 } };
var LINK_FOR = 30 * 60000;
var boardPath = function () { return "".concat(dir, "/leaderboard.json"); };
var boardLoad = function ($) { return __awaiter(_this, void 0, void 0, function () { var _a, _b; return __generator(this, function (_c) {
    switch (_c.label) {
        case 0:
            _a = boardNow;
            _b = parsed;
            return [4 /*yield*/, readOr($, boardPath())];
        case 1: return [2 /*return*/, (_a.file = _b.apply(void 0, [_c.sent(), {}]))];
    }
}); }); };
var boardSave = function ($, file) { return __awaiter(_this, void 0, void 0, function () {
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                boardNow.file = file;
                return [4 /*yield*/, $.fs.write(boardPath(), JSON.stringify(file))];
            case 1:
                _a.sent();
                return [2 /*return*/];
        }
    });
}); };
// One call of the board's functions: curl with the body on its standard input, the status on the last line
var boardCall = function ($, fn, args) { return __awaiter(_this, void 0, void 0, function () {
    var r, text, cut, status;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0: return [4 /*yield*/, runOn($, ['curl', '-q', '-sS', '-m', '20', '-X', 'POST', '-H', "apikey: ".concat(BOARD_KEY), '-H', 'Content-Type: application/json', '--data-binary', '@-', '-w', '\n%{http_code}', "".concat(BOARD_API, "/").concat(fn)], {
                    stdin: JSON.stringify(args),
                    timeoutMs: 25000,
                }).catch(function () { return ({ exitCode: 1, stdout: '' }); })];
            case 1:
                r = _b.sent();
                text = (_a = r.stdout) !== null && _a !== void 0 ? _a : '';
                cut = text.lastIndexOf('\n');
                status = Number(text.slice(cut + 1)) || 0;
                return [2 /*return*/, { ok: r.exitCode === 0 && status >= 200 && status < 300, status: status, body: parsed(cut > 0 ? text.slice(0, cut) : '', undefined) }];
        }
    });
}); };
// The person's sums over every range, from what is kept of every chat's records, looked at again first unless `isHeld`; the
// timeline only while they make it public. Undefined while the records have never all been read (another chat is at it)
var boardFigures = function ($_1, isTimelinePublic_1) {
    var args_1 = [];
    for (var _i = 2; _i < arguments.length; _i++) {
        args_1[_i - 2] = arguments[_i];
    }
    return __awaiter(_this, __spreadArray([$_1, isTimelinePublic_1], args_1, true), void 0, function ($, isTimelinePublic, isHeld) {
        var id, now, _a, _b, since, got, figures, _c, RANGES_1, range, s, older, starts, _d, _e, _f, _g;
        var _h;
        if (isHeld === void 0) { isHeld = false; }
        return __generator(this, function (_j) {
            switch (_j.label) {
                case 0: return [4 /*yield*/, read($, me)];
                case 1:
                    id = (_j.sent()).id;
                    return [4 /*yield*/, nowOf($)];
                case 2:
                    now = _j.sent();
                    if (!!isHeld) return [3 /*break*/, 5];
                    _a = statsRefresh;
                    _b = [$, dir, id];
                    return [4 /*yield*/, statsHint($)];
                case 3: return [4 /*yield*/, _a.apply(void 0, _b.concat([_j.sent(), 'all', now])).catch(function (err) { return log($, "stats not read for the leaderboard: ".concat(String(err))); })];
                case 4:
                    _j.sent();
                    _j.label = 5;
                case 5: return [4 /*yield*/, installedAt($)];
                case 6:
                    since = _j.sent();
                    return [4 /*yield*/, statsFor($, dir, id, 'all', RANGES.map(function (range) { return boardFrom(range, now, since); }), now, false)];
                case 7:
                    got = _j.sent();
                    if (!got)
                        return [2 /*return*/, undefined];
                    figures = {};
                    for (_c = 0, RANGES_1 = RANGES; _c < RANGES_1.length; _c++) {
                        range = RANGES_1[_c];
                        figures[range] = boardRange(statsFrom(got.kept, boardFrom(range, now, since), now));
                    }
                    if (!isTimelinePublic)
                        return [2 /*return*/, figures
                            // The newest tasks, as many as the timeline holds: older months are read only until it is full
                        ];
                    _j.label = 8;
                case 8:
                    s = statsFrom(got.kept, boardFrom('all', now, since), now);
                    figures.timeline = timelineOf(s.pieces, s.time.first, s.starts);
                    older = Object.keys(got.all.months).map(Number).filter(function (month) { return month >= monthNo(boardFrom('all', now, since)) && !got.kept.months.has(month); }).sort(function (a, b) { return b - a; })[0];
                    starts = s.pieces.map(function (p) { var _a, _b; return (_b = (_a = p.spans[0]) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : 0; }).sort(function (a, b) { return b - a; });
                    if (older === undefined || (figures.timeline.pieces.length < s.pieces.length && ((_h = starts[figures.timeline.pieces.length - 1]) !== null && _h !== void 0 ? _h : 0) >= monthFrom(older + 1)))
                        return [2 /*return*/, figures];
                    _e = (_d = got.kept.months).set;
                    _f = [older];
                    _g = monthPieces;
                    return [4 /*yield*/, monthRead($, dir, got.all, older)];
                case 9:
                    _e.apply(_d, _f.concat([_g.apply(void 0, [_j.sent()])]));
                    _j.label = 10;
                case 10: return [3 /*break*/, 8];
                case 11: return [2 /*return*/];
            }
        });
    });
};
// When Codopus was first installed on this Mac, kept in installed.json: the memory folder's own birth (it is made by the first load),
// or the file's when that is earlier, as for a folder made again. Never later than the folder's birth: on 4 Dec 2026 a load that read
// neither the file nor the folder wrote the time of that load, and the board and Progress dropped all the work before it. When
// neither can be read, now, and nothing is written, so the next ask looks again. Asked once a load. The board counts nothing from before it
var installedKnown = { dir: '', at: 0 };
var installedAt = function ($) { return __awaiter(_this, void 0, void 0, function () {
    var kept, _a, born, seconds, known, at;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                if (installedKnown.dir === dir && installedKnown.at > 0)
                    return [2 /*return*/, installedKnown.at];
                _a = parsed;
                return [4 /*yield*/, readOr($, "".concat(dir, "/installed.json"))];
            case 1:
                kept = _a.apply(void 0, [_b.sent(), {}]).at;
                return [4 /*yield*/, runOn($, isLinux || isWindows ? ['stat', '-c', '%W', dir] : ['stat', '-f', '%B', dir], { timeoutMs: 5000 }).catch(function () { return undefined; })];
            case 2:
                born = _b.sent();
                seconds = (born === null || born === void 0 ? void 0 : born.exitCode) === 0 ? Number(born.stdout.trim()) : 0;
                known = [typeof kept === 'number' ? kept : 0, seconds > 0 ? seconds * 1000 : 0].filter(function (at) { return at > 0; });
                if (!!known.length) return [3 /*break*/, 4];
                return [4 /*yield*/, nowOf($)];
            case 3: return [2 /*return*/, _b.sent()];
            case 4:
                at = Math.min.apply(Math, known);
                if (!(at !== kept)) return [3 /*break*/, 6];
                return [4 /*yield*/, $.fs.write("".concat(dir, "/installed.json"), JSON.stringify({ at: at })).catch(function () { return undefined; })];
            case 5:
                _b.sent();
                _b.label = 6;
            case 6:
                installedKnown = { dir: dir, at: at };
                return [2 /*return*/, at];
        }
    });
}); };
// The board's calls, one at a time in the order made: a press never waits on a call it can't see, nor is dropped for one (on 0.2.261
// a Join pressed while one was on its way did nothing at all)
var boardInTurn = function ($, call) {
    ;
    ((boardNow.waiting += 1), (boardNow.isBusy = true));
    var done = function () { return void ((boardNow.waiting -= 1), (boardNow.isBusy = boardNow.waiting > 0), drawAgain($)); };
    var r = boardNow.turn.then(call);
    boardNow.turn = r.then(done, done);
    return r;
};
// A press: what it is doing shows at once, then what it came to
var boardAct = function ($, doing, act) {
    ;
    ((boardNow.said = doing), drawAgain($));
    return boardInTurn($, function () { return __awaiter(_this, void 0, void 0, function () {
        var _a, err_2;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    ;
                    ((boardNow.said = doing), drawAgain($));
                    _b.label = 1;
                case 1:
                    _b.trys.push([1, 3, 4, 5]);
                    _a = boardNow;
                    return [4 /*yield*/, act()];
                case 2:
                    _a.said = _b.sent();
                    return [3 /*break*/, 5];
                case 3:
                    err_2 = _b.sent();
                    ;
                    ((boardNow.said = UNREACHED), log($, "leaderboard: ".concat(String(err_2))));
                    return [3 /*break*/, 5];
                case 4:
                    void readBoard($, true).catch(function () { return undefined; });
                    return [7 /*endfinally*/];
                case 5: return [2 /*return*/];
            }
        });
    }); });
};
// Joining sends the figures read last, so it answers in a moment; the full figures follow straight after, and the board is read again
var joinBoard = function ($, name) {
    if (!NAME_RULE.test(name))
        return void ((boardNow.said = 'A username is 3 to 20 letters, digits, - or _, with no spaces.'), drawAgain($));
    return boardAct($, "Joining as ".concat(name, "\u2026"), function () { return __awaiter(_this, void 0, void 0, function () {
        var r, _a, _b, _c, _d, joined;
        var _e, _f;
        var _g;
        return __generator(this, function (_h) {
            switch (_h.label) {
                case 0:
                    if (boardNow.file.token)
                        return [2 /*return*/, boardNow.said];
                    _a = boardCall;
                    _b = [$, 'lb_join'];
                    _e = { p_name: name, p_public: false };
                    return [4 /*yield*/, boardFigures($, false, true)];
                case 1: return [4 /*yield*/, _a.apply(void 0, _b.concat([(_e.p_stats = (_g = (_h.sent())) !== null && _g !== void 0 ? _g : {}, _e)]))];
                case 2:
                    r = _h.sent();
                    if (r.status === 409)
                        return [2 /*return*/, "Someone already has the username ".concat(name, ". Choose another, or if it is yours from another account or Mac, link this one with a code made there.")];
                    if (!r.ok || typeof r.body !== 'string')
                        return [2 /*return*/, UNREACHED];
                    _c = boardSave;
                    _d = [$];
                    _f = { name: name, token: r.body, isPublic: false };
                    return [4 /*yield*/, nowOf($)];
                case 3: return [4 /*yield*/, _c.apply(void 0, _d.concat([(_f.sentAt = _h.sent(), _f)]))];
                case 4:
                    _h.sent();
                    return [4 /*yield*/, $.fs.write(boardSentPath(), '{}').catch(function () { return undefined; })];
                case 5:
                    _h.sent();
                    joined = "\u2713 You joined as ".concat(name, ". Your stats are private until you make them public.");
                    ((boardNow.said = joined), drawAgain($));
                    void readBoard($, true).catch(function () { return undefined; });
                    return [4 /*yield*/, pushBoard($, false, false)];
                case 6:
                    _h.sent();
                    return [2 /*return*/, joined];
            }
        });
    }); });
};
// Linking: an account already on the board makes a code; another account, or another Mac, enters it instead of joining, and from then on
// sends its own figures with a secret of its own, which the board adds to the same row. Each account counts from its own install
var linkCode = function ($) {
    return boardAct($, 'Making a code to link another account…', function () { return __awaiter(_this, void 0, void 0, function () {
        var r, made, _a;
        var _b;
        var _c;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0: return [4 /*yield*/, boardCall($, 'lb_link_code', { p_token: (_c = boardNow.file.token) !== null && _c !== void 0 ? _c : '' })];
                case 1:
                    r = _d.sent();
                    if (!r.ok)
                        return [2 /*return*/, UNREACHED];
                    if (!(typeof r.body !== 'string')) return [3 /*break*/, 4];
                    return [4 /*yield*/, boardSave($, {})];
                case 2:
                    _d.sent();
                    return [4 /*yield*/, $.fs.write(boardSentPath(), '{}').catch(function () { return undefined; })];
                case 3: return [2 /*return*/, (_d.sent(), 'You’re no longer on the leaderboard. Choose a username to join again.')];
                case 4:
                    made = r.body;
                    _a = boardNow;
                    _b = { text: made };
                    return [4 /*yield*/, nowOf($)];
                case 5:
                    _a.code = (_b.at = _d.sent(), _b);
                    $.clock.after(LINK_FOR, function () { return void (boardNow.code.text === made && ((boardNow.code = { text: '', at: 0 }), drawAgain($))); });
                    return [2 /*return*/, "\u2713 On your other account or Mac, open Progress, then Leaderboard, and enter ".concat(r.body, " under Link to your name. It works once, within 30 minutes.")];
            }
        });
    }); });
};
var linkBoard = function ($, code) {
    if (code.replace(/[^A-Za-z0-9]/g, '').length !== 8)
        return void ((boardNow.said = 'A code is 8 letters and digits, such as ABCD-EFGH: press Link another account on the account already on the board to make one.'), drawAgain($));
    return boardAct($, 'Linking this account…', function () { return __awaiter(_this, void 0, void 0, function () {
        var r, _a, _b, got, file, linked;
        var _c, _d;
        var _e, _f;
        return __generator(this, function (_g) {
            switch (_g.label) {
                case 0:
                    if (boardNow.file.token)
                        return [2 /*return*/, boardNow.said];
                    _a = boardCall;
                    _b = [$, 'lb_link'];
                    _c = { p_code: code };
                    return [4 /*yield*/, boardFigures($, false, true)];
                case 1: return [4 /*yield*/, _a.apply(void 0, _b.concat([(_c.p_stats = (_e = (_g.sent())) !== null && _e !== void 0 ? _e : {}, _c)]))];
                case 2:
                    r = _g.sent();
                    if (!r.ok)
                        return [2 /*return*/, UNREACHED];
                    got = ((_f = r.body) !== null && _f !== void 0 ? _f : {});
                    if (typeof got.name !== 'string' || typeof got.token !== 'string')
                        return [2 /*return*/, 'That code is wrong, used already or more than 30 minutes old. Make a new one on the account already on the board.'];
                    _d = { name: got.name, token: got.token, isPublic: got.is_public === true, isTimelinePublic: got.timeline_public === true, isLinked: true };
                    return [4 /*yield*/, nowOf($)];
                case 3:
                    file = (_d.sentAt = _g.sent(), _d);
                    return [4 /*yield*/, boardSave($, file)];
                case 4:
                    _g.sent();
                    return [4 /*yield*/, $.fs.write(boardSentPath(), '{}').catch(function () { return undefined; })];
                case 5:
                    _g.sent();
                    linked = "\u2713 This account is linked to ".concat(got.name, ". Its work is added to theirs on the board.");
                    ((boardNow.said = linked), drawAgain($));
                    void readBoard($, true).catch(function () { return undefined; });
                    return [4 /*yield*/, pushBoard($, Boolean(file.isPublic), timelineShown(file))];
                case 6:
                    _g.sent();
                    return [2 /*return*/, linked];
            }
        });
    }); });
};
var leaveBoard = function ($) {
    return boardAct($, boardNow.file.isLinked ? 'Unlinking this account…' : 'Taking you off the leaderboard…', function () { return __awaiter(_this, void 0, void 0, function () {
        var _a, name, isLinked, r;
        var _b;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    _a = boardNow.file, name = _a.name, isLinked = _a.isLinked;
                    return [4 /*yield*/, boardCall($, 'lb_leave', { p_token: (_b = boardNow.file.token) !== null && _b !== void 0 ? _b : '' })];
                case 1:
                    r = _c.sent();
                    if (!r.ok)
                        return [2 /*return*/, 'Couldn’t reach the leaderboard, so you’re still on it. Press Leave again in a minute.'];
                    return [4 /*yield*/, boardSave($, {})];
                case 2:
                    _c.sent();
                    return [4 /*yield*/, $.fs.write(boardSentPath(), '{}').catch(function () { return undefined; })];
                case 3:
                    _c.sent();
                    boardNow.code = { text: '', at: 0 };
                    return [2 /*return*/, isLinked ? "\u2713 This account is no longer linked to ".concat(name, ". Its work is gone from the board; your other accounts stay on it.") : '✓ You left the leaderboard. Your figures are gone from it.'];
            }
        });
    }); });
};
// Whether the timeline is public: as the stats are, for a file from before it had a switch of its own
var timelineShown = function (file) { var _a; return Boolean((_a = file.isTimelinePublic) !== null && _a !== void 0 ? _a : file.isPublic); };
// Sends the board what changed since it was last sent (boardDelta), and whether the stats and the timeline are public; nothing at
// all when nothing did. What the board then holds is kept in leaderboard-sent.json with the mark it was sent under: the board
// takes a change only on top of that mark, and asks for everything ('full') when it holds something else, as after a send from
// an older Codopus or one whose answer was lost. A secret the board no longer knows (left from another Mac) clears this one too.
// A linked account is told 'ok private' while the person's timeline is private: it then sends none, and one again once it is public
var boardSentPath = function () { return "".concat(dir, "/leaderboard-sent.json"); };
var pushBoard = function ($, isPublic, isTimelinePublic) { return __awaiter(_this, void 0, void 0, function () {
    var file, figures, sent, _a, send, first, said, _b, _c, _d, _e;
    var _f;
    var _this = this;
    return __generator(this, function (_g) {
        switch (_g.label) {
            case 0:
                file = boardNow.file;
                return [4 /*yield*/, boardFigures($, isTimelinePublic)];
            case 1:
                figures = _g.sent();
                if (!figures)
                    return [2 /*return*/, 'failed'];
                _a = parsed;
                return [4 /*yield*/, statsText($, boardSentPath())];
            case 2:
                sent = _a.apply(void 0, [_g.sent(), {}]);
                send = function (was) { return __awaiter(_this, void 0, void 0, function () {
                    var changed, rev, _a, r, held;
                    var _b, _c;
                    return __generator(this, function (_d) {
                        switch (_d.label) {
                            case 0:
                                changed = boardDelta(was, figures);
                                if (was && !Object.keys(changed).length && Boolean(file.isPublic) === isPublic && timelineShown(file) === isTimelinePublic)
                                    return [2 /*return*/, 'same'];
                                _a = "".concat;
                                return [4 /*yield*/, nowOf($)];
                            case 1:
                                rev = _a.apply("", [(_d.sent()).toString(36), "-"]).concat(Math.floor(Math.random() * 1e9).toString(36));
                                return [4 /*yield*/, boardCall($, 'lb_send', { p_token: (_b = file.token) !== null && _b !== void 0 ? _b : '', p_public: isPublic, p_timeline: isTimelinePublic, p_was: was ? ((_c = sent.rev) !== null && _c !== void 0 ? _c : '') : null, p_now: rev, p_stats: changed })
                                    // What the board then holds: of a timeline it would not keep, nothing
                                ];
                            case 2:
                                r = _d.sent();
                                held = r.body === 'ok private' ? __assign(__assign({}, figures), { timeline: undefined }) : figures;
                                if (!(r.ok && (r.body === 'ok' || r.body === 'ok private'))) return [3 /*break*/, 4];
                                return [4 /*yield*/, $.fs.write(boardSentPath(), JSON.stringify({ rev: rev, stats: held })).catch(function () { return undefined; })];
                            case 3:
                                _d.sent();
                                _d.label = 4;
                            case 4: return [2 /*return*/, r.ok ? r.body : undefined];
                        }
                    });
                }); };
                return [4 /*yield*/, send(sent.rev && sent.stats ? sent.stats : undefined)];
            case 3:
                first = _g.sent();
                if (!(first === 'full')) return [3 /*break*/, 5];
                return [4 /*yield*/, send(undefined)];
            case 4:
                _b = _g.sent();
                return [3 /*break*/, 6];
            case 5:
                _b = first;
                _g.label = 6;
            case 6:
                said = _b;
                if (!(said === 'gone')) return [3 /*break*/, 9];
                return [4 /*yield*/, boardSave($, {})];
            case 7:
                _g.sent();
                return [4 /*yield*/, $.fs.write(boardSentPath(), '{}').catch(function () { return undefined; })];
            case 8: return [2 /*return*/, (_g.sent(), 'gone')];
            case 9:
                if (said !== 'ok' && said !== 'ok private' && said !== 'same')
                    return [2 /*return*/, 'failed'];
                _c = boardSave;
                _d = [$];
                _e = [__assign({}, file)];
                _f = { isPublic: isPublic, isTimelinePublic: file.isLinked && said !== 'same' ? said === 'ok' : isTimelinePublic };
                return [4 /*yield*/, nowOf($)];
            case 10: return [4 /*yield*/, _c.apply(void 0, _d.concat([__assign.apply(void 0, _e.concat([(_f.sentAt = _g.sent(), _f)]))]))];
            case 11:
                _g.sent();
                return [2 /*return*/, 'sent'];
        }
    });
}); };
var publicBoard = function ($, what, isPublic) {
    return boardAct($, "Making your ".concat(what, " ").concat(isPublic ? 'public' : 'private', "\u2026"), function () { return __awaiter(_this, void 0, void 0, function () {
        var file, r;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    file = boardNow.file;
                    return [4 /*yield*/, pushBoard($, what === 'stats' ? isPublic : Boolean(file.isPublic), what === 'timeline' ? isPublic : timelineShown(file))];
                case 1:
                    r = _a.sent();
                    return [2 /*return*/, r === 'gone' ? 'You’re no longer on the leaderboard. Choose a username to join again.' : r === 'failed' ? UNREACHED : "\u2713 Your ".concat(what, " ").concat(what === 'stats' ? 'are' : 'is', " ").concat(isPublic ? 'public' : 'private', ".")];
            }
        });
    }); });
};
// Every few minutes, from whichever chat comes first: the time sent is written before sending, so the other chats leave it
var sendBoard = function ($) { return __awaiter(_this, void 0, void 0, function () {
    var file, now;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0: return [4 /*yield*/, boardLoad($)];
            case 1:
                file = _b.sent();
                return [4 /*yield*/, nowOf($)];
            case 2:
                now = _b.sent();
                if (!file.token || boardNow.isBusy || now - ((_a = file.sentAt) !== null && _a !== void 0 ? _a : 0) < BOARD_EVERY)
                    return [2 /*return*/];
                return [4 /*yield*/, boardSave($, __assign(__assign({}, file), { sentAt: now }))];
            case 3:
                _b.sent();
                return [4 /*yield*/, boardInTurn($, function () { return (boardNow.file.token ? pushBoard($, Boolean(boardNow.file.isPublic), timelineShown(boardNow.file)) : Promise.resolve('gone')); })];
            case 4:
                _b.sent();
                return [2 /*return*/];
        }
    });
}); };
var openSite = function ($_1) {
    var args_1 = [];
    for (var _i = 1; _i < arguments.length; _i++) {
        args_1[_i - 1] = arguments[_i];
    }
    return __awaiter(_this, __spreadArray([$_1], args_1, true), void 0, function ($, name) {
        var r;
        if (name === void 0) { name = ''; }
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, openOn($, name ? "".concat(BOARD_SITE, "/").concat(encodeURIComponent(name)) : BOARD_SITE)];
                case 1:
                    r = _a.sent();
                    if (r.exitCode !== 0)
                        log($, "leaderboard not opened: ".concat('stderr' in r ? String(r.stderr) : ''));
                    return [2 /*return*/];
            }
        });
    });
};
// The board as the Progress tab shows it: the top 10 of the range chosen, read again at most every 30 seconds while it is drawn
var BOARD_READ_EVERY = 30000;
var boardTop = { range: 'd7', total: 0, at: 0, error: '', isReading: false };
var readBoard = function ($_1) {
    var args_1 = [];
    for (var _i = 1; _i < arguments.length; _i++) {
        args_1[_i - 1] = arguments[_i];
    }
    return __awaiter(_this, __spreadArray([$_1], args_1, true), void 0, function ($, isNow) {
        var now, range, r, n_1, rows_2;
        var _a;
        if (isNow === void 0) { isNow = false; }
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0: return [4 /*yield*/, nowOf($)];
                case 1:
                    now = _b.sent();
                    if (boardTop.isReading || (!isNow && now - boardTop.at < BOARD_READ_EVERY))
                        return [2 /*return*/];
                    boardTop.isReading = true;
                    range = boardTop.range;
                    _b.label = 2;
                case 2:
                    _b.trys.push([2, , 4, 5]);
                    return [4 /*yield*/, boardCall($, 'lb_board', { p_range: range, p_sort: 'work' })];
                case 3:
                    r = _b.sent();
                    if (range !== boardTop.range)
                        return [2 /*return*/];
                    if (!r.ok || !Array.isArray(r.body))
                        return [2 /*return*/, void (boardTop.error = 'Couldn’t reach the leaderboard. Codopus tries again in 30 seconds.')];
                    n_1 = function (v) { return (typeof v === 'number' && isFinite(v) ? v : 0); };
                    rows_2 = r.body.map(function (one) {
                        var _a, _b;
                        var f = ((_a = one.f) !== null && _a !== void 0 ? _a : {});
                        return { rank: n_1(one.rank), name: String((_b = one.name) !== null && _b !== void 0 ? _b : '').slice(0, 20), isPublic: one.is_public === true, work: n_1(f.work), clock: n_1(f.clock), model: typeof one.model === 'string' ? one.model : '' };
                    });
                    ((boardTop.rows = rows_2), (boardTop.total = n_1((_a = r.body[0]) === null || _a === void 0 ? void 0 : _a.total)), (boardTop.error = ''));
                    return [3 /*break*/, 5];
                case 4:
                    ;
                    ((boardTop.isReading = false), (boardTop.at = now), drawAgain($));
                    return [7 /*endfinally*/];
                case 5: return [2 /*return*/];
            }
        });
    });
};
var boardShown = function ($) {
    var _a;
    return ({
        rows: boardTop.rows,
        total: boardTop.total,
        error: boardTop.error,
        range: boardTop.range,
        setRange: function (range) { return void ((boardTop.range = range), (boardTop.rows = undefined), drawAgain($), readBoard($, true).catch(function (err) { return log($, "leaderboard not read: ".concat(String(err))); })); },
        openPerson: function (name) { return void openSite($, name).catch(function (err) { return log($, "leaderboard not opened: ".concat(String(err))); }); },
        name: (_a = boardNow.file.name) !== null && _a !== void 0 ? _a : '',
        isPublic: Boolean(boardNow.file.isPublic),
        isTimelinePublic: timelineShown(boardNow.file),
        said: boardNow.said,
        isBusy: boardNow.isBusy,
        join: function (name) { return void joinBoard($, name); },
        leave: function () { return void leaveBoard($); },
        setPublic: function (isPublic) { return void publicBoard($, 'stats', isPublic); },
        setTimelinePublic: function (isPublic) { return void publicBoard($, 'timeline', isPublic); },
        open: function () { return void openSite($).catch(function (err) { return log($, "leaderboard not opened: ".concat(String(err))); }); },
        isLinked: Boolean(boardNow.file.isLinked),
        code: boardNow.file.token ? boardNow.code.text : '',
        isCodeCopied: copiedKey === 'board-code',
        makeCode: function () { return void linkCode($); },
        copyCode: function (surface) { return copyAsk($, 'board-code', boardNow.code.text, surface); },
        link: function (code) { return void linkBoard($, code); },
    });
};

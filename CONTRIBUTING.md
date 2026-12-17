# Contributing

Thanks for helping. Bugs and ideas go in [Issues](https://github.com/dimka3553/codopus/issues/new/choose), and questions go in [Discussions](https://github.com/dimka3553/codopus/discussions).

## How the code is laid out

- `mods/codopus` is the mod, and `install/` holds what codopus.ai serves for it: the one-line installers and the version pages every install reads.
- The hooks code lives in `src/codopus/`, one file per job. `node src/codopus/build.mjs` joins it into `mods/codopus/hooks/register.tsx`, and joins each part of `src/codopus/tests/`, after `world.tsx`, into `mods/codopus/hooks/tests/`. Claude Code's plugin directory needs the mod to ship as one file. Never edit the joined files: change the parts, then build.
- The parts are plain scripts with no imports or exports, and they share one scope. An import goes in `imports.tsx`.

## Before a pull request

```sh
node src/codopus/build.mjs            # join the parts
node src/codopus/build.mjs --check    # fails if the joined files are stale
sh mods/codopus/notifier/check.sh     # fails if a notification app differs from its checksums
claude plugin test mods/codopus
claude plugin validate --strict mods/codopus
claude plugin validate --strict .
```

Use a recent Claude Code engine: the desktop app's, the `claude` on your PATH or the public one from npm all run every test, since the tests need Claude Code's own test kit, not the desktop app.

The GitHub check (`.github/workflows/check.yml`) runs the build check, the notification apps' checksums and every test, but not the two strict validations, on each push to `main` and each pull request, with the npm engine pinned to a version that passes them; a failing test fails the check. A release does not wait for it: it runs only the build check, the checksums and the two strict validations, with the desktop app's engine, and pushes, so it goes out within a minute. `sh src/codopus/test-all.sh --changed` runs the tests that touch your branch's changes and both validations, before a release is asked for, and `sh src/codopus/test-all.sh` runs every test. The check spreads each system's tests over five machines at once (`src/codopus/share.mjs`), and the longest areas run in pieces side by side (`PIECES` in `src/codopus/build.mjs`), so a test never relies on one before it in its file. Every test may take three minutes (the `test` of `src/codopus/tests/world.tsx`), since the areas' files run side by side and GitHub's runner is about twice as slow as a Mac.

## Tests

- Before adding a test, find the one that already covers the behaviour and extend it. A new or extended test must fail without your change, for a reason no other test catches: `node src/codopus/guard.mjs new` runs your branch's new and changed tests on the code where it left main and lists those that still pass, and `node src/codopus/guard.mjs break <file> <text> <replacement>` puts a fault back and lists the tests that catch it. Each takes a minute or a few.
- A change that makes a test redundant removes it in the same change, but only when every case it holds fails another test under a break of its own; one break both catch is no proof. Several inputs of one behaviour are one table-driven test. Set-ups more than one area uses go in `src/codopus/tests/world.tsx`.
- A pull request says what its tests guard, not how many there are.

- `README.md` and `mods/codopus/README.md` are the same text, so change them together.
- A change under `mods/codopus/notifier/` is rebuilt with `sh mods/codopus/notifier/build.sh`, which rewrites `checksums.txt`; commit both.
- A release raises `version` in `mods/codopus/.claude-plugin/plugin.json` and then builds. Installs update when that version changes. Once pushed, it makes that version a GitHub release marked latest, with its changelog entry (`build.mjs --notes`), so the repo page and the README's release badge always name it.
- Scroll and focus in the desktop app cannot be judged off-screen: the test kit has no scroll at all, and the app's pane drawing run headless has no real scroller, focus or wheel, so it never shows the app pulling a pane back to a focused box. Record the real panel instead: put an empty `record-panel.on` in `~/.claude/codopus` and each chat that loads the mod writes `panel-record/<chat>-<time>.jsonl` for 3 minutes (drawings, scroll offsets and who moved them, focus, typing as counts only).
- Everything here is public: no keys, private paths or personal notes.

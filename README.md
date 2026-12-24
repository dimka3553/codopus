<picture>
  <source media="(prefers-color-scheme: dark)" srcset="mods/codopus/art/banner-dark.png">
  <img alt="Codopus: Claude Code, with eight arms. A mod for Claude Code." src="mods/codopus/art/banner-light.png" width="880">
</picture>

<p align="center">
  <a href="https://github.com/dimka3553/codopus/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/dimka3553/codopus?color=8A63F0&label=release"></a>
  <a href="https://github.com/dimka3553/codopus/actions/workflows/check.yml"><img alt="Check" src="https://github.com/dimka3553/codopus/actions/workflows/check.yml/badge.svg"></a>
  <img alt="macOS, Windows and Linux" src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-555">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-555"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#what-you-see">What you see</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="mods/codopus/docs/guide.md">Full guide</a> ·
  <a href="https://www.codopus.ai/changelog.html">Changelog</a> ·
  <a href="https://www.codopus.ai">codopus.ai</a>
</p>

**Claude Code, with eight arms.** One chat runs many tasks at once, on your own Mac, Windows PC or Linux machine.

Each message you send starts a task that Claude does in the background, so the chat is free for your next message straight away. A panel beside the chat shows each task as a card, and the chat stays small because the tasks run elsewhere. It adds to Claude Code. It doesn't replace it. macOS, Windows and Linux · free · MIT.

Each task uses its own tokens, so five tasks at once use tokens about five times as fast as one. On a subscription, that uses up your limits sooner. With an API key or other pay-per-use billing, it multiplies what you pay in that time.

![The Codopus panel beside a chat: a card at the top asks a question, one just finished is outlined green, three run with their steps, a helper and a command, and the bar above the prompt shows the machine's figures](mods/codopus/art/panel.png)

<p align="center"><em>The panel, drawn from Codopus's own code with made-up tasks.</em></p>

## Install

On a Mac or Linux, paste one line into Terminal (on a Mac: Applications, Utilities, Terminal):

```
curl -fsSL https://www.codopus.ai/install.sh | sh
```

On Windows, paste one line into PowerShell (Start, type PowerShell, Enter):

```
irm https://www.codopus.ai/install.ps1 | iex
```

It finds Claude Code, the desktop app's own copy or `claude` in a terminal, installs Codopus from this repo for you and switches it on. It also sets `"subagentPromptCacheTtl": "1h"` there, so tasks and their helpers keep their prompt cache for an hour, as the chat does, instead of 5 minutes, after which a task that waited longer pays to read its whole context again. A value you already set stays, and so does everything else in your `~/.claude/settings.json`. Codopus sets the same as each chat starts, so an install from the marketplace gets it too. On a Mac without Apple's command line tools (Claude Code needs their git to fetch Codopus), it opens their installer first and carries on once they are in. On Windows without Git for Windows, which Claude Code needs there, or `jq`, which Stats and the memory read your chats with, it installs them with `winget` first. Then open a new chat in the desktop app's Code tab, or type `/reload-plugins` in a chat that's open. Running the line again brings Codopus up to date.

It is on in every chat from then on. The first time, the panel opens with a welcome and a **Bring in old chats** button that reads your past chats into its memory. After that, it opens by itself when a task starts. If you close it, it closes in every chat. Type `/codopus` to open it again.

<details>
<summary>Other ways in</summary>

- At the prompt of Claude Code in a terminal: `/plugin marketplace add dimka3553/codopus`, then `/plugin install codopus@codopus`. Answer `y` to add the marketplace, then pick the user scope (the first one, Enter).
- In the desktop app, typing `/plugin` opens the plugin screen instead of installing: there, **+** next to the prompt box, **Plugins**, **Add marketplace** `dimka3553/codopus`, then add `codopus`.
- Over SSH, use `https://github.com/dimka3553/codopus.git` in place of the short form.

</details>

### Updating

Codopus never updates by itself. Every hour (or as often as Config says), it checks the version page on codopus.ai. When there's a newer version, a small box in the panel's header says so and shows what's new. Press **Download**, then **Install**. (A copy run from a folder of the code has one **Update** button instead.) Before anything changes, Codopus checks the download against what the release published. Then type `/reload-plugins`, and that chat runs the new version. **Not now** hides the box for a day. **Skip this version** hides it until a newer version comes out.

## What you see

### The chat and its tasks

- You send a message. The chat answers in one line and starts a background task for it. Then the chat is free for your next message.
- If your message is about a task that's already running, the chat sends it to that task.
- If a few files can answer your question, the chat reads them and answers it itself. The chat changes no file. It runs only a single command that changes no file (a push of its branch, a fetch, a look with git or gh, opening a local page, a folder or a file to look at, a status check of a local server), in the background, and shows a local page in the browser pane itself. Tasks do the rest.
- A request the chat can state exactly (a described change, a push and a look at the build, a merge, a look-up) goes to a fresh task on Sonnet with written instructions. A request that needs judgment goes to a fresh task on Opus, or on Fable when it is heavy. The chat never hands a request to a copy of itself: measured on 108 requests, a copy cost 1.4 to 5.9 times as much as the Sonnet task, which was fastest in 32 of 36 cases and within 9 seconds in the rest.
- A task works in few steps: it finds every place a change touches first, makes the change in one go, and looks at a picture only when the code can't tell. No second helper checks the work unless you ask. In Config you can have one check every change, or all but small tested fixes (**Second check**).
- For long searching and reading, Claude starts helpers: more agents that run alongside it. Claude keeps going while they run.

### The panel and its cards

- Every task is a card. It shows the title, the model, how many to-dos are done, what the task made (a file to press and open, or how many files it changed, which opens the list), a line on how far it has got, and the to-dos as the coloured edge. Press the title to open **Details**: every to-do, every helper's steps and the last lines each command printed. Press the model name to move a running task to another model. The octopus moves while anything is running.
- Helpers hang under their task's card as a tree, one row each. Every command a task runs for more than ten seconds (a server, a download, a long script, a wait) also gets a row. The row shows what the command is for and how long it has been running. Under it, one short plain line says what the command is doing and how far it has got, never raw output. A percent the command prints moves up on the line within seconds. If the command prints nothing for a minute, Codopus tells Claude to look at it; after three minutes the line says so too, in amber. A command that runs past the time it was expected to take turns amber as well. **Stop** on the row ends the command, and Codopus tells Claude the command was stuck. On a Mac, press a command to open its output in Terminal.
- A task that needs a browser or a Mac app works on **a screen of its own** that you never see, so your screen, mouse and keyboard stay yours (on a Mac with macOS 14 or later). It shows as a row of its own, "Its own screen", in the tree under the task or helper using it, never among servers, saying "In use now" or "Not in use now"; a press on its name opens a live window onto it, in front of everything on your screen, a full-screen Claude too, where **Take control** lets your own mouse, keyboard and Touch ID (a captcha, a passkey) work the task's screen through that window, while its browser stays there, and **Hand back** gives it back to the task; closing the window instead leaves the task's question open, which its card says, and the window never steps behind another app while your hands are on it. Its browser is your own Google Chrome, run as a normal Chrome with no remote control, so Google's sign-in and captchas accept it, with a profile of its own that keeps what you sign in to there from task to task, so once you have signed in to Google there, a site's Sign in with Google is one press, and the passwords your Chrome has saved fill themselves in there, so nobody types them. When you have more than one Google account, each gets a Chrome profile of its own there: a task sees which accounts its browser is signed in to and opens a page as the one the work belongs to. The task sees the screen through screen recording and presses, types and scrolls there through accessibility, never moving your pointer or taking your keys. Each press, key and scroll answers once the page has settled, with what changed, what the page said for a moment (a "Saved" that came and went) and whether it is still busy; a task also rests the pointer on a part, sets a slider or a date in one step, drags one part onto another, scrolls a long list to given words, and reads icons with no label and words drawn in a canvas. For a service such as Stripe a task uses a saved key, or the service's own site on that screen, rather than a connector. Anything a task can get or do itself, it does: a website's steps there (signing up, settings, buying a plan), and a value such as a key or an account number, read from a site you are signed in to, your Gmail, a saved key or a service's API. It asks you only for what only you can do: a payment, a password only you know, a code from your phone, the press that creates an account or accepts terms. A question asking you for something it could get itself is turned back to it. A code a site emails you, it reads from your Gmail itself and enters. A question that needs you there, such as a sign-in, has only View screen, which opens the window with your hands on it, and your **Hand back** is its answer: the task knows at once and carries on. The screen, and what was open on it, go when the task ends. A press there that pays, sends or deletes, in its browser or in any Mac app (Send in Mail or Messages, Empty Trash in Finder, Don't Save), waits for your press on a card, and so does an app or a folder that is not on your list, which your press then allows for good. **Stop** on that row ends that one screen, and everything done on them is kept in `~/.claude/codopus/screens/actions.log`.
- If a task makes no progress for 12 minutes, its card says so in amber, and Codopus tells the chat.
- **Stop** on a card stops the task for good. The card says "Stopped by you" and keeps what was done. Its helpers and background commands stop too. The chat can't start the task again until you ask in a new message. Details has **Start again**.
- **Quitting or restarting the Claude app** loses no task. Codopus keeps a ledger of every task as it changes. A task that was working when the app closed shows as **Interrupted**, never Done, with **Carry on**: the task goes on in its own run with all it knew, or, when Claude Code can't start it again, a fresh task picks it up from its instructions, to-dos, last notes, worktree and saved transcript. Nothing is said in the chat. A question it asked still waits for you, and your answer carries it on. Tasks you stopped stay stopped. A task nothing can reach any more, such as one a rewind of the chat left behind, also turns Interrupted, saying it can't be reached, instead of staying Working: a message you write to it goes to the chat.
- The panel also lists other chats on this machine while they have tasks running or something waiting, each under its chat's name. It lists chats on your other Macs too, if you list them under `macs`.
- **Planned**, in the row of filters beside All, keeps the plans you come back to. A plan is a short idea, then phases, each saying what it achieves and how much of it is done, with its tasks under it. Each plan has a bar coloured by stage: green done, blue delivered, amber waiting, purple working. Press a plan's name and it opens in a tab of its own, as a task's card does. You don't type tasks in. **New plan** and **Talk about this plan** open the box above the chat. What you say there starts a task at once, with no message in the chat, as every button in the panel does: it asks you what it needs, writes the plan, and keeps changing it on each message until it's settled. **Start** on a task of a plan starts it the same way, and **Start phase** has one task build the whole phase: it works out itself which of the phase's tasks can go side by side and which must wait. A started task is a card under All like any other, under its plan's name and bar, and the plan shows its stage, what it does now, and the first line of its result. It counts as done once you press **Mark as done**, on its card or in the plan. Press a task's words and it opens in full in a tab of its own, where **Ask about this task** opens the box for a question about it, or a change to it. Every task of a plan is one Claude does, with the browser or the computer where it needs them: none is left for you, and a task asks for a password, key or card only at the step that needs it.
- **🎙 Talk**, at the right of the bar above the chat, and beside Talk about this plan, Start phase, Ask about this task and a delivered card's Give feedback, opens a small window over your chat at once, where you talk with Codopus's live voice. What you say goes into this chat as your message, so it starts tasks, changes plans and shows things straight away, with the panel beside it; the voice says the gist of each reply back. The window holds only her face, what is being said as subtitles, and your conversation so far; the work shows in the panel. Beside a plan, a phase, a to-do or a delivered card, the talk is about that, and the voice knows where it stands as it greets you. Typing "meet about the plan" (or the to-do, or the task) in the chat opens it the same way. **End talk**, or closing the window, ends it; the next press just starts a new one. Config's Talk section turns the Talk buttons off and picks the voice.
- A workflow is where one agent makes something and another checks it against a test, round after round. It shows as a blue card with a row of squares for each round. Ask for one, or use the `rounds` skill.

### When a task needs you

- Everything that waits for you is at the top of the panel, newest first, from every chat: questions from Claude, admin commands, releases, password and key boxes, and Claude Code's own permission prompts. The card turns amber and shows what it's about right under the question. A task asks you one thing at a time: its new question takes the place of its earlier one. A question or go-ahead with buttons also shows in the chat when its task stops for you, and a press there answers it.
- Answer with the buttons on the card, or type the answer in the chat: **allow**, **yes**, **release it** or a button's own words count as that press on the newest card waiting, and naming the task (**allow the nose fix**) picks its card. A command Claude Code blocked runs only on your press on its card, which asks the act itself in one plain question, with a picture where it is a press on the task's screen. In the desktop app, **Reply in your own words** opens a reply box in the bar just above the chat's prompt, named after the task it goes to. **Close** takes the box away and saves what you typed. In a terminal, the answers to the first question are numbered above the prompt: press a number twice in the empty prompt. You answer another chat's question in that chat. Other panels show it without buttons.
- You also get a notification with a short sound, and you can answer in your own words in the chat too.
- Claude gets your reply right away, even while it's running something long. If it has to wait for a short command to finish, the card says which. A question never times out: it stays until you answer.
- After you answer, the card stays where it was for a minute and shows what you answered.

### When a task is done

- The card comes to the top, under anything waiting for you, for two seconds, outlined in blue, and says **Delivered**. It stays at the top, over what still works and under anything waiting for you, until you press **Mark as done**: it turns green where it stands for two seconds, with the happy octopus and the chime, then goes under **Done**; **Reply** opens the box above the chat, and what you send puts the same task back to work. A chime plays, and a notification names the task and the start of its result. Click it to open that chat.
- A task that failed with an error stays in its place and turns red.
- If a finished task left something running, its card stays at the top with **Stop it**.
- When the panel is scrolled down, the bar just above the prompt says what's waiting or what just finished at the top. Press it to scroll the panel back up.

### The bar above the prompt

While tasks run, the bar shows memory in use, how busy the processor and graphics processor are, the battery and its time left, and the disk and network speed. Claude's own share is in purple. Memory turns amber past nine tenths, and the battery turns amber at a fifth when it's on its own power. In the desktop app, rest the pointer on a figure to see its card: a chart of its last 10 minutes with Claude's part in purple, who uses the most, the network in and out, and what the Mac draws. While charging, the battery's card says how many watts go into the battery and what the charger gives of what it can, and says plainly when the battery drains even though it's charging. In a terminal, they are short labels with small meters, and some drop off when the window is narrow.

### What tasks leave behind

A task's tests, builds, browser runs and renders take their turn on your Mac: a few at once across every chat and task (a third of the Mac's cores' worth), through Codopus's turn runner, which starts each at once while there is room, lets go of a hung one's place after three quiet minutes, and runs each at a low priority with few test processes at once (three, two on battery). Codopus refuses one a task sends any other way, and its full test suites run on GitHub or in the cloud instead. A command the turn runner has seen to be quick, or to mostly wait on the network, runs in a light lane of its own, so it never waits behind heavy ones. With a cloud machine of your own set up (`bin/cloud setup` makes one on Azure with your signed-in `az`, and its details stay in your memory folder), a task can send a heavy suite there with `--cloud`, and a test run seen to take minutes goes there by itself: the folder is copied there, its packages are kept there for each lockfile, the output comes back as it runs, and the machine starts when needed and deallocates itself after 20 idle minutes. A key a command needs reaches the cloud machine only through ssh's input, never a command line. However many chats and tasks run, Claude's commands use at most half your Mac's cores at full speed, and leave two free for you (one on a Mac with fewer than eight). Newer ones past that wait in the Mac's background mode, where they only use what you leave idle, and go back to full speed, oldest first, as room comes. A lower priority (`nice`) does nothing measurable on Apple's chips, and the background mode slows work to about a quarter even on idle cores, so only what doesn't fit waits there. On battery, only a quarter of the cores (at least two) run Claude's commands at full speed, and the turn runner puts the whole run on the slow, low-power cores, and Codopus looks at the computer less often.

Every ten minutes, and as a task stops, Codopus removes what tasks left behind: copies Chrome makes of itself when a task drives it without a window, browser profiles, temporary folders no command uses any more, task scratch folders untouched for two days, code copies (worktrees) whose branch is merged or squashed onto main with nothing unsaved in them, an hour after their last change, and the packages and build folder of any other code copy left alone for two days, which an install brings back. A picture a result shows moves into the result's folder first. It never touches CT data, photos, videos or your Desktop. When the disk has less than 20 GB left, the panel says so at its top with Free up space, which also clears the download caches, and names your own big new files on the Desktop and in Movies and Downloads, which only you can delete; below 5 GB, tasks' downloads, installs, builds, renders and browser commands wait. Tasks never start your own Google Chrome without a window.

### The pages

The panel's header has these buttons:

| Page | What it holds |
| --- | --- |
| **Progress** | A switch at its top shows one of three. **Progress**: each goal's month of results, an area for each line of work, and an area's own timeline. **Stats**: tokens, cost at API prices, tasks done and time saved, from Claude Code's own records. **Leaderboard**: the board's top 10 for today, 7 days, 30 days or all time; join it there with a username of your own, choose whether your stats are public, and leave whenever you like; nothing is sent before you join. Without Codopus, `npx codopus` in a terminal joins with the Claude Code and Codex work already on your computer. |
| **Config** | Every setting, and the rules (below). Each shows what is in force, and **Reset** puts it back to what shipped. Its **Memory** opens the memory folder `~/.claude/codopus`: your messages word for word, results, notes on each topic, and a list of the keys you've given by name and where each is saved (never a value). |
| **About** | What Codopus is, the version this chat runs, what changed in each version, and links. |
| **Feedback** | Tell the Codopus team what you don't like. Send just your words, or have Claude gather evidence from how you use Codopus first; you see every word, choose Anonymized or In full, and nothing is sent until you press Submit. |

`/codopus` opens the panel; `/servers` lists the local servers running from your home folder and names the chat that started each, where it can.

### Rules and models

- Three short texts guide the agents. The **principles** (ask less, build it once, show the result) go into every chat and every task. **The chat's rules** go into the chat, and **the task rules** go into tasks. Edit them in Config. Codopus uses your copy, and updates never overwrite it. A change to them, to the models or to the second check reaches new chats and new tasks. An open chat and a running task keep the rules they started with, through an update too.
- The models Codopus starts with: Opus for most tasks, Sonnet for requests the chat can state exactly and for long searching and reading, Fable only for heavy tasks. You can change each in Config. A helper that checks a task's work runs on at least the model that did the work, and never below Opus. If an agent asks for an older model, it starts on the newest model of that family. If it asks for Haiku, it runs on Sonnet, unless you chose Haiku in Config. If the app moves a task to an older model after a safety flag, Codopus ends that task, and the task above it continues with what is left.

### Keys, passwords and admin commands

- Codopus asks for a key or token once, in a box at the top of the panel, and saves it in the macOS keychain (on Linux and Windows, in a file only you can read). It is never put in a chat, and its value is hidden in anything a command prints. If Claude asks for a key you've already given, Codopus tells Claude where it is.
- Codopus remembers your details in `~/.claude/codopus/details.md`: what forms ask for (names, emails, a company, addresses, a phone number), your accounts by site with the email or username that signs in, and what each saved key or password is for. A task fills in sign-in and sign-up forms from them and records what it learns, so you're asked for each thing once. Passwords, keys and card numbers stay in the keychain: your details hold only the names they're saved under, and a task types a saved password into a page without ever reading it. When a site's sign-in needs something only you have, boxes for it show above the chat under the site's name, with what is known filled in: you type there, never on the task's screen. Details a page asks for that a task shouldn't type, such as a bank account's numbers, are a form there too: `Fill it in` puts each straight into its field of the page on the task's screen and saves it in the keychain for next time, and the task never sees it.
- Before Claude runs a command as administrator, the task's card shows the exact command and the machine, with **Allow**, **Don't allow** and **Always allow this command**, and **Answer in words** to ask the task about it first. In Config you choose whether Codopus asks each time, once per task, or never. Config also lists what you always allow. Codopus never saves an admin password. Each admin command asks for it, in macOS's own box on this Mac, or otherwise in a box at the top of the panel.
- These boxes catch mistakes and common tricks, but code running as you on your machine could still get around them.

### One release at a time

Codopus tells Claude to change a repo only in the task's own worktree and branch. A task reaches main only through one release command, which waits its turn, numbers the version, builds, checks and pushes. Every release waits for your press on that task's own card: a task of its own, outside a plan, once its work is built and tested, saves its branch on GitHub and asks you, with what goes out and how to see it. A plan's task pushes each piece to the plan's own branch on GitHub (`plan/<plan id>`) as it is built, so nothing is ever only on your Mac, and main waits for the plan's point, usually a phase's end: there the task asks you once. Either way the release runs only after you press the go-ahead on its question (**Release it**, or what it is in your project, such as **Push it** or **Merge it**), or **Allow** on its card, or say so in the chat in plain words, such as "yes, push it". While a go-ahead waits, it stays above the chat with its button. Codopus refuses a task's own push to main.

Every detail is in the [full guide](mods/codopus/docs/guide.md#what-you-see).

## Settings

You set everything below in the panel's **Config** tab, except `macs`. Codopus saves it in `~/.claude/codopus/config.json`. If that file or the rules change any other way, Codopus holds the change. When Claude edits one, a card asks you first. Any other change is undone, and a card offers it to you.

| Key | Default | What it does |
| --- | --- | --- |
| `name` | "the person" | What the agents call you |
| `agents` | `true` | `false` turns off background tasks; each chat does its own work again |
| `sound` | `true` | `false` silences the chime and the "needs you" sound |
| `notifications` | `true` | `false` stops the notifications when a task is done, stopped or failed |
| `askPictures` | `false` | `true` has Codopus draw each question with buttons as one picture, open it on your screen and show it with the question |
| `taskColours` | `true` | `false` takes away the box around each chat reply about a task, with its name, **Result** and **Reply**, and the colour dot on its card. The box has the colour of the task's card: purple working, amber waiting, blue delivered, green done |
| `replyLinks` | `true` | `false` takes away the list of links at the end of each chat reply, and the Links part of a task's Details |
| `admin` | `each` | When you are asked before an admin command runs: `each` time, once per task (`work`), or `never` |
| `heavy` | `busy` | Whether tasks' tests, builds, browser runs and renders run one at a time through the turn runner (`busy`), or any number at once (`never`) |
| `models` | `work` opus, `legwork` sonnet, `heavy` fable | The models for most tasks, clearly stated jobs with long searching and reading, and heavy tasks |
| `lean` | `fable` heavy, `second` asked | When Fable runs (`heavy`, `all` or `named`) and when a second helper checks (`asked`, `beyond`: all but small tested fixes, `every`) |
| `updates`, `updateEvery` | every hour | How often to look for a new version: every 1, 6, 24 or 168 hours, or only when you press **Check now** |
| `macs` | none | Up to four other Macs over SSH whose chats the panel lists ([how](mods/codopus/docs/guide.md#settings)) |

More on each in the [guide](mods/codopus/docs/guide.md#settings).

## Needs

- macOS 12 or newer. Stats needs `jq`, which macOS 15 and later include.
- Or Linux, with Claude Code in a terminal (there is no desktop app for Linux), with the same install lines. Keys are saved in files only you can read, an admin password is asked for in the panel each time, notifications need a desktop, there is no Open in Terminal, and small copies of pictures need ImageMagick. [What differs](mods/codopus/docs/guide.md#on-linux)
- Or Windows 10 or 11, in the desktop app's Code tab or a terminal, with Git for Windows (which Claude Code needs there). Keys are saved in a file in your profile, admin commands for your PC aren't run (one for a Mac or Linux machine over SSH is), there is no Open in Terminal, the clean-up of what tasks leave behind doesn't run yet, and small copies of pictures need ImageMagick. [What differs](mods/codopus/docs/guide.md#on-windows)
- Claude Code in a terminal or the desktop app. It is tested with 2.1.325; older versions may not draw everything.
- Not under WSL, nor where your organization blocks mods. No panel in `claude -p` or cloud sessions.
- Seen working in the macOS desktop app, in a terminal on Linux (Ubuntu 24.04), and loaded by Claude Code on Windows (GitHub's Windows Server runner, where its installer and tests run on every change); the Windows desktop app and VS Code have not been tried yet. [More](mods/codopus/docs/guide.md#needs)

## Privacy

- Everything Codopus saves is in `~/.claude/codopus` on your machine. Delete the folder and it's gone.
- Codopus sends data only to Claude, through Claude Code, and to your own Macs over SSH if you name them. It reads the version page on codopus.ai to check for updates, and it contacts GitHub only when you press Download or Install. Feedback goes to the Codopus team only when you press Submit in the Feedback tab, word for word as it shows there. There is no telemetry.
- Keys stay in this Mac's keychain, or on Linux and Windows in files under `~/.local/share/claudopus/keyring` that only you can read. Codopus never saves an admin password. An admin command runs only after you allow it on its card, with the system's own `PATH`.
- The two small notification apps are committed built; `mods/codopus/notifier/checksums.txt` holds the SHA-256 of each of their files, and every release checks the committed apps still match it.

The full account of every file, hook and program is in [What Codopus does on your Mac](mods/codopus/docs/privacy.md).

## Turn it off

```
/plugin disable codopus@codopus
```

`enable` turns it back on, `uninstall` removes it. Your memory folder is left in place.

## Licence

MIT, in [LICENSE](LICENSE). Codopus is an independent mod for Claude Code and is not affiliated with or endorsed by Anthropic.

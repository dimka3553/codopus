# npx codopus

See how long your Claude Code and Codex agents worked, and join the [Codopus leaderboard](https://www.codopus.ai/leaderboard).

```
npx codopus
```

It needs Node 18 or newer, on macOS, Windows or Linux. There is nothing to install and nothing to set up.

```
Reading your Claude Code and Codex history on this computer

Your last 30 days
AI time              3d 7h 12m
Real time            1d 9h 40m
Efficiency           2.35×
Most agents at once  9

That puts you #4 of 15 on the leaderboard.

Joining sends these totals for today, 7 days, 30 days and all time.
Your chats, code and file names stay on this computer.
Pick a username to join:
```

Leave the username empty and nothing is sent.

| Command | What it does |
| --- | --- |
| `npx codopus` | Shows your last 30 days and asks for a username. Once you've joined, it sends your newest totals |
| `npx codopus leave` | Takes your username and totals off the leaderboard |
| `npx codopus link` | Makes a code that moves your username into the Codopus app |

## How it counts

- **AI time** adds up every agent's work. Three agents at work for an hour are three hours.
- **Real time** counts each moment once. The same three agents are one hour.
- **Efficiency** is AI time divided by real time.
- An agent works from your message to its last step. A silence of over 15 minutes is left out, so a question left waiting or a closed laptop doesn't count.
- A chat you resumed, copied or forked counts once.

Claude Code deletes chats after 30 days unless you change that, so your all-time total starts with the chats still on this computer. After you join, it keeps what it already counted.

## What it reads and sends

It reads the chats that Claude Code keeps in `~/.claude` and Codex keeps in `~/.codex`, those of your other accounts (`~/.claude-work`), and the folders that `CLAUDE_CONFIG_DIR` and `CODEX_HOME` name. It uses only the times, and the kind of each line.

Before you join, it asks the leaderboard for its top 10, to show your place. When you pick a username, it sends that username and, for each of the four ranges, your AI time, your real time and the most agents at once. It never sends a chat, a prompt, code, a file name or a project's name.

Your username is kept with a secret in `~/.config/codopus/leaderboard.json` (`%APPDATA%\codopus` on Windows). Only a computer that has the secret can change your totals.

If you use [Codopus](https://www.codopus.ai) and joined there, it keeps your totals up to date by itself, and this command only shows them.

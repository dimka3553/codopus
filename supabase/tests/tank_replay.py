"""Replays the leaderboard's last 30 days through the tank's rules (supabase/tank.sql), to see on which day a player reaches each stage.

    SUPABASE_ACCESS_TOKEN=... python3 supabase/tests/tank_replay.py [saved.json]

Reads the board (read-only) with the Management API's SQL endpoint, or a file saved from the same query. It takes no names: each
person is their figures only, and only sums leave this script.

How a person's days are rebuilt:
- From their public timeline when they keep one: each bar is a stretch of an agent's work, a task's or a helper's. A piece that lies
  wholly within an earlier piece's time is taken for a helper of the one that started last before it, shortest first, until the
  pieces left are as many as the tasks they finished in 30 days; if too few lie within others, the shortest are taken for tasks never
  finished (they pay nothing). Days are UTC days, as the board holds no time zone.
- Without a timeline, from their 30-day tasks and work: each day the same number of tasks, of the same length, side by side.
- Each minute an agent is at work, its counts rise 70% of the time (as the design assumed); the app ticks every minute.
- The rules as tank.sql has them: a task's own rising minute pays 1, each of its helpers' 0.5 (up to 8), never past the minutes since
  it began, at most 8 tasks paid in a minute; done pays 10 + the minutes, at most 240, nothing under 2 minutes; the day's 1-8th in
  full, 9-16th half, then a quarter; 1,200 a day at most.
- Spending: 35% of what is earned goes to food, the biggest portion unlocked that the food money and the day's eating limit allow;
  XP = price. No head start: a player hatched on day 1 with no hours.
The average player earns, every day, the mean of the people's daily averages; regular and light players are made-up days.
"""
import json, math, os, random, statistics, sys, urllib.request

REF = 'wezffxcyofkyhoowwjwi'
QUERY = ("select extract(epoch from leaderboard.sent_at(p)) * 1000 as sent_ms, leaderboard.whole(p, 'd30') as d30, "
         "(select jsonb_build_object('base', t->'base', 'pieces', t->'pieces') from (select leaderboard.timeline_whole(p) as t) z) as tl "
         "from leaderboard.people p")

# ---- The rules (keep in step with tank.sql) ----
CURVE_A, CURVE_B = 7, 2.17          # tank.xp_at: round(A * (L - 1) ^ B)
LIMIT_BASE, LIMIT_PER_LEVEL = 600, 40  # tank.eat_limit
FOODS = [(30, 1), (120, 10), (640, 30), (2400, 60)]  # price (= XP), from level
STAGES = [('Little one', 5), ('Kid', 10), ('Teen', 20), ('Grown-up', 30), ('Senior', 45), ('Elder', 60), ('Ancient', 75), ('Leviathan', 90), ('Kraken', 100)]
DAY_CAP, TASK_CAP, AT_ONCE, HELPERS_MAX = 1200, 240, 8, 8
RISING, FOOD_SHARE = 0.7, 0.35


def xp_at(level):
    return round(CURVE_A * (max(1, min(level, 100)) - 1) ** CURVE_B)


XP = [None] + [xp_at(l) for l in range(1, 101)]


def level_of(xp):
    return max(l for l in range(1, 101) if XP[l] <= xp)


def task_pay(minutes):
    return 0 if minutes < 2 else min(TASK_CAP, 10 + math.floor(minutes))


def share(n):
    return 1 if n <= 8 else 0.5 if n <= 16 else 0.25


# ---- A person's tasks and helpers, minute by minute ----

def from_timeline(tl, sent_ms, tasks30):
    base = float(tl['base'])
    end = (float(sent_ms) - base) / 60000
    start = end - 30 * 1440
    agents = []
    for bars in tl['pieces']:
        mins = set()
        for b in bars:
            mins.update(range(int(b[0]), int(b[0]) + max(1, int(b[1]))))
        if mins and min(mins) >= start:
            agents.append({'s': min(mins), 'e': max(mins), 'mins': mins})
    agents.sort(key=lambda a: (a['s'], -a['e']))
    for i, a in enumerate(agents):
        a['within'] = next((j for j in range(i - 1, -1, -1) if agents[j]['s'] <= a['s'] and agents[j]['e'] >= a['e']), None)
    need = max(0, len(agents) - int(tasks30))
    inside = sorted((i for i, a in enumerate(agents) if a['within'] is not None), key=lambda i: len(agents[i]['mins']))
    helpers = set(inside[:need])
    unfinished = set(sorted((i for i in range(len(agents)) if i not in helpers), key=lambda i: len(agents[i]['mins']))[:need - len(helpers)])
    tasks = {i: {'s': a['s'], 'e': a['e'], 'own': a['mins'], 'helpers': []} for i, a in enumerate(agents) if i not in helpers and i not in unfinished}
    for i in helpers:
        j = agents[i]['within']
        while j is not None and j not in tasks:
            j = agents[j]['within']
        if j is not None:
            tasks[j]['helpers'].append(agents[i]['mins'])
    return list(tasks.values()), base


def made_up(days, tasks_a_day, minutes_each, lanes=4):
    """Days of `tasks_a_day` tasks of `minutes_each`, from 9:00, side by side in up to `lanes`"""
    tasks, owed = [], 0.0
    for d in range(days):
        owed += tasks_a_day
        n = int(owed + 1e-9)
        owed -= n
        for k in range(n):
            s = d * 1440 + 540 + (k // lanes) * (int(minutes_each) + 5)
            tasks.append({'s': s, 'e': s + int(minutes_each) - 1, 'own': set(range(s, s + int(minutes_each))), 'helpers': []})
    return tasks


def earnings(tasks, base_ms=0, seed=1):
    """What each UTC day earned, in order, with the days in between at 0"""
    rnd = random.Random(seed)
    rising = {}

    def rises(key, m):
        if (key, m) not in rising:
            rising[(key, m)] = rnd.random() < RISING
        return rising[(key, m)]

    tasks = sorted(tasks, key=lambda t: t['s'])
    for t in tasks:
        t['minutes'] = 0.0
    first, last = tasks[0]['s'], max(t['e'] for t in tasks)
    active, nxt = [], 0
    for m in range(first, last + 1):
        while nxt < len(tasks) and tasks[nxt]['s'] <= m:
            active.append(tasks[nxt])
            nxt += 1
        paid = 0
        for t in active:
            gain = (1 if m in t['own'] and rises((id(t), -1), m) else 0)
            gain += 0.5 * min(HELPERS_MAX, sum(1 for k, h in enumerate(t['helpers']) if m in h and rises((id(t), k), m)))
            if gain == 0 or paid >= AT_ONCE:
                continue
            gain = min(gain, (m - t['s'] + 1) - t['minutes'])
            if gain > 0:
                t['minutes'] += gain
                paid += 1
        active = [t for t in active if t['e'] > m]
    day_of = lambda m: int((base_ms / 60000 + m) // 1440)
    days, counted = {}, {}
    for t in sorted(tasks, key=lambda t: t['e']):
        d, pay = day_of(t['e']), task_pay(t['minutes'])
        if pay:
            counted[d] = counted.get(d, 0) + 1
            pay = min(math.floor(pay * share(counted[d])), DAY_CAP - days.get(d, 0))
        days[d] = days.get(d, 0) + pay
    lo, hi = day_of(first), day_of(last)
    return [days.get(d, 0) for d in range(lo, hi + 1)]


# ---- Growing up ----

def growth(daily, years=15):
    xp, money, reached = 0, 0.0, {}
    for day in range(1, years * 365 + 1):
        money += FOOD_SHARE * daily[(day - 1) % len(daily)]
        ate = 0
        while True:
            level = level_of(xp)
            room = LIMIT_BASE + LIMIT_PER_LEVEL * level - ate
            can = [p for p, at in FOODS if at <= level and p <= money and p <= room]
            if not can:
                break
            xp, money, ate = xp + max(can), money - max(can), ate + max(can)
        level = level_of(xp)
        for name, at in STAGES:
            if level >= at and name not in reached:
                reached[name] = day
        if len(reached) == len(STAGES):
            break
    return reached


def fetch():
    req = urllib.request.Request(f'https://api.supabase.com/v1/projects/{REF}/database/query', data=json.dumps({'query': QUERY}).encode(),
                                 headers={'Authorization': 'Bearer ' + os.environ['SUPABASE_ACCESS_TOKEN'], 'Content-Type': 'application/json', 'User-Agent': 'tank-replay'})
    return json.load(urllib.request.urlopen(req))


def when(day):
    return '—' if day is None else f'{day}' if day < 365 else f'{day} ({day / 365:.1f} y)'


def main():
    rows = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else fetch()
    people = []
    for r in rows:
        d30 = r['d30'] or {}
        tasks30, work30 = float(d30.get('tasks') or 0), float(d30.get('work') or 0)
        tl = r.get('tl') or {}
        if tl.get('pieces'):
            tasks, base = from_timeline(tl, r['sent_ms'], tasks30)
            days = earnings(tasks, base) if tasks else []
        elif tasks30 >= 1:
            days = earnings(made_up(30, tasks30 / 30, work30 / 60000 / tasks30))
        else:
            continue
        if days:
            people.append({'days': days, 'pearls': statistics.mean(days), 'hours': work30 / 3.6e6 / 30, 'tasks': tasks30 / 30})
    mean = statistics.mean(p['pearls'] for p in people)
    median = statistics.median(p['pearls'] for p in people)
    kinds = [
        (f'Average of the board ({len(people)} people)', [mean], statistics.mean(p['tasks'] for p in people), statistics.mean(p['hours'] for p in people)),
        ('Median of the board', [median], statistics.median(p['tasks'] for p in people), statistics.median(p['hours'] for p in people)),
        ('Regular (6 tasks, 5 h)', earnings(made_up(30, 6, 50)), 6, 5),
        ('Light (2 tasks, 1.5 h)', earnings(made_up(30, 2, 45)), 2, 1.5),
    ]
    out = [f'Curve: XP to reach level L = round({CURVE_A}·(L−1)^{CURVE_B}) (Kid {XP[10]:,}, Kraken {XP[100]:,} XP); '
           f'eating limit {LIMIT_BASE} + {LIMIT_PER_LEVEL}·L XP a day; foods {", ".join(f"{p} from {l}" for p, l in FOODS)}.', '',
           '| Player | tasks/day | agent h/day | pearls/day | ' + ' | '.join(n for n, _ in STAGES) + ' |',
           '|---|---|---|---|' + '---|' * len(STAGES)]
    for name, daily, tasks, hours in kinds:
        reached = growth(daily)
        out.append(f'| {name} | {tasks:.1f} | {hours:.1f} | {statistics.mean(daily):.0f} | ' + ' | '.join(when(reached.get(n)) for n, _ in STAGES) + ' |')
    kid = sorted(growth(p['days']).get('Kid') for p in people)
    out += ['', f'Each person replayed on their own days (repeated): day reaching Kid from {kid[0]} to {kid[-1]}, median {statistics.median(kid)}; '
            f'pearls a day from {min(p["pearls"] for p in people):.0f} to {max(p["pearls"] for p in people):.0f}.']
    print('\n'.join(out))


if __name__ == '__main__':
    main()

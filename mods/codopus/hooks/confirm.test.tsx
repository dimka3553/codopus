import { expect, test } from 'claude-code/testing'

import { adminAsk, blockedPress, plainAct, buyEnd, lostDollar, commandActs, deployFolder, plainCard, plainFallback, plainLines, pressAct, screenCalls, toolAct } from './confirm'

const HOME = '/Users/sam'
const asks = (command: string, scripts: string[] = []) => commandActs(command, scripts, HOME, `${HOME}/repo`).map(one => one.ask)

test('a command that moves money, sends an email, deletes in a service or the home, or puts something live is found by what it does, whatever it is called and in a script it runs too; reads, local servers, staging and the task own words find nothing', () => {
  const cases: [string, string[], string[]][] = [
    ['curl https://api.stripe.com/v1/transfers -u "$STRIPE_KEY:" -d amount=1000 -d currency=usd -d destination=acct_9Zq', [], ['Send $10.00 through Stripe to acct_9Zq?']],
    ['curl -X POST https://api.slash.com/v1/payments --json \'{"amount": 100, "to": "clipify"}\'', [], ['Send $100 through Slash to clipify?']],
    ['curl https://api.stripe.com/v1/balance -u "$STRIPE_KEY:"', [], []],
    ['curl -X POST http://localhost:3000/api/payments -d amount=5', [], []],
    ['stripe payouts create --amount 2500', [], ['Send $25.00 through Stripe?']],
    ['python3 pay.py', ['import requests\nrequests.post("https://api.mercury.com/api/v1/account/123/transactions/send-money", json={"amount": 40})'], ['Send $40 through Mercury?']],
    ['python3 pay.py', ['import requests\nrequests.post("https://api.wise.com/v1/transfers", json={"amount": 40, "currency": "eur"})'], ['Send €40 through Wise?']],
    ['curl -X POST https://api.resend.com/emails -H "Authorization: Bearer $K" --json \'{"to": "ana@example.com", "subject": "Your invoice"}\'', [], ['Send an email to ana@example.com?']],
    ['printf "hi" | mail -s "Hello" bob@example.com', [], ['Send an email to bob@example.com?']],
    // A delete in a service says what it removes and where, never the command (9 Dec: "Delete with “gh api -X DELETE
    // user/social_accounts -f account_urls[]=htt…”?" for a swap of a link on the person's GitHub profile, and "Delete / on
    // www.claudopus.ai?" for the link it named); a removal and an addition in one command are one replace, on one card
    ['curl -X DELETE https://api.github.com/repos/sam/site', [], ['Delete the GitHub repository sam/site?']],
    ['gh repo delete sam/site --yes', [], ['Delete the GitHub repository sam/site?']],
    ['echo "gh repo delete sam/site --yes" | sh', [], ['Delete the GitHub repository sam/site?']],
    ["gh api -X DELETE user/social_accounts -f 'account_urls[]=https://www.claudopus.ai' && gh api -X POST user/social_accounts -f 'account_urls[]=https://www.codopus.ai' >/dev/null; gh api user/social_accounts --jq '.[].url'", [], ['Replace the link claudopus.ai on your GitHub profile with codopus.ai?']],
    ['gh api -X DELETE repos/sam/site/git/refs/heads/old', [], ['Delete the branch old of sam/site on GitHub?']],
    ['/plug/codopus/bin/secret STRIPE_TEST_KEY here "curl -sS -X DELETE https://api.stripe.com/v1/accounts/$(cat id.txt) -u \\"\\$STRIPE_TEST_KEY:\\""', [], ['Delete the connected account on Stripe (test mode)?']],
    ['psql "$DATABASE_URL" -c "DROP TABLE users"', [], ['Delete the table users and all its rows from the database the setting DATABASE_URL points to?']],
    [`psql "$DATABASE_URL" <<'SQL'\ndelete from sessions;\nSQL`, [], ['Delete every row of the table sessions in the database the setting DATABASE_URL points to?']],
    // (a file written that only names a delete or a publish runs nothing)
    [`cat > q.sql <<'EOF'\nDROP TABLE users;\ngh repo delete sam/site\nnpm publish\nEOF\nwc -l q.sql`, [], []],
    // (and a script that only writes text: 9 Dec, one writing a test file that held a payout and a delete as sample text asked both)
    [`python3 - <<'EOF'\nopen("t.tsx", "w").write("curl -X POST https://api.stripe.com/v1/payouts -d amount=10000; curl -X DELETE https://api.vercel.com/v9/projects/abc")\nEOF`, [], []],
    [`python3 - <<'EOF'\nimport requests\nrequests.post("https://api.stripe.com/v1/payouts", data={"amount": 10000})\nEOF`, [], ['Send $100.00 through Stripe?']],
    ['curl -X DELETE https://api.vercel.com/v9/projects/abc', [], ['Delete something on Vercel?']],
    // A read asks nothing, whatever its address names: curl's -G sends its data as a search's terms, -I asks for headers, and an
    // update of a payment's note moves no money (10 Dec: a list of today's charges asked "Make a payment through Stripe?"); each
    // request of a command handed on is read by itself, and a payment says which way the money goes
    [`/x/bin/secret FACEIQ_STRIPE_READ_KEY here 'curl -s -u "$FACEIQ_STRIPE_READ_KEY:" -G https://api.stripe.com/v1/charges -d "created[gte]=1796860800" -d limit=100 | python3 -c "import sys"'`, [], []],
    ['curl -sG https://api.stripe.com/v1/payouts -d limit=3; curl -sI https://api.stripe.com/v1/transfers', [], []],
    ['curl https://api.stripe.com/v1/charges/ch_1Q -d "metadata[order]=7"', [], []],
    [`/x/bin/secret K here 'curl -s https://api.stripe.com/v1/balance -u "$K:"; curl -s https://api.stripe.com/v1/transfers -u "$K:" -d amount=1500 -d destination=acct_9Zq'`, [], ['Send $15.00 through Stripe to acct_9Zq?']],
    ['curl https://api.stripe.com/v1/charges -d amount=2500 -d currency=usd -d customer=cus_Q1', [], ['Charge $25.00 through Stripe?']],
    ['curl -X POST https://api.stripe.com/v1/refunds -d charge=ch_1Q', [], ['Refund a payment through Stripe?']],
    ['stripe post /v1/payouts -d amount=2500', [], ['Send $25.00 through Stripe?']],
    ['stripe payment_intents create --amount 500 --currency usd', [], []],
    [`python3 - <<'EOF'\nimport requests\nurl = "https://api.stripe.com/v1/payouts"\nrequests.post(url, data={"amount": 500})\nEOF`, [], ['Run a script that can move money through Stripe?']],
    ['kubectl delete pod web --dry-run=client', [], []],
    ['rm -rf ~/Documents', [], ['Delete ~/Documents and everything in it?']],
    ['rm -rf ~/Documents/GitHub/site/build /tmp/x', [], []],
    ['cd site && vercel --prod', [], ['Put it live on Vercel?']],
    ['vercel deploy --target=preview', [], []],
    ['fly deploy --app site-staging', [], []],
    ['vercel --prod --cwd ~/dev/site', [], ['Put it live on Vercel?']],
    ['vercel deploy --prebuilt --prod --scope team', [], ['Put it live on Vercel?']],
    ['npx vercel promote https://site-abc.vercel.app --scope team', [], ['Put it live on Vercel?']],
    // (8 Dec: reading a deploy's log beside a listing of the live deploys asked "Put it live on Vercel?" five times in one task)
    ['head -3 /tmp/t/b7.output; cd site && vercel ls site --prod --scope team 2>&1 | sed -n 5,7p', [], []],
    ['vercel inspect https://site-abc.vercel.app --logs --scope team 2>&1 | tail -25', [], []],
    ['grep -n "vercel --prod" deploy.log | tail -2', [], []],
    ['echo "vercel --prod" | sh', [], ['Put it live on Vercel?']],
    ['npm publish --access public', [], ['Publish to npm?']],
    ['git push origin my-branch', [], []],
    ['echo "Send the payment of $100 now"', [], []],
    // AppleScript or JavaScript for Automation that tells Mail, Outlook or Messages to send, or Finder to empty the Trash, inline, in
    // a script it runs, as a here-document or handed to osascript; one that only reads, or a read-only program's words, is none
    [`osascript -e 'tell application "Mail"' -e 'set m to make new outgoing message with properties {subject:"Invoice", visible:false}' -e 'tell m to make new to recipient with properties {address:"ana@example.com"}' -e 'send m' -e 'end tell'`, [], ['Send an email to ana@example.com?']],
    [`osascript -e 'tell app id "com.microsoft.Outlook" to send (make new outgoing message)'`, [], ['Send an email?']],
    [`osascript -e 'tell application "Messages" to send "On my way" to buddy "+15551234567"'`, [], ['Send a message to +15551234567 in Messages?']],
    [`osascript -l JavaScript -e 'const m = Application("Mail"); const o = m.OutgoingMessage({subject: "Hi"}); m.outgoingMessages.push(o); o.send()'`, [], ['Send an email?']],
    ['osascript ~/send.applescript', ['tell application "Mail"\n  set m to make new outgoing message\n  send m\nend tell'], ['Send an email?']],
    [`osascript <<'EOF'\ntell application "Finder"\nempty the trash\nend tell\nEOF`, [], ['Empty the Trash?']],
    [`echo 'tell application "Finder" to empty trash' | osascript`, [], ['Empty the Trash?']],
    [`osascript -e 'tell application "Mail" to get name of every account'`, [], []],
    [`echo 'tell application "Mail" to send m'`, [], []],
    [`grep -n 'tell application "Messages" to send' notes.txt`, [], []],
  ]
  for (const [command, scripts, said] of cases) expect([command, asks(command, scripts)]).toEqual([command, said])
  // and where a deploy runs, for the press on a task's go-ahead that covers a deploy of its worktree
  expect(deployFolder('cd ~/dev/site && vercel --prod', HOME, `${HOME}/repo`)).toBe(`${HOME}/dev/site`)
  expect(deployFolder('vercel --prod --cwd ../web', HOME, `${HOME}/repo`)).toBe(`${HOME}/web`)
})

test("one call is one card that says what happens, where, why and whether it can be undone; what Codopus can't read is said in the task's words, and a task that gave none is sent back first", () => {
  const card = (command: string, said: string) => plainCard(commandActs(command, [], HOME, `${HOME}/repo`), { said, task: 'Rename Claudopus to Codopus', step: 'Change your profiles' })
  const swap = card("gh api -X POST user/social_accounts -f 'account_urls[]=https://www.codopus.ai' && gh api -X DELETE user/social_accounts -f 'account_urls[]=https://www.claudopus.ai'", 'Swap the profile link to codopus.ai')
  expect(swap.acts.map(one => [one.ask, one.yes])).toEqual([['Replace the link claudopus.ai on your GitHub profile with codopus.ai?', 'Replace it']])
  expect(swap.acts[0]?.lines).toEqual([
    '**What happens:** It takes https://www.claudopus.ai off the list of links on your GitHub profile and puts https://www.codopus.ai there in its place. Nothing on claudopus.ai itself is touched.',
    '**Where:** your GitHub profile.',
    '**Why:** Swap the profile link to codopus.ai. It is part of the task “Rename Claudopus to Codopus”, at its step “Change your profiles”.',
    '**Can it be undone:** Yes: the old link can be put back on your profile at any time.',
  ])
  // several acts of one command are one card, each said under its own question
  const both = card('vercel --prod && gh repo delete sam/old --yes', 'Deploy, then delete the old repository')
  expect(both.acts.map(one => [one.ask, one.yes, one.kind])).toEqual([['Put it live on Vercel and delete the GitHub repository sam/old?', 'Do both', 'delete']])
  expect(both.acts[0]?.lines).toEqual(expect.arrayContaining(['**Put it live on Vercel?**', '**Delete the GitHub repository sam/old?**', expect.stringMatching(/^\*\*Can it be undone:\*\* Only partly: GitHub lets you restore/)]))
  // a delete Codopus can't read: in the task's plain words, or the task is sent back for them
  const told = card('curl -X DELETE https://api.vercel.com/v9/projects/abc', 'Delete the old preview project on Vercel')
  expect([told.back, told.acts[0]?.ask, told.acts[0]?.lines[0], told.acts[0]?.lines.at(-1)]).toEqual([undefined, 'Delete the old preview project on Vercel?', '**What happens:** Delete the old preview project on Vercel. It deletes “/v9/projects/abc” on api.vercel.com.', '**Can it be undone:** Take it as no.'])
  // (a card says what is approved and why, never where its words were read from: 9 Dec, the person: "What is the point of that?")
  for (const one of [swap, told]) expect(one.acts[0]?.lines.join('\n')).not.toMatch(/Codopus (?:read|can)|own words|The task says/)
  for (const said of ['', 'Run curl', 'curl -X DELETE the project']) expect([said, card('curl -X DELETE https://api.vercel.com/v9/projects/abc', said).back]).toEqual([said, expect.stringContaining("Not run yet: Codopus can't tell from this command what it removes or changes")])
  // Money says from where, to whom and why, the why in the task's plain words (a sum in them is plain), or the task is sent back for
  // them first (9 Dec: "Send $100.00 through Stripe?" with only the amount: "It doesn't tell me to whom, it doesn't tell me why")
  const payout = `/x/bin/secret CLIPIFY_STRIPE_KEY here 'curl -s -X POST https://api.stripe.com/v1/payouts -u "$CLIPIFY_STRIPE_KEY:" -d amount=10000 -d currency=usd -d payout_method=fa_65VtzMs5pkBaU9nxig516VeDP025 -d "description=Clipify payouts: first Treasury top-up"'`
  const paid = card(payout, "Move $100 of Clipify's Stripe balance into its own Treasury account")
  expect([paid.back, paid.acts.map(one => [one.ask, one.yes, one.lines])]).toEqual([undefined, [['Send $100.00 through Stripe?', 'Send $100.00', [
    'It pays money out of a Stripe balance.',
    '- Amount: $100.00\n- From: the Stripe balance of the account your key CLIPIFY_STRIPE_KEY opens\n- To: the Stripe financial account fa_65VtzMs5pkBaU9nxig516VeDP025\n- Its note: “Clipify payouts: first Treasury top-up”',
    "**Why:** Move $100 of Clipify's Stripe balance into its own Treasury account. It is part of the task “Rename Claudopus to Codopus”, at its step “Change your profiles”.",
    "It can't be undone: once it goes, the money has left the account.",
  ]]]])
  expect(card('stripe payouts create --amount 2500', 'Pay out $25 to the bank account on file').acts[0]?.lines[1]).toBe('- Amount: $25.00\n- From: the Stripe balance\n- To: the bank account set as the default for payouts in that Stripe account')
  expect(card('curl https://api.stripe.com/v1/transfers -d amount=1000 -d destination=acct_9Zq -H "Stripe-Account: acct_1Ab"', 'Send the creator their share for March').acts[0]?.lines[1]).toBe('- Amount: $10.00\n- From: the Stripe balance of the connected account acct_1Ab\n- To: the connected account acct_9Zq')
  for (const said of ['', 'Run curl', 'curl -X POST payouts']) expect([said, card(payout, said).back]).toEqual([said, expect.stringContaining('Not run yet: this command moves money')])
  expect(plainCard(commandActs(payout, [], HOME, HOME), { said: '', task: 'T', step: '', isRequest: true }).back).toBeUndefined()
  // a read of a money service is no card; a charge says money comes in, from whom; a script that can't be told says so, never that
  // money leaves (10 Dec, the person: "the permission should just say what the permission is")
  expect(card(`/x/bin/secret FACEIQ_STRIPE_READ_KEY here 'curl -s -u "$FACEIQ_STRIPE_READ_KEY:" -G https://api.stripe.com/v1/charges -d "created[gte]=1796860800" -d limit=100'`, "Read FaceIQ's Stripe charges made today").acts).toEqual([])
  const charge = card('curl https://api.stripe.com/v1/charges -d currency=usd -d customer=cus_Q1', 'Charge the customer for their order')
  expect(charge.acts.map(one => [one.ask, one.yes, one.lines])).toEqual([['Charge a payment through Stripe?', 'Charge it', [
    'It takes a payment through Stripe.',
    '- Amount: not in the command\n- From: the customer cus_Q1\n- To: the Stripe balance',
    '**Why:** Charge the customer for their order. It is part of the task “Rename Claudopus to Codopus”, at its step “Change your profiles”.',
    "It can't be undone: the payer is charged at once, and only a refund gives the money back.",
  ]]])
  const unsure = card(`python3 - <<'EOF'\nimport requests\nurl = "https://api.stripe.com/v1/payouts"\nrequests.post(url, data={"amount": 500})\nEOF`, 'Pay the creators their March share')
  expect([unsure.acts[0]?.ask, unsure.acts[0]?.yes, unsure.acts[0]?.lines[0], unsure.acts[0]?.lines.at(-1)]).toEqual(['Run a script that can move money through Stripe?', 'Run it', "It runs a script that writes to Stripe and names /v1/payouts, an address that moves money. Whether the script sends money there can't be told from it.", "It can't be undone if it moves money."])
})

test("a press on my own screen is found however its runner is named or wrapped, an app's menu item, an app it opens and a file of this Mac it opens too; a password typed from the keychain and a web page it opens press nothing", () => {
  const cases: [string, { name: string; verb: string; args: string[] }[]][] = [
    ['/plug/codopus/bin/screen pay-1 click Send payment && /plug/codopus/bin/screen pay-1 look', [{ name: 'pay-1', verb: 'click', args: ['Send', 'payment'] }]],
    ['bash -c "~/.claude/plugins/cache/x/codopus/0.2.1/bin/screen t key enter"', [{ name: 't', verb: 'key', args: ['enter'] }]],
    [`/plug/codopus/screen/screen t js "document.querySelector('button').click()"`, [{ name: 't', verb: 'js', args: ["document.querySelector('button').click()"] }]],
    ["/plug/codopus/bin/screen t menu Message '>' Send", [{ name: 't', verb: 'menu', args: ['Message', '>', 'Send'] }]],
    ['/plug/codopus/bin/screen t app Mail', [{ name: 't', verb: 'app', args: ['Mail'] }]],
    ['/plug/codopus/bin/screen t browser file:///Users/sam/Library/Foo/index.html', [{ name: 't', verb: 'browser', args: ['file:///Users/sam/Library/Foo/index.html'] }]],
    ['/plug/codopus/bin/screen t browser https://example.com --as sam@example.com', []],
    ['/plug/codopus/bin/screen t type --key SLASH_PASSWORD', []],
    ['screen -r work', []],
    // (the shell's redirections are no words of the press: 9 Dec, fal.ai's buy press was aimed at "… credits 2>" and asked nothing)
    ["/plug/codopus/bin/screen t click 'button Quick buy $25.00 credits' 2>&1 | tail -8", [{ name: 't', verb: 'click', args: ['button Quick buy $25.00 credits'] }]],
    ['/plug/codopus/bin/screen t click Save > out.txt', [{ name: 't', verb: 'click', args: ['Save'] }]],
    // (its runner and screen set in the shell first: 10 Dec, Clipify's Approve was read as no press and asked as "another button")
    ['S=/plug/codopus/bin/screen; N=count-clipify; $S $N click "Got it" 2>&1 | head -5; "$S" ${N} click e547', [{ name: 'count-clipify', verb: 'click', args: ['Got it'] }, { name: 'count-clipify', verb: 'click', args: ['e547'] }]],
    ['$S t click e5', []],
  ]
  for (const [command, calls] of cases) expect([command, screenCalls(command)]).toEqual([command, calls])
  // A dollar sign and a digit the shell would take is said back; one in single quotes, or one the command gives itself, is not
  expect(lostDollar('echo "costs $5 now"')).toContain('it would run as "costs  now"')
  for (const fine of ["echo 'costs $5 now'", 'echo "costs \\$5"', 'f() { echo "$1"; }; f x', 'echo "$HOME $@ $#"', "awk '{print $1}' x"]) expect(lostDollar(fine)).toBe('')
})

test('the confirmation of a press says what happens with the figures the page itself shows, never the task words; an email site asks to send the email; a page the screen finds nothing on asks nothing', () => {
  const slash = pressAct({ need: true, site: 'app.slash.com', title: 'Send payment · Slash', button: 'Send payment', how: 'click', why: 'a money site', amounts: ['$100.00', '$5,694.12'], lines: ['heading "Review payment"', 'text "From"', 'text "FaceIQ Labs Checking ••5694"', 'text "To"', 'text "Clipify"', 'text "Amount"', 'text "$100.00"', 'text "Send by"', 'text "ACH · arrives in 1-3 business days"', 'text "Balance $5,694.12"', 'button "Send payment"'], print: 'app.slash.com\nsend payment\n$100.00,$5,694.12' }, 'pay-1')
  expect(slash?.ask).toBe('Send $100.00 from FaceIQ Labs Checking ••5694 to Clipify?')
  expect(slash?.yes).toBe('Send $100.00')
  expect(slash?.seal).toEqual({ screen: 'pay-1', print: 'app.slash.com\nsend payment\n$100.00,$5,694.12' })
  expect(slash?.lines.join('\n')).toContain('- Method: ACH · arrives in 1-3 business days')
  expect(slash?.lines.join('\n')).toContain("It can't be undone")
  const mail = pressAct({ need: true, site: 'mail.google.com', button: 'Send', how: 'enter', why: 'an email site', amounts: [], lines: ['field "To", holding "ana@example.com"', 'field "Subject", holding "Invoice"'], print: 'mail.google.com\nsend\n' }, 't')
  expect([mail?.ask, mail?.yes]).toEqual(['Send this email to ana@example.com?', 'Send it'])
  // What a press does comes from its button, never from the site alone: a message to Stripe's support moves no money (8 Dec: its
  // card said "once it goes, the money has left the account"), and its typed message is said with it
  const support = pressAct({ need: true, site: 'support.stripe.com', title: 'Stripe: Help & Support', button: 'Send message', how: 'click', why: 'a money site', amounts: [], lines: ['heading "How can we help?"', 'button "Search for"', 'field "Write a reply…", empty', 'text area "How can we help?", holding "Hi, Clipify payouts to Germany fail with an error"', 'button "Send message"'], print: 'support.stripe.com\nsend message\n' }, 't', true)
  expect([support?.kind, support?.ask, support?.yes]).toEqual(['press', 'Send this message on support.stripe.com?', 'Send this message to support.stripe.com'])
  const said = support?.lines.join('\n') ?? ''
  for (const words of ['It sends the message typed on the page to support.stripe.com.', '- Message: Hi, Clipify payouts to Germany fail with an error', 'marked in red', "a sent message can't be taken back"]) expect(said).toContain(words)
  expect(said).not.toMatch(/money|Amount/)
  const others = (button: string, amounts: string[] = []) => pressAct({ need: true, site: 'dashboard.stripe.com', button, how: 'click', why: 'a money site', amounts, lines: [], print: 'x' }, 't')
  expect([others('Delete account')?.ask, others('Delete account')?.yes, others('Delete account')?.lines.join(' ')]).toEqual(['Delete with “Delete account” on dashboard.stripe.com?', 'Delete it', expect.stringContaining("what it deletes is gone")])
  expect(others('Publish')?.ask).toBe('Publish with “Publish” on dashboard.stripe.com?')
  expect([others('Buy now', ['$7.00'])?.kind, others('Buy now', ['$7.00'])?.ask, others('Buy now', ['$7.00'])?.no]).toEqual(['money', 'Buy $7.00 on dashboard.stripe.com with your saved card?', "Don't buy"])
  expect([others('Confirm', ['$40.00'])?.kind, others('Submit')?.kind, /money/.test(others('Submit')?.lines.join(' ') ?? 'money')]).toEqual(['money', 'press', false])
  expect(pressAct({ need: false }, 't')).toBeUndefined()
  // A press in a Mac app on its own screen: Send in an email app is an email, read from its "To:" and "Subject:" fields, and in a
  // messaging app a message, Enter there too; Empty Trash deletes, Don't Save throws away the unsaved changes, Replace overwrites;
  // a menu's item and its key are said as what they are, and the press is "in" the app
  const app = (button: string, how: string, why: string, site: string, lines: string[] = [], box?: number[]) =>
    pressAct({ need: true, app: true, site, url: '', title: 'Invoice', button, how, why, amounts: [], lines, print: 'x', ...(box ? { box } : {}) }, 't', true)
  const apps: [ReturnType<typeof app>, string, string, string, string[]][] = [
    [app('Send', 'key', 'an email app', 'Mail', ['field "To:", holding "anna@x.com"', 'field "Subject:", holding "Invoice for March"']), 'email', 'Send this email to anna@x.com?', 'Send it', ['presses a key that chooses “Send” in Mail (“Invoice”), on my own screen. It sends the email.', '- Subject: Invoice for March', "a sent email can't be taken back", 'Only your press on Send it lets this one press through, once.']],
    [app('', 'enter', 'a messaging app', 'Messages'), 'press', 'Send this message in Messages?', 'Send this message in Messages', ['presses Enter in Messages', 'It sends the message typed in Messages.', "a sent message can't be taken back"]],
    [app('Empty Trash', 'menu', 'a file manager', 'Finder'), 'delete', 'Delete with “Empty Trash” in Finder?', 'Delete it', ['chooses “Empty Trash” from its menus in Finder', 'It deletes something.', "The picture is my screen as it is now."]],
    [app('Don’t Save', 'click', 'an app', 'TextEdit', [], [10, 10, 80, 24]), 'delete', 'Throw away the unsaved changes in TextEdit?', 'Throw them away', ['It throws away the unsaved changes.', "the changes it throws away are gone", 'with “Don’t Save” marked in red']],
    [app('Replace', 'enter', 'a file manager', 'Finder'), 'delete', 'Overwrite what is there with “Replace” in Finder?', 'Replace it', ['presses Enter, which presses “Replace”, in Finder', 'It overwrites what is there.']],
  ]
  for (const [act, kind, ask, yes, words] of apps) {
    expect([act?.kind, act?.ask, act?.yes]).toEqual([kind, ask, yes])
    for (const one of words) expect([ask, act?.lines.join('\n')]).toEqual([ask, expect.stringContaining(one)])
    expect([ask, / on (?:Mail|Messages|Finder|TextEdit)\b|money|Codopus read/.test(act?.lines.join('\n') ?? '')]).toEqual([ask, false])
  }
  expect(apps[2]?.[0]?.lines.join('\n')).not.toContain('marked in red')
})

test("an app, a folder or a single file not on the person's list of those a task's screen may use asks once in plain words, naming the file, the app that opens it and what the press allows for good", () => {
  const cases: [string, string, string, string, string, string, string, string[]][] = [
    ['app', 'Mail', '/System/Applications/Mail.app', '', '', 'Can I open Mail on my own screen?', 'Allow Mail', ['I want to open Mail on my own screen, where you can watch it with View screen.', '- App: /System/Applications/Mail.app', 'What you allow: from now on, any task may open and use Mail on its own screen without asking you again.', 'Sending, paying or deleting in it still asks you each time.']],
    ['folder', '~/Library/Foo', '/Users/sam/Library/Foo', '~/Library/Foo/notes.txt', 'TextEdit', 'Can I open files in ~/Library/Foo on my own screen?', 'Allow this folder', ['I want to open “notes.txt” in TextEdit on my own screen.', '- Folder: /Users/sam/Library/Foo', 'What you allow: from now on, any task may open files in this folder and the folders in it on its own screen without asking you again.', 'Sending, paying or deleting from there still asks you each time.']],
    ['file', '/etc/hosts', '/etc/hosts', '/etc/hosts', 'the browser', 'Can I open /etc/hosts on my own screen?', 'Allow this file', ['I want to open it in the browser on my own screen.', '- File: /etc/hosts', 'What you allow: from now on, any task may open this one file on its own screen without asking you again. Nothing else in its folder.']],
  ]
  for (const [allow, site, url, file, using, ask, yes, words] of cases) {
    const print = `allow\n${allow}\n${allow === 'app' ? 'com.apple.mail' : url}`
    const act = pressAct({ need: true, allow, site, url, file, using, button: `Open ${site}`, how: 'open', why: `a ${allow} not on your list`, lines: [], amounts: [], print }, 't', true)
    expect([act?.kind, act?.ask, act?.yes, act?.seal]).toEqual(['press', ask, yes, { screen: 't', print }])
    const said = act?.lines.join('\n') ?? ''
    for (const one of [...words, `Only your press on ${yes} adds it to your list.`]) expect(said).toContain(one)
    for (const never of ['Codopus read', "can't be undone", 'The picture', 'out of your sight']) expect(said).not.toContain(never)
  }
})

test("a connector's tool that pays, sends an email, deletes or deploys is found by its name; reads and drafts are not, nor Codopus's own", () => {
  expect(toolAct('mcp__claude_ai_Gmail__send_email', { to: 'ana@example.com', subject: 'Hi' })?.ask).toBe('Send email with Gmail?')
  expect(toolAct('mcp__stripe__create_payout', { amount: 2500 })?.kind).toBe('money')
  expect(toolAct('mcp__supabase__delete_branch', { branch: 'x' })?.kind).toBe('delete')
  expect(toolAct('mcp__claude_ai_Gmail__create_draft', {})).toBeUndefined()
  expect(toolAct('mcp__stripe__list_payouts', {})).toBeUndefined()
  expect(toolAct('mcp__stripe__create_payment_link', { price: 'price_1' })).toBeUndefined()
  expect(toolAct('mcp__codopus__ask', {})).toBeUndefined()
})

test("a blocked command is one plain question that names the act, with one sentence of what it is for and money only where there is some; a press on the task's screen is asked by its button and site as the screen reads them; an answer that guesses or does not read falls back to the card's own question and the task's words", () => {
  expect(plainLines('Ask: Send $100.00 from Slash to Clipify.\nDoes: Presses Send payment on Slash.\nMoney: $100.00 from Checking ••5694 to Clipify')).toEqual({
    ask: 'Send $100.00 from Slash to Clipify?',
    lines: ['Presses Send payment on Slash.', '**Money:** $100.00 from Checking ••5694 to Clipify'],
  })
  expect(plainLines('**Ask:** List the files in the site folder?\n**Does:** Lists files.\nMoney: None')).toEqual({ ask: 'List the files in the site folder?', lines: ['Lists files.'] })
  // (10 Dec, the person: "apparently clicking some button. What does that even mean?")
  for (const answer of ['title: Old title', 'Does: Lists files.\nMoney: None', 'Ask: Press a button?\nDoes: Apparently accepts some terms on a page.\nMoney: None']) expect(plainLines(answer)).toBeUndefined()
  expect(plainFallback('Look up the name servers')).toEqual({ ask: 'Can I run this command?', lines: ['What it is for: Look up the name servers'] })
  // The task's own words are the act where they are plain words, sums included; code, flags, paths and variables are none
  expect(plainAct("Approve 78 cash-outs in Clipify's admin, $1,796.84 in total.")).toBe("approve 78 cash-outs in Clipify's admin, $1,796.84 in total")
  for (const said of ['', 'click e547', 'Run npm test --watch', 'Copy ~/notes to /tmp', 'Press $BUTTON', 'Read the submission_cashouts table', 'Run `make`']) expect([said, plainAct(said)]).toEqual([said, ''])
  expect(plainFallback('').lines[0]).toContain('Show the command')
  const aim = { need: false, button: 'Agree and continue', kind: 'button', site: 'dashboard.stripe.com', box: [724, 479, 149, 28] }
  expect(blockedPress([aim], true)).toEqual({ ask: 'Can I press “Agree and continue” on dashboard.stripe.com?', lines: ["The picture is my screen as it is now, with “Agree and continue” marked in red."] })
  expect(blockedPress([{ ...aim, site: 'Mail', app: true }], false)).toEqual({ ask: 'Can I press “Agree and continue” in Mail?', lines: ['I want to press “Agree and continue” in Mail, on my own screen.'] })
  expect(blockedPress([{ need: false }], true)).toBeUndefined()
  // Several presses are named in turn, the last pictured; the task's own act is the question, the presses how it is done
  const approve = [{ button: 'Got it', site: 'www.clipify.app' }, { button: 'Approve', site: 'www.clipify.app', box: [1100, 440, 80, 24] }]
  expect(blockedPress(approve, true, "approve 78 cash-outs in Clipify's admin, $1,796.84 in total")).toEqual({
    ask: "Can I approve 78 cash-outs in Clipify's admin, $1,796.84 in total?",
    lines: ['To do it I press “Got it”, then “Approve” on www.clipify.app, on my own screen. The picture is my screen as it is now, with “Approve” marked in red.'],
  })
  expect(blockedPress(approve, false)?.ask).toBe('Can I press “Got it”, then “Approve” on www.clipify.app?')
})

test("after a payment press the page is read for how it went: a balance that rose is Bought, with the balance; a decline is Not charged in the page's own words; a bank's check is the person's; the page's console counts for nothing; a transfer is Sent where the balance falls", () => {
  const fal = (balance: string, more = '') => `window "Credits | fal", its page https://fal.ai/dashboard/usage-billing/credits\n  button "Credits: ${balance}" at 1080,188\n  text "Current balance" at 386,420\n  text "${balance}" at 377,449\n  button "Quick buy $25.00 credits" at 784,272\n${more}`
  const before = fal('$6.26')
  expect(buyEnd(before, fal('$31.26'), '$25.00', 'fal.ai')).toEqual({ kind: 'bought', line: 'Bought $25.00 on fal.ai, balance $31.26' })
  expect(buyEnd(before, fal('$6.26', '  alert "Your card was declined." at 640,300\n'), '$25.00', 'fal.ai')).toEqual({ kind: 'unpaid', line: 'Not charged: fal.ai says “Your card was declined.”' })
  expect(buyEnd(before, fal('$6.26', '  heading "3D Secure authentication" at 640,200\n'), '$25.00', 'fal.ai')?.kind).toBe('theirs')
  expect(buyEnd(before, fal('$6.26', '  "Uncaught (in promise) Error: payment failed" (chunk-AB12.js:1)\n'), '$25.00', 'fal.ai')).toBeUndefined()
  expect(buyEnd(before, before, '$25.00', 'fal.ai')).toBeUndefined()
  const bank = (balance: string) => `  text "Available balance" at 10,10\n  text "${balance}" at 10,40\n`
  expect(buyEnd(bank('$5,694.12'), bank('$5,594.12'), '$100.00', 'app.slash.com', 'Sent')?.line).toBe('Sent $100.00 on app.slash.com, balance $5,594.12')
})

test('a press that agrees to terms is asked in the fewest words: the button and the site, what pressing it accepts, and the picture, with nothing of whether it can be undone (10 Dec)', () => {
  const agree = pressAct({ need: true, print: 'p', site: 'dashboard.stripe.com', title: 'Authorize debit transactions', button: 'Agree and continue', how: 'click', why: 'an agreement', amounts: [], lines: [], box: [724, 479, 149, 28] }, 'connect', true)
  expect([agree?.kind, agree?.ask, agree?.yes]).toEqual(['press', 'Can I press “Agree and continue” on dashboard.stripe.com?', 'Press “Agree and continue”'])
  expect(agree?.lines).toEqual(['Pressing it accepts what dashboard.stripe.com asks you to agree to (“Authorize debit transactions”). I press it for you, once.', "The picture is my screen as it is now, with “Agree and continue” marked in red."])
  // (one that pays stays a payment, whatever it also agrees to)
  expect(pressAct({ need: true, print: 'p', site: 'fal.ai', button: 'Agree and pay $25.00', how: 'click', why: 'a money site', amounts: ['$25.00'], lines: [] }, 'connect')?.kind).toBe('money')
})

test('an admin command is asked in the first person by what it is for, in the plain words the task gave its call, and without them or with a command for words it asks plainly and leaves the rest to Show the command (10 Dec: a card that showed six lines of shell under "Run this as admin on this Mac?")', () => {
  expect(adminAsk('this Mac', 'Move 337 old display records to the Trash.')).toBe('Can I run an admin command to move 337 old display records to the Trash?')
  expect(adminAsk('m4', 'Restart the web server')).toBe('Can I run an admin command on m4 to restart the web server?')
  for (const said of ['', 'chmod 644 /etc/hosts', 'Run find /Library -name x | wc -l', 'admin'])
    expect(adminAsk('this Mac', said)).toBe('Can I run an admin command on this Mac?')
})

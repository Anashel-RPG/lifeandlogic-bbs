# Your own board, step by step

This guide takes you from an empty Cloudflare account to a board with your name on it. It is written for somebody who has never used Cloudflare and rarely opens a terminal. Each step says what it is for, what to type, and what you should see. You can stop after any step and come back another day.

![Ten steps in three groups: get ready, set up the office, open the doors](pictures/set-up.png)

**On this page:** [What it costs](#what-it-costs) · [What to have ready](#what-to-have-ready) · [The words](#eight-words-before-you-start) · [1. Try it at home](#1-try-it-at-home) · [2. Two accounts](#2-open-two-accounts) · [3. A domain](#3-bring-a-domain) · [4. Your place file](#4-fill-in-your-place-file) · [5. The safe](#5-put-the-mail-key-in-the-safe) · [6. The storerooms](#6-make-the-storerooms) · [7. The secrets](#7-set-the-secrets) · [8. Practise online](#8-practise-online) · [9. Go live](#9-go-live) · [10. Open the doors](#10-open-the-doors) · [If something goes wrong](#if-something-goes-wrong) · [Watch the spending](#watch-the-spending)

## What it costs

Read this part first, because it is the only one that involves your money. These are the prices of Cloudflare in US dollars, checked on 28 December 2026.

| What | Price | What a small board uses |
|---|---|---|
| Workers Paid plan | $5 a month for the whole account | The plan includes 10 million requests a month |
| Cabinets (Durable Objects) | Included up to 1 million requests, 25 billion rows read, 50 million rows written and 5 GB a month | Usually inside the allowance |
| Storeroom (R2) | The first 10 GB are free. After that, $0.015 per GB each month, and $0.0185 for a subscription that starts in 2027 | Free until your members have sent many files |
| Domain | Varies with the name, paid by the year | One domain |
| Letters (Resend) | See [their price page](https://resend.com/pricing) | One letter for each sign-in |

You need the paid plan, because the counting part of the board uses a feature that the free plan does not offer. A group of friends should expect the $5 and the domain. We have not measured every kind of board, so look at your own bill during the first month. For the other end of the scale, [Capacity](capacity.md) estimates about $487 a month for 100,000 members.

The current prices are on the pages of Cloudflare: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [R2](https://developers.cloudflare.com/r2/pricing/).

## What to have ready

Gather these before step 2, and the rest goes without a search in the middle.

- [ ] A computer where you may install programs, with Node.js 24 and git
- [ ] An email address that you read, to become the first operator
- [ ] A payment card, for the Workers plan and for R2
- [ ] A name for your board, and the domain where it will live
- [ ] The password of the company where you bought the domain, if you already have one
- [ ] A password manager, for the secrets of step 7

[The cheat sheet](cheat-sheet.md) has all the commands on one page, for the day when you come back.

## Eight words before you start

Cloudflare has its own vocabulary. Think of your board as an office, and each word becomes an ordinary object.

![Eight Cloudflare words, each with its place in an office](pictures/cloudflare-words.png)

[The glossary](glossary.md) has the others.

## 1. Try it at home

*Free. No account.*

Follow [Run it on your own computer](../README.md#run-it-on-your-own-computer). You will install Node.js and git, copy the board, and visit it with an invented member. This proves that your computer is ready, and it shows you what you are about to put online.

**You should see** the Desktop of Alex Grant. When you have looked around, press Ctrl+C in the terminal to stop.

**A word about the terminal.** You type a line, press Enter, and wait for the prompt to come back before you type the next one. All the commands below are typed inside the `board` folder. If you closed the terminal, open it again and type `cd board` first, or `cd` followed by the path of the folder.

## 2. Open two accounts

**Cloudflare** runs the board. Create an account at [dash.cloudflare.com](https://dash.cloudflare.com). Then make two choices in its dashboard:

1. Open **Workers & Pages**, find the plans, and choose **Workers Paid**.
2. Open **R2 Object Storage** and enable it. Cloudflare asks for a payment card even though the first 10 GB are free.

**Resend** delivers the sign-in letters. Create an account at [resend.com](https://resend.com). Leave the page open, because you will come back to it twice.

Turn on two-step sign-in for both accounts. Whoever can enter them can control your board.

## 3. Bring a domain

A domain is the address that people type, such as `example.com`. The board will live at a name in front of it, such as `bbs.example.com`.

**If you do not have one,** buy it in the dashboard of Cloudflare, under domain registration. It is then connected already, and you can go to the part about Resend.

**If you have one at another company,** connect it:

1. In the dashboard, choose **Onboard a domain** and type your domain, without `www`.
2. Choose the **Free** plan. It is enough, and it is separate from the Workers plan of step 2.
3. Cloudflare shows the records that it found. Compare them with those of your present company. If you already use this domain for email or for a site, check that nothing is missing, because these records will be the ones that count.
4. Cloudflare gives you two *nameservers*, which look like `ada.ns.cloudflare.com`. Go to the company where you bought the domain. If a setting named DNSSEC is on, turn it off. Then replace the nameservers with the two from Cloudflare.
5. Wait for the domain to show **Active**. It often takes a few minutes and can take a day.

**Then introduce your domain to Resend.** In Resend, add your domain. It shows a few DNS records, which prove that you own the domain and help your letters reach the inbox. In Cloudflare, open your domain, then **DNS**, and add each record exactly as Resend shows it. Go back to Resend and ask it to verify.

**You should see** « Active » in Cloudflare and « Verified » in Resend. Do not go on before you have both. A letter from an unverified domain does not leave.

## 4. Fill in your place file

The board needs to know where it will live. That information goes in one small file, which stays on your computer and outside the `board` folder. When you update the board later, your file is not touched.

1. Make a folder beside `board`, for example `my-board`.
2. Copy `tools/release/place.example.json` into it, and name the copy `place.json`.
3. Open it in a plain text editor and change these lines.

| Line | What to write |
|---|---|
| `account` | The number of your Cloudflare account. In the dashboard, press Ctrl+K (Cmd+K on a Mac) and search for **Copy account ID** |
| `host` | The address of your board, such as `bbs.example.com` |
| `practice` | The address of your rehearsal, such as `bbs-next.example.com`. It must be different from `host` |
| `mail` | The name and address that sign the letters, such as `My Board <bbs@example.com>`. The domain is the one that Resend verified |
| `vars` | The name of the board, who runs it, and a page where people can write to you. Leave `OPENING` at `closed` for now |
| `portal` | Replace this whole line with `"telemetry": { "live": true },` to have the graphs on your live board. Keep the portal line as well only if you already run a portal |
| `vault` | You will fill it in at step 5 |

Every text stays between its straight quotation marks, and every line except the last one ends with a comma. The file has no keys in it. Keep it that way.

Now tell the terminal where the file is. Replace `<your folder>` with the full path of the folder `my-board`.

On a Mac or on Linux:

```sh
export BBS_PLACE="<your folder>/place.json"
```

On Windows, in PowerShell:

```powershell
$env:BBS_PLACE = "<your folder>\place.json"
```

The terminal forgets this when you close it. Type it again each time you come back.

## 5. Put the mail key in the safe

Your board needs a key to ask Resend to deliver a letter. The key goes straight into the safe of Cloudflare, the **Secrets Store**. Once it is there, nobody can read it back, you included.

First, let the tool of Cloudflare enter your account. A page opens in your browser and asks for your permission.

```
npx wrangler login
```

Check that it worked:

```
npx wrangler whoami
```

**You should see** the name of your account and the number that you wrote at `account` in `place.json`. If the number differs, you signed in to another account.

Next, make the safe. An account has only one. If yours already has one, skip this line and use its number, which you can find with `npx wrangler secrets-store store list --remote`.

```
npx wrangler secrets-store store create "my-board" --remote
```

**You should see** a long number, the ID of the store. Write it in `place.json`, at `vault.store`.

Now choose a name for the key, without spaces, such as `resend__my-board`. Write that name at `vault.mail`. Then go to Resend, create an API key that may only send, and copy it. Resend shows it once.

In the next command, put the ID of the store in place of `<number of the store>`, and your own name for the key in place of `resend__my-board` if you chose another one.

```
npx wrangler secrets-store secret create "<number of the store>" --name "resend__my-board" --scopes workers --remote
```

The command asks for the value. Paste the key there and press Enter. Do not put the key in the command itself, because the terminal remembers what you type.

## 6. Make the storerooms

Your board needs four buckets: two for the live board and two for the rehearsal.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

Then tell Cloudflare to clear away the old copies. The live copies leave after 30 days and those of the rehearsal after one day.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**You should see** the four names under **R2 Object Storage**. Open the two buckets whose names contain `copies` and check that each has its rule. The two `files` buckets must have no such rule, because the photos of your members live there.

## 7. Set the secrets

A secret is a setting that only one Worker may read. The board uses a few to seal addresses and to sign the sessions. Each one is a long line of random characters. This command writes one for you:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Run it again for each secret that asks for a random line. Never use the same one twice, and save each one in a password manager as you go.

> [!IMPORTANT]
> `NAMES_SECRET_1` seals the email addresses of your members. If you lose it, the board can no longer open them, and nobody can repair that. Save it before you do anything else.

For the live board:

| Command | What to paste |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | a random line |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | another random line |
| `npx wrangler secret put OPERATORS --name ll-bbs` | your email address. For several operators, put a comma between the addresses |
| `npx wrangler secret put INVITED --name ll-bbs` | the addresses that may enter before the opening, with commas. You can skip this one |

For the rehearsal, with different random lines:

| Command | What to paste |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | a random line |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | another random line |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | your email address |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | another random line |

The first time, Wrangler says « There doesn’t seem to be a Worker called… » and offers to create it. Answer yes. It makes an empty one, and the release fills it.

**You should see** the names, and never the values, when you ask for the list:

```
npx wrangler secret list --name ll-bbs
```

## 8. Practise online

Every version goes to a rehearsal first. It has its own address and its own cabinets, and a stand-in plays the mail service, so no real letter leaves.

![A version goes from your computer to the practice place, then to the live board, and can come back](pictures/release.png)

Start with a run that sends nothing. It builds the board and runs all the tests, so give it several minutes.

```
node publish.mjs next --dry-run
```

**You should see** `Nothing was sent.` near the end. Then ship the rehearsal:

```
node publish.mjs next --go --first "a new board"
```

If the command answers `refused`, it lists every reason at once, in plain words. Correct them and run it again. Nothing went online.

Open your practice address in a browser. A new address can need a few minutes before it answers. You should see the board.

## 9. Go live

When the rehearsal looks right, ship the same version to the live board.

```
node publish.mjs live --go --first "a new board"
```

Open your own address, choose **Connect…** and enter the address that you gave in `OPERATORS`. This time a real letter leaves. Follow its link, choose a nickname, and you are the first member of your board.

**You should see** **Service → Operator’s Console** in the menus. That tells you that the board knows you as its operator.

Use `--first` only this once. Later versions leave with `node publish.mjs next --go`, then `node publish.mjs live --go`.

## 10. Open the doors

The board is still closed. Only you and the addresses of `INVITED` can join. Take the time to do these four things.

1. Read `/terms` and `/privacy` on your board. They describe how this code behaves, and the laws of your country may ask for more.
2. Write a first message in one or two discussions, so that visitors do not find an empty room.
3. Invite two or three people through `INVITED`, and watch them sign in.
4. Read [Every day](operator.md#every-day) in the operator’s guide, so that the first report does not take you by surprise.

Then change one word in `place.json`:

```
"OPENING": "open"
```

Ship again to `next` and to `live`. The board writes its opening date, and anybody can join.

## If something goes wrong

| What you see | What it usually means | What to do |
|---|---|---|
| `command not found: npx` or `node` | Node.js is missing, or the terminal was open while you installed it | Close the terminal, open it again, and install Node.js 24 if it still fails |
| `npm.ps1 cannot be loaded`, on Windows | PowerShell does not allow this kind of script | Type `npm.cmd` in place of `npm`, and `npx.cmd` in place of `npx` |
| `BBS_PLACE names no file` | The terminal forgot where your place file is | Type the line of step 4 again |
| `the file of the place is not JSON` | A comma or a quotation mark is missing or curly | Compare your file with the example, line by line |
| `refused`, with a list | Something in the settings is not ready | Read each line. It names what is missing |
| The practice address does not open | The new address is not known everywhere yet | Wait ten minutes and try from a telephone |
| A page that says the service is not ready (503) | A secret is missing | Run the `secret list` command for `ll-bbs` and `ll-bbs-seal`, and compare with step 7 |
| No letter arrives | The domain is not verified at Resend, the key is wrong, or the letter is in the junk folder | Follow [When a sign-in letter does not arrive](operator.md#when-a-sign-in-letter-does-not-arrive) |
| Somebody abroad reads that the board is closed in their country | The code refuses seven origins: Russia, Belarus, Iran, North Korea, Cuba, Syria and the Tor network | The list is in [countries.ts](../workers/bbs/src/public/countries.ts) |
| No Operator’s Console | The address in `OPERATORS` differs from the one you used | Correct it as in [Add an operator](operator.md#add-an-operator-or-take-one-away) |

If you are still stuck, open an issue with the [fault form](../.github/ISSUE_TEMPLATE/fault.md). Say which step you were at and copy the message that you saw. Never paste a key, a secret or a sign-in link.

## Watch the spending

Do this on the first day. In the dashboard of Cloudflare, open **Manage Account → Billing → Billable Usage** and choose **Budget alerts**. Cloudflare makes one at $10 for many new accounts. If you have none, choose **Set Budget Alert** and enter an amount. The alert sends you an email and does not stop anything. Cloudflare counts once a day, so the email can come a day late.

There is a stronger tool under **Billing → Spend limits**, for Workers and for Durable Objects. With **Block usage** on, your board stops answering when the limit is reached. Some spending can still pass before the block takes effect, so a limit [does not promise a maximum bill](https://developers.cloudflare.com/billing/manage/spend-management/). An alert suits most boards better.

Once a month, compare the bill with [the telemetry](telemetry.md). The two should move together.

---

Next: [look after your board](operator.md#every-day) · [telemetry](telemetry.md) · [glossary](glossary.md) · [contents](README.md)

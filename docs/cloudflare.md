# Your own board, step by step

This guide takes you from an empty Cloudflare account to a board with your name on it. You don’t need to know Cloudflare or have much experience with a terminal. Each step tells you what it’s for, what to type and what you should see. You can stop after any step and continue another day.

![Ten steps in three groups: prepare, set up Cloudflare, and open the board](pictures/set-up.png)

**On this page:** [What it costs](#what-it-costs) · [What you need](#what-you-need) · [Eight Cloudflare words](#eight-cloudflare-words) · [1. Try the board at home](#1-try-the-board-at-home) · [2. Open two accounts](#2-open-two-accounts) · [3. Connect a domain](#3-connect-a-domain) · [4. Fill in your settings file](#4-fill-in-your-settings-file) · [5. Store the email key](#5-store-the-email-key) · [6. Create the storage](#6-create-the-storage) · [7. Set the secrets](#7-set-the-secrets) · [8. Put a practice board online](#8-put-a-practice-board-online) · [9. Go live](#9-go-live) · [10. Open the board](#10-open-the-board) · [If something goes wrong](#if-something-goes-wrong) · [Watch your spending](#watch-your-spending)

## What it costs

A board for a group of friends should cost about $5 a month, plus the domain. Prices are in US dollars and were checked on 28 December 2026.

| Service | Price | What a small board uses |
|---|---|---|
| Workers Paid plan | $5 a month for the whole account | The plan includes 10 million requests a month |
| Durable Objects, where the board keeps its messages and members | Included up to 1 million requests, 25 billion rows read, 50 million rows written and 5 GB a month | Usually less than what’s included |
| R2, where the board keeps its files | The first 10 GB are free. After that, $0.015 per GB each month, or $0.0185 for a subscription that starts in 2027 | Nothing, until your members have sent many files |
| Domain | Depends on the name, and is paid by the year | One domain |
| Resend, which delivers the emails | See [their price page](https://resend.com/pricing) | One email for each sign-in |

The free Workers plan isn’t enough, because Telemetry, the board’s activity graphs, uses a feature that only the paid plan has. We haven’t measured every kind of board, so check your own bill during the first month. At the other end of the scale, [the capacity study](capacity.md) estimates about $487 a month for 100,000 members.

Cloudflare publishes its current prices for [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [R2](https://developers.cloudflare.com/r2/pricing/).

## What you need

Gather these before step 2, so you won’t have to stop halfway.

- [ ] A computer where you can install programs, with Node.js 24 and Git
- [ ] An email address you check often. You’ll use it to sign in as the operator, the person who runs the board
- [ ] A payment card, for the Workers plan and for R2
- [ ] A name for your board, and the domain where it will live
- [ ] If you already own the domain, the password of the company where you bought it
- [ ] A password manager, to save the secrets of step 7

[The cheat sheet](cheat-sheet.md) has all the commands on one page for the next time you need them.

## Eight Cloudflare words

You’ll meet these eight names in the steps below and in the Cloudflare dashboard. The picture explains each one.

![Eight Cloudflare words, each with a short explanation](pictures/cloudflare-words.png)

[The glossary](glossary.md) explains the others.

## 1. Try the board at home

*Free, with no account.*

Follow [Run it on your own computer](../README.md#run-it-on-your-own-computer). You’ll install Node.js and Git, copy the project and sign in as a sample member. It shows you what you’re about to put online, and it proves that your computer is ready.

**You should see** Alex Grant’s Desktop. When you’ve looked around, press Ctrl+C in the terminal to stop the board.

**If you’re new to the terminal:** type a line, press Enter, and wait for the prompt to come back before you type the next one. All the commands below are typed inside the `board` folder. If you closed the terminal, open it again, type `cd` and a space, then add the path of that folder and press Enter. On a Mac, you can drag the folder from the Finder into the terminal window to write its path. On Windows, right-click the folder, choose **Copy as path**, and paste it.

## 2. Open two accounts

**Cloudflare** runs the board. Create an account at [dash.cloudflare.com](https://dash.cloudflare.com), then do two things in the dashboard:

1. Open **Workers & Pages**, look for the link to the plans, and choose **Workers Paid**.
2. Open **R2 Object Storage** and turn it on. Cloudflare asks for a payment card even though the first 10 GB are free.

**Resend** delivers the sign-in emails. Create an account at [resend.com](https://resend.com) and keep the page open, because you’ll come back to it twice.

Turn on two-step sign-in for both accounts. Anyone who gets into your Cloudflare account controls your board, and anyone who gets into Resend can send emails in its name.

## 3. Connect a domain

A domain is the address people type, such as `example.com`. Your board will live at a name in front of it, such as `bbs.example.com`.

**If you don’t have a domain,** buy one in the Cloudflare dashboard, under domain registration. It’s connected from the start, so you can skip to the part about Resend.

**If you bought one from another company,** connect it to Cloudflare:

1. In the dashboard, choose **Onboard a domain** and type your domain without `www`.
2. Choose the **Free** plan. It’s enough for a board, and it’s separate from the Workers plan of step 2.
3. Cloudflare shows the DNS records it found. If you already use this domain for email or for a website, compare them with the records at your current company and add any that are missing. Cloudflare’s copy replaces the old one after the next step, so make sure it’s complete.
4. Cloudflare gives you two *nameservers*, which look like `ada.ns.cloudflare.com`. Go to the company where you bought the domain. If a setting called DNSSEC is on, turn it off. Then replace the nameservers with the two from Cloudflare.
5. Wait for the domain to show **Active**. It often takes a few minutes, and it can take a day.

**Then add the domain to Resend.** In Resend, open **Domains** and add your domain. Resend needs a few DNS records in Cloudflare, which prove that the domain is yours and help your emails reach the inbox. Choose **Sign in to Cloudflare**, and Resend adds them for you. If you’d rather add them yourself, [Resend’s guide for Cloudflare](https://resend.com/docs/guides/dns/cloudflare) shows what to write in each field.

**You should see** “Active” in Cloudflare and “Verified” in Resend. Wait until you have both, because Resend won’t send anything from a domain it hasn’t verified.

## 4. Fill in your settings file

The board needs to know its address, its name and the account it runs on. You write all of this in one file, `place.json`. It stays on your computer, outside the `board` folder, so an update of the board never touches it.

1. Make a folder beside `board`, for example `my-board`.
2. Copy `tools/release/place.example.json` into it, and name the copy `place.json`.
3. Open it in a plain text editor and change the lines below. On Windows, Notepad works. On a Mac, use a code editor such as Visual Studio Code, which is free, because TextEdit can turn straight quotation marks into curly ones.

| Line | What to write |
|---|---|
| `account` | The ID of your Cloudflare account. In the dashboard, press Ctrl+K (Cmd+K on a Mac) and search for **Copy account ID** |
| `host` | The address of your board, such as `bbs.example.com` |
| `practice` | The address of your practice board, such as `bbs-next.example.com`. It must be different from `host` |
| `mail` | The name and address that your emails come from, such as `My Board <bbs@example.com>`. Use the domain that Resend verified |
| `vars` | Three texts to replace. `BOARD` is the name of the board, and `RUN_BY` is the person or group that runs it. `CONTACT` is the address of a web page where people can write to you, such as the contact page of your website. If you don’t have a website, an online form works too. Leave `OPENING` at `closed`, so only the people you choose can join for now |
| `portal` | Delete the whole line, comma included, and write `"telemetry": { "live": true },` in its place. It gives your live board its activity graphs. The portal line is only for people who [connect a website of their own](operator.md#the-portal-line) to the board |
| `vault` | Leave it for now. You’ll fill it in at step 5 |

On every line except `portal`, change only the text between the quotation marks, and leave the commas and brackets where they are. The file never contains a key or a password.

Now tell the terminal where the file is. If you chose another name for your folder, replace `my-board`.

On a Mac or on Linux:

```sh
export BBS_PLACE="../my-board/place.json"
```

On Windows, in PowerShell:

```powershell
$env:BBS_PLACE = "..\my-board\place.json"
```

To check it, type `cat "$BBS_PLACE"` on a Mac or on Linux, or `cat $env:BBS_PLACE` in PowerShell. **You should see** the text of your settings file.

The terminal forgets the `BBS_PLACE` line when you close it, so type it again each time you come back.

## 5. Store the email key

To send emails through Resend, your board needs an API key, a long password that one program uses to talk to another. You’ll put it in the **Secrets Store**, the part of Cloudflare made for keys. Once a key is saved there, the dashboard and the commands no longer show it, not even to you.

First, connect Wrangler, Cloudflare’s command-line tool, to your account. A page opens in your browser and asks for your permission.

```
npx wrangler login
```

Check that it worked:

```
npx wrangler whoami
```

**You should see** the name of your account, and the ID you wrote on the `account` line of `place.json`. If your ID isn’t there, you signed in to a different account.

Next, you need a store. An account can have only one, so first check whether yours already does:

```
npx wrangler secrets-store store list --remote
```

If the list shows a store, use its ID. If the answer is `List request returned no stores`, create one:

```
npx wrangler secrets-store store create "my-board" --remote
```

**You should see** the ID of the store, a long line of letters and numbers. In `place.json`, go to the `vault` line and write the ID after `store`, in place of the zeros.

Now choose a name for the key, without spaces, such as `resend__my-board`, and write it on the same `vault` line, in place of `resend__example-com`. The other `mail` line, with your address, stays as it is. Then go to Resend, open **API Keys** and choose **Create API Key**. Select the permission **Sending access**, so the key can only send emails, and copy the key. Resend shows it once.

In the next command, replace `<ID of the store>` with the ID you just wrote. If you chose another name for the key, replace `resend__my-board` too.

```
npx wrangler secrets-store secret create "<ID of the store>" --name "resend__my-board" --scopes workers --remote
```

When the command asks for the value, paste the key and press Enter. The terminal hides what you paste. **You should see** `Created secret!`. Don’t put the key in the command itself, because the terminal remembers what you type.

## 6. Create the storage

Files are kept in R2, in folders that Cloudflare calls buckets. You need four: two for the live board and two for the practice board, whose names end in `-next`.

From here on, type every name that begins with `ll-bbs` exactly as you see it. The code uses these names, and your members never see them.

```
npx wrangler r2 bucket create ll-bbs-files
npx wrangler r2 bucket create ll-bbs-copies
npx wrangler r2 bucket create ll-bbs-files-next
npx wrangler r2 bucket create ll-bbs-copies-next
```

The `copies` buckets hold the nightly backups. Tell Cloudflare to delete old ones: after 30 days for the live board, and after one day for the practice board.

```
npx wrangler r2 bucket lifecycle add ll-bbs-copies thirty-days --expire-days 30
npx wrangler r2 bucket lifecycle add ll-bbs-copies-next one-day --expire-days 1
```

**You should see** the four names under **R2 Object Storage**. Open the two `copies` buckets and check that each one has its rule. The two `files` buckets must not have one, because it would delete your members’ photos and documents.

## 7. Set the secrets

The board uses a few secrets to encrypt email addresses and to sign sessions. Most of them are long lines of random characters. This command writes one for you:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Run it again each time a table below asks for a random line. Use each line once, and save it in your password manager as you go.

Each command below names the program that receives the secret. `ll-bbs` is the board, and `ll-bbs-seal` encrypts the email addresses and sends the emails. On the practice board, `ll-bbs-stand-in-next` replaces Resend.

> [!IMPORTANT]
> `NAMES_SECRET_1` encrypts your members’ email addresses. If it’s ever lost, those addresses can’t be read again. Save it before you do anything else.

For the live board:

| Command | What to paste |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal` | A random line |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs` | Another random line |
| `npx wrangler secret put OPERATORS --name ll-bbs` | Your email address. If there are several operators, separate the addresses with commas |
| `npx wrangler secret put INVITED --name ll-bbs` | The addresses that can join before the board opens, separated with commas. You can skip this one |

For the practice board, with different random lines:

| Command | What to paste |
|---|---|
| `npx wrangler secret put NAMES_SECRET_1 --name ll-bbs-seal-next` | A random line |
| `npx wrangler secret put SESSION_SECRET_1 --name ll-bbs-next` | Another random line |
| `npx wrangler secret put OPERATORS --name ll-bbs-next` | Your email address |
| `npx wrangler secret put SEED --name ll-bbs-stand-in-next` | Another random line |

The first time, Wrangler says “There doesn’t seem to be a Worker called…” and offers to create it. Answer yes. It creates an empty Worker, and step 8 fills it.

To check your work, ask for the list of each program. **You should see** the names of its secrets, without their values:

```
npx wrangler secret list --name ll-bbs
npx wrangler secret list --name ll-bbs-seal
npx wrangler secret list --name ll-bbs-next
npx wrangler secret list --name ll-bbs-seal-next
npx wrangler secret list --name ll-bbs-stand-in-next
```

## 8. Put a practice board online

Every new version goes to a practice board first. It has its own address and its own data, and it never sends a real email.

![A new version goes from your computer to the practice board, then to the live board. You can go back to the version before](pictures/release.png)

Start with a dry run, which sends nothing to Cloudflare. It builds the board and runs the tests, so give it several minutes.

```
node publish.mjs next --dry-run
```

**You should see** `Nothing was sent.` near the end, which means that everything passed. If something isn’t ready, you’ll see `refused` and a list of what to fix.

Then put the practice board online. In this command, `next` means the practice board, and `--first` says that this address has no earlier version. Type the line as it is.

```
node publish.mjs next --go --first "a new board"
```

If the command answers `refused`, nothing went online. It lists everything that isn’t ready, so you can fix it all and run the command again.

Open your practice address in a browser. A new address can take a few minutes to answer. **You should see** your board, with the name you gave it. Look around as a visitor, and check that the windows open.

You can’t sign in to the practice board, because its sign-in emails are kept inside it and this project has no command to read them. To try the board as a member, use the sample members of [step 1](#1-try-the-board-at-home).

## 9. Go live

When the practice board looks right, send the same version to the live one.

```
node publish.mjs live --go --first "a new board"
```

Open your live address, choose **Connect…** and enter the address that you gave in `OPERATORS`. You’ll receive an email with a link. Open the link and choose a nickname. You’re the first member of your board.

**You should see** **Service → Operator’s Console** in the menus, which means that the board recognizes you as its operator.

Both boards now have a first version, so you won’t need `--first` again. For every later version, send it to the practice board, look at it, then send it to the live board:

```
node publish.mjs next --go
node publish.mjs live --go
```

## 10. Open the board

For now, only you and the addresses in `INVITED` can join. Before you open the board to everyone, do these four things:

1. Read `/terms` and `/privacy` on your board. They describe how this code behaves, and the laws of your country may require more.
2. Write a first message in one or two conferences, the discussions of the board, so visitors have something to read.
3. Invite two or three people, and ask them to sign in. The commands are just below.
4. Read [Every day](operator.md#every-day) in the operator’s guide, so you’ll know what to do when the first report comes in.

To invite people, type the first command and paste all their addresses, separated with commas. The new list replaces the old one, so include everybody each time. The second command records the change. Without it, your next release stops.

```
npx wrangler secret put INVITED --name ll-bbs
node publish.mjs live --note "new invitations" --only bbs --go
```

When you’re ready to open the board, change one word on the `vars` line of `place.json`, from `closed` to `open`:

```
"OPENING": "open"
```

Then send the change to both boards, with the two commands at the end of step 9. The board records its opening date, and anyone can join.

## If something goes wrong

| What you see | What it usually means | What to do |
|---|---|---|
| `command not found: npx` or `node` | Node.js is missing, or the terminal was open while you installed it | Close the terminal and open it again. If it still fails, install Node.js 24 |
| `npm.ps1 cannot be loaded`, on Windows | PowerShell doesn’t allow this kind of script | Type `npm.cmd` instead of `npm`, and `npx.cmd` instead of `npx` |
| `BBS_PLACE names no file`, or a file that `does not exist` | The terminal doesn’t know where your settings file is, or you’re not in the `board` folder | Go to the `board` folder, then type the `BBS_PLACE` line of step 4 again |
| `the file of the place is not JSON` | In `place.json`, a comma or a quotation mark is missing, or a quotation mark is curly | Compare your file with the example, line by line |
| `refused`, with a list | Some settings aren’t ready | Read each line of the list. It names what’s missing |
| The practice address doesn’t open | The new address hasn’t spread across the internet yet | Wait ten minutes, then try from a phone |
| A page that says the service is not ready (503) | A secret is missing | Run the `secret list` command for `ll-bbs` and `ll-bbs-seal`, and compare the names with step 7 |
| No sign-in email arrives | Resend hasn’t verified the domain, the key is wrong, or the email is in the junk folder | Follow [When a sign-in email doesn’t arrive](operator.md#when-a-sign-in-email-doesnt-arrive) |
| Someone abroad reads that the board is closed in their country | The code refuses visitors from Russia, Belarus, Iran, North Korea, Cuba, Syria and the Tor network | See the list in [countries.ts](../workers/bbs/src/public/countries.ts) |
| There’s no Operator’s Console in the menus | The address in `OPERATORS` isn’t the one you signed in with | Correct it as described in [Add or remove an operator](operator.md#add-or-remove-an-operator) |

If you’re still stuck, open an issue with the [bug report form](../.github/ISSUE_TEMPLATE/fault.md). Say which step you were at and copy the message you saw. Never paste a key, a secret or a sign-in link.

## Watch your spending

Do this on the first day. In the Cloudflare dashboard, open **Manage Account → Billing → Billable Usage** and choose **Budget alerts**. Many new accounts already have one at $10. If yours doesn’t, choose **Set Budget Alert** and enter an amount. Cloudflare emails you when you reach it, and the board keeps running. The count is made once a day, so the email can come a day late.

You can also set a limit under **Billing → Spend limits**, for Workers and for Durable Objects. If you turn on **Block usage**, your board stops answering when it reaches the limit. Some usage can still get through before the block takes effect, so a limit [doesn’t guarantee a maximum bill](https://developers.cloudflare.com/billing/manage/spend-management/). For most boards, an alert is the better choice.

Once a month, compare your bill with [Telemetry](telemetry.md). They should go up and down together.

---

Next: [run your board day to day](operator.md#every-day) · [Telemetry](telemetry.md) · [glossary](glossary.md) · [documentation index](README.md)

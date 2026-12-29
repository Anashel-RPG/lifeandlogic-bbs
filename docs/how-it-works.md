# How the board works

This page explains the board with pictures, for readers who don’t write code. It starts with the people who use a board and what they can do. Then it shows where their messages are kept, and what happens when somebody clicks Send. If you’re a developer, [the architecture](architecture.md) covers the same ground in more detail.

**On this page:** [The people](#the-people) · [What members can do](#what-members-can-do) · [Roles in a conference](#roles-in-a-conference) · [Where the data is kept](#where-the-data-is-kept) · [Signing in](#signing-in) · [Sending a message](#sending-a-message) · [Why it’s fast](#why-its-fast) · [When something breaks](#when-something-breaks)

## The people

Four kinds of people use a board, and each has different rights.

![Visitor, member, owner of a BBS and operator, with what each one does and what the board asks of them](pictures/people.png)

The same person can be more than one of these. An operator is also a member. A member can also create a BBS, a space of their own inside the board. That member is its owner, and is still an ordinary member everywhere else.

Messages are grouped in conferences, which are the discussions of the board. Operators can manage all of them, with one exception. A private conference, where people need an invitation or an approval to join, stays closed to operators as long as it has a Controller (see [the roles](#roles-in-a-conference)). If a member reports a message from a private conference, the operator can open only that message, and the board records in its log that they opened it.

## What members can do

Each thing a member does is handled by one part of the board, which also stores the result.

![Eight things members can do, each with the part of the board that handles it](pictures/services.png)

The names in the gray bands, such as `Room` or `Conference`, are the ones you’ll see in the code and in [Telemetry](telemetry.md), the window that shows operators how busy the board is. If Telemetry shows that `Room` is busy, for example, people are chatting.

## Roles in a conference

Each conference has its own list of roles. The table starts with the most limited one, and each role can also do everything in the rows above it.

| Role | What it adds |
|---|---|
| No access | Nothing. The messages are hidden |
| Browser | Sees the list of messages but can’t open them |
| Reader | Opens messages, and downloads files if signed in as a member |
| Contributor | Writes messages |
| Approver | Decides which waiting messages are published |
| Moderator | Removes messages |
| Controller | Changes the roles and the description |

One role applies to everybody. You can also give a role to one person, and that role always replaces the general one, whether it allows more or less. A club could let everybody write, ask three people to approve messages, and limit one member to reading.

A BBS is also a conference, with a welcome page, folders and its own look. The member who chooses **Create My BBS** becomes its first Controller, and can leave it open to everybody, approve each person who asks to join, or make it invitation-only.

## Where the data is kept

The board is made of a few programs and many small databases. All of them run at Cloudflare.

![How a request travels from the browser to the board, its data and its files](pictures/data-plane.png)

- **The browser** draws the Desktop, the main screen of the board, with its icons and windows. It also saves some pages, so you can read them without a connection.
- **The main program**, `ll-bbs`, receives every request. It checks who is asking and what they’re allowed to do, then passes the request to the right database. It doesn’t store anything itself.
- **The databases** are Durable Objects, a Cloudflare service. Every member, every conference and every chat room has one. A few are shared by the whole board, such as the member directory.
- **The files** are in R2, Cloudflare’s file storage. `FILES` holds photos, sounds and documents. `COPIES` holds the backups. Every night, the board backs up the databases that changed, and it keeps each backup for 30 days.
- **The email program**, `ll-bbs-seal`, is the only one that can decrypt a member’s stored email address. It does so to send an email, and doesn’t keep it.
- **Telemetry**, `ll-bbs-telemetry`, counts each request after it has been answered. [Its guide](telemetry.md) explains what it records.

Each database handles one change at a time, so two people can’t overwrite each other’s changes. Every conference has its own database, so a busy conference doesn’t slow down the others. When a new member joins, the board adds one more.

[The data guide](data.md) lists what the board stores, where, and for how long.

## Signing in

Members don’t have a password. The board emails them a link, and the link signs them in.

![Ten steps: Mara asks for a link, receives it by email and opens it to start her session](pictures/sequence-sign-in.png)

When Mara opens the link, the board marks it as used and starts her session in the same operation. If she clicks twice, the link still works for five minutes, and the new session replaces the first one. An unused link works for 24 hours, for anyone who has it, so members shouldn’t forward a sign-in email.

## Sending a message

Mara reads a question in the Harbour Watch conference and writes a reply. Six things happen.

![Six steps, from Mara’s click on Send to the moment Telemetry counts it](pictures/one-click.png)

Steps 3 and 4 make sure her message can’t get lost. The board saves the message in Mara’s own database, together with a task that says “deliver this to Harbour Watch”. If Harbour Watch doesn’t answer, the task is still there and the board tries again later.

Sometimes the message arrives but the confirmation doesn’t. The board then delivers the message a second time, with the same number. Harbour Watch recognizes the number, so the message appears only once.

![Ten steps: the confirmation is lost, the board delivers the message again, and Harbour Watch recognizes its number](pictures/sequence-message.png)

If Mara lost the right to write in Harbour Watch a minute ago, the conference refuses the message. She gets it back as a draft, with the reason.

## Why it’s fast

The less work there is between a click and the page, the faster the board feels. The board does six things to keep that work small.

| What the board does | What it saves |
|---|---|
| Cloudflare delivers the images and scripts from a data centre near the visitor | These files don’t have to come from the board each time |
| Each public page has a tag that changes with its text | A browser that already has the latest version gets a short “nothing has changed” |
| When several people open the same public conference at almost the same moment, the board prepares the page once | The conference reads its messages once for the whole group |
| The number of unread messages stays in memory until something changes | The board doesn’t recount them each time the Desktop opens |
| The board remembers how far each person has read in a conference | It saves a new message once, instead of one copy for each reader |
| Search indexing and Telemetry do their work after the page is sent | The visitor doesn’t wait for them |

The board never shares a prepared page of a private conference. It checks each reader’s request with the conference itself.

The number of unread messages shows how much this can save. We measured a member with 50,000 messages, 1,500 of them unread. When the board counted them each time, opening the Desktop read 2,095 rows of the databases. Now it reads 398. [The capacity study](capacity.md#measured-work-per-question) has the full table.

## When something breaks

| What fails | What people notice | What the board does |
|---|---|---|
| A member’s connection | They can still read saved pages, and their messages wait on the device | Sends the messages when the connection returns |
| One conference | Its window shows a problem, and the other windows work | Keeps the messages for that conference and tries again |
| The email service | Sign-in emails are late | Tries again, and alerts the operators if the problem lasts |
| Telemetry | Nothing | Keeps running. The graphs will show fewer requests than there really were |
| A new version of the board | It depends on the fault | An operator can [go back to the version before](operator.md#go-back) |

---

Next: [your own board, step by step](cloudflare.md) · [Telemetry](telemetry.md) · [glossary](glossary.md) · [documentation index](README.md)

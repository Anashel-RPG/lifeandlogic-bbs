# How the board works

This page explains the board in pictures, for a reader who has never written a line of code. It starts with the people, goes on to what the board does for them, and ends behind the front desk, where the messages are kept. [Architecture](architecture.md) says the same things in the terms of a developer.

**On this page:** [The people](#the-people) · [The services](#the-services) · [Roles in a discussion](#roles-in-a-discussion) · [Where the data lives](#where-the-data-lives) · [Signing in](#signing-in) · [The path of one message](#the-path-of-one-message) · [Why it stays quick](#why-it-stays-quick) · [When something breaks](#when-something-breaks)

## The people

Four kinds of people use a board, and most of the rules exist to give each of them the right amount of room.

![Visitor, member, owner of a BBS and operator: what each one comes to do, and what the board asks](pictures/people.png)

The same person can be several of these. An operator is also a member, and a member who opens a BBS becomes the owner of that place while staying an ordinary member everywhere else.

An operator has the rights of a controller in every discussion, with one exception. A hidden conference that somebody still runs stays closed to operators too. When a member reports a message from it, that one message opens for the operator and the log records the opening.

## The services

A member sees windows. Behind each window, one part of the board does the work and keeps the result.

![Eight services: discuss, write, talk, meet, share, find, belong and look after, each with the part that does the work](pictures/services.png)

The names in the gray bands are the ones that you meet again in the [telemetry](telemetry.md) and in the code. When the window of the telemetry says that `Room` is busy, people are talking.

## Roles in a discussion

Each conference has its own list of roles. A role includes everything that the roles above it can do.

| Role | What it adds |
|---|---|
| No access | Nothing. The messages stay out of sight |
| Browser | Sees the list of the messages, without opening them |
| Reader | Opens the messages and, for a member, downloads the files |
| Contributor | Writes messages |
| Approver | Decides which waiting messages appear |
| Moderator | Removes messages |
| Controller | Changes the rights and the description |

There is one role for everybody, and you can give another one to a person by name. The role given by name always wins, whether it is higher or lower. For example, a club can let everybody read, name three contributors, and take the right to write away from one member without touching the others.

A member who chooses **Create My BBS** receives a conference with a front door: a welcome page, folders, a look of its own, and three ways to enter. It can be open, it can ask people to request a place, or it can work by invitation.

## Where the data lives

Think of an office. One front desk receives everybody. Behind it stand many filing cabinets, and each cabinet has its own clerk. Only that clerk opens the drawers, so two people can never write on the same sheet at the same moment.

![The browser, the front desk, the cabinets and the storeroom, with the mail and the telemetry at the side](pictures/data-plane.png)

- **The browser** draws the Desktop. It asks for what it needs, and it keeps some pages so that you can read them without a network.
- **The front desk** is a program named `ll-bbs`. It checks who is asking and what they may do. It has no drawer of its own.
- **The cabinets** are what Cloudflare calls Durable Objects. Each member has one, and so does each conference and each chat room. A few cabinets serve everybody, such as the Directory.
- **The storeroom** has two sections. `FILES` keeps photos, sounds and documents. `COPIES` receives a copy of the cabinets that changed, each night, and keeps it for 30 days.
- **The mail room**, `ll-bbs-seal`, is the only place where a member’s sealed email address can be opened. It opens it to send a letter, and it keeps nothing.
- **The person counting**, `ll-bbs-telemetry`, hears about each visit once it is over. [Telemetry](telemetry.md) explains what they write down.

This arrangement has a practical effect. A busy conference has a busy clerk, and the other conferences do not wait for it. Adding a member adds one cabinet, and nobody else’s becomes heavier.

[Data](data.md) lists each record with the place where it is and how long it stays.

## Signing in

There is no password to choose, to forget or to steal. The board sends a link, and the link opens the door.

![A sequence in ten steps: Mara asks, the mail room sends the letter, and her link opens a session](pictures/sequence-sign-in.png)

Her own cabinet spends the link and opens the session in one movement. After its first use, the link opens again for a few minutes only, in case she clicked twice, and it never leaves two sessions behind. Whoever holds a fresh link can use it, so a sign-in letter should not be forwarded.

## The path of one message

Mara reads a question in Harbour Watch and answers it. Six things happen.

![Six steps, from the click on Send to the count of the telemetry](pictures/one-click.png)

Steps 3 and 4 deserve a closer look, because they keep a message from disappearing. Mara’s clerk writes the message and, in the same movement, a note that says “deliver this to Harbour Watch”. If Harbour Watch does not answer, the note is still there and the clerk tries again later. If the delivery succeeds but the confirmation is lost on the way, the second attempt has the same number as the first, and Harbour Watch recognises it. The post appears once.

![A sequence in ten steps: the confirmation is lost, the delivery runs again, and the conference recognises the number](pictures/sequence-message.png)

If Harbour Watch refuses the message, because Mara lost the right to write there a minute ago, the text comes back to her as a draft with the reason.

## Why it stays quick

A page feels quick when little work stands between the click and the answer. The board uses six habits for this.

| Habit | In the office |
|---|---|
| The pictures and the scripts of the page are handed out by Cloudflare, close to the visitor | The leaflets are in a rack by the door, and nobody waits in line for one |
| A public page has a mark that changes with its text. A browser that already has the same page receives a short “nothing has changed” | “You have the latest edition, keep it” |
| Many people who open the same open conference within a moment share one answer | The clerk reads the notice aloud once for the whole group |
| The number of unread letters stays in the memory of a member’s clerk until a letter changes | The clerk remembers the number, and counts again when the mail comes |
| A new post writes nothing in the cabinets of its readers. Each reader has a bookmark | One book on the table, and a bookmark for each reader |
| Errands such as Find and the telemetry run after the answer | The filing is done once the visitor has left |

A closed conference never enters a shared answer. Its readers always ask its own clerk.

The unread count shows what a small habit can do. We measured a member with 50,000 letters, 1,500 of them unread. Opening the Desktop used to read 2,095 rows, and it now reads 398. Saving the same draft again fell from 1,723 rows to 23. [Capacity](capacity.md#measured-work-per-question) has the table.

## When something breaks

| What fails | What people see | What the board does |
|---|---|---|
| The network of a member | Saved pages stay readable, and messages wait in line on the device | It sends them when the network returns |
| One conference | That window shows a problem. The others work | Deliveries to it wait and are tried again |
| The mail service | A sign-in letter is late | It tries again, and alerts the operators if the trouble lasts |
| The telemetry | Nothing | The board goes on. The graph shows less than what happened |
| A new version | Depends on the fault | An operator can [go back to the version before](operator.md#go-back) |

---

Next: [your own board, step by step](cloudflare.md) · [telemetry](telemetry.md) · [glossary](glossary.md) · [contents](README.md)

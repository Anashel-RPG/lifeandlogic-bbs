# Data

Start with the record below. The [board register](../workers/bbs/stores.txt) gives readers, lifetimes and erase actions for tables, entries and bucket paths. The [stand-in](../workers/stand-in/stores.txt) and [telemetry](../workers/telemetry/stores.txt) have separate registers. [Assembly](../CONTRIBUTING.md#generated-lists) removes identical lines. Two descriptions of `PrintIndex.person` refer to the same lookup, including the special case of a barred address.

## Where the data of a member is

| What | Where | How long |
|---|---|---|
| Name, language, time zone, day of joining | `Person` | until the erase |
| Email address | `Person`, sealed. The secret that opens it is in the Worker `seal` | until the erase |
| Profile, settings, places of the windows, shortcuts, read marks | `Person` | until the erase |
| Sessions, with the device and the times | `Person`, by the print of their secret | 90 days. A visit in the last 30 days gives 90 more, from that visit |
| Sign-in links | `Person`, by the print of their secret | Up to 24 hours. Signing out removes that session’s link. Ending another active session or suspending the account clears outstanding links. |
| Private messages, drafts, folders | `Person`, one copy for each reader | until the erase. The trash is emptied after 30 days |
| Posts | the `Conference` where they were written | until the erase, or 30 days after somebody removes them |
| Announcements | the `Conference` where they were written | until somebody removes them. In the BBS of a member they leave with the account of their author, and elsewhere they stay under no name |
| Lines of talk | the `Room` | The cleanup job removes lines after 30 days and trims a busy room to its latest 200,000 lines. |
| Dates and answers | `Person`, and the `Conference` that shares them | until the erase |
| Files | the bucket `FILES`, under a number that says nothing | while a draft, letter, post, profile, BBS welcome or case still holds them |
| Name in the Directory | `Directory`. A member is listed only if they ask for it | until the erase |
| Words of the posts, for the search | `Index` | as long as the post can be read |
| Reports and decisions | `Desk` | the words, the names and the files, for 180 days after the last decision. The numbers of the members, until the erase. [What stays](#what-stays) says the rest |
| Portal connection | `Person.agent` holds a sealed handle. `Person.agent-ending` tracks disconnections. | Disconnecting or replacing the agent ends the active link. Pending work stays until the portal answers. On a board with no portal, it stays until the erase. |
| Counts against abuse | `Tries`, under the print of a network or of an address, or under the number of a member | 31 days at most |
| Links sent to one address | `Person.tries/` | The count covers one day. An erase clears the record. |
| Copy of the account that a member asked for | the bucket `FILES` | 7 days |
| Live night copies | the bucket `COPIES` | 30 days |

The [counts](architecture.md#what-is-counted) include release tags and times, the start of collection and identifiers that prevent a second addition of the same sum. The sweep removes those identifiers after an hour and release records 180 days after last use. The saved totals contain no member names or numbers, addresses, countries, message text or file names.

An account whose owner never chose a name is erased 30 days after the last recorded link request.

## Email addresses

The member record holds a sealed address. The operator and invitation lists contain addresses in plain text. The practice post office keeps sample mail. For each member address, `seal` produces a sealed form and a lookup print. Only `seal` opens the sealed form. The board uses the print to find the member at the next sign-in. When a letter must leave, the board gives the sealed form to `seal`, which opens it and sends the letter. See [service access](../SECURITY.md#service-access) for the settings that protect this operation.

## Files

The board decides the type of a file from its first bytes. It accepts PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV and MP4. An unknown or conflicting extension can prevent an upload. The board supplies a missing extension and corrects an image extension that names another image type. It stores the bytes it receives. Before a photo leaves the device, the page tries to remove camera metadata such as the place, date and model. When the page cannot read a photo, the photo leaves as it is and the page says so. Other files keep their metadata. A video can still include the filming location.

Each [download](areas/files.md) checks the record that shows the file. Only the owner opens a draft attachment. The operator can open a file in an unsealed report through the desk. The desk logs that access except for profile files.

## Private messages

Private messages have no end-to-end encryption. No screen of the operator lists them. A reported message opens for the operator alone, without the rest of the conversation, and the opening is written in the log. A post of a hidden conference and a line of a private room open the same way.

## The copy of an account

A member requests a copy in [Settings](areas/leave.md). Downloading the result requires a sign-in within the last 12 hours. It is one ZIP file with a page that a person can read, `index.html`, the same content for a program, `data.json`, and the files of the member. For a connected agent the account includes the connection date. The portal handle stays out of the ZIP.

## The erase

A member deletes their account in Settings. They must have signed in less than 12 hours ago, and they type their name to confirm.

1. In one write, the account is marked as erased, all its sessions end, and the visits below are owed.
2. The board tries to send a last letter with the receipt number. A temporary failure allows retries for up to a day from the request. The visits proceed meanwhile.
3. Each visit takes one page at a time. The board retries a place that does not answer.
4. The first clearing of the member object waits for the visits that need its contents. It keeps the visit list, the prints and portal details for later work and the sealed address while the letter waits.
5. Each place gets another visit a day later. Finding more to remove schedules another visit.
6. The board updates the [receipt](areas/leave.md) in `FILES` with dates and counts by store. It drops the temporary visit list when the work ends.

| Place | What the visit removes |
|---|---|
| `agent` | the portal connection, including any unfinished exchange |
| `letters-files` | the member’s references to files in letters and drafts |
| `prints` | the prints of the address, so that the same person can join again as a new member |
| `conferences` | the text, the files and the name of each post, the places in private conferences, the shared dates |
| `rooms` | the lines of talk, the places in rooms, the line of the Desktop |
| `people` | the name and the number in the messages, the dates and the blocks of other members |
| `directory` | the name and its words |
| `words` | the words of the posts |
| `desk` | the name, the words and the notes in the reports |
| `files` | the files and the uploads in progress |
| `exports` | the copies of the account |

A post that has answers keeps its place, and says « Message removed by its author ». A message that somebody already received belongs to its reader and is signed « Former member ».

## What stays

- A conference or chat room keeps its title until it ends. The founder’s name leaves. A conference loses its description when the departing member wrote it.
- The receipt, with a number of its own, dates and counts. It has no end date.
- The operator's log, which names members by a number. It has no end date.
- The number of a report, its dates, the reason chosen, the decision and the reason given for it, with no name. They have no end date. A name inside a reason becomes the number of the member, or “Former member” once the account has ended.
- The number of the account, with no name, in the emptied object of the member, the Directory, the search, the desk, and the conferences and rooms that the erase visited. Nothing late then writes the person again. It has no end date.
- The counts against abuse, for 31 days at most.
- The print of an address that the operator barred, until the operator opens it again.
- An item [sealed for the law](#sealed-cases), with the surrounding message and its files, until the sealed case expires.
- The print of a file sealed for the law has no expiry date. It closes other copies of the same file and names nobody. Reversing a mistaken hold can [release the print](../workers/bbs/src/ops/work.ts) when no other sealed case needs it.
- Live night copies made before the erase, until each copy reaches 30 days.

## Sealed cases

The desk counts 21 full days starting the day after the notice to the police. It schedules removal for the later of the end of those days and one day after the operator records the date. A late entry still leaves a day to take the copy. The operator can [correct the notice date](operator.md#an-item-that-may-harm-a-child) while the box exists. The expiry job releases the files and clears the box, names and notes. The case number and log remain.

## Recovery

During [recovery](operator.md#copies), the accounts erased since that night must be given to it. The object then erases them again. A restored member record can lack visits made since the copy. A later erase checks conferences and rooms in the tree and all members. Check hidden conferences and private rooms separately if the member first entered them in that interval. A copy of the desk has one limit: the name of somebody who left can stay in a reason that an operator typed about another member, because only the reports of that copy tell the desk which name to cover.

## What never leaves in a log

The [technical log](../hub-core/log.ts) accepts short codes, numbers, dates and route patterns. Its field checks exclude sentences and email addresses. A request log uses the matched pattern without the query string.

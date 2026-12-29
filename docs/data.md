# Data

This page lists what the board stores about its members, where, and for how long. It also explains what happens when a member copies or deletes their account.

The tables use the names from the code. `Person`, `Conference` and `Room`, for example, are Durable Objects, the small databases described in [How the board works](how-it-works.md#where-the-data-is-kept). For the complete list, with every reader and what a deletion removes, see the registers of [the board](../workers/bbs/stores.txt), [the stand-in](../workers/stand-in/stores.txt) and [Telemetry](../workers/telemetry/stores.txt). A script [builds the board’s register](../CONTRIBUTING.md#generated-lists) from the lists in each folder.

**On this page:** [What the board stores about a member](#what-the-board-stores-about-a-member) · [Email addresses](#email-addresses) · [Files](#files) · [Private messages](#private-messages) · [Copy an account](#copy-an-account) · [Delete an account](#delete-an-account) · [What stays](#what-stays) · [Sealed cases](#sealed-cases) · [After a recovery](#after-a-recovery) · [What the logs leave out](#what-the-logs-leave-out)

## What the board stores about a member

| What | Where | How long |
|---|---|---|
| Name, language, time zone and the day they joined | `Person` | Until the account is deleted |
| Email address | `Person`, encrypted. The secret that decrypts it is in the Worker `seal` | Until the account is deleted |
| Profile, settings, window positions, shortcuts and what they’ve read | `Person` | Until the account is deleted |
| Sessions, with the device and the times | `Person`, by the print of their secret | 90 days. A visit in the last 30 days gives 90 more, counted from that visit |
| Sign-in links | `Person`, by the print of their secret | Up to 24 hours. Signing out removes the link of that session. Ending another active session, or suspending the account, removes all the links that are waiting |
| Private messages, drafts and folders | `Person`, with one copy for each reader | Until the account is deleted. The trash is emptied after 30 days |
| Posts | The `Conference` where they were written | Until the account is deleted, or 30 days after somebody removes them |
| Announcements | The `Conference` where they were written | Until somebody removes them. In a member’s BBS, they’re deleted with their author’s account. Elsewhere, they stay without a name |
| Chat lines | The `Room` | 30 days. A busy room keeps only its latest 200,000 lines |
| Calendar dates and answers | `Person`, and the `Conference` that shares them | Until the account is deleted |
| Files | The bucket `FILES`, under a number that reveals nothing | As long as a draft, message, post, profile, BBS welcome page or case uses them |
| Name in the Directory | `Directory`. Members are listed only if they ask to be | Until the account is deleted |
| Words of the posts, for search | `Index` | As long as the post can be read |
| Reports and decisions | `Desk` | The text, names and files, for 180 days after the last decision. The member numbers, until the account is deleted. [What stays](#what-stays) lists the rest |
| Portal connection | `Person.agent` holds an encrypted key. `Person.agent-ending` follows the disconnections | Disconnecting or replacing the agent ends the connection. Work that is still waiting stays until the portal answers, or until the account is deleted if the board has no portal |
| Counts that prevent abuse | `Tries`, under the print of a network or an address, or under a member’s number | 31 days at most |
| Links sent to one address | `Person.tries/` | One day. Deleting the account clears it |
| The copy of an account that a member asked for | The bucket `FILES` | 7 days |
| Nightly backups of the live board | The bucket `COPIES` | 30 days |

A *print* is a code calculated from a value, such as an address. The board can compare two prints, but it can’t turn one back into the address.

[Telemetry](architecture.md#what-is-counted) stores totals, the versions of the board and when they ran, the time when counting began, and a number for each batch so it isn’t added twice. The batch numbers are deleted after an hour, and the versions 180 days after they were last used. The totals contain no member names or numbers, addresses, countries, message text or file names.

If somebody asks for a link but never chooses a name, their account is deleted 30 days after the last request.

## Email addresses

A member’s address is stored encrypted. The lists of operators and invited people hold addresses in plain text. On the practice board, the stand-in keeps the sample emails.

For each address, the Worker `seal` produces an encrypted version and a print. The board uses the print to find the member the next time they sign in. To send an email, the board gives the encrypted version to `seal`, the only Worker that can decrypt it. [Service access](../SECURITY.md#service-access) lists the settings that protect this step.

## Files

The board accepts PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV and MP4. It recognizes the type from the first bytes of the file. If the extension is unknown or doesn’t match, the upload can be refused. The board adds a missing extension, and corrects the extension of an image that names another image type.

The board stores the bytes it receives. Before a photo leaves the device, the page tries to remove what the camera wrote in it, such as the place, the date and the model. If the page can’t read a photo, the photo is sent as it is and the page says so. Other files keep this information, so a video can still show where it was filmed.

For each [download](areas/files.md), the board checks that the person can see the message or page that contains the file. Only the owner can open a file attached to a draft. An operator can open a file in a report that isn’t sealed, and the desk logs it, except for profile files.

## Private messages

Private messages aren’t end-to-end encrypted. The operator has no screen that lists them. If a member reports a message, the operator can open that message only, without the rest of the conversation, and it’s written in the log. The same goes for a post in a hidden conference and a line in a private room.

## Copy an account

A member asks for a copy in [Settings](areas/leave.md). To download it, they must have signed in within the last 12 hours. The copy is a ZIP file that contains a page to read (`index.html`), the same content for a program to use (`data.json`), and the member’s files. If an agent is connected, the copy gives the date of the connection but leaves out its key.

## Delete an account

A member deletes their account in Settings. They must have signed in within the last 12 hours, and they type their name to confirm.

1. The board marks the account as deleted, ends all its sessions and lists the places to clean up. All of this is saved in one operation.
2. It tries to send a last email with a receipt number. If the email service has a temporary problem, the board can keep trying for up to a day after the request. The cleanup goes on in the meantime.
3. It cleans up each place, one page of records at a time. If a place doesn’t answer, the board tries it again.
4. The member’s own database is cleared once the other places no longer need it. Until then, it keeps the list of places, the prints and the portal details. It also keeps the encrypted address while the email is waiting.
5. A day later, the board goes through every place again. If it finds something more to remove, it plans another round.
6. It updates the [receipt](areas/leave.md) in `FILES` with the dates and the number of records removed. When the work is finished, it deletes the list of places.

| Place | What is removed |
|---|---|
| `agent` | The portal connection, including any exchange that wasn’t finished |
| `letters-files` | The member’s links to the files in their messages and drafts |
| `prints` | The prints of the address, so the same person can join again as a new member |
| `conferences` | The text, files and name of each post, the member’s access to private conferences, and the shared dates |
| `rooms` | The chat lines, the member’s access to rooms, and the connection of their Desktop |
| `people` | The name and number in other members’ messages, dates and block lists |
| `directory` | The name, and the words used to find it |
| `words` | The words of the posts |
| `desk` | The name, the text and the notes in the reports |
| `files` | The files, and the uploads in progress |
| `exports` | The copies of the account |

A post that has replies keeps its place and says « Message removed by its author ». A message that somebody already received belongs to that person, and is signed « Former member ».

## What stays

- The title of a conference or chat room, until it ends. The founder’s name is removed. The description is removed too if the departing member wrote it.
- The receipt, with its own number, the dates and the counts. It has no end date.
- The operator’s log, which refers to members by number. It has no end date.
- For each report, its number, its dates, the reason chosen, the decision and the operator’s reason, without a name. They have no end date. A name inside a reason is replaced by the member’s number, or by “Former member” once the account has ended.
- The number of the account, without a name, in the emptied `Person`, the Directory, the search index, the desk, and the conferences and rooms that were cleaned up. It prevents anything that arrives late from recreating the member. It has no end date.
- The counts that prevent abuse, for 31 days at most.
- The print of an address that an operator barred, until the operator lets it back in.
- An item [sealed for the law](#sealed-cases), with the message around it and its files, until the sealed case expires.
- The print of a file sealed for the law, which has no end date. It blocks other copies of the same file and names nobody. If the item was sealed by mistake, the print [can be removed](../workers/bbs/src/ops/work.ts) when no other sealed case needs it.
- Nightly backups of the live board made before the deletion, until each one is 30 days old.

## Sealed cases

The desk counts 21 full days starting the day after the notice to the police. It schedules removal for the later of the end of those days and one day after the operator records the date. A late entry still leaves a day to take the copy. The operator can [correct the notice date](operator.md#an-item-that-may-harm-a-child) while the box exists. The expiry job releases the files and clears the box, names and notes. The case number and log remain.

## After a recovery

A backup can bring back something that was deleted after it was made. When you [restore an object](operator.md#backups), give it the list of accounts deleted since that night, and it deletes them again.

Two limits remain:

- A restored member record may not know about conferences and rooms that the member entered after the backup. If the member later deletes their account, the board checks every conference and room in its list, and every member. Check hidden conferences and private rooms yourself if the member first entered them after the backup.
- In a restored desk, the name of a person who left can stay inside a reason that an operator wrote about somebody else. The desk only knows which names to hide from the reports in that backup.

## What the logs leave out

The [technical log](../hub-core/log.ts) only accepts short codes, numbers, dates and route patterns. Its checks refuse sentences and email addresses. For a request, it writes the pattern of the address, without anything the visitor typed after the question mark.

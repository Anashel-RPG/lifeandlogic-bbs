# Interface kit

These are the building blocks of every window: buttons, lists, forms, requests and live updates. Use them when you build or change a screen. To find the screen you want to change, start with [the area guides](../../../../docs/areas/README.md).

Four rules apply everywhere:

- Import from the file itself, for example `import { h } from '../kit/dom'`.
- Pass text as text, never as HTML. The [content policy](../../../../SECURITY.md#sessions-and-content) blocks inline scripts and styles.
- Use the [shared style sheets](../looks/README.md).
- Pass `win.signal` to requests, listeners and controls, so they stop when the window closes. After any wait, check the signal before you draw in the window.

## Example: a MailBox screen

```ts
import type { Drawn, Screen, Win } from '../kit/types';
import { call } from '../kit/api';
import { bands, rowList } from '../kit/controls';
import { tellTrouble } from '../kit/ask';
import { open } from '../kit/port';
import { size, when } from '../kit/words';

const COLUMNS = [{ key: 'who', label: 'Name' }, { key: 'size', label: 'Size' }, { key: 'subject', label: 'Subject' }, { key: 'at', label: 'Date' }];
async function fill(win: Win): Promise<Drawn> {
  bands(win, { tools: 'compose reply next flag', summary: ['MailBox', 'Life and Logic BBS'], bottom: 'Life and Logic BBS' });
  const list = rowList({ label: 'Messages', columns: COLUMNS, many: true, signal: win.signal, empty: 'No messages found.', open: (id) => open('read', { id: id.slice(7) }) });
  win.body.append(list.node);
  const refresh = async (): Promise<void> => {
    try {
      const { rows } = await call('GET /api/mail', {}, {}, { signal: win.signal });
      list.draw(rows.map((r) => ({ id: `letter:${r.id}`, icon: 'message', unread: r.unread, cells: [r.who, size(r.size), r.subject, when(r.at)] })));
    } catch (e) { tellTrouble(win, e); }
  };
  await refresh();
  return { wants: ['mail'], refresh, chosen: list.chosen, focus: list.focus };
}
```

## `dom.ts`: create and update elements

```ts
h(tag, props?: Props | null, ...children: Kid[]): HTMLElementTagNameMap[tag]
//   props: class · data: { go: 'send', item: 'letter:4' } · style: { left: '3px' } · on: { click: fn } · 'aria-label', name, type, href… as they are
//   value, checked, selected and disabled are set as properties. null, undefined and false leave the attribute out, except `aria-…`, where false is written « false »
//   Kid = Node | string | number | null | undefined | false | Kid[]
on(node, 'keydown', (e) => …, signal)                 // a listener that stops when the window closes: pass win.signal
replace(list, nodes, { stick?, key? })                // redraws a list. A row with the same `data-item` keeps its node, focus, selection and scroll. stick: stays at the bottom (chat)
say('New message from Mara Chen')                     // screen readers say it (#say), and the focus doesn't move
```

When `replace` keeps a row, it also keeps the listeners of its first drawing. Put your listeners on the list instead, and find the row with `closest('[data-item]')`.

## `api.ts`: send requests

```ts
call(door, where, input?, how?): Promise<Out>          // typed by shapes/doors.ts
//   call('GET /api/mail/:id', { id })   call('GET /api/people', {}, { q })   call('PUT /api/files/:id/parts/:n', { id, n }, blob, { signal })
//   how: { signal, once, through }. `once`: the id of a write that you may send again. `through`: send it even if the person chose to work offline
troubleOf(error): Trouble | null                       // null: the window closed, or the error comes from our own code
wordsFor(error, own?: Partial<Record<string, string>>): string   // the sentence to show. `own` adds your own sentences by reason: { taken: 'Somebody has this name.' }
whyOf(error): string                                   // 'taken', 'reader'… or ''
isOff(error): boolean                                  // no connection, or the person chose to work offline
```

**Errors.** The [request helper](../../../../hub-core/page/request.ts) reports service and network failures as `Trouble`, with `kind`, `code`, `status`, `data` and `uncertain`. Other exceptions, such as a cancelled request, aren’t changed. The code comes from one of two places:

- The board answers `BAD_REQUEST`, `SIGN_IN`, `CLOSED`, `NOT_FOUND`, `CHANGED`, `TOO_LARGE`, `WAIT` or `TRY_AGAIN`.
- The page itself reports codes such as `OFFLINE`, `TIMEOUT` or `BAD_ANSWER`. `NOT_SENT` means that something other than the board answered 403. Keep the person’s text.

**New attempts.** The helper tries a slow JSON read once more. It never repeats a write, a stream or a file on its own. If you don’t know whether a write arrived, send it again with the same identifier.

**Offline copies.** [The page](api.ts) saves the answers of 18 of the 48 GET requests in the [table of requests](../../src/shapes/doors.ts), and can show them when the board is slow or can’t be reached. If there’s no copy, show the error.

## `store.ts`: what all the windows share

```ts
hello, desk, tree, marks, online      // cells: .get()   .set(next)   .watch((now) => …, signal), called at each change but not immediately
//   hello: Hello | null · desk: DeskView | null (null for a visitor) · tree: Tree | null · marks: ReadonlyMap<conference, Mark>
//   online: { on, chosen, waiting }. on: the board can be reached. chosen: the person chose « Work Offline ». waiting: messages not sent yet
me(): Me | null      settings(): Settings (also for a visitor)      changeSettings({ single: true }): Promise<void>   // shown right away, then saved with PUT
blocked: Cell<ReadonlySet<string>>    isBlocked(num): boolean                          // their posts and chat lines are folded. After blocking somebody, call askDesk()
askHello()  askDesk()  askTree(v?)    // read them again now. Live updates do it automatically. In « Work Offline », they read the saved copies.
                                      // A page that opens still asks `/api/hello` once, and a session that has ended is removed from the device

unreadOf(conference): number          isUnread(conference, n): boolean         nextUnread(conference, after?): number | null
markRead(conference, ...n)            // call it each time a message is opened. The first time is written in the History, even after « Mark All Read »
markUnread(conference, ...n)             markAll(conference)      // shown everywhere right away, then sent to the board in groups
mine(): string                           // the member whose data is on this device. Empty for a visitor or a suspended member. Name what you store `bbs.<what>.<number>…`,
                                         // so it's removed with the session. Before a late write, check that `noted('me')` is still this number
lostWaiting(): number                    // after a session ends: how many unsent messages were removed with it
sendMarks()                              // send now, and wait for what's in progress. Before a sign-out, call it twice, because the second call sends the rest
newest(conference): number            conferences(): Place[]                   // the public tree and my private conferences: { id, name, parent, icon, kind, open, about, order, last, at }
tell('mail')                          onTold((word) => …, signal)              // refreshes the windows that listen for this word. Call it after your own write
```

The words are `mail` `desk` `board` `dates` `conf:<id>` `room:<id>` `rights:<id>` `online`, and `invited` `report` `export` `notice` `waiting`.

A post that nobody can read, because it was removed or refused, counts as unread until it’s marked. The conference window calls `markRead` when it displays one.

## `lines.ts`: live updates

```ts
startLines()                                           // the shell, once
follow(wants, signal, talk?)                           // the shell calls it for each window. `conf:<id>` and `room:<id>` open one connection, shared by all the windows
hereAt(conference): number | undefined                 // about how many connections it had at the last update. Undefined: fewer than a hundred
//   a room passes talk = { after: () => lastNumber, heard: (said: RoomSays) => void } from its own fill(), and receives each message
```

After a break, each connection waits for a different time before it tries again, so they don’t all return at once. The wait is a few seconds on a small board, and up to 34 seconds on a board with 100,000 connections. It ends early if the person clicks, presses a key or returns to the page, or if you call `follow()`.

When a room reconnects, it first sends the [lines that were missed](../../../../docs/areas/chat.md). Combine them by their number `n`, because the same line can arrive twice.

## `offline.ts`: messages waiting to be sent

```ts
sendDraft(draft: Draft, { saved? }?): Promise<Gone>    // saved: the board already has exactly this text.
                                                       // { state: 'sent', sent } or { state: 'waiting' }: the queue tries again when it can. A refusal is thrown, and you must keep the text
waiting: Cell<readonly Waiting[]>                      // { id, title, to, at, state: 'waiting' | 'leaving' | 'returned', why, draft, kept? }
                                                       // kept: false if this browser can't save anything. The shell then asks the person to keep the page open until it's sent
takeBack(id): Promise<Draft | null>                    // takes it out of the queue, to edit or discard it
owes(count: () => number): void                        // each area calls it once: how many of its texts exist only on this device, outside any window. « Sign Out » shows the number and asks first
owed(): Promise<{ messages, drafts }>                  // what signing out now would delete
workOffline(yes: boolean): Promise<void>               // the person's choice. `false` reconnects, then sends everything in order
leaveDevice(): Promise<void>                           // at sign-out: removes all the member's data from this device
startOffline()   rowOf()                               // the shell: once before the first request, then once the board has said who is signed in
```

The [mail guide](../../../../docs/areas/mail.md) says when a message is returned to its writer.

## `again.ts`: the end of a session

When a session ends for any reason, the shell closes every window without asking and reloads the page. This removes the member’s data from the screen and from the page’s memory.

If your window contains text that somebody typed, return `last()` beside `leaving` to say what happened to it: `'saved'`, `'lost'` or `''`. Without `last()`, unsaved text in a field counts as lost, and the next page tells the person.

```ts
ending(async () => { … startPage('/#open=receipt') })  // for an action that ends the session and then shows a page of its own. The shell waits for it
startPage(address)                                     // reloads the page at this address. The first call wins
```

## `controls.ts`: buttons, forms and lists

```ts
button(go, label, { main?, class?, disabled?, press?, data? })      // data-go: the shell runs this command. `press`: runs your own function instead, and `go` is still its name
form(...kids)   bar(...kids)   panelhead(icon, title, note?)   note(text)
field(name, label, value?, { type?, max?, required?, hint?, list?, auto? })   area(name, label, value?, { max?, required? })
check(name, label, checked?)   radios(name, label, options, value)   choice(name, label, options, value)   // options: [value, label, more?][]
values(form): Record<string, string | boolean>                       // by `name`
wrong(form, name, sentence)                                          // shows the sentence under the field, reads it aloud and moves the focus there. An empty sentence removes it
table(label, heads, rows)                                            // rows of Kid[]
bands(win, { tools?: 'compose reply', summary?: [left, right], bottom?, brief? })      // .toolbar and .summary before win.body, text in .bottom.
//   brief: small text under the title on a phone, in place of the summary and the bottom. '' means nothing to add. Other screens ignore it
//   Call it again to change them. Parts whose text is the same stay in place and keep the focus
rowList(p) · iconGrid(p) · treeList(p): List
//   p: { label, signal, open?(id), columns?, sort?, sorted?(sort), many?, chose?(ids), more?(), empty?, picks?, class?, stick?, spreads?(id, open) }
//   without `open`, the shell runs the command « open » with the selected rows
//   Column: { key, label, plain? }   Sort: { by, down }
//   Row: { id, cells: Kid[], icon?, unread?, state?, say?, class? }. For a grid: { id, cells: [name], icon, unread }. For a tree, flat: + { parent, spread? }, and unread is a number
//   List: { node, draw(rows), chosen(), choose(ids), focus(), sort() }
divider()                                                            // put it just after the grid. The shell handles dragging, the keyboard and the saved position
tabs(label, [[id, label]…], value, chose, signal)                    // you provide the panels: { node, show(id), shown() }
```

- **Sorting.** If you give `columns`, `rowList` draws the headings. When somebody clicks one, it calls `sorted(sort)`. Ask the board for the list in that order, or sort the rows you have, then call `draw`.
- **Keyboard.** Tab stops once on the whole list. Arrow keys, Home, End, letters, Space, Enter, Shift, and Ctrl or ⌘ all work inside it. If the setting `single` is on, one click opens a row.
- **Selecting only.** With `picks: true`, a click selects a row and never opens it. The Directory uses this when it’s opened from a draft.
- **Long lists.** `more()` is called when the person gets near the end. Draw the old rows together with the new ones, and return the promise. If the next page doesn’t arrive, the list asks for it again when the person scrolls.
- **Enter in a field** presses the main button of the window. The shell takes care of it.
- **Status.** A row says « Unread » automatically when `unread` is true. For any other status, put its word in a cell: `h('span', { class: 'badge', data: { state: 'pending' } }, 'waiting for approval')`.
- **Loading, empty or failed lists** use the classes `.busy`, `.empty` and `.fault`, described in `app/looks/README.md`.

## `icons.ts`, `ask.ts`, `port.ts`, `words.ts`, `text.ts`: icons, questions, commands and text

```ts
glyph(kind, { flag?, place? })       // place: 'object' | 'toolbar' | 'title'. kind: a key of art/roles.ts
useIcons(set)                        // the shell

ask({ title, text, choices: [['send', 'Send'], ['keep', 'Keep'], ['discard', 'Discard']], main?: 'send', danger?: 'discard' }): Promise<string | null>   // null: Escape
tellTrouble(win, error, own?)        // shows the sentence in the window and reads it aloud (`win.status`). Does nothing if the window is closed
tellBriefly(win, sentence, ms?)      // a short message that disappears after five seconds, unless something else has replaced it
unsaved(win, { more?, title?, text?, leave?, stay? }?): { changed(), leaving, close() }     // for windows with unsaved text, explained below

open(kind, given?, { from? })   run(name, place?)   front()   windows()   closeAll()   word(name): { label, icon }     // provided by the shell when it starts

when(at) « 8:12 AM » today, « Dec 16 » this year, « Dec 16, 2024 »   full(at) with the hour   hour(at)   day(at)   until(at) « in 5 minutes »
size(bytes) « 1K », « 2.4 MB »   count(n, 'file', 'files')   number(n)   nameOf(person) « Former member » when the account is gone   answerTitle('Re: Tide') « Re(2): Tide »
bodyOf(text): HTMLElement            // `.text`: paragraphs, quotes « > », and links that show their full address
person(ref)                          // a button that opens the profile, or plain text for a former member
```

### A window with text that isn’t saved

Escape, the close box and **Sign Out** all close a window. If it contains unsaved text, the window asks first: « Leave without saving? », « Do Not Save », « Go Back ».

```ts
const typed = unsaved(win);            // call it once the fields have their first values. If the window redraws them, call it again and return `leaving: () => typed.leaving()`
await typed.close();                   // after a save, instead of win.close(). It closes without asking
return { leaving: typed.leaving };     // from fill(). A « Cancel » button made with `button('close', 'Cancel')` also asks if there's unsaved text
// more: () => string                  // what was chosen outside the fields, such as names or a picture
// For a chat line: { title: 'Leave without sending?', text: 'What you typed in this window is not sent.', leave: 'Do Not Send' }
```

The window doesn’t ask if the text is back to what it was, if only spaces were added around it, or if the field is a search field.

### Names typed in a field

When somebody types a name, it turns into a label right away, while the board looks it up. The label then shows the person who was found, or what went wrong. `naming.ts` contains this logic without any display code.

```ts
const labels = new Labels<Addressee>({ look, same, changed, failed });   // look(name): Promise<{ one } | { wrong: 'nobody' | 'several' | 'later', say, from? }>
labels.put(['Mara Chen'])
const added = labels.add(people)
const removed = labels.remove(key)
labels.again()
const { list, found, open, typed } = labels
await labels.settle()                  // waits for the lookups to finish. True: every label is a person who was found
```

For a complete field, use `namesField(win, 'to', 'To', changed, { only, words, hint })` in `mail/names.ts`.

## To look at one screen

[The stage tool](../../../../tools/stage.mjs) builds the page, opens one window in a hidden browser with sample answers, and saves a picture of it. Its first lines list the options.

```
node tools/stage.mjs mail --open read --id l-1 --look office --size 960x680 --out read.png
```

- **Sample answers** come from `test/<area>-page/answers.mjs` or `test/<area>/answers.mjs`, which exports `default (method, path, input) => value | { status, body }`. For everything it leaves out, such as `hello`, `desk` and `board`, the tool uses `tools/stage/world.mjs`.
- **Actions** come from a file that you give with `--do file.mjs`. It exports `default async ({ page, line }) => …`, where `page` is a Playwright page. To send a live update, call `line('/api/line', { say: 'mail', unread: 3 })`.

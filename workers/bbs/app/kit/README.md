# The kit of the page

Every screen is built with these pieces. Import from the file itself, for example `import { h } from '../kit/dom'`. The shell supplies the window commands through the kit.
Supply words as text. The [page policy](../../../../SECURITY.md#sessions-and-content) restricts markup and inline styles. Use the [shared sheets](../looks/README.md).

Start with the [area index](../../../../docs/areas/README.md) to find the screen. Pass `win.signal` to requests, listeners and controls so closing the window ends their work. Check the signal after a wait before drawing into the window.

## A MailBox screen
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

## `dom.ts`
```ts
h(tag, props?: Props | null, ...children: Kid[]): HTMLElementTagNameMap[tag]
//   props: class · data: { go: 'send', item: 'letter:4' } · style: { left: '3px' } · on: { click: fn } · 'aria-label', name, type, href… as they are
//   value, checked, selected and disabled are set as properties. null, undefined and false leave the attribute out. An `aria-` value false is written « false »
//   Kid = Node | string | number | null | undefined | false | Kid[]
on(node, 'keydown', (e) => …, signal)                 // a listener that ends with the window: give win.signal
replace(list, nodes, { stick?, key? })                // draws a list again. Same `data-item` = same node kept, with its focus, choice and scroll. stick: stays at the bottom (talk)
say('New message from Mara Chen')                     // read aloud (#say), without moving the focus
```
Listeners inside a row that `replace` keeps are those of the first drawing: put them on the list and read `closest('[data-item]')`.

## `api.ts`
```ts
call(door, where, input?, how?): Promise<Out>          // typed by shapes/doors.ts
//   call('GET /api/mail/:id', { id })   call('GET /api/people', {}, { q })   call('PUT /api/files/:id/parts/:n', { id, n }, blob, { signal })
//   how: { signal, once, through }. `once`: the id of a write that you may send again. `through`: also when the person works offline
troubleOf(error): Trouble | null                       // null: the window closed, or a fault of our own code
wordsFor(error, own?: Partial<Record<string, string>>): string   // the sentence for a person. `own` adds yours by « why » or by word: { taken: 'Somebody has this name.' }
whyOf(error): string                                   // 'taken', 'reader'… or ''
isOff(error): boolean                                  // no network, or the person works offline
```
The [request helper](../../../../hub-core/page/request.ts) reports service and network failures as `Trouble` with `kind`, `code`, `status`, `data` and `uncertain`. Other exceptions pass through, including cancellation. A code can be a door word (`BAD_REQUEST`, `SIGN_IN`, `CLOSED`, `NOT_FOUND`, `CHANGED`, `TOO_LARGE`, `WAIT` or `TRY_AGAIN`) or a local code such as `OFFLINE`, `TIMEOUT` or `BAD_ANSWER`. For `NOT_SENT`, a 403 outside the usual board response, keep the text.

A slow ordinary JSON read gets one retry. Writes, streams and blob reads get none from this helper. For an uncertain write, reuse its identifier. [The page](api.ts) selects 18 of the 48 GET entries in the [typed table](../../src/shapes/doors.ts) for offline copies. A slow or offline request can use an available copy. Without one, show the failure.

## `store.ts`: what the whole page shares
```ts
hello, desk, tree, marks, online      // cells: .get()   .set(next)   .watch((now) => …, signal), called at each change and not at once
//   hello: Hello | null · desk: DeskView | null (null for a visitor) · tree: Tree | null · marks: ReadonlyMap<conference, Mark>
//   online: { on, chosen, waiting }. on: the board can be reached. chosen: « Work Offline ». waiting: messages that wait to leave
me(): Me | null      settings(): Settings (also for a visitor)      changeSettings({ single: true }): Promise<void>   // shows at once, then PUT
blocked: Cell<ReadonlySet<string>>    isBlocked(num): boolean                          // their posts and lines are folded. After a block, call askDesk()
askHello()  askDesk()  askTree(v?)    // ask again now. The lines do it by themselves. In « Work Offline » they read the copies,
                                      // and a page that opens asks `/api/hello` once: a session that is over leaves the device

unreadOf(conference): number          isUnread(conference, n): boolean         nextUnread(conference, after?): number | null
markRead(conference, ...n)            // call it at each opening: the first one is written in the History, even after « Mark All Read »
markUnread(conference, ...n)             markAll(conference)      // at once everywhere, then to the server in groups
mine(): string                           // whose things this device keeps. Empty for a visitor and a suspended member. Name what you store `bbs.<what>.<number>…`:
                                         // it then leaves with the session. Before a late write, look that `noted('me')` is still this number
lostWaiting(): number                    // after the end of a session: the messages that still waited here, and left with it
sendMarks()                              // now, and waits for what is on its way. Before a sign-out, call it twice: the second one takes the rest
newest(conference): number            conferences(): Place[]                   // the tree and my closed ones: { id, name, parent, icon, kind, open, about, order, last, at }
tell('mail')                          onTold((word) => …, signal)              // makes the windows that want this word ask again. After your own write, tell its word
```
Words: `mail` `desk` `board` `dates` `conf:<id>` `room:<id>` `rights:<id>` `online`, and `invited` `report` `export` `notice` `waiting`.

A post that can never be read (removed, refused) counts as unread until somebody says otherwise: a conference window calls `markRead` for it when it shows it.

## `lines.ts`
```ts
startLines()                                           // the shell, once
follow(wants, signal, talk?)                           // the shell calls it for each window. `conf:<id>` and `room:<id>` open a line, one for all the windows
hereAt(conference): number | undefined                 // about how many lines hear it, at its last word. Undefined: fewer than a hundred
//   a room gives talk = { after: () => lastNumber, heard: (said: RoomSays) => void } from its own fill(), and gets each message of the line
```
After a cut, each line comes back at its own moment: a few seconds on a small board, up to 34 on one of 100,000 lines. A press, a key, `follow()` or a return to the page ends the wait.
On reconnect the room sends [recent missed lines](../../../../docs/areas/chat.md) first. Merge them by number `n` because the same one can arrive twice.

## `offline.ts`
```ts
sendDraft(draft: Draft, { saved? }?): Promise<Gone>    // saved: the board already has exactly this text.
                                                       // { state: 'sent', sent } or { state: 'waiting' }: the queue retries when it can. A refusal is thrown, and the text is yours to keep
waiting: Cell<readonly Waiting[]>                      // { id, title, to, at, state: 'waiting' | 'leaving' | 'returned', why, draft, kept? }
                                                       // kept: false when this browser keeps nothing. The shell then tells the person to keep the page open until it has left
takeBack(id): Promise<Draft | null>                    // out of the row, to write again or to discard
owes(count: () => number): void                        // an area, once: how many of its texts only this device has and no window shows. « Sign Out » asks first, with the number
owed(): Promise<{ messages, drafts }>                  // what a sign-out would delete now
workOffline(yes: boolean): Promise<void>               // the choice of the person. `false` connects, then sends in order
leaveDevice(): Promise<void>                           // at sign-out: nothing of the member stays on this device
startOffline()   rowOf()                               // the shell: once before the first call, then once the board has said who is here
```

See the [mail guide](../../../../docs/areas/mail.md) for the conditions that return a message to the writer.

## `again.ts`: the end of a session
Whatever ends a session, the shell closes every window with no question and starts the page again. Nothing of the member stays on the screen or in the memory of the page.
A window that keeps its own text says what became of it with `last()`, beside `leaving`: `'saved'`, `'lost'` or `''`.
Without it, a text that stands in a field and is not saved is lost. The next page says it in one sentence.
```ts
ending(async () => { … startPage('/#open=receipt') })  // an act of yours that ends the session and has its own page to show next. The shell waits for it
startPage(address)                                     // the page starts again at this address. The first call decides
```

## `controls.ts`
```ts
button(go, label, { main?, class?, disabled?, press?, data? })      // data-go: the shell runs the command. `press`: your own act, and `go` stays its name
form(...kids)   bar(...kids)   panelhead(icon, title, note?)   note(text)
field(name, label, value?, { type?, max?, required?, hint?, list?, auto? })   area(name, label, value?, { max?, required? })
check(name, label, checked?)   radios(name, label, options, value)   choice(name, label, options, value)   // options: [value, label, more?][]
values(form): Record<string, string | boolean>                       // by `name`
wrong(form, name, sentence)                                          // under the field, read aloud, focus on it. An empty sentence takes it away
table(label, heads, rows)                                            // rows of Kid[]
bands(win, { tools?: 'compose reply', summary?: [left, right], bottom?, brief? })      // .toolbar and .summary before win.body, text in .bottom.
//   brief: what a phone writes small under the title, in place of the summary and of the bottom. '' says that there is nothing to add. Other screens show nothing of it
//   Call it again to change them: the parts whose words are the same stay, with the focus on them
rowList(p) · iconGrid(p) · treeList(p): List
//   p: { label, signal, open?(id), columns?, sort?, sorted?(sort), many?, chose?(ids), more?(), empty?, picks?, class?, stick?, spreads?(id, open) }
//   without `open`, the shell runs the command « open » with the chosen rows
//   Column: { key, label, plain? }   Sort: { by, down }
//   Row: { id, cells: Kid[], icon?, unread?, state?, say?, class? }. For a grid: { id, cells: [name], icon, unread }. For a tree, flat: + { parent, spread? }, and unread is a number
//   List: { node, draw(rows), chosen(), choose(ids), focus(), sort() }
divider()                                                            // put it just after the grid: the shell gives it the drag, the keys and its memory
tabs(label, [[id, label]…], value, chose, signal)                    // the panels are yours: { node, show(id), shown() }
```
- `rowList` draws the headings `.cols` when it has `columns`. `sorted(sort)` hears a press: ask the server again with that sort, or sort what you hold, then `draw`.
- A list has one stop for Tab. Arrow keys, Home, End, letters, Space, Enter, Shift and Ctrl or ⌘ work. One click opens when the setting `single` says so.
- `picks: true`: a click never opens, it only chooses (the Directory opened from a draft).
- `more()` is called when the end of the list comes near. Draw the rows you had with the new ones. Give its promise back: a page that did not come is asked for again when the person scrolls.
- Enter in a field presses the button with `main` of the window: the shell does it.
- A row says « Unread » by itself when `unread` is true. Another state needs its word in a cell: `h('span', { class: 'badge', data: { state: 'pending' } }, 'waiting for approval')`.
- A list that waits, that is empty or that failed: the classes `.busy`, `.empty`, `.fault` of `app/looks/README.md`.

## `icons.ts`, `ask.ts`, `port.ts`, `words.ts`, `text.ts`
```ts
glyph(kind, { flag?, place? })       // place: 'object' | 'toolbar' | 'title'. kind: a key of art/roles.ts
useIcons(set)                        // the shell

ask({ title, text, choices: [['send', 'Send'], ['keep', 'Keep'], ['discard', 'Discard']], main?: 'send', danger?: 'discard' }): Promise<string | null>   // null: Escape
tellTrouble(win, error, own?)        // the sentence in the window, read aloud (`win.status`). A closed window says nothing
tellBriefly(win, sentence, ms?)      // a word that passes: it leaves after five seconds, unless something else is written there by then
unsaved(win, { more?, title?, text?, leave?, stay? }?): { changed(), leaving, close() }     // « something was typed here », below

open(kind, given?, { from? })   run(name, place?)   front()   windows()   closeAll()   word(name): { label, icon }     // the shell's, given at the start

when(at) « 8:12 AM » today, « Dec 16 » this year, « Dec 16, 2024 »   full(at) with the hour   hour(at)   day(at)   until(at) « in 5 minutes »
size(bytes) « 1K », « 2.4 MB »   count(n, 'file', 'files')   number(n)   nameOf(person) « Former member » when the account is gone   answerTitle('Re: Tide') « Re(2): Tide »
bodyOf(text): HTMLElement            // `.text`: paragraphs, quotes « > », links that show their whole address
person(ref)                          // a button that opens the profile, plain text for a former member
```

### A window where somebody types
Escape, the close box and Sign Out close a window. One where something was typed asks first: « Leave without saving? », « Do Not Save », « Go Back ».
```ts
const typed = unsaved(win);            // once the fields of win.body have their first values. The window draws them again? `typed = unsaved(win)` again, and give `leaving: () => typed.leaving()`
await typed.close();                   // after a save, in place of win.close(): nothing is asked
return { leaving: typed.leaving };     // from fill(). A « Cancel » that is `button('close', 'Cancel')` asks too when something was typed
// more: () => string                  // what was chosen outside the fields: names, a picture
// For a line of chat: { title: 'Leave without sending?', text: 'What you typed in this window is not sent.', leave: 'Do Not Send' }
```
A text put back as it was, a space around it and a word to search ask nothing.

### Names that somebody types
`naming.ts` has no page in it. A typed name leaves the field at once and waits as a label. The board's answer makes it somebody, or a fault that stands on the label.
```ts
const labels = new Labels<Addressee>({ look, same, changed, failed });   // look(name): Promise<{ one } | { wrong: 'nobody' | 'several' | 'later', say, from? }>
labels.put(['Mara Chen'])
const added = labels.add(people)
const removed = labels.remove(key)
labels.again()
const { list, found, open, typed } = labels
await labels.settle()                  // waits for the labels that wait. True: each one is somebody
```
For a whole field, use `namesField(win, 'to', 'To', changed, { only, words, hint })` in `mail/names.ts`.

## To look at one screen
[The stage tool](../../../../tools/stage.mjs) builds the page, opens one window in a hidden and silent browser over invented answers, and writes the picture. Its first lines give the options.
```
node tools/stage.mjs mail --open read --id l-1 --look office --size 960x680 --out read.png
```
`test/<area>-page/answers.mjs` (or `test/<area>/answers.mjs`) exports `default (method, path, input) => value | { status, body }`.
What it leaves out (hello, desk, board) comes from `tools/stage/world.mjs`. `--do file.mjs` exports `default async ({ page, line }) => …`, a Playwright page. `line('/api/line', { say: 'mail', unread: 3 })` speaks on a line.

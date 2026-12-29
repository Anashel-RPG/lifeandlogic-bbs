// follows: owner, simple
// The windows that name a folder and that move something into one, and the acts on what is chosen in MailBox.
import type { Folder, UnsentRow } from '../../src/shapes/mail';
import { call, troubleOf, wordsFor } from '../kit/api';
import { ask, tellTrouble, unsaved } from '../kit/ask';
import { bar, button, choice, field, form, note, values, wrong } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open } from '../kit/port';
import { me, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { discardNow, sweep } from './drafts';
import { knownFolders } from './list';
import { paths } from './rows';
import { heldAt } from './shelf';
import { MAIL as W } from './words';

/** The window is drawn at once with the folders that this page knows, so that no letter is lost. `came` hears the board's own list. */
function folders(win: Win, came: (all: readonly Folder[]) => void): readonly Folder[] {
  call('GET /api/mail/folders', {}, undefined, { signal: win.signal }).then(({ rows }) => {
    knownFolders.clear();
    for (const f of rows) knownFolders.set(f.id, f);
    came(rows);
  }).catch((e: unknown) => { if (!win.signal.aborted) tellTrouble(win, e); });
  return [...knownFolders.values()];
}
type Place = readonly [id: string, path: string];
/** New lines in a list of folders. What it shows stays chosen when it is still there. */
function offer(list: HTMLSelectElement, places: readonly Place[], first: string): void {
  const now = places.some(([id]) => id === list.value) ? list.value : first;
  list.replaceChildren(...places.map(([value, path]) => h('option', { value }, path)));
  list.value = now;
}
const idsOf = (items: readonly string[], ...kinds: readonly string[]): readonly string[] => items.filter((i) => kinds.includes(i.split(':')[0]!)).map((i) => i.slice(i.indexOf(':') + 1));

/** A new folder, or a new name for one. */
function name(win: Win): Drawn {
  const { rename, parent = '' } = win.given, places = (all: readonly Folder[]): readonly Place[] => [['', W.title], ...paths(all).map(({ id, path }) => [id, path] as const)];
  let picked = false, typed = unsaved(win);
  const all = folders(win, (now) => {
    const old = now.find((f) => f.id === rename), entry = page.querySelector('input')!, untouched = !typed.changed();
    if (!was && old && !entry.value) { entry.value = old.name; entry.select(); }
    offer(list, places(now), '');
    if (!picked && now.some((f) => f.id === parent)) list.value = parent;
    // What the board just filled in was not typed by the person.
    if (untouched) typed = unsaved(win);
  });
  const was = all.find((f) => f.id === rename), inside = choice('parent', W.folderIn, places(all), parent), list = inside.querySelector('select')!,
    page = form(field('name', W.folderName, was?.name ?? '', { max: 60 }), rename ? null : inside,
    bar(button('close', W.cancel), button('keep-folder', rename ? W.renameIt : W.create, { main: true, press: () => void keep() })));
  let going = false;
  async function keep(): Promise<void> {
    // Pressed twice, it makes one folder.
    if (going) return;
    const said = values(page), words = String(said.name).trim();
    if (!words) { wrong(page, 'name', W.noName); return; }
    going = true;
    try {
      const made = rename ? await call('PUT /api/mail/folders/:id', { id: rename }, { name: words }) : await call('POST /api/mail/folders', {}, { name: words, parent: String(said.parent) || null });
      knownFolders.set(made.id, made);
      say(rename ? W.renamed(made.name) : W.made(made.name));
      tell('mail');
      void typed.close();
    } catch (e) { if (troubleOf(e)?.kind === 'refused') wrong(page, 'name', wordsFor(e, { taken: W.taken, empty: W.noName, CHANGED: W.taken })); else tellTrouble(win, e); } finally { going = false; }
  }
  if (rename) win.title(W.renameTitle);
  on(list, 'change', () => { picked = true; }, win.signal);
  win.body.append(page);
  typed = unsaved(win);
  return { focus: () => page.querySelector('input')?.select(), leaving: () => typed.leaving() };
}
export const newFolder: Screen = { kind: 'new-folder', box: [270, 220, 420, 190], title: W.folderTitle, fixed: true, modal: true, passing: true, fill: name };

/** Where the chosen lines go. `items` are their numbers, kept in the window as text. */
function where(win: Win): Drawn {
  const items = (win.given.items ?? '').split(' ').filter(Boolean), own = new Set(idsOf(items, 'folder'));
  // A folder never goes inside itself, nor inside one of its own.
  const places = (all: readonly Folder[]): readonly Place[] => [['mailbox', W.title], ...paths(all, own).map(({ id, path }) => [id, path] as const)],
    first = (all: readonly Place[]): string => win.given.to ?? all[1]?.[0] ?? 'mailbox', none = note(W.noFolder);
  let picked = false;
  const all = folders(win, (now) => {
    const was = to.length;
    to = places(now);
    offer(list, to, first(to));
    // A folder that is shown is never changed under the person's hand. Only a list that had none chooses now.
    if (was < 2 && !picked) list.value = first(to);
    none.hidden = to.length > 1;
  });
  let to = places(all);
  none.hidden = true;
  const page = form(choice('folder', W.folder, to, first(to)), none,
    bar(button('new-folder', W.newFolder, { press: () => { void win.close().then(() => open('new-folder')); } }), button('close', W.cancel),
      button('move-here', W.move, { main: true, press: () => void go() })));
  let going = false;
  async function go(): Promise<void> {
    if (going) return;
    going = true;
    const folder = String(values(page).folder);
    try {
      await settleDrafts(items);
      await call('POST /api/mail/move', {}, { ids: idsOf(items, 'letter', 'draft', 'folder'), folder });
      say(W.moved(to.find(([id]) => id === folder)?.[1] ?? ''));
      tell('mail');
      void win.close();
    } catch (e) { tellTrouble(win, e); } finally { going = false; }
  }
  win.body.append(page);
  const list = page.querySelector('select')!;
  on(list, 'change', () => { picked = true; }, win.signal);
  on(list, 'keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); void go(); } }, win.signal);
  return { focus: () => list.focus() };
}
export const move: Screen = { kind: 'move', box: [270, 220, 430, 208], title: W.moveTitle, fixed: true, modal: true, passing: true, fill: where };

/** A draft that only this device holds goes to the board first: what happens to it can then be undone. */
async function settleDrafts(items: readonly string[]): Promise<void> { if (idsOf(items, 'draft').some((id) => heldAt(me()?.id ?? '', id)?.dirty)) await sweep(); }

/** One question before something leaves. The answer that changes nothing has the focus. */
async function meant({ title, text, yes, no }: { title: string; text: string; yes: string; no: string }): Promise<boolean> {
  return (await ask({ title, text, choices: [['delete', yes], ['stay', no]], danger: 'delete' })) === 'delete';
}

/** To the Trash, from where everything comes back for 30 days. A folder that holds something asks twice: what is inside, then whether it is meant. */
export async function remove(items: readonly string[]): Promise<string> {
  let count = 0;
  const loose = idsOf(items, 'letter', 'draft');
  if (loose.length) { await settleDrafts(items); await call('POST /api/mail/delete', {}, { ids: loose }); count += loose.length; }
  for (const id of idsOf(items, 'folder')) {
    const title = knownFolders.get(id)?.name ?? W.folder;
    // An empty one goes at once. The board refuses the first time when something is inside, and says how much.
    let got = await call('DELETE /api/mail/folders/:id', { id }, {});
    if (!got.done) {
      if (!(await meant(W.dropFull(title, got.inside))) || !(await meant(W.dropSure(title, got.inside)))) continue;
      got = await call('DELETE /api/mail/folders/:id', { id }, { sure: true });
    }
    if (got.done) count++;
  }
  tell('mail');
  return count ? W.deleted(count) : '';
}
export async function putBack(items: readonly string[]): Promise<string> {
  await call('POST /api/mail/restore', {}, { ids: idsOf(items, 'letter', 'draft', 'folder') });
  tell('mail');
  return W.restored;
}
/** For good, after the question. */
export async function discardDraft(id: string): Promise<void> { await discardNow({ ...(heldAt(me()?.id ?? '', id) ?? { rev: 1, at: Date.now(), dirty: false,
  content: null as never, attached: [] }), id }); }

// ── Taken back ──
/** What became of each copy, for the window History. */
export const results = new Map<string, readonly UnsentRow[]>();
export async function unsend(id: string, from: Element | null): Promise<void> {
  results.set(id, (await call('POST /api/mail/:id/unsend', { id })).rows);
  tell('mail');
  await open('history', { id }, { from });
}

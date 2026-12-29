// follows: simple, door
// The acts on letters and drafts. Each one says yes only where it can act, and the board decides every right again.
import type { Addressee } from '../../src/shapes/base';
import type { Audience, LetterRow } from '../../src/shapes/mail';
import { call, troubleOf } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { say } from '../kit/dom';
import { open } from '../kit/port';
import { me, member } from '../kit/store';
import type { Command, Place, Win } from '../kit/types';
import { answerTo } from './answer';
import { desks, newDraft, openDraft, type Desk } from './drafts';
import { discardDraft, putBack, remove, unsend } from './folders';
import { known, knownFolders } from './list';
import { letters, markLetter } from './read';
import { nextOf, type Shown } from './rows';
import { COMPOSE, MAIL as W } from './words';

const PLACES = ['mail', 'folder', 'read'], MOST = 40;
const pick = (at: Place, ...kinds: readonly string[]): readonly string[] => at.chosen.filter((c) => kinds.includes(c.split(':')[0]!));
const numberOf = (item: string): string => item.slice(item.indexOf(':') + 1);
/** The letters that the person means: the open one, or the chosen ones. */
const lettersAt = (at: Place): readonly string[] => { const chosen = pick(at, 'letter').map(numberOf); return chosen.length ? chosen : at.kind === 'read' && at.given.id ? [at.given.id] : []; };
const oneAt = (at: Place): Shown | null => { const all = lettersAt(at), id = all[0]; return id && all.length === 1 ? known.get(id) ?? letters.get(id) ?? null : null; };
const draftAt = (at: Place): string | null => { const all = pick(at, 'draft'); return at.kind !== 'compose' && all.length === 1 ? numberOf(all[0]!) : null; };
const deskAt = (at: Place): Desk | null => (at.kind === 'compose' ? desks.get(at.given.id ?? '') ?? null : null);
const inTrash = (at: Place): boolean => (at.kind === 'folder' && at.given.id === 'trash') || (at.kind === 'read' && (letters.get(at.given.id ?? '')?.folder === 'trash'));
/** What can be moved or deleted here. */
const things = (at: Place): readonly string[] => { const own = pick(at, 'letter', 'draft', 'folder').filter((c) => c !== 'folder:trash' && c !== 'folder:mailbox');
  return own.length ? own : at.kind === 'read' && at.given.id ? [`letter:${at.given.id}`] : []; };
const mine = (at: Place): boolean => PLACES.includes(at.kind);

/** A sentence that leaves by itself. */
function brief(win: Win | null, words: string): void {
  if (!words) return;
  say(words);
  if (!win || win.signal.aborted) return;
  win.status(words);
  setTimeout(() => { if (win.frame.querySelector(':scope > .status')?.textContent === words) win.status(''); }, 5_000);
}
const command = (name: string, can: Command['can'], act: (at: Place) => unknown): Command => ({
  name, can: (at) => member() && can(at),
  async run(at) { try { await act(at); } catch (e) { if (at.win && troubleOf(e)) tellTrouble(at.win, e); else throw e; } },
});
const written = (name: string, can: (desk: Desk) => boolean, act: (desk: Desk) => unknown): Command =>
  command(name, (at) => { const desk = deskAt(at); return desk !== null && !desk.busy() && can(desk); }, (at) => act(deskAt(at)!));

const answers = new Set<string>();
/** The board makes the draft: the names, the title and the quote are its work. Two presses make one. */
const answer = (to: Audience | 'forward' | null, quote = false) => async (at: Place): Promise<void> => {
  const row = oneAt(at)!, key = `${row.id} ${to} ${quote}`;
  if (answers.has(key)) return;
  answers.add(key);
  try { await answerTo({ kind: 'letter', id: row.id }, to ?? (row.way === 'out' ? 'all' : 'sender'), quote, at.from); } finally { answers.delete(key); }
};
const toConference = (at: Place): boolean => { const row = oneAt(at), whole = row && letters.get(row.id); return !!whole && [...whole.to, ...whole.cc].some((a) => a.kind === 'conference'); };

/** The rest of the list where the person is, then the folders that say that they hold something unread. */
async function nextUnread(at: Place): Promise<void> {
  const from = at.kind === 'read' ? at.given.id ?? null : numberOf(pick(at, 'letter')[0] ?? ':') || null,
    first = at.kind === 'folder' ? at.given.id ?? 'mailbox' : (from && known.get(from)?.folder) || 'mailbox';
  const folders = (await call('GET /api/mail/folders', {})).rows, others = ['mailbox', ...folders.filter((f) => f.unread > 0).map((f) => f.id)].filter((f) => f !== first && f !== 'trash');
  for (const folder of [first, ...others]) {
    const rows: LetterRow[] = [];
    let next: string | null = null;
    for (let n = 0; n < MOST; n++) {
      const got: Awaited<ReturnType<typeof page>> = await page(folder, next);
      rows.push(...got.rows);
      next = got.next;
      const found = nextOf(rows, from);
      // The one after the open letter is the next one. One before it is, only once the end is known.
      if (found && (next === null || !from || rows.indexOf(found) > rows.findIndex((r) => r.id === from))) { known.set(found.id, found);
        await open('read', { id: found.id }, { from: at.from }); return; }
      if (next === null) break;
    }
  }
  brief(at.win, W.noUnread);
}
const page = (folder: string, next: string | null) => call('GET /api/mail', {}, next ? { folder, next } : { folder });

async function flag(at: Place): Promise<void> {
  const ids = lettersAt(at).filter((id) => (known.get(id) ?? letters.get(id))?.way === 'in'), unread = ids.every((id) => known.get(id)?.unread === true);
  for (const id of ids) if (known.get(id)?.unread === unread) await markLetter(id, unread);
  brief(at.win, unread ? W.markedRead : W.markedUnread);
}
async function write(at: Place): Promise<void> {
  const chosen = pick(at, 'person')[0], id = chosen ? numberOf(chosen) : at.kind === 'person' ? at.given.id : undefined;
  const to: readonly Addressee[] = id && id !== me()?.id ? [{ kind: 'person', id, name: (await call('GET /api/people/:id', { id })).name }] : [];
  await newDraft({ to }, at.from, true);
}
async function send(at: Place): Promise<void> { const id = draftAt(at)!; await openDraft(id, at.from); await desks.get(id)?.send(); }
async function discard(at: Place): Promise<void> {
  const id = draftAt(at)!, { title, text, yes, no } = COMPOSE.drop, desk = desks.get(id);
  if (desk) { await desk.discard(); return; }
  if ((await ask({ title, text, choices: [['discard', yes], ['stay', no]], danger: 'discard' })) !== 'discard') return;
  await discardDraft(id);
  brief(at.win, COMPOSE.discarded);
}
async function away(at: Place): Promise<void> {
  const open = things(at).filter((c) => c.startsWith('draft:')).some((c) => desks.has(numberOf(c)));
  // A draft that is open has its own window, and its own question.
  if (open) { brief(at.win, W.openDraft); return; }
  const said = await remove(things(at));
  if (at.kind === 'read' && said) { say(said); await at.win?.close(); } else brief(at.win, said);
}
const openIt = (at: Place): unknown => {
  const item = at.chosen[0]!, id = numberOf(item);
  return item.startsWith('letter:') ? open('read', { id }, { from: at.from }) : item.startsWith('draft:') ? openDraft(id, at.from) : open('folder', { id }, { from: at.from });
};
const parentOf = (at: Place) => (at.kind === 'read' ? letters.get(at.given.id ?? '')?.parent ?? null : null);
const postAt = (at: Place): { id: string; n: string } | null => {
  const [, id, n] = pick(at, 'post')[0]?.split(':') ?? [];
  return id && n ? { id, n } : at.kind === 'post' && at.given.id && at.given.n ? { id: at.given.id, n: at.given.n } : null;
};
const parentWindow = (at: Place): unknown => { const parent = parentOf(at)!;
  return parent.kind === 'letter' ? open('read', { id: parent.id }, { from: at.from }) : open('post', { id: parent.conference, n: String(parent.n) }, { from: at.from }); };

export const commands: readonly Command[] = [
  command('open', (at) => pick(at, 'letter', 'draft', 'folder')[0] === at.chosen[0] && at.chosen.length > 0, openIt),
  command('compose', (at) => !['conf', 'home', 'post'].includes(at.kind), write),
  command('next', mine, nextUnread),
  command('flag', (at) => mine(at) && lettersAt(at).some((id) => (known.get(id) ?? letters.get(id))?.way === 'in'), flag),
  command('reply', (at) => oneAt(at) !== null, answer(null)),
  command('reply-sender', (at) => oneAt(at)?.way === 'in', answer('sender')),
  command('reply-all', (at) => oneAt(at) !== null, answer('all')),
  command('reply-conference', toConference, answer('conference')),
  command('quote', (at) => oneAt(at) !== null, answer(null, true)),
  written('quote', (d) => d.pen.held.content.parent !== null, (d) => d.quote()),
  command('forward', (at) => oneAt(at) !== null, answer('forward')),
  command('prev-thread', (at) => parentOf(at) !== null, parentWindow),
  command('history', (at) => oneAt(at) !== null, (at) => open('history', { id: oneAt(at)!.id }, { from: at.from })),
  command('history', (at) => postAt(at) !== null, (at) => open('history', postAt(at)!, { from: at.from })),
  command('unsend', (at) => oneAt(at)?.way === 'out', (at) => unsend(oneAt(at)!.id, at.from)),
  command('move', (at) => things(at).length > 0 && !inTrash(at), (at) => open('move', { items: things(at).join(' ') }, { from: at.from })),
  command('delete', (at) => things(at).length > 0 && !inTrash(at), away),
  command('restore', (at) => inTrash(at) && things(at).length > 0, async (at) => brief(at.win, await putBack(things(at)))),
  command('new-folder', (at) => mine(at) && !inTrash(at),
    (at) => open('new-folder', at.kind === 'folder' && at.given.id && knownFolders.has(at.given.id) ? { parent: at.given.id } : {}, { from: at.from })),
  written('send', () => true, (d) => d.send()),
  command('send', (at) => draftAt(at) !== null, send),
  written('save-draft', () => true, async (d) => say((await d.pen.flush()) ? COMPOSE.saved : COMPOSE.device)),
  written('keep', () => true, (d) => d.keep()),
  written('discard', () => true, (d) => d.discard()),
  command('discard', (at) => draftAt(at) !== null, discard),
  written('undo', (d) => d.can('undo'), (d) => d.turn('undo')),
  written('redo', (d) => d.can('redo'), (d) => d.turn('redo')),
  written('attach', () => true, (d) => d.attach()),
  written('directory', () => true, (d) => d.directory()),
];

// follows: door, owner, quiet
// The doors of the MailBox, of the drafts and of the addresses. A name that the page gives is only a wish: each person and each conference is asked again at the sending.
import { Fields, id, queryOf, readRaw, readSmall } from '#hub-core/door/input';
import type { Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { isPerson } from '#hub-core/vault/person';
import { CONFERENCE, conferenceAt, directoryAt, FOLDER as INSIDE, from, personAt } from '../ask';
import { treeNow } from '../board/copies';
import type { Stored } from '../inside';
import { json } from '../json';
import { operator } from '../ops/gate';
import { folded, keyOf, partsOf, wordsOf } from '../people/names';
import type { Addressee, Num, SortBy, Sorted } from '../shapes/base';
import type { Draft, Parent, Priority, Suggestion } from '../shapes/mail';
import type { FromPost } from './drafts';
import { cleanBody, DRAFT, FILE, FOLDER, KEPT, MOST, onceEach } from './rules';

type Env = Cloudflare.Env;
const MINE = { class: 'person', right: 'member' } as const;
/** These ceilings only protect the machine. */
const SMALL = 64_000, LARGE = 2_000_000, IDS = 1000, SUGGESTED = 8;
const SORTS: readonly SortBy[] = ['who', 'size', 'subject', 'at'], PRIORITIES: readonly Priority[] = ['normal', 'urgent', 'bulk'], POST = 1_000_000_000;

// ── What the page gives ──

const idsIn = (fields: Fields): string[] => {
  const ids = [...new Set(fields.each('ids', (list, at) => list.match(at, KEPT)))];
  if (!ids.length || ids.length > IDS) throw new Refused('BAD_REQUEST', 'ids');
  return ids;
};
function sortedIn(fields: Fields): Sorted {
  if (!fields.given('sort')) return {};
  return { sort: fields.oneOf('sort', SORTS), down: fields.given('down') && fields.oneOf('down', ['true', 'false', '1', '0']).match(/true|1/) !== null };
}
/** Somebody who left since the draft was written has no number any more. The draft keeps the place, and cannot be sent to it. */
function addresseeIn(fields: Fields): Addressee {
  const kind = fields.oneOf('kind', ['person', 'conference'] as const), name = fields.text('name', MOST.name);
  if (!fields.given('id')) return { kind, id: '', name };
  return { kind, id: fields.match('id', kind === 'person' ? /p_[a-z0-9]{32}/ : CONFERENCE), name, ...(fields.given('folder') && { folder: fields.match('folder', INSIDE) }) };
}
function parentIn(fields: Fields): Parent | null {
  if (!fields.given('parent')) return null;
  const parent = fields.inside('parent');
  if (parent.oneOf('kind', ['letter', 'post'] as const) === 'letter') return { kind: 'letter', id: parent.match('id', KEPT) };
  return { kind: 'post', conference: parent.match('conference', CONFERENCE), n: parent.whole('n', 1, POST) };
}
/** The body keeps every blank and every line that was typed. One that is too long is refused whole: a cut would lose the end without a word. */
async function draftIn(request: Request, name: string): Promise<Draft> {
  const raw = await readRaw(request, LARGE), fields = new Fields(raw), typed = fields.given('typed') ? fields.inside('typed') : new Fields({}), given = (raw as { body?: unknown }).body ?? '';
  if (typeof given !== 'string') throw new Refused('BAD_REQUEST', 'body');
  const body = cleanBody(given), list = (way: 'to' | 'cc' | 'bcc'): Addressee[] => fields.each(way, (all, at) => addresseeIn(all.inside(at)));
  if (body.length > MOST.body) throw new Refused('TOO_LARGE', 'long');
  const files = [...new Set(fields.each('files', (all, at) => all.match(at, FILE)))], people = { to: list('to'), cc: list('cc'), bcc: list('bcc') };
  if (files.length > MOST.files || people.to.length + people.cc.length + people.bcc.length > MOST.people * 2) throw new Refused('BAD_REQUEST', 'full');
  return {
    id: name, rev: fields.whole('rev', 0, POST), ...people, typed: { to: typed.text('to', MOST.typed), cc: typed.text('cc', MOST.typed), bcc: typed.text('bcc', MOST.typed) },
    subject: fields.text('subject', MOST.subject).replace(/\s+/g, ' '), body, files, parent: parentIn(fields), priority: fields.given('priority') ? fields.oneOf('priority', PRIORITIES) : 'normal',
      at: Date.now(),
  };
}

// ── To whom ──

/** Whether this member may write there now. A conference that does not answer is no suggestion. */
const mayPost = (env: Env, conference: string, num: Num): Promise<boolean> => from(() => conferenceAt(env, conference).may(conference, num, 'post'), 3).then(() => true, () => false);

/** Members of the Directory, people I wrote with, and conferences where I may write. Two that have one name both come, each with what tells them apart. */
async function suggest(ctx: ExecutionContext, env: Env, num: Num, q: string): Promise<readonly Suggestion[]> {
  const parts = partsOf(q);
  if (!parts.length) return [];
  const has = (name: string): boolean => { const words = wordsOf(name); return parts.every((p) => words.some((w) => w.startsWith(p))); };
  const [listed, known, tree, places] = await Promise.all([
    from(() => directoryAt(env).find('directory', q, null, SUGGESTED)).then((page) => page.rows, () => []),
    from(() => personAt(env, num).correspondents(num, q)),
    treeNow(ctx, env).then((t) => t.conferences, () => []),
    from(() => personAt(env, num).places(num)),
  ]);
  const people: Suggestion[] = [...listed.map((p) => ({ kind: 'person' as const, id: p.id ?? '', name: p.name, hint: p.location })),
    ...known.map((p) => ({ kind: 'person' as const, id: p.id ?? '', name: p.name, hint: '' }))];
  const closed = new Set(places.filter((p) => p.role === 'none').map((p) => p.conference));
  const all = new Map([...tree.map((c) => ({ id: c.id, name: c.name, parent: c.parent })),
    ...places.map((p) => ({ id: p.conference, name: p.name, parent: p.parent }))].filter((c) => !closed.has(c.id)).map((c) => [c.id, c] as const));
  const near = [...all.values()].filter((c) => has(c.name)).slice(0, SUGGESTED), may = await Promise.all(near.map((c) => mayPost(env, c.id, num)));
  const conferences = near.filter((_, i) => may[i]).map((c): Suggestion => ({ kind: 'conference', id: c.id, name: c.name, hint: all.get(c.parent ?? '')?.name ?? '' }));
  const [once = []] = onceEach([[...people.filter((p) => p.id), ...conferences]]), start = folded(q.trim());
  const rank = ({ name }: Suggestion): number => (keyOf(name) === keyOf(q) ? 0 : folded(name).startsWith(start) ? 1 : 2);
  return (once as Suggestion[]).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, SUGGESTED * 2);
}

/** The letters left in To, Cc or Bcc. Each one must be the whole name of one person or one conference. */
async function typedNames(ctx: ExecutionContext, env: Env, num: Num, typed: string): Promise<Addressee[]> {
  const names = typed.split(/[;,\n]/).map((name) => name.trim()).filter(Boolean).slice(0, MOST.people);
  return Promise.all(names.map(async (name) => {
    const found = (await suggest(ctx, env, num, name)).filter((s) => keyOf(s.name) === keyOf(name)), [one] = found;
    if (!one) throw new Refused('BAD_REQUEST', 'who');
    if (found.length > 1) throw new Refused('BAD_REQUEST', 'choose');
    return { kind: one.kind, id: one.id, name: one.name };
  }));
}
/** The person still exists and the conference still takes a post from this member, or the message does not leave. The name of today replaces the one that the page wrote. */
async function checked(env: Env, num: Num, { kind, id: who, folder }: Addressee, staff: boolean): Promise<Addressee> {
  if (!who) throw new Refused('BAD_REQUEST', 'who');
  try {
    if (kind === 'person') return { kind, id: who, name: (await from(() => personAt(env, who).profile(who, num))).name };
    const { name, can, home } = await from(() => conferenceAt(env, who).view(who, num, staff)), inside = home?.folders.find((f) => f.id === folder);
    if (can.post) return { kind, id: who, name: inside ? `${inside.name} (${name})` : name, ...(inside && { folder: inside.id }) };
  } catch (e) {
    if (!(e instanceof Refused) || (e.word !== 'NOT_FOUND' && e.word !== 'CLOSED')) throw e;
    if (kind === 'person') throw new Refused('BAD_REQUEST', 'who');
    throw new Refused('CLOSED', 'closed');
  }
  throw new Refused('CLOSED', 'reader');
}

/** A post as an answer or a forward starts from it. Its files are read only for a forward, each one after the right to download was asked. */
async function postFor(env: Env, num: Num, conference: string, n: number, staff: boolean, withFiles: boolean): Promise<FromPost> {
  const at = conferenceAt(env, conference), [post, view, heads] = await Promise.all([from(() => at.read(conference, num, n, staff)), from(() => at.view(conference, num, staff)),
    from(() => at.headsOf(conference, num, n, staff))]);
  if (post.state !== 'live' && post.from.id !== num) throw new Refused('NOT_FOUND');
  const files: Stored[] = withFiles ? await Promise.all(post.attached.map((f) => from(() => at.fileOf(conference, num, n, f.id, false, staff)))) : [];
  const { from: author, subject, body, at: when } = post;
  return { source: { parent: { kind: 'post', conference, n }, from: author, to: [], cc: [], subject, body, at: when, conference: { kind: 'conference', id: conference, name: view.name },
    mine: author.id === num }, files, heads };
}

/** src/index.ts includes these mail routes. The router matches the literal folders path before the letter ID, regardless of their order here. */
export const lines: readonly Line<Env>[] = [
  json('GET /api/mail', MINE, async ({ url, env, who: { account: num } }) => {
    const f = queryOf(url), folder = f.given('folder') ? f.match('folder', /mailbox|trash|f-[\w-]{36}/) : 'mailbox', next = f.given('next') ? f.text('next', 600) : undefined;
    return from(() => personAt(env, num).mail(num, { folder, next, ...sortedIn(f) }));
  }),
  json('GET /api/mail/folders', MINE, ({ env, who: { account: num } }) => from(() => personAt(env, num).folders(num))),
  json('POST /api/mail/folders', MINE, async ({ request, env, who: { account: num } }) => {
    const f = await readSmall(request, SMALL), name = f.text('name', MOST.name).replace(/\s+/g, ' '), parent = f.given('parent') ? f.match('parent', FOLDER) : null;
    return from(() => personAt(env, num).newFolder(num, name, parent));
  }),
  json('PUT /api/mail/folders/:id', MINE, async ({ request, env, params, who: { account: num } }) => {
    const folder = id(params.id, FOLDER), name = (await readSmall(request, SMALL)).text('name', MOST.name).replace(/\s+/g, ' ');
    return from(() => personAt(env, num).renameFolder(num, folder, name));
  }),
  json('DELETE /api/mail/folders/:id', MINE, async ({ request, env, params, who: { account: num } }) => {
    const folder = id(params.id, FOLDER), f = await readSmall(request, SMALL), sure = f.given('sure') && f.oneOf('sure', [true, false]);
    return from(() => personAt(env, num).dropFolder(num, folder, sure));
  }),
  json('POST /api/mail/move', MINE, async ({ request, env, who: { account: num } }) => {
    const f = await readSmall(request, LARGE), ids = idsIn(f), folder = f.match('folder', /mailbox|trash|f-[\w-]{36}/);
    return { ok: await from(() => personAt(env, num).move(num, ids, folder)) };
  }),
  json('POST /api/mail/delete', MINE, async ({ request, env, who: { account: num } }) => {
    const ids = idsIn(await readSmall(request, LARGE));
    return { ok: await from(() => personAt(env, num).toTrash(num, ids)) };
  }),
  json('POST /api/mail/restore', MINE, async ({ request, env, who: { account: num } }) => {
    const ids = idsIn(await readSmall(request, LARGE));
    return { ok: await from(() => personAt(env, num).putBack(num, ids)) };
  }),
  json('GET /api/mail/:id', MINE, async ({ env, params, who: { account: num } }) => from(() => personAt(env, num).openLetter(num, id(params.id, KEPT)))),
  json('POST /api/mail/:id/read', MINE, async ({ request, env, params, who: { account: num } }) => {
    const letter = id(params.id, KEPT), read = (await readSmall(request, SMALL)).oneOf('read', [true, false]);
    return { ok: await from(() => personAt(env, num).seenLetter(num, letter, read)) };
  }),
  json('GET /api/mail/:id/history', MINE, async ({ env, params, who: { account: num } }) => from(() => personAt(env, num).history(num, id(params.id, KEPT)))),
  json('POST /api/mail/:id/unsend', MINE, async ({ env, params, who: { account: num } }) => from(() => personAt(env, num).unsend(num, id(params.id, KEPT)), 10)),

  json('GET /api/drafts', MINE, ({ env, who: { account: num } }) => from(() => personAt(env, num).drafts(num))),
  json('POST /api/drafts/answer', MINE, async ({ request, env, who: { account: num } }) => {
    const f = await readSmall(request, SMALL), parent = parentIn(f), to = f.oneOf('to', ['sender', 'conference', 'all', 'forward'] as const), quote = f.oneOf('quote', [true, false]);
    if (!parent) throw new Refused('BAD_REQUEST', 'parent');
    const given = parent.kind === 'letter' ? parent.id : await postFor(env, num, parent.conference, parent.n, await operator(request, env), to === 'forward');
    return from(() => personAt(env, num).answerDraft(num, given, to, quote));
  }),
  json('GET /api/drafts/:id', MINE, async ({ env, params, who: { account: num } }) => from(() => personAt(env, num).draft(num, id(params.id, DRAFT)))),
  json('PUT /api/drafts/:id', MINE, async ({ request, env, params, who: { account: num } }) => {
    const draft = await draftIn(request, id(params.id, DRAFT));
    return from(() => personAt(env, num).saveDraft(num, draft));
  }),
  json('DELETE /api/drafts/:id', MINE, async ({ env, params, who: { account: num } }) => ({ ok: await from(() => personAt(env, num).discard(num, id(params.id, DRAFT))) })),
  json('POST /api/drafts/:id/send', { ...MINE, count: 'send' }, async ({ request, env, ctx, params, who: { account: num } }) => {
    const name = id(params.id, DRAFT), rev = (await readSmall(request, SMALL)).whole('rev', 0, POST), now = await from(() => personAt(env, num).sending(num, name));
    if ('sent' in now) return now.sent;
    const { draft } = now;
    if (draft.rev !== rev) throw new Refused('CHANGED', 'changed');
    const whole = (way: 'to' | 'cc' | 'bcc'): Promise<Addressee[]> => typedNames(ctx, env, num, draft.typed[way]).then((more) => [...draft[way], ...more]);
    const [to = [], cc = [], bcc = []] = onceEach(await Promise.all([whole('to'), whole('cc'), whole('bcc')])), all = [...to, ...cc, ...bcc];
    if (all.length > MOST.people) throw new Refused('BAD_REQUEST', 'full');
    const staff = all.some((a) => a.kind === 'conference') && await operator(request, env),
      right = (list: readonly Addressee[]): Promise<Addressee[]> => Promise.all(list.map((a) => checked(env, num, a, staff)));
    const [t, c, b] = await Promise.all([right(to), right(cc), right(bcc)]);
    return from(() => personAt(env, num).send(num, name, rev, { to: t, cc: c, bcc: b, staff }));
  }),

  json('GET /api/address', { ...MINE, count: 'find' }, async ({ url, env, ctx, who: { account: num } }) => ({ rows: await suggest(ctx, env, num, queryOf(url).text('q', 60)), next: null })),
];

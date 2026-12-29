// follows: door, owner
// The ways in of the BBS of a member. What its posts, its rights and its name have in common with every conference goes through the doors of the conferences.
import { Fields, id as idOf, readRaw, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { isPerson } from '#hub-core/vault/person';
import { CONFERENCE, conferenceAt, FOLDER, from, newId, personAt } from '../ask';
import { json } from '../json';
import type { Num } from '../shapes/base';
import type { ConferenceView } from '../shapes/conf';
import { ARTS, ENTRIES, SHOWS, THEMES, type Dress, type FolderChange, type NewHome } from '../shapes/home';
import { iconOf, marked, writer } from './doors';
import { borrowed } from './rules';

type Env = Cloudflare.Env;
const MEMBER = { class: 'person', right: 'member' } as const, OK = { ok: true } as const;
const SMALL = 64_000, NAME = 60, ABOUT = 2000, UPLOAD = /[\w-]{8,64}/;

const homeIn = ({ params }: Asked<Env>): string => idOf(params.id, CONFERENCE);
const dressOf = (f: Fields): Dress => ({ theme: f.oneOf('theme', THEMES), art: f.oneOf('art', ARTS) });
function newOf(f: Fields): NewHome {
  const name = f.text('name', NAME);
  if (!name) throw new Refused('BAD_REQUEST', 'empty');
  return { name, about: f.text('about', ABOUT), entry: f.oneOf('entry', ENTRIES), ...dressOf(f), ...iconOf(f) };
}
function changeOf(f: Fields): FolderChange {
  const name = f.text('name', NAME);
  if (f.given('name') && !name) throw new Refused('BAD_REQUEST', 'empty');
  return { ...(f.given('id') && { id: f.match('id', FOLDER) }), ...(name && { name }), ...iconOf(f),
    ...(f.given('parent') && { parent: f.match('parent', /front|f-[a-z0-9]{4,40}/) }), ...(f.given('before') && { before: f.match('before', /last|f-[a-z0-9]{4,40}/) }),
    ...(f.given('shelf') && { shelf: f.oneOf('shelf', ['none', ...SHOWS]) }) };
}
const asksOf = (env: Env, id: string, who: Num, staff: boolean) => from(() => conferenceAt(env, id).asks(id, who, staff));

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  // One for each member. A second press, or a second page, opens the one that is there, with nothing changed in it.
  json('POST /api/homes', { ...MEMBER, count: 'make-conference' }, async (asked) => {
    const { request, env } = asked, { name, about, icon, entry, theme, art } = newOf(await readSmall(request, SMALL)), { by } = await writer(asked);
    if (borrowed(name, env.BOARD)) throw new Refused('BAD_REQUEST', 'taken');
    const make = async (): Promise<ConferenceView> => {
      const id = await from(() => personAt(env, by.id).homeFor(by.id, newId('c')));
      const what = { name, about, parent: null, hidden: false, supervised: false, ...(icon && { icon }), home: { entry, theme, art } };
      try { return await from(() => conferenceAt(env, id).open(id, by, what)); } catch (e) {
        // It ended a moment ago, and its maker did not hear it yet: they may make another one.
        if (e instanceof Refused && e.word === 'NOT_FOUND') await from(() => personAt(env, by.id).homeless(by.id, id));
        throw e;
      }
    };
    try { return await make(); } catch (e) { if (e instanceof Refused && e.word === 'NOT_FOUND') return make(); throw e; }
  }),
  json('GET /api/homes/:id', MEMBER, async (asked) => { const id = homeIn(asked); return from(() => conferenceAt(asked.env, id).door(id, asked.who.account)); }),
  json('POST /api/homes/:id/join', MEMBER, async (asked) => {
    const { env } = asked, id = homeIn(asked), { by } = await writer(asked);
    // Written in their own account first: the end of it must find every conference that holds their number.
    await from(() => personAt(env, by.id).went(by.id, 'conference', id));
    return { state: await from(() => conferenceAt(env, id).join(id, by)) };
  }),
  json('DELETE /api/homes/:id/join', MEMBER, async (asked) => { const id = homeIn(asked); await from(() => conferenceAt(asked.env, id).unask(id, asked.who.account)); return OK; }),
  json('GET /api/homes/:id/asks', MEMBER, async (asked) => { const { by, staff } = await writer(asked); return asksOf(asked.env, homeIn(asked), by.id, staff); }),
  json('POST /api/homes/:id/asks', MEMBER, async (asked) => {
    const { request, env } = asked, id = homeIn(asked), f = await readSmall(request, SMALL), person = f.text('person', 60), yes = f.oneOf('yes', [true, false] as const), who = await writer(asked);
    if (!isPerson(person)) throw new Refused('BAD_REQUEST', 'who');
    await marked(env, who, id);
    await from(() => conferenceAt(env, id).answer(id, who.by, person, yes, who.staff));
    return asksOf(env, id, who.by.id, who.staff);
  }),
  json('PUT /api/homes/:id/dress', MEMBER, async (asked) => {
    const { request, env } = asked, id = homeIn(asked), raw = await readRaw(request, SMALL), f = new Fields(raw), dress = dressOf(f), who = await writer(asked);
    // Absent: the picture stays. Null: it goes.
    const said = (raw as { picture?: unknown }).picture, chosen = said === undefined || said === null ? said : f.match('picture', UPLOAD);
    await marked(env, who, id);
    const picture = typeof chosen === 'string' ? await from(() => personAt(env, who.by.id).lendPicture(who.by.id, chosen, id), 20) : chosen;
    return from(() => conferenceAt(env, id).dress(id, who.by, { ...dress, ...(picture !== undefined && { picture }) }, who.staff));
  }),
  json('PUT /api/homes/:id/folders', MEMBER, async (asked) => {
    const { request, env } = asked, id = homeIn(asked), change = changeOf(await readSmall(request, SMALL)), who = await writer(asked);
    // What a folder shows in the place of messages is the operator's to choose. Whoever runs a BBS has no say in it, on any folder.
    if (change.shelf && !who.staff) throw new Refused('CLOSED', 'shelf');
    await marked(env, who, id);
    return from(() => conferenceAt(env, id).folder(id, who.by, newId('f'), change, who.staff));
  }),
  json('DELETE /api/homes/:id/folders/:folder', MEMBER, async (asked) => {
    const { env, params } = asked, id = homeIn(asked), folder = idOf(params.folder, FOLDER), who = await writer(asked);
    await marked(env, who, id);
    return from(() => conferenceAt(env, id).unfold(id, who.by, folder, who.staff));
  }),
];

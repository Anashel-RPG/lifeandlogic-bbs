// follows: place, simple
// The 24 scenes of the pictures, on the real board: the same sample messages, at the same hour, with the clock stopped.
// Three practice places run, one for each look, because the look is a setting of the member's account and the pictures are taken at the same time.
// The address of a scene signs a new browser in as Alex Grant, puts the other windows under the scene, and opens it.
// While a scene is shown, what the page writes goes nowhere: a letter stays unread for the next picture.
import { existsSync } from 'node:fs';
import { fill } from './samples.mjs';

export const LOOKS = ['stripes', 'office', 'early'];
/** Thursday 16 December 1999, 9:30 in Montréal. The tool that takes the pictures stops the browser at the same moment. */
export const NOW = Date.UTC(1999, 11, 16, 14, 30);
/** The library refuses a job that is asked for before September 2001, because such a date is always a mistake. These three places live in 1999, so their copy says 1999. */
const YEAR = { file: 'hub-core/object/base.ts', from: 'at > 1e12 &&', to: 'at > 9e11 &&' };
const RECTS = { desktop: [63, 66, 716, 498], mail: [108, 144, 744, 375], board: [130, 126, 686, 372], files: [125, 110, 710, 465], conf: [203, 212, 730, 372], read: [208, 188, 665, 426] };

/** The folder of the four sample files: given here, by `--samples`, or by BBS_SAMPLES. */
function samplesIn(folder) {
  const at = process.argv.indexOf('--samples'), own = folder ?? (at < 0 ? process.env.BBS_SAMPLES : process.argv[at + 1]);
  if (!own || !existsSync(own)) throw new Error('place.scenes({ folder }) needs the folder of the four sample files');
  return own;
}

/** name -> the windows under it, from the back, then the one that opens: [kind, given]. */
async function windowsOf({ people, conferences }) {
  const alex = people['Alex Grant'], watch = { id: conferences['Harbour Watch'].id }, letter = (await alex.ask('GET /api/mail')).rows.find((r) => r.subject.endsWith('radio check'));
  const library = (await alex.ask('GET /api/conferences/:id/library', { id: conferences.library.id })).rows, on = (...under) => ['desktop', ...under].map((w) => (typeof w === 'string' ? [w, {}] : w));
  const viewed = (type) => { const { file } = library.find((r) => r.file.type === type);
    return { id: file.id, href: file.path, name: file.name, size: String(file.size), type: file.type, from: conferences.library.name }; };
  const one = { id: letter.id }, read = ['read', one], conf = ['conf', watch];
  return {
    desktop: [on(), null], splash: [null, null], login: [null, ['login', {}]],
    ...Object.fromEntries(['mail', 'board', 'chat', 'directory', 'files', 'settings', 'icons', 'profile', 'search', 'calendar', 'session', 'offline', 'help'].map((k) => [k, [on(), [k, {}]]])),
    read: [on('mail'), read], compose: [on('mail'), ['compose', {}]], history: [on('mail', read), ['history', one]],
    harbor: [on('board'), conf], access: [on('board', conf), ['access', watch]],
    picture: [on('files'), ['picture', viewed('jpeg')]], movie: [on('files'), ['movie', viewed('mp4')]], sound: [on('files'), ['sound', viewed('wav')]],
  };
}

/** The page that a scene's address gives first. It writes what a browser that was here before would hold, then opens the board. */
function pageOf(look, me, [under, top]) {
  const kept = under && under.length > 1 ? { [`${look}-wide`]: Object.fromEntries(under.map(([kind, given], open) =>
    [kind === 'conf' ? `conf-${given.id}` : kind, { rect: RECTS[kind], zoomed: false, open, kind, given }])) } : null;
  const to = `/${top ? `#${new URLSearchParams({ open: top[0], ...top[1] })}` : ''}`, words = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
  return `<!doctype html><meta charset="utf-8"><title>A scene</title><script>localStorage.setItem('bbs.look', ${words(look)});${
    kept ? `sessionStorage.setItem(${words(`bbs.layout.${me.id}`)}, ${words(JSON.stringify(kept))});` : ''}addEventListener('load', () => location.replace(${words(to)}));</script>`;
}

/** One look: a place of its own, filled, then stopped at the hour of the pictures. Gives its address, without the name of the scene. */
async function oneLook(place, look, folder) {
  const { quiet } = place.clock, filled = await fill(place, { folder, timed: true }), alex = filled.people['Alex Grant'];
  if (filled.missing.length || filled.refused.length) throw new Error(`the samples are not all there: ${[...filled.missing.map((d) => `no door ${d}`), ...filled.refused].join(' · ')}`);
  await alex.ask('PUT /api/desk/settings', {}, { look });
  // The board opens now, for the words of the first page. Nothing rings any more, so its first News is not written over the samples.
  quiet(true);
  await place.clock.hold(NOW);
  await place.restart({ vars: { OPENING: 'open' } });
  for (const name of ['Jon Bell', 'Mara Chen']) await filled.people[name].line(`/api/rooms/${filled.room.id}/line`);
  const token = crypto.randomUUID(), me = alex.me, cookies = alex.cookie.split('; ').filter((c) => c.startsWith('__Host-session=')), all = await windowsOf(filled);
  await place.tellScenes({ token, pages: Object.fromEntries(Object.entries(all).map(([name, windows]) =>
    [name, { cookies: windows[0] ? cookies : [], html: pageOf(look, me, windows) }])) });
  return `${place.url}/practice-scene/${token}/${look}`;
}

/** `start` starts one more place, which stops with the first. Gives the address with `{look}` and `{scene}` in it. */
export async function plantScenes(place, start, { folder } = {}) {
  const samples = samplesIn(folder), looks = {};
  for (const look of LOOKS) looks[look] = await oneLook(await start({ clock: Date.UTC(1999, 11, 10, 14), vars: { OPENING: 'closed' }, edits: [YEAR] }), look, samples);
  const token = crypto.randomUUID();
  await place.tellScenes({ token, looks });
  return `${place.url}/practice-scene/${token}/{look}/{scene}`;
}

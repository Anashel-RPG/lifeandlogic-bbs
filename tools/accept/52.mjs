// follows: proof
// 52 · Twenty-four scenes in three looks, pixel for pixel: with the model, or with its own kept picture for a window that was drawn again since. The comparison is made by tools/pixel.mjs, and judged here. Each pair is taken once: no second try.
// Red when: one value of app/looks changes a pixel of a scene, for example the height of the title bar of Office, or a listed place is no act, no field and no name.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS, MOST, mostOf, reasonsFor } from '../pixel/compare.mjs';
import { Fault, ROOT, program } from './kit.mjs';
export const line = 52, place = 'practice', needs = [], letters = {}, after = [], minutes = 15, heavy = true;
const SCENES = ['desktop', 'splash', 'login', 'mail', 'read', 'compose', 'board', 'harbor', 'chat', 'directory', 'files', 'picture', 'movie', 'sound', 'settings', 'icons',
  'profile', 'search', 'history', 'access', 'calendar', 'session', 'offline', 'help'];
/** The scenes that can have their own figure: our drawing, our film and the list of devices fill them. */
const OWN = ['splash', 'movie', 'session'];
/** The windows that were drawn again after the model. Each one has its day and its reason in the list, and its own pictures. */
const AGAIN = ['harbor'];
/** The scenes where the model shows a picture that we may not publish: the harbour with the name of another board in it, and the sign of that board. Both are drawn again. */
const ONLY = { 'not ours': ['splash', 'login'], 'first frame': ['movie'] };
const LOOKS = ['stripes', 'office', 'early'], AREA = 960 * 680;
const lined = (text) => text.trim().split('\n').at(-1)?.slice(0, 140);
export async function run(t) {
  t.must(existsSync(join(ROOT, 'tools/pixel.mjs')), 'the tool that compares the pictures exists');
  const tool = (way, ...more) => program(process.execPath,
    ['tools/pixel.mjs', way, '--private', t.folder, '--takes', '1', '--out', join(t.out, `pixel-${way}`), ...more], { minutes: 40 });
  // the tool sees: one pair is compared with a scene that is another one, and must fail
  const place = await t.own(), { practice } = place;
  if (typeof practice.scenes !== 'function') throw new Fault('the practice place does not show the scenes: place.scenes() must give an address with {look} and {scene}');
  const address = await practice.scenes({ folder: join(t.folder, 'samples') }), wrong = await tool('page', '--page', address.replaceAll('{scene}', 'mail'), '--scene', 'chat', '--look', 'stripes');
  t.must(wrong.code === 1 && /1 with a fault/.test(wrong.out), 'the tool sees a picture that is another one');
  const r = await tool('page', '--page', address), file = join(t.out, 'pixel-page', 'result.json');
  t.must(existsSync(file), `the comparison ran to its end: ${lined(r.out)}`);
  const pairs = JSON.parse(readFileSync(file, 'utf8')), reasons = JSON.parse(readFileSync(join(ROOT, 'tools/pixel/reasons.json'), 'utf8'));
  t.same(pairs.map((p) => `${p.scene} ${p.look}`).sort(), SCENES.flatMap((s) => LOOKS.map((l) => `${s} ${l}`)).sort(), 'the 24 scenes were compared in the three looks');
  const own = reasons.filter((d) => d.most !== undefined), again = reasons.filter((d) => d.redrawn !== undefined), places = reasons.filter((d) => d.most === undefined && d.redrawn === undefined);
  t.same(again.map((d) => d.scene), AGAIN, 'only the window of a conference was drawn again');
  t.same(places.filter((d) => !(d.reason?.trim().length > 14) || d.rect?.length !== 4).map((d) => `${d.scene} ${d.look}`), [], 'each listed difference says where and why');
  t.same(places.filter((d) => !KINDS.includes(d.kind) || (ONLY[d.kind] && !ONLY[d.kind].includes(d.scene))).map((d) => `${d.scene} ${d.look}: ${d.kind}`), [],
    'each one is an act, a field or a name of version 1, a picture that we may not publish and that was drawn again, or the first frame of the film');
  t.same(pairs.filter((p) => p.takes !== 1).map((p) => `${p.scene} ${p.look}`), [], 'each pair was taken once');
  t.same(pairs.filter((p) => p.outside > 0).map((p) => `${p.scene} ${p.look}: ${p.outside}`), [], 'no other pixel is different');
  t.same(r.code, 0, 'and the tool says so too');
  // The listed places never hide a scene: 35 % at most. A scene whose picture or list is new as a whole has its own figure, 50 % at most, with its reason.
  t.same(own.filter((d) => !OWN.includes(d.scene) || !(d.most > MOST && d.most <= 0.5) || !(d.why?.trim().length > 14)).map((d) => d.scene), [],
    'only splash, film and session can have their own figure, 50 % at most, with its reason');
  const share = (p) => reasonsFor(reasons, p.scene, p.look).reduce((sum, d) => sum + d.rect[2] * d.rect[3], 0) / AREA;
  t.same(pairs.filter((p) => share(p) >= mostOf(reasons, p.scene)).map((p) => `${p.scene} ${p.look}: ${Math.round(share(p) * 100)} %`), [], 'the listed differences never cover a scene');
  const figures = own.map((d) => `${d.scene} ${Math.round(Math.max(...pairs.filter((p) => p.scene === d.scene).map(share)) * 100)} of ${d.most * 100} %`);
  const kinds = KINDS.map((k) => `${places.filter((d) => d.kind === k).length} ${k}`).join(', '), more = figures.length ? `; own figure: ${figures.join(', ')}` : '';
  return `${pairs.length} pictures, 0 pixel different outside ${places.length} listed places (${kinds}), ${MOST * 100} % of a scene at most${more}; drawn again since the model: ${again.map((d) => `${d.scene}, ${d.redrawn}`).join(', ')}`;
}

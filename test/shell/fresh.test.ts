// follows: proof, release
// A page that stays open for days, as in the app of a phone, takes a new release by itself when the person comes back.
import { Act, key, moment } from '../kit/screen';
import { opened } from '../kit/open';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const MINE = '1-aaaaaaaa', NEXT = '1-bbbbbbbb', real = Date.now;
let live = MINE, silent = 0, loads = 0, later = 0;
const see = (state: 'visible' | 'hidden'): void => { Object.assign(document, { visibilityState: state }); document.dispatchEvent(new Act('visibilitychange') as unknown as Event); };
/** The person leaves for this long, and comes back. */
const away = (minutes: number): void => { see('hidden'); later += minutes * 60_000; see('visible'); };

beforeAll(async () => {
  vi.spyOn(Date, 'now').mockImplementation(() => real() + later);
  Object.assign(globalThis, { first: { keep() {}, kept: () => null, busy: () => () => {}, lost() {}, screen() {}, report() {}, again() { loads++; } } });
  // The real page has its build before any script.
  const meta = Object.assign(document.createElement('meta'), { content: MINE });
  meta.setAttribute('name', 'release');
  document.body.append(meta);
  await opened({ doors: { 'GET /release.json': () => { if (silent > 0) { silent--; throw new TypeError('no line'); } return { v: 1, build: live, release: 1, oldest: 1, files: {} }; } } });
});
/** A real load ends the page. This one stays, so each test begins with a page that knows of no new build. */
beforeEach(async () => { live = MINE; silent = 0; away(60); await moment(50); loads = 0; });

describe('a page that stayed open', () => {
  it('stays as it is while the board has the same build', async () => {
    away(60); await moment(50);
    expect(loads).toBe(0);
  });
  it('loads again when the person comes back and the board has a new build, and says no word', async () => {
    live = NEXT; away(60); await moment(50);
    expect([loads, document.querySelector<HTMLElement>('#notice')?.hidden ?? true]).toEqual([1, true]);
  });
  it('is not taken from a person who already touched it', async () => {
    live = NEXT; away(60); key('Shift'); await moment(50);
    expect(loads).toBe(0);
  });
  it('never loads while it is hidden', async () => {
    live = NEXT; away(60); see('hidden'); await moment(50); see('hidden'); await moment(50);
    expect(loads).toBe(0);
    see('visible');
  });
  it('asks a second time when the phone wakes up without a line', async () => {
    live = NEXT; silent = 1; away(60); await moment(50);
    expect(loads).toBe(0);
    await vi.waitFor(() => expect(loads).toBe(1), 6_000);
  });
  it('loads once in ten minutes at most', async () => {
    live = NEXT; away(60); await moment(50); away(5); await moment(50);
    expect(loads).toBe(1);
    away(6); await moment(50);
    expect(loads).toBe(2);
  });
});

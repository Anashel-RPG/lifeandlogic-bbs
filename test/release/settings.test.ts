// follows: proof, setting, place
import { describe, expect, it } from 'vitest';
import type { Config, Practice } from '#hub-core/release/practice';
import { shared } from '#hub-core/release/practice';
import { changedToo, differences, knownTo, liveOf, nextOf, ownOf, placeProblems, type PlaceFile } from '../../tools/release/settings';
import { wordsOf } from '../../tools/release/words';
import example from '../../tools/release/place.example.json';

const BOARD: Config = {
  name: 'll-bbs', routes: [{ pattern: 'bbs.example.com', custom_domain: true }], workers_dev: false, preview_urls: false,
    vars: { HOSTS: 'bbs.example.com', PAGE: 'https://bbs.example.com/sign-in', BOARD: 'A', LOBBIES: 16, LIMITS: { a: 1 } },
  observability: { enabled: true, redact_query_string: true }, services: [{ binding: 'SEAL', service: 'll-bbs-seal' }], r2_buckets: [{ binding: 'FILES', bucket_name: 'll-bbs-files' }],
};
const SEAL: Config = { name: 'll-bbs-seal', vars: { MAIL_FROM: 'x <x@example.com>' }, secrets_store_secrets: [{ binding: 'RESEND_KEY', store_id: '0', secret_name: 'resend__example-com' }] };
const PLACE: PlaceFile = { account: '1'.repeat(32), host: 'board.club.test', practice: 'board-next.club.test', mail: 'The club <board@club.test>',
  vault: { store: '2'.repeat(32), mail: 'resend__club' }, vars: { BOARD: 'The club', LOBBIES: 4 } };
const OWN: Practice = { host: 'bbs-next.example.com', standIn: 'll-bbs-stand-in-next', routes: ['bbs-next.example.com'], crons: [],
  vars: { HOSTS: 'bbs-next.example.com', PAGE: 'https://bbs-next.example.com/sign-in' } };

const PORTAL = { service: 'my-portal', entrypoint: 'BoardLink', name: 'portal.test', page: 'https://portal.test/connect/bbs', home: 'https://portal.test/home', live: false };

describe('the file of a place', () => {
  it('serves for the account of anybody, and the invented one serves for a dry run alone', () => {
    expect(placeProblems(PLACE, true)).toEqual([]);
    expect(placeProblems(example, false)).toEqual([]);
    expect(placeProblems(example, true)).toEqual(['account', 'host', 'practice', 'mail', 'vault.store', 'vault.mail', 'portal.name', 'portal.page', 'portal.home'].map((line) => `${line}: it still holds the invented value`));
  });
  it('a true address that only looks like the invented one serves', () => {
    expect(placeProblems({ ...PLACE, host: 'bbs.my-example.test', mail: 'The club <board@my-example.test>' }, true)).toEqual([]);
  });
  it.each<[string, unknown, RegExp]>([
    ['a word that nobody reads', { ...PLACE, hots: 'x' }, /« hots » is no line/], ['a key', { ...PLACE, vars: { BOARD: ['re', 'Invented0Invented0'].join('_') } }, /holds a key/],
      ['the same address twice', { ...PLACE, practice: PLACE.host }, /practice:/],
    ['the board under the practice address', { ...PLACE, host: `a.${PLACE.practice}` }, /practice:/], ['an address with a path', { ...PLACE, host: 'club.test/x' }, /host:/],
      ['no account', { ...PLACE, account: '' }, /account:/],
    ['its own HOSTS', { ...PLACE, vars: { HOSTS: 'x' } }, /vars.HOSTS/], ['its own page of the portal', { ...PLACE, vars: { PORTAL_PAGE: 'x' } }, /vars.PORTAL_PAGE/], ['a portal without a name', { ...PLACE, portal: { ...PORTAL, name: '' } }, /portal.name/],
    ['a portal that says not whether it is live', { ...PLACE, portal: { ...PORTAL, live: undefined } }, /portal.live/],
    ['a page of the portal in the clear', { ...PLACE, portal: { ...PORTAL, page: 'http://portal.test/connect' } }, /portal.page/], ['no object at all', [], /one JSON object/],
  ])('with %s is refused', (_, given, why) => { expect(placeProblems(given, true).join('\n')).toMatch(why); });
});

describe('the settings of a place', () => {
  it('take the account, the addresses, the vault and the plain values, and nothing else', () => {
    const board = liveOf('bbs', BOARD, BOARD, PLACE), seal = liveOf('seal', SEAL, BOARD, PLACE);
    expect(board).toMatchObject({ account_id: PLACE.account, routes: [{ pattern: PLACE.host }],
      vars: { HOSTS: PLACE.host, PAGE: `https://${PLACE.host}/sign-in`, BOARD: 'The club', LOBBIES: 4, LIMITS: { a: 1 } }, triggers: { crons: [] } });
    expect(seal).toMatchObject({ vars: { MAIL_FROM: PLACE.mail }, secrets_store_secrets: [{ binding: 'RESEND_KEY', store_id: PLACE.vault.store, secret_name: PLACE.vault.mail }] });
    expect([...changedToo(BOARD, board), ...changedToo(SEAL, seal)]).toEqual([]);
    expect(JSON.stringify([board, seal])).not.toMatch(/example\./);
  });
  it.each<[string, Config]>([['workers_dev', { workers_dev: true }], ['vars.LIMITS.a', { vars: { ...(BOARD.vars as object), LIMITS: { a: 9 } } }],
    ['services.0.service', { services: [{ binding: 'SEAL', service: 'other' }] }],
    ['r2_buckets.0.bucket_name', { r2_buckets: [{ binding: 'FILES', bucket_name: 'other' }] }], ['triggers', { triggers: { crons: ['* * * * *'] } }]])('a change of %s stops the release',
      (path, more) => {
    expect(changedToo(BOARD, { ...liveOf('bbs', BOARD, BOARD, PLACE), ...more }).join()).toContain(`« ${path}`);
  });
  it('bind the portal on the live board only once the file says so, and the practice place plays it from the first day', () => {
    const board: Config = { ...BOARD, vars: { ...(BOARD.vars as object), PORTAL_PAGE: '', PORTAL_NAME: '', PORTAL_HOME: '' } }, off = { ...PLACE, portal: PORTAL }, on = { ...PLACE, portal: { ...PORTAL, live: true } };
    const bound = { binding: 'PORTAL', service: 'my-portal', entrypoint: 'BoardLink', props: { caller: 'll-bbs' } };
    expect(liveOf('bbs', board, board, off)).toMatchObject({ services: board.services, vars: { PORTAL_PAGE: '' } });
    const live = liveOf('bbs', board, board, on);
    expect(live).toMatchObject({ services: [...board.services as object[], bound], vars: { PORTAL_PAGE: PORTAL.page, PORTAL_NAME: PORTAL.name, PORTAL_HOME: PORTAL.home } });
    expect([...changedToo(board, live), ...changedToo(board, liveOf('bbs', board, board, off))]).toEqual([]);
    // A version from before the portal, brought back by its commit, gets no binding that it cannot use.
    expect(liveOf('bbs', BOARD, BOARD, on).services).toEqual(BOARD.services);
    expect(liveOf('seal', SEAL, board, on).services).toBeUndefined();
    const own = ownOf({ ...OWN, plays: { PORTAL: 'BoardLink' }, vars: { ...OWN.vars, PORTAL_PAGE: 'https://bbs-next.example.com/#agent=practice-code', PORTAL_NAME: 'x', PORTAL_HOME: 'y' } }, off), full = liveOf('bbs', board, board, off, true), next = nextOf(full, own);
    expect(shared(full, next, own)).toEqual([]);
    expect(next.services).toContainEqual({ binding: 'PORTAL', service: 'll-bbs-stand-in-next', entrypoint: 'BoardLink' });
    expect(next.vars).toMatchObject({ PORTAL_PAGE: `https://${PLACE.practice}/#agent=practice-code`, PORTAL_NAME: PORTAL.name, PORTAL_HOME: PORTAL.home });
  });
  it('the listener hears the live board only once the file says so, and the practice place always', () => {
    const asks = { binding: 'TELEMETRY', service: 'll-bbs-telemetry', entrypoint: 'Desk', props: { caller: 'll-bbs' } }, on = { ...PLACE, telemetry: { live: true } };
    for (const off of [PLACE, { ...PLACE, telemetry: { live: false } }]) expect(liveOf('bbs', BOARD, BOARD, off)).toMatchObject({ services: BOARD.services, tail_consumers: [] });
    const live = liveOf('bbs', BOARD, BOARD, on), next = nextOf(liveOf('bbs', BOARD, BOARD, PLACE, false, true), ownOf(OWN, PLACE));
    expect(live).toMatchObject({ services: [...BOARD.services as object[], asks], tail_consumers: [{ service: 'll-bbs-telemetry' }] });
    expect(changedToo(BOARD, live)).toEqual([]);
    expect(next).toMatchObject({ tail_consumers: [{ service: 'll-bbs-telemetry-next' }] });
    expect(next.services).toContainEqual(expect.objectContaining({ binding: 'TELEMETRY', service: 'll-bbs-telemetry-next' }));
    expect(liveOf('seal', SEAL, BOARD, on).tail_consumers).toBeUndefined();
    // Another listener is a change that nobody asked for.
    expect(changedToo(BOARD, { ...live, tail_consumers: [{ service: 'll-bbs-telemetry' }, { service: 'other-telemetry' }] })).not.toEqual([]);
    expect(changedToo(BOARD, { ...live, services: [...BOARD.services as object[], { ...asks, service: 'other-telemetry' }] })).not.toEqual([]);
    expect(placeProblems(on, true)).toEqual([]);
    for (const telemetry of [true, {}, { live: 'yes' }, { live: true, more: 1 }]) expect(placeProblems({ ...PLACE, telemetry }, true).join()).toContain('telemetry');
  });
  it('a value for a variable that the board does not have is refused', () => {
    for (const vars of [{ OTHER: 'x' }, { LOBBIES: '4' }, { LIMITS: 4 }] as Record<string, string | number>[]) expect(() => liveOf('bbs', BOARD, BOARD, { ...PLACE, vars })).toThrow(/no variable/);
  });
  it('reads an earlier version without a value whose variable came after it, and refuses that value for nobody else', () => {
    const later = { ...PLACE, vars: { ...PLACE.vars, OTHER: 'x' } };
    expect(liveOf('bbs', BOARD, BOARD, knownTo(BOARD, later))).toEqual(liveOf('bbs', BOARD, BOARD, PLACE));
    expect(() => liveOf('bbs', BOARD, BOARD, later)).toThrow(/no variable/);
  });
  it('the practice place shares no address and no store with the live one, and its log hides the questions too', () => {
    const live = liveOf('bbs', BOARD, BOARD, PLACE), own = ownOf(OWN, PLACE), next = nextOf(live, own);
    expect(shared(live, next, own)).toEqual([]);
    expect(next).toMatchObject({ name: 'll-bbs-next', routes: [{ pattern: PLACE.practice }], vars: { HOSTS: PLACE.practice }, observability: { redact_query_string: true } });
  });
  it('differences names each path, in both directions', () => { expect(differences({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 3] }, d: 0 })).toEqual(['a', 'b.c.1', 'd']); });
});

describe('the words of the command', () => {
  it.each([[[]], [['live']], [['live', '--gone']], [['--go']], [['live', '--go', '--dry-run']], [['live', '--back', '--to', 'x']], [['live', '--back', '--log']], [['live', '--first', '--go']],
    [['live', '--go', '--only', 'bbs']], [['live', '--note', 'x', '--go']],
    [['live', '--go', '--go']], [['next', '--back', '--only', 'shop']]])('%j is no order, and nothing starts', (words) => { expect(Array.isArray(wordsOf(words))).toBe(true); });
  it.each([[['live', '--go'], { act: 'ship', go: true }], [['next', '--dry-run'], { act: 'ship', dry: true, go: false }], [['live', '--back'], { act: 'back', go: false }],
    [['live', '--back', '--drill', '--go'], { act: 'back', drill: true, go: true }],
    [['live', '--note', 'a new list', '--only', 'bbs', '--go'], { act: 'note', why: 'a new list', only: 'bbs' }]])('%j is heard', (words, heard) => { expect(wordsOf(words)).toMatchObject(heard); });
});

// follows: proof, owner, ceiling
// The places of the icons on the background: one layout for each size of screen, kept by the person's own object.
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { personAt } from '../../workers/bbs/src/ask';
import { iconsOf, placesOf, ICONS } from '../../workers/bbs/src/desk/icons';
import type { Part } from '../../workers/bbs/src/inside';
import { env, member, visitor, type Member } from '../kit';

const put = (who: Member, size: string, places: object) => who.ask('PUT /api/desk/icons', {}, { size, places } as never);
const kept = async (who: Member) => (await who.ask('GET /api/desk', {})).body.icons ?? [];

describe('the places of the icons', () => {
  it('each size of screen keeps its own, the last arranged first, and no place at all forgets one', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron');
    expect((await put(a, '9x5', { 'desk:mail': [0, 0], 'shortcut:s-1': [8, 4] })).status).toBe(200);
    await put(a, '4x9', { 'desk:mail': [3, 8] });
    expect(await kept(a)).toEqual([{ size: '4x9', places: { 'desk:mail': [3, 8] } }, { size: '9x5', places: { 'desk:mail': [0, 0], 'shortcut:s-1': [8, 4] } }]);
    await put(a, '9x5', { 'desk:mail': [1, 0] });
    expect((await kept(a)).map((one) => one.size)).toEqual(['9x5', '4x9']);
    await put(a, '9x5', {});
    expect(await kept(a)).toEqual([{ size: '4x9', places: { 'desk:mail': [3, 8] } }]);
    expect(await kept(b)).toEqual([]);
  });
  it('twelve sizes at most: the one arranged the longest ago leaves', async () => {
    const a = await member('Ada Lark');
    for (let i = 1; i <= 13; i++) expect((await put(a, `${i}x5`, { 'desk:mail': [0, i] })).status).toBe(200);
    expect((await kept(a)).map((one) => one.size)).toEqual(Array.from({ length: 12 }, (_, i) => `${13 - i}x5`));
  });
  it('only names and squares of the grid are kept, and a size that is no size is refused', async () => {
    const places = { 'desk:mail': [0, 0], 'desk:bad name': [0, 0], other: [0, 0], 'desk:a': [40, 0], 'desk:b': [-1, 0], 'desk:c': [1.5, 0], 'desk:d': [1], 'desk:e': 'x', 'shortcut:s-2': [39, 11_999], 'home:c-1': [3, 2] };
    expect(placesOf(places)).toEqual({ 'desk:mail': [0, 0], 'shortcut:s-2': [39, 11_999], 'home:c-1': [3, 2] });
    expect(Object.keys(placesOf(Object.fromEntries(Array.from({ length: ICONS + 5 }, (_, i) => [`desk:k${i}`, [0, i]]))))).toHaveLength(ICONS);
    for (const size of ['', '0x5', '41x5', '5x41', '9', '9x5x1', 'axb', 9]) expect(() => iconsOf({ size, places: {} }), String(size)).toThrow();
    const a = await member('Ada Lark');
    expect((await put(a, '900x5', { 'desk:mail': [0, 0] })).status).toBe(400);
    expect((await visitor.ask('PUT /api/desk/icons', {}, { size: '9x5', places: {} })).status).toBe(401);
  });
  it('they are in the copy of the account', async () => {
    const a = await member('Ada Lark');
    await put(a, '9x5', { 'desk:mail': [2, 2] });
    const part = await runInDurableObject(personAt(env, a.num), (object) => (object as unknown as { parts(): Record<string, (next: string | null) => Promise<Part>> }).parts()['desk']!(null));
    expect(part.rows.filter((r) => r.kind === 'icons')).toEqual([{ kind: 'icons', value: { size: '9x5', places: { 'desk:mail': [2, 2] } } }]);
  });
  it('an object of the board stands on the background as a shortcut, once', async () => {
    const a = await member('Ada Lark'), pin = (target: string) => a.ask('POST /api/desk/shortcuts', {}, { kind: 'thing', target, name: 'MailBox', icon: 'mail' });
    const first = await pin('mail');
    expect([first.status, first.body.kind, first.body.target]).toEqual([200, 'thing', 'mail']);
    expect((await pin('mail')).body.id).toBe(first.body.id);
    expect((await pin('two words')).status).toBe(400);
  });
});

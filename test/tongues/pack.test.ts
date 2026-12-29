// follows: proof, simple
// The windows in French and in Korean: each word of the English tables exists there, with the same holes and the same codes, and it is written as its language is.
import { describe, expect, it, vi } from 'vitest';
import { LANGS } from '../../workers/bbs/src/shapes/base';
import * as chat from '../../workers/bbs/app/chat/words';
import * as conf from '../../workers/bbs/app/conf/words';
import * as dates from '../../workers/bbs/app/dates/words';
import * as opening from '../../workers/bbs/app/desk/opening';
import * as desk from '../../workers/bbs/app/desk/words';
import * as files from '../../workers/bbs/app/files/words';
import * as guide from '../../workers/bbs/app/guide/words';
import * as home from '../../workers/bbs/app/home/words';
import * as kit from '../../workers/bbs/app/kit/sayings';
import * as leave from '../../workers/bbs/app/leave/words';
import * as mail from '../../workers/bbs/app/mail/words';
import * as ops from '../../workers/bbs/app/ops/words';
import * as people from '../../workers/bbs/app/people/words';
import * as portal from '../../workers/bbs/app/portal/words';
import * as search from '../../workers/bbs/app/search/words';
import * as shell from '../../workers/bbs/app/shell/words';
import * as sign from '../../workers/bbs/app/sign/words';
import { fr } from '../../workers/bbs/app/tongues/fr';
import { josa } from '../../workers/bbs/app/tongues/josa';
import { ko } from '../../workers/bbs/app/tongues/ko';
import { speak, use } from '../../workers/bbs/app/tongues/speak';

// Some words count with the kit, whose files listen to the page as they are read. There is no page here.
vi.hoisted(() => { Object.assign(globalThis, { document: { addEventListener: () => undefined, documentElement: {} }, window: globalThis }); });

const ENGLISH: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  chat, conf, dates, desk, files, guide, home, kit, leave, mail, opening, ops, people, portal, search, shell, sign: { SESSION: sign.SESSION },
};
const PACKS = { fr, ko } as unknown as Readonly<Record<'fr' | 'ko', Readonly<Record<string, Readonly<Record<string, unknown>>>>>>;
/** What the code reads, and no person does. */
const isCode = (at: string): boolean => /^opening\..*\.(?:id|kind|to|go)$|^portal\.SHELF\..*\.(?:ways|whole)$/.test(at);
/** Words that are the same in French, names, and formats of files. */
const ALIKE = /^(?:BBS|messages?|Cc|Type|Date|Message|Messages|Note|Notes|Images?|Console|Page|Pages|Action|Portal|Photo|Forum|Description|Index|Permissions|Discussions?|Participants?|Conversation|Projection|Maximum|Violet|Table|Options?|Invitation|Minute|Pause|Session|urgent|PNG|JPEG|GIF|WebP|TXT|PDF|ZIP|MP3|WAV|MP4|Zoom|Menu|Menus|Source|Sources|min|Excuse)$|^[^A-Za-z]*$|^\W*$/;
/** Without the names and the figures that the sample put in it. */
const bare = (text: string): string => text.replace(/\[object Object\]|Zoe\d|\b(?:\d+|yes|hour|null|true|false|NaN)\b|[•,]/g, '').trim();
const SAMPLES: readonly (readonly unknown[])[] = [['Zoe1', 'Zoe2', 'Zoe3', 'Zoe4', 'Zoe5'], [7, 8, 9, 6, 5], [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], ['hour', 'Zoe2', 7], ['yes', 'Zoe2'], ['Zoe1', 'yes'], ['Zoe1', null], [['Zoe1', 'Zoe2']], [['Zoe1']],
  [{ messages: 7, drafts: 8 }], [{ messages: 1, drafts: 0 }], [7, true], [7, false], ['Zoe1', true], ['Zoe1', false], ['Zoe1', false, true], ['Zoe1', 7, true], ['Zoe1', 7, false], ['Zoe1', 0, false], ['Zoe1', 'Zoe2', '']];

interface Read { readonly at: string; readonly en: string; readonly own: string }
/** Every string of a table beside its own, and what is wrong with its shape. */
function beside(at: string, en: unknown, own: unknown, out: Read[], wrong: string[]): void {
  if (typeof en !== typeof own || Array.isArray(en) !== Array.isArray(own)) { wrong.push(`${at}: missing, or another kind`); return; }
  if (typeof en === 'string') { out.push({ at, en, own: own as string }); return; }
  if (typeof en === 'function') {
    for (const given of SAMPLES) {
      let a: unknown, b: unknown;
      try { a = en(...given); } catch { continue; }
      try { b = (own as (...x: unknown[]) => unknown)(...given); } catch (e) { wrong.push(`${at}(${given.join()}): ${String(e)}`); continue; }
      const all = JSON.stringify(a), mine = JSON.stringify(b);
      if (all.includes('undefined')) continue;
      for (const one of ['Zoe1', 'Zoe2', 'Zoe3', 'Zoe4', 'Zoe5']) if (all.includes(one) !== mine.includes(one)) wrong.push(`${at}(${given.join()}): ${one} is ${all.includes(one) ? 'lost' : 'added'}`);
      beside(`${at}(${given.join()})`, a, b, out, wrong);
    }
    return;
  }
  if (typeof en !== 'object' || en === null) { if (en !== own) wrong.push(`${at}: ${String(en)} became ${String(own)}`); return; }
  const theirs = own as Readonly<Record<string, unknown>>, list = Array.isArray(en);
  if (Object.keys(en).join() !== Object.keys(theirs).filter((k) => list || Object.hasOwn(en, k)).join() && Object.keys(en).length !== Object.keys(theirs).length) wrong.push(`${at}: another number of entries`);
  for (const key of Object.keys(theirs)) if (!Object.hasOwn(en, key)) wrong.push(`${at}.${key}: nobody reads it`);
  for (const [key, value] of Object.entries(en)) {
    // In a list, a small word alone is a code: `['yes', 'Oui']`.
    if (isCode(`${at}.${key}`) || (list && typeof value === 'string' && /^[a-z\d-]+$/.test(value))) { if (JSON.stringify(value) !== JSON.stringify(theirs[key])) wrong.push(`${at}.${key}: the code ${JSON.stringify(value)} changed`); continue; }
    beside(`${at}.${key}`, value, theirs[key], out, wrong);
  }
}
const tables = (area: string): [string, unknown][] => Object.entries(ENGLISH[area]!).filter(([, t]) => typeof t === 'object');

describe.each(['fr', 'ko'] as const)('the windows in %s', (lang) => {
  const read: Read[] = [], wrong: string[] = [];
  for (const area of Object.keys(ENGLISH)) for (const [name, table] of tables(area)) beside(`${area}.${name}`, table, PACKS[lang][area]?.[name], read, wrong);
  it('have every word of the English ones, with the same holes and the same codes', () => { expect(wrong).toEqual([]); expect(read.length).toBeGreaterThan(1_500); });
  it('leave no word in English', () => {
    expect(read.filter(({ en, own }) => (en.trim() && !own.trim()) || (en === own && !ALIKE.test(bare(en)))).map(({ at, own }) => `${at}: ${own}`)).toEqual([]);
  });
  it('are written as their language is', () => {
    const never = lang === 'fr'
      ? /[^\u00a0\s\d?!…»”)][?!;](?!\w)|[^\u00a0\s\d]:(?=\s|$)|[ ][?!:;»]|«(?!\u00a0)|(?<!\u00a0)»|'|"|[\u2013\u2014]/
      : /당신|에 대해서?(?=\s)|에 있어서|가지고 있|되어지|[\u2013\u2014'"]|[을를이가은는]\([을를이가은는]\)|(?<=고|며|서|면), /;
    expect(read.filter(({ own }) => never.test(own)).map(({ at, own }) => `${at}: ${own} « ${never.exec(own)?.[0]} »`)).toEqual([]);
  });
  it('are laid over the English ones, and what is missing stays in English', () => {
    const table = { a: 'One', b: (n: number): string => `${n} left`, get c() { return 'Three'; } };
    use({ x: { T: { a: 'Un', b: (n: number): string => `reste ${n}`, get c() { return 'Trois'; } } } });
    speak('x', { T: table }); speak('y', { T: { a: 'One' } });
    expect([table.a, table.b(2), table.c]).toEqual(['Un', 'reste 2', 'Trois']);
    // The words of the kit are read before the pack that needs them is here.
    const early = { a: 'One', b: 'Two' }; speak('early', { T: early }); use({ early: { T: { a: 'Un' } } });
    expect(early).toEqual({ a: 'Un', b: 'Two' });
    use({});
  });
});
it('a Korean particle follows the last sound of the name before it', () => {
  expect([josa('자료실', '을'), josa('메시지', '을'), josa('자료실', '으로'), josa('게시판', '으로'), josa('“홈”', '이'), josa('Mara', '은'), josa('Adam', '은'), josa('BBS 7', '으로')])
    .toEqual(['자료실을', '메시지를', '자료실로', '게시판으로', '“홈”이', 'Mara는', 'Adam은', 'BBS 7로']);
  expect(LANGS).toEqual(['en', 'fr', 'ko']);
});

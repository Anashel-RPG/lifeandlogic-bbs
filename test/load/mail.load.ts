// follows: proof, owner, view, ceiling
// One member who kept everything for years: 50,000 letters in 100 folders, 200 conferences read in part, 30 closed ones, 2,000 people they wrote with.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import { cursorOf, sortKey } from '../../workers/bbs/src/mail/rules';
import { Conference, type Person } from '../../workers/bbs/src/index';
import type { Incoming } from '../../workers/bbs/src/inside';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import type { Draft } from '../../workers/bbs/src/shapes/mail';
import { DAY, env, member } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, say, small, wordAt, wordy } from './kit';

const LETTERS = 50_000, FOLDERS = 100, PEOPLE = 2_000, MARKS = 200, SEATS = 30, READ = 100_000, YEARS = 5 * 365 * DAY, RARE = 'quillwort', start = Date.now() - YEARS, roll = dice(41);
const text = (words: number): string => Array.from({ length: words }, () => wordy(roll, 20_000)).join(' ');
const uuid = (i: number): string => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, folder = (i: number): string => `f-${uuid(i)}`;
const confOf = (i: number): string => `c-load${String(i).padStart(5, '0')}`;
const someone = (i: number): Addressee => ({ kind: 'person', id: `p_${String(i).padStart(16, '0')}`, name: `${wordAt(200 + (i % 97))} ${wordAt(3_000 + i)}` });

type Row = (string | number | null)[];
/** The rows that one letter leaves in each table: 40 letters in 100 were sent, 16 are in the MailBox, 4 are in the trash since 31 days, and one folder holds an eighth of what is filed. */
function letterAt(n: number, me: Addressee, now: number): Readonly<Record<'letter' | 'words' | 'copy' | 'done', Row>> & { readonly named: Row[]; readonly past: Row[]; readonly out: boolean } {
  const out = n % 5 < 2, id = `${out ? 's' : 'l'}-${uuid(n)}`, other = someone(roll(PEOPLE)), at = start + Math.floor((n / LETTERS) * YEARS), part = n % 100, held = n % 20 === 1;
  const box = part < 4 ? 'trash' : part < 20 ? 'mailbox' : folder(roll(8) === 0 ? 0 : 1 + roll(FOLDERS - 1)), unread = !out && n > LETTERS - 2_500 ? 1 : 0;
  const subject = text(4), body = `${text(20 + roll(80))}${n % 10_000 === 77 ? ` ${RARE}` : ''}`, people = JSON.stringify({ to: [out ? other : me], cc: [], bcc: [] });
  const files = held ? JSON.stringify([{ id: `f${n}`, key: `files/${n}`, name: `chart-${n}.pdf`, size: 200_000, type: 'pdf', print: 'abc' }]) : '[]', from = out ? me : other;
  return {
    out, words: [n, subject, body, held ? `chart ${n} pdf` : ''], copy: [id, other.id, other.name], done: out ? [`draft-${uuid(n)}`, id, at] : [id, at],
    letter: [n, id, out ? 'out' : 'in', from.id, from.name, people, other.name, sortKey(other.name), subject, sortKey(subject), body, files, held ? 1 : 0,
      body.length + (held ? 200_000 : 0), at, unread, box, box === 'trash' ? now - 31 * DAY : null],
    named: [[me.id, id], [other.id, id]],
    past: (out ? ['created', 'sent', 'delivered', 'read'] : ['sent', 'delivered', 'read']).map((act) => [id, act, other.id, other.name, at, `${id}/${act}/me`]),
  };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('a member', () => {
  it('with 50,000 letters in 100 folders', async () => {
    const m = await member('Night Reader'), person = personAt(env, m.num) as unknown as DurableObjectStub<Person>, me: Addressee = { kind: 'person', id: m.num, name: m.name }, now = Date.now();
    say('fact', { store: 'Person', what: 'a member who has just joined', bytes: await runInDurableObject(person, (_, { storage }) => storage.sql.databaseSize) });
    await fill(person, LETTERS, 5_000, (sql, from, to) => {
      const all = Array.from({ length: to - from }, (_, i) => letterAt(from + i + 1, me, now)), sent = all.filter((l) => l.out), came = all.filter((l) => !l.out);
      rows(sql, 'INTO letters (n, id, way, from_id, from_name, people, who, who_key, subject, subject_key, body, files, file_count, size, at, unread, box, gone, priority, was)',
        all.map((l) => l.letter), "'normal', 'mailbox'");
      rows(sql, 'INTO letter_words (rowid, subject, body, files)', all.map((l) => l.words));
      rows(sql, 'OR IGNORE INTO named (who, letter)', all.flatMap((l) => l.named));
      rows(sql, 'INTO mail_history (letter, act, who_id, who_name, at, once)', all.flatMap((l) => l.past));
      rows(sql, 'INTO copies (letter, id, name, kind, way, state)', sent.map((l) => l.copy), "'person', 'to', 'delivered'");
      rows(sql, 'INTO sent (draft, letter, at)', sent.map((l) => l.done));
      rows(sql, 'INTO arrived (letter, at)', came.map((l) => l.done));
    });
    await fill(person, READ, 20_000, (sql, from, to) => {
      rows(sql, 'INTO first_reads (mark, n, at)', Array.from({ length: to - from }, (_, i) => [1 + ((from + i) % MARKS), 1 + Math.floor((from + i) / MARKS), start + from + i]));
    });
    await fill(person, 1, 1, (sql) => {
      const people = Array.from({ length: PEOPLE }, (_, i) => someone(i)), count = (most: number) => Array.from({ length: most }, (_, i) => i);
      rows(sql, 'INTO folders (id, name, parent, at)', count(FOLDERS).map((i) => [folder(i), `${wordAt(500 + i)} ${i}`, i % 5 ? folder(i - (i % 5)) : null, start]));
      rows(sql, 'INTO correspondents (who, name, at)', people.map((p, i) => [p.id, p.name, start + i]));
      rows(sql, 'INTO traces (place, id)', people.map((p) => ['person', p.id]));
      // A year ago this member had read everything but twenty posts of each conference.
      const ahead = JSON.stringify(count(10).map((k) => 510 + 2 * k)), back = JSON.stringify(count(10).map((k) => 400 + 3 * k));
      rows(sql, 'INTO marks (id, conference, upto, ahead, back)', count(MARKS).map((i) => [i + 1, confOf(i + 1), 500, ahead, back]));
      rows(sql, 'INTO seats (conference, name, parent, last, hidden, role)', count(SEATS).map((i) => [`c-shut${String(i).padStart(5, '0')}`, `Quiet ${wordAt(900 + i)}`, null, 600, 1, 'contributor']));
      rows(sql, 'INTO shortcuts (id, kind, target, name, icon, at)', count(60).map((i) => [`short-${i}`, 'conference', confOf(i), wordAt(700 + i), 'news', start + i]));
      const layout = JSON.stringify(Object.fromEntries(count(20).map((k) => [`conf:${confOf(k)}`, { rect: [40, 40, 500, 400], zoomed: false, split: 140, open: k }])));
      rows(sql, 'INTO layouts (key, layout)', ['stripes-wide', 'stripes-phone', 'early-wide', 'early-phone'].map((key) => [key, layout]));
    });

    const last = vi.spyOn(Conference.prototype, 'last').mockReturnValue({ last: 900 } as never);
    const desk = await m.fetch('/api/desk'), shown = await desk.text();
    expect(desk.status).toBe(200);
    say('fact', { store: 'Person', what: 'the whole Desktop, as the door gives it', bytes: shown.length, closed: SEATS, calls: last.mock.calls.length });

    const figures = await measured('Person', person, async ({ ask, object, state }) => {
      const { sql } = state.storage, { num } = m, session = sql.exec<{ id: string }>('SELECT id FROM sessions LIMIT 1').one().id;
      await ask('the session, at each request', (o) => o.readSession(num, session));
      await ask('the whole Desktop', (o) => o.desk(num));
      await ask('the first page of the MailBox', (o) => o.mail(num, {}));
      const [middle] = sql.exec<{ at: number; id: string }>("SELECT at, id FROM letters WHERE box = 'mailbox' ORDER BY at LIMIT 1 OFFSET 4000").toArray();
      await ask('a page after the 4,000th', (o) => o.mail(num, { next: cursorOf([middle!.at, middle!.id]) }));
      for (const [sort, name] of [['who', 'name'], ['subject', 'subject'], ['size', 'size'], ['at', 'date']] as const) {
        await ask(`a folder of 5,000 letters, sorted by ${name}`, (o) => o.mail(num, { folder: folder(0), sort }));
      }
      await ask('the list of the folders, with their counts', (o) => o.folders(num));
      const [some] = sql.exec<{ id: string }>("SELECT id FROM letters WHERE box = 'mailbox' AND way = 'in' ORDER BY at DESC LIMIT 1").toArray();
      await ask('one letter', (o) => o.openLetter(num, some!.id));
      await ask('it is marked as read', (o) => o.seenLetter(num, some!.id, true));
      const common = wordAt(0), usual = wordAt(12), held = (word: string): number => sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM letter_words WHERE letter_words MATCH ?', `"${word}"*`).one().n;
      say('fact', { store: 'Person', what: 'letters that hold each word', common: held(common), usual: held(usual), rare: held(RARE) });
      await ask('a search: a rare word', (o) => o.search(num, RARE, 41));
      await ask('a search: a word of one letter in 3', (o) => o.search(num, usual, 41));
      await ask('a search: a word of almost every letter', (o) => o.search(num, common, 41));
      const { id: from, name } = someone(5), plain = { cc: [], files: [], parent: null, priority: 'normal' } as const;
      const letter: Incoming = { ...plain, id: `l-${uuid(900_001)}`, from: { id: from, name }, to: [me], subject: 'Fog signals', body: text(60), at: now };
      await ask('a new letter arrives', (o) => o.receive(num, letter));
      await ask('the names it proposes, at each letter typed', (o) => o.correspondents(num, 'ba'));
      const draft: Draft = { ...plain, id: 'draft-900001', rev: 0, to: [someone(7)], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Tides', body: text(80), at: 0 };
      await ask('a draft is saved for the first time', (o) => o.saveDraft(num, draft));
      await ask('it is saved again, three seconds later', (o) => o.saveDraft(num, { ...draft, rev: 1, body: `${draft.body} and so on` }));
      await ask('it is sent', (o) => o.send(num, draft.id, 2, { to: [someone(7)], cc: [], bcc: [], staff: false }));
      const fifty = sql.exec<{ id: string }>("SELECT id FROM letters WHERE box = 'mailbox' ORDER BY at LIMIT 50").toArray().map((r) => r.id);
      await ask('50 letters move to a folder', (o) => o.move(num, fifty, folder(3)));
      await ask('a folder of 5,000 letters: how many are inside', (o) => o.dropFolder(num, folder(0), false));
      await ask('it goes to the trash', (o) => o.dropFolder(num, folder(0), true));
      await ask('it comes back', (o) => o.putBack(num, [folder(0)]));
      await ask('50 posts are read', (o) => o.mark(num, { conference: confOf(7), read: Array.from({ length: 50 }, (_, i) => 600 + i) }));
      await ask('a year of posts is marked as read', (o) => o.mark(num, { conference: confOf(8), all: 200_000 }));
      await ask('a window moves', (o) => o.arrange(num, 'stripes-wide', { one: { rect: [1, 2, 300, 200], zoomed: false } }, session));
      await ask('the trash of the night: one turn of 200 letters', (o) => jobOf(o, 'trash')());
      await ask('somebody they wrote with leaves the board', (o) => o.forget(num, someone(7).id));
      await ask('what waits to leave', (o) => jobOf(o, 'mail-leaves')());
      await ask('the first page of the copy of the account: letters', () => (object as unknown as { parts(): Record<string, (next: string | null) => Promise<unknown>> }).parts()['letters']!(null));
      expect(isRefusal(object.desk(num))).toBe(false);
    });
    await measured('Person', person, async (bench) => { await nightly(bench, env.COPIES); await nightly(bench, env.COPIES, 100); });
    for (const name of ['the session, at each request', 'the first page of the MailBox', 'one letter']) small(figures.find((f) => f.ask === name), 400);
    // Each change counts the unread letters again, and this member has 1,500 of them.
    small(figures.find((f) => f.ask === 'a new letter arrives'), 2_000);
  });
});

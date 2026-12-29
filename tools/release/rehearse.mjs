// follows: proof, undo, place
// The change of version, played on this computer with real stores: the version of today, a newer one, the one before again, and the newer one again.
//   node tools/release/rehearse.mjs
// The newer version has another page file and two new tables. After each turn, every row and every file of the turn before must still be there, and nobody signs in again.
import { startPlace } from '../practice/index.mjs';
import { send } from '../practice/samples.mjs';
import { questionsOf } from './road.ts';

const NEWER = [
  { file: 'workers/bbs/app/board.ts', from: 'void start(parts);', to: "document.documentElement.dataset.rehearsal = 'newer';\nvoid start(parts);" },
  { file: 'workers/bbs/src/leave/person.ts', from: '[...PersonFiles.STEPS, COPY]', to: "[...PersonFiles.STEPS, COPY, { name: 'rehearsal', sql: 'CREATE TABLE rehearsal (n INTEGER PRIMARY KEY)' }]" },
  { file: 'workers/bbs/src/chat/room.ts', from: '[...Kept.STEPS, TABLES]', to: "[...Kept.STEPS, TABLES, { name: 'rehearsal', sql: 'CREATE TABLE rehearsal (n INTEGER PRIMARY KEY)' }]" },
];
/** What leaves by itself: a piece of work that is owed ends when it arrives. */
const MOVES = new Set(['owed']);
const bad = [], must = (true_, what) => { console.log(`${true_ ? 'true ' : 'FALSE'} ${what}`); if (!true_) bad.push(what); };
async function until(what, test) {
  for (const end = Date.now() + 20_000; ;) {
    const got = await test().catch(() => null);
    if (got) return;
    if (Date.now() > end) throw new Error(`${what} did not come`);
    await new Promise((go) => { setTimeout(go, 150); });
  }
}

/** Every row and every file, by its place, as text. */
async function kept(place) {
  const { objects, files } = await place.dump(), out = new Map(), plain = (_, v) => (v instanceof ArrayBuffer ? [...new Uint8Array(v)] : v);
  for (const o of objects) for (const [table, rows] of Object.entries(o.tables)) {
    if (!MOVES.has(table)) out.set(`${o.class}/${o.id}/${table}`, rows.map((row) => JSON.stringify(row, plain)));
  }
  for (const f of files) out.set(`${f.bucket}/${f.key}`, [String(f.size)]);
  return out;
}
/** The number of the last item of a conference, on its line of the board. It arrives a moment after the item, and it only grows. */
const grew = (at, row, rows) => at.endsWith('/branches') && rows.some((text) => {
  const [a, b] = [row, text].map((one) => JSON.parse(one));
  return b.last > a.last && JSON.stringify({ ...b, last: a.last }) === row;
});
function lost(was, now) {
  return [...was].flatMap(([at, rows]) => {
    const there = new Set(now.get(at) ?? []);
    return rows.filter((row) => !there.has(row) && !grew(at, row, [...there])).map((row) => `${at.replace(/\/[0-9a-f]{64}\//, '/')} ${row.slice(0, 400)}`);
  });
}

const place = await startPlace();
try {
  const { people, conferences, room, missing, refused } = await place.sample(), a = people['Alex Grant'], b = people['Mara Chen'];
  if (!a || !b || !room) throw new Error(`the samples did not enter: ${[...missing, ...refused].join(' · ')}`);
  if (missing.length + refused.length) console.log(`not planted: ${[...missing, ...refused].join(' · ')}`);
  const page = async () => /\/assets\/app-[^"]+\.js/.exec(await (await place.fetch('/')).text())?.[0], first = await page(), files = [first],
    health = async () => (await place.fetch('/health')).json();
  let said = 0, posted = 0, drafts = 0;
  const watch = Object.values(conferences)[0], pause = (ms) => new Promise((go) => { setTimeout(go, ms); });
  const draft = (id, words) => a.ask('PUT /api/drafts/:id', { id }, {
    id, rev: 0, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: words, body: `half a letter, ${words}`, files: [], parent: null, priority: 'normal', at: Date.now(),
  });
  const line = (id, words) => b.ask('POST /api/rooms/:id/lines', { id: room.id }, { id, text: `a line, ${words}` });
  /** A writes a draft, B says a line and posts, at each turn. */
  const work = async (turn) => {
    await draft(crypto.randomUUID(), turn);
    await line(crypto.randomUUID(), turn);
    await send(b, [{ kind: 'conference', id: watch.id, name: watch.name }], `a post, ${turn}`, 'Words.');
    [said, posted, drafts] = [said + 1, posted + 1, drafts + 1];
    await until('the post', async () => (await a.ask('GET /api/conferences/:id/posts', { id: watch.id })).rows.some((r) => r.subject === `a post, ${turn}`));
  };
  /** A writes and B chats for as long as `change` lasts. As the page does, one that had no answer is sent again under the same number. */
  const during = async (change) => {
    let over = false, cut = 0;
    const keep = async (act) => {
      let n = 0;
      while (!over) {
        const id = crypto.randomUUID(), end = Date.now() + 60_000;
        for (let tries = 0; ; tries++) {
          try { await act(id, `sent during a change, ${n}`); break; } catch (e) {
            // The one before had reached the board, and only its answer was cut. The count at the end proves it.
            if (tries && String(e).includes('CHANGED')) break;
            if (Date.now() > end) throw e;
            if (!e.status) cut += 1; // an answer of the board has a status, and the pace of a sender is one of them
            await pause(200);
          }
        }
        n += 1;
        await pause(700);
      }
      return n;
    };
    const both = Promise.all([keep(draft), keep(line)]);
    both.catch(() => undefined);
    try { await change(); await pause(1_000); } finally { over = true; }
    const [wrote, spoke] = await both;
    [drafts, said] = [drafts + wrote, said + spoke];
    return { wrote, spoke, cut };
  };
  await work('under the version of today');
  let was = await kept(place), before = await health();
  for (const [turn, edits] of [['the newer version', NEWER], ['the version before again', []], ['the newer version again', NEWER]]) {
    const { wrote, spoke, cut } = await during(() => place.restart({ edits }));
    must(wrote > 0 && spoke > 0, `${turn} came while A saved ${wrote} drafts and B said ${spoke} lines. ${cut} had no answer, and were sent again`);
    const now = await health(), rows = await kept(place), gone = lost(was, rows);
    must(now.version !== before.version, `${turn} answers: ${before.version} → ${now.version}`);
    must(gone.length === 0, `${turn}: rows and files lost: ${gone.length} of ${[...was.values()].reduce((n, r) => n + r.length, 0)}`);
    for (const one of gone.slice(0, 12)) console.log(`      ${one}`);
    const [me, him] = await Promise.all([a, b].map(async (p) => (await p.ask('GET /api/hello')).me));
    must(me?.id === a.me.id && him?.id === b.me.id, `${turn}: nobody signs in again`);
    files.push(await page());
    const served = await Promise.all([...new Set(files)].map(async (f) => (await place.fetch(f)).status));
    must(served.every((s) => s === 200), `${turn}: a page that is open still finds its files: ${served.join(', ')}`);
    await work(turn);
    const held = await kept(place), rowsOf = (table, words) => [...held].flatMap(([at, all]) => (at.endsWith(`/${table}`) ? all.filter((row) => row.includes(words)) : [])).length;
    const { rows: posts } = await a.ask('GET /api/conferences/:id/posts', { id: watch.id });
    must(rowsOf('lines', 'a line, ') === said, `${turn}: the ${said} lines are in the room, once each`);
    must(posts.filter((p) => p.subject.startsWith('a post, ')).length === posted, `${turn}: the ${posted} posts are in the conference`);
    must(rowsOf('drafts', 'half a letter, ') === drafts, `${turn}: the ${drafts} drafts wait, once each`);
    [was, before] = [held, now];
  }
  must(files[1] !== first && files[2] === first, 'the page changed with the version, and came back with it');

  // What a release asks before it says « live », asked of a board that is still closed, as on its first day.
  await place.restart({ vars: { OPENING: 'closed' } });
  const { health: asked, real, refused: shut, more } = questionsOf({ name: 'll-bbs', folder: 'bbs' }, new URL(place.url).host, '', true), { version, tag } = await health();
  must(Boolean(version && tag), `a closed board names its version and its commit at ${new URL(asked.url).pathname}`);
  for (const one of [real, shut, ...more]) {
    const r = await place.fetch(one.url), text = await r.text();
    must(r.status === one.status && (!one.says || one.says(text)), `a closed board passes the question of the release: ${one.what} (${r.status})`);
  }
} finally { await place.stop(); }
console.log(bad.length ? `${bad.length} false` : 'all true');
process.exitCode = bad.length ? 1 : 0;

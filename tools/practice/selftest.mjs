// follows: proof, place
// Proves each function of the practice place. `node tools/practice/selftest.mjs [words]` runs only the parts whose name has these words.
// With `--samples <folder>`, the folder of the four sample files, it also opens the scenes of the pictures.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, renameSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { openBrowser } from './browser.mjs';
import { startPlace } from './index.mjs';
import { endFolder, newFolder } from './own.mjs';

const FIXTURE = join(import.meta.dirname, 'fixture'), only = process.argv.slice(2).find((w, i, all) => !w.startsWith('--') && all[i - 1] !== '--samples') ?? '', took = {},
  bad = [], programs = new Set();
const DAY = 86_400_000, HOUR = 3_600_000, START = '2027-01-10T09:00:00.000Z';
let place;
const part = async (name, work) => {
  if (!name.includes(only)) return;
  const t = Date.now();
  try { await work(); console.log(`true   ${name} (${Date.now() - t} ms)`); } catch (e) { bad.push(name); console.log(`FALSE  ${name}\n${e?.stack ?? e}`); }
};
const until = async (test, seconds = 10) => { for (const end = Date.now() + seconds * 1000;
  ;) { const got = await test(); if (got) return got; if (Date.now() > end) throw new Error(`not true after ${seconds} s: ${test}`); await new Promise((go) => { setTimeout(go, 50); }); } };
const start = async (how) => { const t = Date.now(); place = await startPlace(how); took[how.from ? 'fixture' : 'product'] = { all: Date.now() - t, ...place.took };
  place.programs.forEach((p) => programs.add(p)); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const say = (id, text, room = 'r1') => place.fetch(`/api/rooms/${room}/lines`, { method: 'POST', body: JSON.stringify({ id, text }) });

try {
  await start({ from: FIXTURE, clock: START });

  await part('the health says the commit, and the address is the place', async () => {
    const r = await place.fetch('/health');
    assert.equal(r.status, 200);
    assert.equal((await r.json()).tag, place.commit.slice(0, 13));
    assert.equal((await (await place.fetch('/who')).json()).url, `${place.url}/who`);
  });
  await part('a network, a country, a score, an AS number', async () => {
    const a = place.as({ ip: '198.51.100.7', country: 'FR', score: 3, asn: 64501 }), b = place.as({ ip: '198.51.100.8', country: 'JP' });
    const [x, y] = await Promise.all([a, b].map(async (n) => (await n.fetch('/who')).json()));
    assert.deepEqual([x.ip, x.country, x.score, x.asn, x.left], ['198.51.100.7', 'FR', 3, 64501, []]);
    assert.deepEqual([y.ip, y.country], ['198.51.100.8', 'JP']);
    await a.set({ country: 'CA' });
    assert.equal((await (await a.fetch('/who')).json()).country, 'CA');
  });
  await part('a clock held for the Worker and for its objects', async () => {
    assert.equal((await (await place.fetch('/who')).json()).now, Date.parse(START));
    const t = await place.hand.call('Box', 'b1', 'time');
    assert.deepEqual(t, { now: Date.parse(START), date: START, plain: true, day: 2 });
  });
  await part('a move rings each alarm at its own hour', async () => {
    await place.hand.call('Box', 'b1', 'hourly');
    const rang = await place.clock.move(3 * HOUR + 60_000);
    assert.deepEqual(rang.map((r) => new Date(r.at).toISOString()), ['2027-01-10T10:00:00.000Z', '2027-01-10T11:00:00.000Z', '2027-01-10T12:00:00.000Z']);
    const box = (await place.dump()).objects.find((o) => o.name === 'b1');
    assert.deepEqual(box.tables.notes.map((n) => n.words).sort(), ['ring 2027-01-10T10:00:00.000Z', 'ring 2027-01-10T11:00:00.000Z', 'ring 2027-01-10T12:00:00.000Z']);
    assert.equal(place.clock.now(), Date.parse(START) + 3 * HOUR + 60_000);
  });
  await part('one alarm by hand, and none without one', async () => {
    await place.hand.alarm('Box', 'b1');
    assert.equal(new Date(place.clock.now()).toISOString(), '2027-01-10T13:00:00.000Z');
    await assert.rejects(place.hand.alarm('Box', 'nobody'), /no alarm is set/);
  });
  await part('the letters, the same key once, and each fault of the mail service', async () => {
    await place.hand.call('Box', 'm1', 'send', 'one@example.test');
    const [letter] = await until(async () => { const l = await place.letters('one@example.test'); return l.length ? l : null; });
    assert.equal(letter.text, `${place.url}/sign-in#secret`);
    const answer = async (box) => (await place.dump()).objects.find((o) => o.name === box)?.entries.answer;
    assert.deepEqual(await until(() => answer('m1')), { status: 200, quota: null });
    await place.mail({ mode: 'down', times: 1, quota: true });
    await place.hand.call('Box', 'm2', 'send', 'two@example.test');
    await until(async () => (await answer('m2'))?.status === 503);
    assert.equal((await place.letters('two@example.test')).length, 0);
    await place.clock.move(HOUR);
    assert.equal((await place.letters('two@example.test')).length, 1);
    await place.mail({ mode: 'lost', seconds: 1, times: 1 });
    await place.hand.call('Box', 'm3', 'send', 'three@example.test');
    await until(async () => (await answer('m3'))?.status === 504);
    await place.clock.move(HOUR);
    assert.equal((await answer('m3')).status, 200);
    assert.equal((await place.letters('three@example.test')).length, 1, 'the letter that was lost must not leave twice');
    await place.mail({ quota: true });
    await place.hand.call('Box', 'm4', 'send', 'four@example.test');
    assert.match((await until(() => answer('m4'))).quota, /^\d+$/);
    await place.mail();
  });
  await part('nothing leaves this computer', async () => { assert.equal((await place.fetch('/outside')).status, 599); });
  await part('a file, the dump, a text found, then deleted', async () => {
    assert.equal((await place.fetch('/files/a.txt', { method: 'PUT', body: 'the Zébra crosses' })).status, 200);
    assert.deepEqual((await place.find('zebra')).map((f) => f.where), ['FILES a.txt']);
    await place.hand.call('Box', 'f1', 'note', 'a zebra too');
    assert.ok((await place.find(/zebra/)).some((f) => f.where.startsWith('Box f1')));
    await place.hand.call('Box', 'f1', 'forget');
    await (await place.hand.bucket('FILES')).delete('a.txt');
    assert.deepEqual(await place.find('zebra'), []);
  });
  await part('a line, a restart with the same stores, and the lines after it', async () => {
    const line = await place.line('/api/rooms/r1/line');
    await say('a-1', 'first');
    assert.equal((await line.next((m) => m.lines?.length)).lines[0].text, 'first');
    await place.hand.call('Box', 'b2', 'hourly');
    const before = place.clock.now();
    await place.restart();
    place.programs.forEach((p) => programs.add(p));
    await until(() => line.closed);
    assert.ok(place.clock.now() >= before);
    const again = await place.line('/api/rooms/r1/line');
    assert.equal((await again.next((m) => m.lines?.length)).lines[0].text, 'first');
    assert.ok((await place.hand.objects()).some((o) => o.class === 'Room' && o.name === 'r1'));
    assert.ok((await place.clock.move(HOUR)).some((r) => r.name === 'b2'), 'an alarm set before the restart still rings after it');
    again.close();
  });
  await part('a line that lives stays young when the clock moves or is held', async () => {
    const was = place.clock.now(), line = await place.line('/api/rooms/r-beat/line'), young = async () => (await place.hand.call('Room', 'r-beat', 'beats'))[0];
    line.ws.send('here');
    await until(async () => (await young()) !== null);
    for (const go of [() => place.clock.release(), () => place.clock.move(HOUR), () => place.clock.move(DAY), () => place.clock.hold(place.clock.now() + DAY), () => place.clock.move(HOUR)]) {
      await go();
      const age = await young();
      assert.ok(age >= 0 && age < 30_000, `the sign of life is ${age} ms old after ${go}`);
    }
    line.close();
    await place.clock.hold(Math.max(was, place.clock.now()));
  });
  await part('a missing secret closes, and its return opens', async () => {
    assert.equal((await place.fetch('/closed')).status, 200);
    await place.hand.secret('SESSION_SECRET_1', null);
    assert.equal((await place.fetch('/closed')).status, 503);
    await place.hand.secret('SESSION_SECRET_1', 'an-invented-value-of-forty-characters-00');
    assert.equal((await place.fetch('/closed')).status, 200);
  });
  await part('a missing key of the vault stops the letter, and its return lets it go', async () => {
    const before = (await place.calls()).length;
    await place.hand.secret('POST_KEY', null);
    await place.hand.call('Box', 'k1', 'send', 'key@example.test');
    await until(() => place.lines.some((l) => l.message.includes('SECRET_MISSING')));
    assert.deepEqual([(await place.letters('key@example.test')).length, (await place.calls()).length], [0, before]);
    await place.restart({ without: [] });
    await place.clock.move(HOUR);
    assert.equal((await place.letters('key@example.test')).length, 1);
  });
  await part('a newer build on the same stores', async () => {
    await place.restart({ edits: [{ file: 'workers/bbs/src/index.mjs', from: "health(env, 'fixture')", to: "health(env, 'fixture-newer')" }] });
    assert.equal((await (await place.fetch('/health')).json()).name, 'fixture-newer');
    assert.equal((await (await place.line('/api/rooms/r1/line')).next((m) => m.lines?.length)).lines[0].text, 'first');
  });
  await part('the real time again, where the platform rings', async () => {
    await place.clock.release();
    assert.ok(Math.abs((await place.hand.call('Box', 'b9', 'time')).now - Date.now()) < 5_000);
    await place.hand.call('Box', 'm9', 'send', 'nine@example.test');
    await until(async () => (await place.letters('nine@example.test')).length === 1);
  });
  await part('a hidden browser: a line, the keyboard, the tree, a picture, a file', async () => {
    const browser = await openBrowser({ place, as: { country: 'FR', ip: '198.51.100.20' } }), page = await browser.page('/');
    browser.programs.forEach((p) => programs.add(p));
    try {
      await page.until(() => document.querySelector('#state').textContent === 'open');
      assert.deepEqual(await page.eval(async () => { const w = await (await fetch('/who')).json(); return [w.country, w.ip, /practice/.test(w.agent), innerWidth, devicePixelRatio]; }),
        ['FR', '198.51.100.20', false, 1280, 1]);
      await page.type('[name=line]', 'hello');
      await page.key('Enter');
      await page.see('#lines li');
      assert.match(await page.tree('#lines'), /listitem[\s\S]*hello/);
      await page.key('Tab');
      assert.match(await page.focus(), /button "Send"/);
      const shot = join(place.stores, 'shot.png'), file = join(place.stores, 'note.txt');
      await page.shot(shot);
      const png = readFileSync(shot);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 860]);
      writeFileSync(file, 'kept by the page');
      await page.files('[name=file]', [file]);
      await page.click('[data-go=keep]');
      await page.until(() => document.querySelector('#state').textContent === 'kept');
      assert.equal((await place.find('kept by the page')).length, 1);
      page.check();
    } finally { await browser.close({ check: false }); }
  });
  await part('the network cut, deaf and given back', async () => {
    const browser = await openBrowser({ place }), page = await browser.page('/?room=r-net');
    try {
      await page.until(() => document.querySelector('#state').textContent === 'open');
      await page.offline();
      await page.until(() => document.querySelector('#state').textContent === 'offline');
      await say('n-1', 'while away', 'r-net');
      await page.offline(false);
      await page.until(() => document.querySelector('#lines li')?.textContent === 'while away');
      browser.network.deaf();
      await page.eval(() => { fetch('/api/rooms/r-net/lines', { method: 'POST', body: JSON.stringify({ id: 'n-2', text: 'nobody answers' }) }).catch(() => {}); });
      await until(async () => (await place.find('nobody answers')).length);
      assert.equal(await page.eval(() => document.querySelectorAll('#lines li').length), 1, 'nothing comes back to a deaf browser');
      browser.network.back();
      await page.until(() => document.querySelectorAll('#lines li').length === 2);
      page.check();
    } finally { await browser.close({ check: false }); }
  });
  await part('an error in a page is a fault, a refused policy too', async () => {
    const browser = await openBrowser({ place }), page = await browser.page('/');
    await page.click('[data-go=fault]');
    await page.eval(() => { setTimeout(() => { throw new Error('a planted error'); }); });
    await until(() => page.faults().some((f) => /planted/.test(f)) && page.faults().some((f) => /Content Security Policy|style-src|default-src/.test(f)));
    await assert.rejects(browser.close(), /nobody expected/);
  });
  await part('a phone with touch, and a profile that stays', async () => {
    const profile = join(place.stores, 'person-a'), one = await openBrowser({ place, profile, device: 'phone' }), page = await one.page('/');
    try {
      assert.deepEqual(await page.eval(() => [innerWidth, innerHeight, navigator.maxTouchPoints > 0, matchMedia('(pointer: coarse)').matches, /Mobile/.test(navigator.userAgent)]),
        [375, 812, true, true, true]);
      await page.tap('[name=line]');
      await page.eval(() => { localStorage.setItem('kept', 'yes'); });
    } finally { await one.close({ check: false }); }
    const two = await openBrowser({ place, profile, device: 'phone' });
    try { assert.equal(await (await two.page('/')).eval(() => localStorage.getItem('kept')), 'yes'); } finally { await two.close({ check: false }); }
  });
  await part('a certificate is checked outside this computer', async () => {
    for (const base of ['https://example.com', undefined]) await assert.rejects(openBrowser({ insecure: true, base }), /always checked/, `with the base ${base}`);
  });
  if ('crowd'.includes(only)) await part('crowd: five people for eight seconds', async () => {
    const { crowd } = await import('./crowd.mjs');
    const r = await crowd(place, { people: 5, seconds: 8, every: 700, room: 'r-crowd' });
    assert.ok(r.sent > 20 && !r.lost && !r.doubled && !r.refused, JSON.stringify(r));
    const broken = await crowd(place, { people: 3, seconds: 3, every: 500, room: 'r-broken', spoil: true });
    assert.ok(broken.lost > 0 && broken.doubled > 0, 'the counter must see a lost line and a doubled one');
  });
  await part('a program that is younger than the list took the number of another: the next start leaves it alone', async () => {
    const folder = mkdtempSync(join(dirname(dirname(place.stores)), 'place-')), made = join(folder, 'made.json'), yesterday = new Date(Date.now() - DAY);
    // The list of a tool that ended yesterday. It holds the number of a program that runs now, and no program has the number of its owner.
    writeFileSync(made, JSON.stringify({ owner: 2 ** 30, pids: place.programs }));
    utimesSync(made, yesterday, yesterday);
    renameSync(made, join(folder, 'owner.json'));
    assert.ok(place.programs.length);
    await endFolder(newFolder());
    assert.ok(!existsSync(folder), 'the list was read, and its folder is removed');
    assert.equal((await place.fetch('/health')).status, 200);
  });
  await place.stop();

  await start({});
  await part('the product itself starts, answers and stops', async () => {
    assert.equal((await place.fetch('/health')).status, 200);
    assert.ok((await place.dump()).objects.length >= 0);
    const browser = await openBrowser({ place, device: 'wide' }), page = await browser.page('/');
    browser.programs.forEach((p) => programs.add(p));
    try { assert.ok((await page.tree()).length > 10); } finally { await browser.close({ check: false }); }
  });
  await part('the product: a newer release takes the same stores, and the older page files stay served', async () => {
    const asset = async () => /\/assets\/[^"' ]+/.exec(await (await place.fetch('/')).text())?.[0], old = await asset();
    await place.restart({ edits: [{ file: 'workers/bbs/src/index.ts', from: "health(env, 'll-bbs')", to: "health(env, 'll-bbs-newer')" }] });
    assert.equal((await (await place.fetch('/health')).json()).name, 'll-bbs-newer');
    if (old) assert.equal((await place.fetch(old)).status, 200);
  });
  if (process.argv.includes('--samples')) await part('the scenes of the pictures: each one signs a new browser in, and leaves the board as it was', async () => {
    const address = await place.scenes(), at = (look, scene) => address.replace('{look}', look).replace('{scene}', scene);
    place.programs.forEach((p) => programs.add(p));
    const windows = { splash: ['splash'], login: ['splash', 'login'], desktop: ['desktop'], read: ['desktop', 'mail', 'read'], picture: ['desktop', 'files', 'picture'] };
    for (const [look, scene] of [['stripes', 'read'], ['stripes', 'read'], ['office', 'picture'], ['early', 'login'], ['early', 'splash'], ['office', 'desktop']]) {
      const browser = await openBrowser({ insecure: true, base: place.url, device: 'wide' });
      browser.programs.forEach((p) => programs.add(p));
      try {
        const page = await browser.page(at(look, scene));
        await until(() => page.raw.evaluate(() => 'ready' in (document.querySelector('#stage')?.dataset ?? {})).catch(() => false), 60);
        assert.deepEqual(await page.raw.evaluate(() => [...document.querySelectorAll('.window')].map((w) => w.id.replace('w-', ''))), windows[scene]);
        assert.ok(await page.raw.evaluate((l) => document.querySelector('#stage').classList.contains(l), look));
        if (scene === 'read') assert.deepEqual(await page.raw.evaluate(async () => {
          const [mail, board] = await Promise.all(['/api/mail', '/api/desk/board'].map(async (at) => (await fetch(at)).json()));
          return [mail.rows.length, mail.rows.filter((r) => r.unread).length, board.conferences.length, board.rooms.length];
        }), [5, 2, 3, 1], 'five letters, two of them unread, three conferences and one room, as in the pictures');
      } finally { await browser.close(); }
    }
    assert.equal((await place.fetch('/practice-scene/wrong/stripes/read')).status, 404);
  });
  await place.stop();
  /** Another tool starts a place, tells what it started, then does `next`. It ends with the part, also when the part fails. */
  const other = async (next, work) => {
    const program = `const { startPlace } = await import('./index.mjs'), p = await startPlace({ from: 'fixture' });
      process.stdout.write(JSON.stringify([p.stores, p.programs]), () => { ${next} });`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', program], { cwd: import.meta.dirname, windowsHide: true }), over = new Promise((done) => { child.once('exit', done); });
    try {
      const said = new Promise((done) => { child.stdout.once('data', (b) => { done(String(b)); }); });
      const [stores, left] = JSON.parse(await Promise.race([said, over.then((code) => { throw new Error(`the other tool ended with ${code} and said nothing`); })]));
      left.forEach((p) => programs.add(p));
      await work({ child, over, stores, left });
    } finally { child.kill('SIGKILL'); await over; }
  };
  /** A file is held for a moment after its program has ended. The folder then stays with its list, and a later start removes it. */
  const swept = (stores) => until(async () => { await endFolder(newFolder()); return !existsSync(dirname(stores)); }, 20);
  await part('what a killed test left is ended and removed by the next start', () => other('', async ({ child, over, stores, left }) => {
    // A program can end by itself after its tool. Here the tool lives and its list names another owner, so only the next start can end what it started.
    writeFileSync(join(dirname(stores), 'owner.json'), JSON.stringify({ owner: 2 ** 30, pids: left }));
    assert.ok(left.length && left.every(alive), 'a program was left behind');
    await endFolder(newFolder());
    await until(() => !left.some(alive), 5);
    child.kill('SIGKILL');
    await over;
    await swept(stores);
  }));
  await part('a tool that is stopped ends its programs, and its list keeps no number that another program can have later', () => other("process.emit('SIGINT');", async ({ child, stores, left }) => {
    await until(() => child.exitCode !== null);
    assert.equal(child.exitCode, 130);
    assert.deepEqual([left.length > 0, JSON.parse(readFileSync(join(dirname(stores), 'owner.json'), 'utf8')).pids], [true, []]);
    await until(() => !left.some(alive), 5);
    await swept(stores);
  }));
} catch (e) { bad.push('start'); console.log(e); } finally { await place?.stop().catch((e) => { bad.push('stop'); console.log(e); }); }
await part('every program has ended', async () => { await until(() => ![...programs].some(alive), 5); assert.ok(!place || !existsSync(place.stores)); });
console.log(JSON.stringify(took));
console.log(bad.length ? `${bad.length} FALSE: ${bad.join(' · ')}` : 'all true');
process.exitCode = bad.length ? 1 : 0;

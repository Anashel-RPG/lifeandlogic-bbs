// follows: proof
// 5 · A signs the phone out from the computer.
// Red when: « End Session » ends nothing (`this.sessions.end(id)` in `#end`, workers/bbs/src/sign/person.ts).
import { timed, until } from './kit.mjs';
export const line = 5, place = 'live', needs = ['a'], letters = {}, after = [2, 3, 12, 41, 71], minutes = 0.1;
export async function run(t) {
  const a = await t.seat('a'), phone = await t.seat('a', 'phone'), mine = await phone.me();
  await a.open('desk:session', { shows: 'session' });
  const { rows } = await a.ask('GET /api/sessions'), row = rows.find((r) => r.id === mine.session);
  t.must(row && !row.here, 'Session Status lists the phone beside this computer');
  await a.see(`[data-item="session:${row.id}"]`, { win: 'session', text: row.device });
  await a.pick(`session:${row.id}`, { win: 'session' });
  await a.press('end-session', { win: 'session' });
  const ms = await timed(() => until('the refusal of the phone', async () => (await phone.door('GET /api/mail')).status === 401, 5000, 100));
  t.must(ms <= 5000, `the phone lost its access in ${Math.round(ms)} ms`);
  await phone.see('#w-login, #w-splash', { ms: 5000 }); t.must(true, 'the page of the phone went back to the sign-in by itself');
  t.same((await a.door('GET /api/mail')).status, 200, 'the computer stays in');
  await a.gone(`[data-item="session:${row.id}"]`, { win: 'session' });
  return `the phone was out ${Math.round(ms)} ms after the act, and the computer stayed in`;
}

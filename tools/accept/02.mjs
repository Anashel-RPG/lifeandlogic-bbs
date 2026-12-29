// follows: proof
// 2 · The first sign-in: one letter, one click, a unique name, the rules, the Desktop.
// Red when: a member can take the name « Operator » (`isKept(name, board)` in workers/bbs/src/people/names.ts), or the letter holds no link, or two.
import { MAIN, field, until } from './kit.mjs';
import { goodbye } from './last.mjs';
export const line = 2, place = 'live', needs = ['a'], letters = { a: 1 }, minutes = 0.6;
export async function run(t) {
  const a = await t.seat('a', 'computer', { signed: false }); let passwords = 0;
  const count = async () => { passwords += (await a.all('input[type=password], [autocomplete*=password]', { every: true })).length; };
  await a.goto('/'); await count();
  let letter, answer, who;
  for (let i = 0; i < 2; i++) { // an account that an earlier run left is deleted first, and the sign-in begins again
    letter = await a.askLink(); await count(); const opened = a.hear('/sign-in'); await a.goto(letter.link); answer = await opened;
    await a.see('#w-join, #w-desktop', { ms: a.long }); who = (await a.ask('GET /api/hello')).me; if (who?.standing !== 'member') break;
    await goodbye(a); await a.goto('/');
  }
  t.same((letter.text ?? '').match(/https?:\/\/[^\s"'<>()]+#[^\s"'<>()]+/g) ?? [], [letter.link], 'the text of the letter holds one link to open, the one that A opened');
  t.same(answer?.status, 200, 'one click on the link signs in');
  t.same(who?.standing, 'new', 'the account is new'); await a.window('join'); await count();
  await a.type('name', 'Operator', { win: 'join' }); for (const box of ['sixteen', 'rules']) await a.tick(box, true, { win: 'join' });
  const wrong = (name) => a.see(`${field(name)}[aria-invalid=true]`, { win: 'join' });
  await a.ok('join'); await wrong('name');
  t.must((await a.ask('GET /api/hello')).me?.standing === 'new', 'a name of the board is refused, and the window stays');
  await a.type('name', a.name, { win: 'join' }); await a.tick('rules', false, { win: 'join' });
  const [main] = await a.all(MAIN, { win: 'join' }); if (!main.disabled) { await a.ok('join'); await wrong('rules'); }
  t.must((await a.ask('GET /api/hello')).me?.standing === 'new', 'nobody enters without accepting the rules');
  await a.join(); await count();
  t.must((await a.me()).name === a.name && (await a.me()).standing === 'member', 'A is a member under the name that A picked');
  t.same((await a.open_())[0], 'desktop', 'A is on the Desktop');
  const [welcome, ...others] = await until('the welcome message', async () => { const { rows } = await a.ask('GET /api/mail', {}, {}); return rows.length && rows; });
  t.same([welcome.way, welcome.unread, others.length], ['in', true, 0], 'one unread message waits in MailBox');
  await a.open('desk:mail', { shows: 'mail' }); await a.see(`[data-item="letter:${welcome.id}"]`, { win: 'mail', text: welcome.subject });
  t.same(passwords, 0, 'no field of a password on any screen');
  return `A entered with one link as « ${a.name} », and « ${welcome.subject} » waits in MailBox`;
}

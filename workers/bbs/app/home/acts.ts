// follows: simple, door
// What a person does with a BBS: make their own, open it, customize one that they run, join one. The server decides every right again.
import { wordsFor } from '../kit/api';
import { ask } from '../kit/ask';
import { say } from '../kit/dom';
import { open } from '../kit/port';
import { desk, homes, inHome, me, member } from '../kit/store';
import type { Command, Place } from '../kit/types';
import { NEW } from './community';
import { join } from './welcome';
import { COMMUNITY as W } from './words';

const mine = (): string | null => desk.get()?.home ?? null;
/** The BBS that is chosen, by itself or by its shortcut, or the one of the window. */
function homeAt({ chosen, kind, given }: Place): string | null {
  const [what, name = ''] = (chosen[0] ?? '').split(':'), cut = what === 'shortcut' ? desk.get()?.shortcuts.find((s) => s.id === name) : undefined;
  const id = what === 'conf' ? name : cut?.kind === 'conference' ? cut.target : chosen.length && what !== 'post' && what !== 'place' ? null : kind === 'home' ? given['id'] ?? null : null;
  return id && homes().some((one) => one.id === id) ? id : null;
}
/** « New BBS » in Community. Somebody who has one hears which, and can open it. */
async function fresh({ from }: Place): Promise<void> {
  const id = mine();
  if (id === null) { void open('home-new', {}, { from }); return; }
  const name = homes().find((one) => one.id === id)?.name ?? '';
  if (await ask({ title: W.haveOne, text: W.one(name), choices: [['close', W.close], ['open-it', W.openIt]] }) === 'open-it') void open('home', { id }, { from });
}
export const commands: readonly Command[] = [
  { name: 'open', can: ({ chosen }) => chosen[0] === NEW && member() && desk.get() !== null, run: fresh },
  { name: 'make-home', can: () => member() && desk.get() !== null && mine() === null, run: (at) => void open('home-new', {}, { from: at.from }) },
  { name: 'open-home', can: () => mine() !== null, run: (at) => void open('home', { id: mine()! }, { from: at.from }) },
  { name: 'edit-home', can: () => mine() !== null, run: (at) => void open('home-edit', { id: mine()! }, { from: at.from }) },
  { name: 'edit-this-home', can: (at) => inHome(homeAt(at) ?? '')?.runs === true, run: (at) => void open('home-edit', { id: homeAt(at)! }, { from: at.from }) },
  {
    name: 'join-home', can: (at) => { const id = homeAt(at); return id !== null && !inHome(id); },
    async run(at) { try { await join(homeAt(at)!); } catch (e) { const words = wordsFor(e); at.win?.status(words); say(words); } },
  },
  { name: 'directory', can: (at) => at.kind === 'home' && Boolean(inHome(at.given['id'] ?? '')), run: (at) => void open('directory', { home: at.given['id']! }, { from: at.from }) },
  { name: 'edit-board', can: () => me()?.operator === true, run: (at) => void open('board-edit', {}, { from: at.from }) },
];

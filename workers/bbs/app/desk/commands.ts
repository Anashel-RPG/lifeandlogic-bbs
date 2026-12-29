// follows: simple, door
// The acts of the Desktop and of the Bulletin Boards window. The server decides every right again.
import { OWN } from '../../src/words/links';
import { askView, nameOfConference, viewOf } from '../conf/known';
import { visit } from '../kit/ask';
import { say } from '../kit/dom';
import { onPhone } from '../kit/ground-name';
import { open, run } from '../kit/port';
import { conferences, desk, hello, member } from '../kit/store';
import type { Command, Place } from '../kit/types';
import { newDraft } from '../mail/drafts';
import { groundGrid } from './ground';
import { BOARD, isItself, MINE, onlyShortcuts, shortcutId, SYSOP, targetOf, targetsAt, THINGS, windowOf, type Target } from './rules';
import { addShortcut, keepIcons, removeShortcuts } from './shortcuts';
import { DISCORD, mayMake, standing } from './things';
import { SAY } from './words';

const at0 = ({ chosen }: Place): string => chosen[0] ?? '';
const thing = (item: string): string | null => (item.startsWith('desk:') && THINGS.some((t) => t.key === item.slice(5)) ? item.slice(5) : null);
const targetHere = (item: string): Target | null => { const id = shortcutId(item); return id === null ? targetOf(item) : desk.get()?.shortcuts.find((s) => s.id === id) ?? null; };
const drawn = (item: string): string | null => (item === `desk:${BOARD.key}` ? BOARD.key : thing(item) ?? (shortcutId(item) === null ? null : item));
/** The object that a shortcut stands for, when it is a Home icon. */
const thingHere = (item: string): string | null => { const to = targetHere(item); return to?.kind === 'thing' ? to.target : null; };
/** What stands on the background already is not added. */
const toAdd = (at: Place): readonly Target[] => targetsAt(at.chosen, at.kind, at.given['id']).filter((to) => standing(to) === null);
const removable = (at: Place): boolean => onlyShortcuts(at.chosen).length > 0;

async function openThing(key: string, at: Place): Promise<void> {
  // News is a conference like the others. The others open by the command of their name, which asks a visitor to sign in.
  if (key !== 'news') { await run(key === 'support' ? 'sysop' : key, { ...at, chosen: [] }); return; }
  const news = conferences().find((c) => c.id === OWN.news);
  if (news) void open('conf', { id: news.id }, { from: at.from }); else { say(SAY.noNews); at.win?.status(SAY.noNews); }
}
/** Where a message goes from Bulletin Boards or from the home screen: to the board that is chosen, or to the announcements of this window for whoever may write one. Everybody else chooses a person. */
function boardHere(at: Place): string | null {
  if ((at.kind !== 'board' && at.kind !== 'desktop') || !member()) return null;
  const to = targetOf(at0(at)), id = to?.kind === 'conference' ? to.target : at.kind === 'board' ? OWN.board : OWN.home;
  return (to?.kind === 'conference' || viewOf(id)?.can.post) ? id : null;
}
export const commands: readonly Command[] = [
  {
    name: 'compose', can: (at) => boardHere(at) !== null,
    async run(at) {
      const id = boardHere(at)!, may = (viewOf(id) ?? await askView(id))?.can.post === true;
      await newDraft(may ? { to: [{ kind: 'conference', id, name: nameOfConference(id) }] } : {}, at.from, true);
    },
  },
  { name: 'sysop', can: () => true, run: (at) => void open('conf', { id: SYSOP }, { from: at.from }) },
  { name: 'open', can: (at) => thingHere(at0(at)) !== null, run: (at) => openThing(thingHere(at0(at))!, at) },
  {
    name: 'open', can: (at) => { const to = targetHere(at0(at)); return to !== null && !isItself(to, at); },
    run(at) { const { kind, given } = windowOf(targetHere(at0(at))!); void open(kind, given, { from: at.from }); },
  },
  { name: 'open', can: (at) => at0(at) === `desk:${MINE.key}` && mayMake(), run: (at) => run(MINE.key, { ...at, chosen: [] }) },
  { name: 'open', can: (at) => at0(at) === DISCORD && Boolean(hello.get()?.board.discord), run: async () => { await visit('Discord', hello.get()!.board.discord!); } },
  { name: 'open', can: (at) => at0(at).startsWith('waiting:'), run: (at) => void open('compose', { id: at0(at).slice(8) }, { from: at.from }) },
  {
    name: 'shortcut', can: (at) => !onPhone() && member() && desk.get() !== null && toAdd(at).length > 0,
    async run(at) { for (const to of toAdd(at)) await addShortcut(to); },
  },
  ...['remove', 'delete'].map((name): Command => ({ name, can: removable, run: (at) => removeShortcuts(onlyShortcuts(at.chosen)) })),
  {
    name: 'icons', can: (at) => member() && drawn(at0(at)) !== null,
    run: (at) => void open('icons', { item: drawn(at0(at))! }, { from: at.from }),
  },
  {
    name: 'move-icon', can: (at) => member() && at.kind === 'ground' && at.chosen.length === 1,
    run: (at) => groundGrid()?.move(at0(at)),
  },
  {
    name: 'icons-back', can: () => member() && (desk.get()?.icons ?? []).some((one) => one.size === groundGrid()?.size()),
    async run() { await keepIcons({ size: groundGrid()!.size(), places: {} }); say(SAY.first); },
  },
];

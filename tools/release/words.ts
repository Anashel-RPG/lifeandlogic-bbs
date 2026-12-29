// follows: release
// The words of the command. One that nobody reads stops it: a wish that is passed over would reach people.
import type { Where } from './road.ts';

export interface Words {
  readonly where: Where; readonly act: 'ship' | 'back' | 'note' | 'log'; readonly dry: boolean; readonly go: boolean; readonly drill: boolean;
  readonly first: string; readonly why: string; readonly to: string; readonly only: '' | 'bbs' | 'seal' | 'telemetry';
}
export const HELP = `node publish.mjs next | live, then one of:
  --dry-run             builds, checks the settings and sends nothing. It asks no sign-in. When every file is in a commit,
                        it also runs the check, and npm may then take packages from the network
  --go                  ships the commit: the seal, the listener, then the board. « next » also goes back once and comes again
  --back                says to which version it would go back. With --go, it goes
  --note "<why>"        writes the version that a new secret made in the log. It needs --only, and --go to write
  --log                 prints the log of this place
And with them:
  --first "<why>"       the first release of a place: there is no earlier page file to keep, and the log is empty
  --to <version>        with --back: a version that you name, of the Worker that --only names
  --only <worker>       with --back or --note: one Worker, bbs, seal or telemetry
  --drill               with --back: the version that is left is a good one, and may come back
  --why "<why>"         with --back: the reason, for the log
BBS_PLACE names the private file of the place. tools/release/place.example.json shows its form.`;
const VALUED = ['--first', '--to', '--only', '--why', '--note'], ACTS = { '--back': 'back', '--note': 'note', '--log': 'log' } as const;

/** The words, or what is wrong with them. No word at all is wrong too: this command never does anything by itself. */
export function wordsOf(argv: readonly string[]): Words | string[] {
  const [where = '', ...rest] = argv, given = new Map<string, string>(), wrong: string[] = [];
  if (where !== 'next' && where !== 'live') return ['say the place first: next or live'];
  for (let i = 0; i < rest.length; i++) {
    const word = rest[i]!, value = rest[i + 1];
    if (given.has(word)) wrong.push(`${word} is said twice`);
    else if (VALUED.includes(word)) { if (!value?.trim() || value.startsWith('--')) wrong.push(`${word} needs its value`); else { given.set(word, value); i++; } }
    else if (['--dry-run', '--go', '--back', '--log', '--drill'].includes(word)) given.set(word, '');
    else wrong.push(`« ${word} » is no word of this command`);
  }
  const acts = Object.entries(ACTS).filter(([word]) => given.has(word)), act = acts[0]?.[1] ?? 'ship', has = (word: string): boolean => given.has(word), only = given.get('--only') ?? '';
  if (acts.length > 1) wrong.push('one act at a time');
  if (has('--dry-run') && (has('--go') || act !== 'ship')) wrong.push('--dry-run builds and sends nothing, so it stands alone');
  if (act === 'ship' && !has('--dry-run') && !has('--go')) wrong.push('say --dry-run or --go');
  if (act !== 'ship' && has('--first')) wrong.push('--first goes with a release');
  if (act !== 'back' && (has('--to') || has('--drill') || has('--why'))) wrong.push('--to, --drill and --why go with --back');
  if (act !== 'back' && act !== 'note' && has('--only')) wrong.push('--only goes with --back or --note');
  if (only && !['bbs', 'seal', 'telemetry'].includes(only)) wrong.push('--only bbs, --only seal or --only telemetry');
  if (act === 'back' && has('--to') && !only) wrong.push('--to names one version of one Worker: say --only with it');
  if (act === 'note' && !only) wrong.push('--note needs --only');
  if (wrong.length) return wrong;
  return { where, act, dry: has('--dry-run'), go: has('--go'), drill: has('--drill'), first: given.get('--first') ?? '', why: given.get('--note') ?? given.get('--why') ?? '',
    to: given.get('--to') ?? '', only: only as Words['only'] };
}

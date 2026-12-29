// follows: rule, simple
// The settings of a member. The account keeps only what the member chose, and the rest is written here. No store and no clock.
import { Fields } from '#hub-core/door/input';
import { Refused } from '#hub-core/door/refusal';
import { isIcon } from '../icons';
import { ICON_SETS, LANGS, LOOKS } from '../shapes/base';
import type { Settings } from '../shapes/desk';
import type { Facts } from '../sign/person';
import { numbersIn } from './layout';

export type Change = { -readonly [K in keyof Settings]?: Settings[K] };
/** Two clicks open, nothing plays, no sound, and nobody is listed or seen before they say yes. */
const FIRST: Omit<Settings, 'lang' | 'zone'> = {
  look: 'stripes', icons: 'workshop', remember: true, single: false, autoplay: false, ownLook: false, sound: false, textSize: 100, listed: false, online: false, chat: false, deskIcons: {},
};
/** The whole settings. The language and the zone are facts of the member, because the letters read them too. */
export const settingsOf = (kept: Change | undefined, facts: Pick<Facts, 'lang' | 'zone'> | null): Settings => ({ ...FIRST, ...kept, lang: facts?.lang ?? 'en', zone: facts?.zone ?? 'UTC' });

const OBJECT = /^[\w:-]{1,80}$/, OBJECTS = 300;
const SWITCHES = ['remember', 'single', 'autoplay', 'ownLook', 'sound', 'listed', 'online', 'chat'] as const;

function zoneOf(fields: Fields): string {
  const zone = fields.match('zone', /[\w+/-]{1,64}/);
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); return zone; } catch { throw new Refused('BAD_REQUEST', 'zone'); }
}
/** What the page asks to change. A field that is absent stays as it was, and a wrong value is refused by its name. The drawings of the Desktop come all together. */
export function changeOf(raw: unknown): Change {
  const fields = new Fields(raw), change: Change = {};
  if (fields.given('look')) change.look = fields.oneOf('look', LOOKS);
  if (fields.given('icons')) change.icons = fields.oneOf('icons', ICON_SETS);
  if (fields.given('lang')) change.lang = fields.oneOf('lang', LANGS);
  if (fields.given('zone')) change.zone = zoneOf(fields);
  if (fields.given('textSize')) change.textSize = fields.whole('textSize', 50, 300);
  for (const name of SWITCHES) if (fields.given(name)) change[name] = fields.oneOf(name, [true, false]);
  if (fields.given('deskIcons')) {
    fields.inside('deskIcons');
    const all = Object.entries((raw as { deskIcons: object }).deskIcons).filter(([object, icon]) => OBJECT.test(object) && typeof icon === 'string' && isIcon(icon) && !numbersIn(object).length);
    change.deskIcons = Object.fromEntries(all.slice(-OBJECTS)) as Settings['deskIcons'];
  }
  return change;
}

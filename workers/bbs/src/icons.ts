// follows: rule, simple
// The drawings that a person or a conference may choose. A name that is not here opens no picture, so it is refused at the door.
import { ROLES } from '../art/roles';

const NAMES: ReadonlySet<string> = new Set(ROLES.map((role) => role.key));
export const isIcon = (name: string): boolean => NAMES.has(name);
/** What a conference shows when nobody chose for it. */
export const iconFor = (kind: 'talk' | 'news' | 'library' | 'home'): string => ({ talk: 'board', news: 'news', library: 'files', home: 'desktop' })[kind];

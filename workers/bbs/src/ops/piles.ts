// follows: rule, need, shape
// The words of the census of the night, for the board that counts and for the listener that keeps. No number of a member and no name of a file goes past this file.
import { FILE_TYPES } from '../shapes/base';

/** Why a file is kept. `loose`: not sent yet, or on a profile. `other`: none of these, such as a file that only a report still holds. */
export const PURPOSES = ['posts', 'letters', 'loose', 'marks', 'accounts', 'receipts', 'other'] as const;
export type Purpose = (typeof PURPOSES)[number];
/** What a file is. `other`: its bytes say none of our types. `unread`: nobody could read its first bytes that night. `none`: what the board writes for itself has no type. */
export const KINDS = [...FILE_TYPES, 'other', 'unread', 'none'] as const;
export type Kind = (typeof KINDS)[number];
/** Where the rows of a class come from: its copy of the night, or the object itself. */
export const SOURCES = ['copies', 'asked'] as const;
/** What the bucket of the copies holds: the copies, and the papers of the drills. */
export const SHELVES = ['copies', 'drills', 'other'] as const;

const FOLDERS: Readonly<Record<string, Purpose>> = { holds: 'marks', shut: 'marks', late: 'marks', exports: 'accounts', receipts: 'receipts' };
/** The purpose of what is not a member's file, by the folder that it stands in. */
export const folderOf = (key: string): Purpose => { const top = key.split('/', 1)[0]!; return Object.hasOwn(FOLDERS, top) ? FOLDERS[top]! : 'other'; };

/** One holder of a file, `<conference>.<post>`, `<member>.<letter>` or `<member>.uploads`: see files/holds.ts. */
export function heldFor(holder: string): Purpose {
  if (/^c-[a-z0-9]+\./.test(holder)) return 'posts';
  if (/^p_[a-z0-9]+\./i.test(holder)) return holder.endsWith('.uploads') ? 'loose' : 'letters';
  return 'other';
}
/** A file with several holders has one purpose, the first of the list. One that nobody holds was never sent. */
export const purposeOf = (holders: readonly Purpose[]): Purpose => PURPOSES.find((one) => holders.includes(one)) ?? 'loose';

/** `copies/<account>/<class>/<name>/<time>/<file>` and `drills/<class>/<file>`: the class alone is kept. */
export function shelfOf(key: string): { readonly shelf: (typeof SHELVES)[number]; readonly kind: string } {
  const [top, ...rest] = key.split('/'), kind = top === 'copies' ? rest[1] : top === 'drills' ? rest[rest[0] === 'failed' ? 1 : 0] : undefined;
  return kind !== undefined && /^[A-Z][A-Za-z]{1,30}$/.test(kind) ? { shelf: top as 'copies' | 'drills', kind } : { shelf: 'other', kind: 'other' };
}

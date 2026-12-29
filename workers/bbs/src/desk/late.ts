// follows: owner, need
// What came after the first release of this layer. It imports nothing of the layers: `later.ts` puts it at the end of the whole list.
import type { Step } from '#hub-core/steps';

/** Where the hand put the icons of the Desktop, for each size of grid. */
export const DESK_ICONS: Step = { name: 'desk icons', sql: 'CREATE TABLE desk_icons (size TEXT PRIMARY KEY, places TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID' };

/** The announcements that the member read in each conference: their numbers, the newest first. */
export const NOTICES_READ: Step = { name: 'notices read', sql: 'CREATE TABLE notices_read (conference TEXT PRIMARY KEY, seen TEXT NOT NULL) WITHOUT ROWID' };

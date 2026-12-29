// follows: owner, need
// What came after the first release of this layer. It imports nothing of the layers: `later.ts` puts it at the end of the whole list.
import type { Step } from '#hub-core/steps';

/** `lent`: a letter with files that left for somebody (`holder` is their mark, `<member or conference>.<letter>`), until they have it or never will. `way` is the target of the owed work. */
export const LENT: Step = {
  name: 'lent files',
  sql: `CREATE TABLE lent (holder TEXT PRIMARY KEY, way TEXT NOT NULL, files TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX lent_at ON lent (at)`,
};
/** When something of an upload last arrived. An older row says nothing, so its beginning counts. */
export const HEARD: Step = { name: 'uploads heard', sql: 'ALTER TABLE uploads ADD COLUMN heard INTEGER NOT NULL DEFAULT 0' };

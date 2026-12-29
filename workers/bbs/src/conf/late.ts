// follows: owner, need
// What came after the first release of this layer. It imports nothing of the layers: `later.ts` puts it at the end of the whole list.
import type { Step } from '#hub-core/steps';

/** Who gave each role, last. An older row says nothing. */
export const GIVER: Step = { name: 'rights giver', sql: 'ALTER TABLE rights ADD COLUMN giver TEXT' };

/** Whoever sees the list in their own way: the authors of what waits, was refused, folded or removed, while its text is still here. */
export const ASIDE: Step = {
  name: 'aside', sql: "CREATE INDEX posts_aside ON posts (who) WHERE kept = 1 AND state IN ('pending', 'refused', 'removed', 'folded')",
};

/** Whose names the board wrote in a post, over a message that was sent on. `name`: as it stands there, one to a line when the same person has two. */
export const HEADS: Step = {
  name: 'post heads', sql: `CREATE TABLE heads (who TEXT NOT NULL, n INTEGER NOT NULL, name TEXT NOT NULL, PRIMARY KEY (who, n)) WITHOUT ROWID;
    CREATE INDEX heads_n ON heads (n)`,
};

/** The folder of each post in the BBS of a member. Null: its first window, and every post of any other conference. */
export const FOLDERS: Step = { name: 'post folders', sql: 'ALTER TABLE posts ADD COLUMN folder TEXT; CREATE INDEX posts_folder ON posts (folder, n)' };

/** Who asked to join a BBS that says yes or no, until somebody answered. */
export const ASKS: Step = { name: 'asks to join', sql: 'CREATE TABLE asks (who TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID' };

/** What the operators announce in a conference. A number never comes back, so that a new announcement never counts as read already. */
export const NOTICES: Step = {
  name: 'notices', sql: `CREATE TABLE notices (n INTEGER PRIMARY KEY AUTOINCREMENT, act TEXT NOT NULL UNIQUE, who TEXT, name TEXT NOT NULL,
    subject TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL)`,
};

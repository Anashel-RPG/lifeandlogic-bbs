// follows: record, view
// The tables of the mail. A released step never changes, and a new one goes at the end.
import type { Step } from '#hub-core/steps';

/**
 * `letters`: one row for each line of the MailBox, whatever its way, so that one index serves each order. `box`: mailbox, trash, shut, or the number of a folder. `was`: where it goes back.
 * `held`: 0 until this member's own mark is beside the files of a letter that leaves. `awaits`: the uploads that are still on their way.
 * `letter_words`: the words of the rows of the same number. The text cannot be read back from it.
 */
export const LETTERS: Step = {
  name: 'letters',
  sql: `CREATE TABLE letters (n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, way TEXT NOT NULL, from_id TEXT, from_name TEXT NOT NULL, people TEXT NOT NULL,
      who TEXT NOT NULL, who_key TEXT NOT NULL, subject TEXT NOT NULL, subject_key TEXT NOT NULL, body TEXT NOT NULL, files TEXT NOT NULL, file_count INTEGER NOT NULL, size INTEGER NOT NULL,
      at INTEGER NOT NULL, unread INTEGER NOT NULL, priority TEXT NOT NULL, parent TEXT, invitation TEXT, box TEXT NOT NULL, was TEXT NOT NULL, gone INTEGER, shut TEXT,
      board INTEGER NOT NULL DEFAULT 0, held INTEGER NOT NULL DEFAULT 1, awaits TEXT, staff INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX letters_at ON letters (box, at, id);
    CREATE INDEX letters_who ON letters (box, who_key, at, id);
    CREATE INDEX letters_subject ON letters (box, subject_key, at, id);
    CREATE INDEX letters_size ON letters (box, size, at, id);
    CREATE INDEX letters_unread ON letters (box) WHERE unread = 1;
    CREATE INDEX letters_gone ON letters (gone) WHERE gone IS NOT NULL;
    CREATE INDEX letters_waiting ON letters (id) WHERE held = 0 OR awaits IS NOT NULL;
    CREATE VIRTUAL TABLE letter_words USING fts5(subject, body, files, content='', contentless_delete=1, tokenize='unicode61', prefix='2 3');
    CREATE TABLE named (who TEXT NOT NULL, letter TEXT NOT NULL, PRIMARY KEY (who, letter)) WITHOUT ROWID;
    CREATE TABLE arrived (letter TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE folders (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent TEXT, at INTEGER NOT NULL, gone INTEGER) WITHOUT ROWID`,
};
/** `state` of a copy: files, later, owed, delivered, recalling, gone, kept, refused. `posted`: its number in the conference. `once`: the same news a second time is no new row. */
export const DELIVERY: Step = {
  name: 'delivery',
  sql: `CREATE TABLE copies (n INTEGER PRIMARY KEY, letter TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, way TEXT NOT NULL, state TEXT NOT NULL,
      due INTEGER, posted INTEGER);
    CREATE UNIQUE INDEX copies_one ON copies (letter, kind, id) WHERE id <> '';
    CREATE INDEX copies_letter ON copies (letter);
    CREATE INDEX copies_id ON copies (id, posted);
    CREATE INDEX copies_due ON copies (due) WHERE state = 'later';
    CREATE TABLE mail_history (n INTEGER PRIMARY KEY, letter TEXT NOT NULL, act TEXT NOT NULL, who_id TEXT, who_name TEXT NOT NULL, at INTEGER NOT NULL, note TEXT, once TEXT UNIQUE);
    CREATE INDEX mail_history_letter ON mail_history (letter, at, n);
    CREATE INDEX mail_history_who ON mail_history (who_id);
    CREATE TABLE drafts (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, made INTEGER NOT NULL, content TEXT NOT NULL, carried TEXT NOT NULL, forwards TEXT, returned TEXT);
    CREATE TABLE sent (draft TEXT PRIMARY KEY, letter TEXT, at INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE correspondents (who TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID`,
};

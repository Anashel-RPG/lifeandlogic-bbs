// follows: owner, need
// What the operators of the board announce in one conference, or whoever runs a BBS in it. It stands under the list of the messages, and it is no message: nobody answers it, and it has no file.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import { erased } from '#hub-core/object/erase';
import { FORMER, type Num, type PersonRef } from '../shapes/base';
import type { NewNotice, Notice, Notices } from '../shapes/conf';
import type { Part } from '../inside';
import type { About } from './conference';
import { ConferenceWelcome } from './welcome';

/** The oldest leaves when one more arrives. */
export const NOTICES = 20;
interface NoticeRow extends Record<string, SqlStorageValue> { n: number; act: string; who: string | null; name: string; subject: string; body: string; at: number }

export abstract class ConferenceNotices extends ConferenceWelcome {
  /** The newest first, for whoever reads the messages here. Somebody who finds the titles alone finds no announcement. What they read already is kept with them, and the door adds it. */
  notices(id: string, who: Num | null, staff = false): Notices | Refusal {
    const no = this.may(id, who, 'list', staff); if (isRefusal(no)) return no;
    const all = this.can(who, staff).read ? this.sql.exec<NoticeRow>('SELECT * FROM notices ORDER BY n DESC').toArray() : [];
    return { v: this.now.v, rows: all.map((r): Notice => ({ n: r.n, subject: r.subject, body: r.body, from: { id: r.who as Num | null, name: r.name }, at: r.at, unread: false })) };
  }
  /** The operators, and in the BBS of a member whoever runs it. Whoever finds the conference learns that this act is closed to them. */
  #announces(id: string, by: Num, staff: boolean): Refusal | undefined {
    const no = this.may(id, by, 'list', staff); if (isRefusal(no)) return no;
    return (this.about!.home ? !isRefusal(this.may(id, by, 'rights', staff)) : staff) ? undefined : refuse('CLOSED');
  }
  /** `act` is the number of the press: the same press twice writes once. */
  announce(id: string, by: PersonRef & { readonly id: Num }, act: string, { subject, body }: NewNotice, staff = false): Notices | Refusal {
    const no = this.#announces(id, by.id, staff); if (no) return no;
    if (erased(this.ctx.storage, by.id)) return refuse('NOT_FOUND');
    if (!subject) return refuse('BAD_REQUEST', 'empty');
    if (!this.sql.exec('SELECT 1 FROM notices WHERE act = ?', act).toArray().length) {
      this.write(() => {
        this.sql.exec('INSERT INTO notices (act, who, name, subject, body, at) VALUES (?, ?, ?, ?, ?, ?)', act, by.id, by.name, subject, body, Date.now());
        this.sql.exec('DELETE FROM notices WHERE n NOT IN (SELECT n FROM notices ORDER BY n DESC LIMIT ?)', NOTICES);
        this.touch(false);
        this.note(by.id, 'announcement written', this.me, subject);
      });
      this.#say();
    }
    return this.notices(id, by.id, staff);
  }
  /** Taking away one that is gone already is no fault: two operators may press at the same time. */
  withdraw(id: string, by: PersonRef & { readonly id: Num }, n: number, staff = false): Notices | Refusal {
    const no = this.#announces(id, by.id, staff); if (no) return no;
    const [row] = this.sql.exec<{ subject: string }>('SELECT subject FROM notices WHERE n = ?', n).toArray();
    if (row) {
      this.write(() => { this.sql.exec('DELETE FROM notices WHERE n = ?', n); this.touch(false); this.note(by.id, 'announcement removed', this.me, row.subject); });
      this.#say();
    }
    return this.notices(id, by.id, staff);
  }
  #say(): void { this.tell({ say: 'announced', v: this.now.v }); }

  protected override ending(): void { super.ending(); this.sql.exec('DELETE FROM notices'); }
  /** What somebody announced in the BBS of a member is their own, and it goes in the copy of their account. */
  override copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const said = super.copyFor(id, who, next); if (isRefusal(said) || next !== null || !this.about?.home) return said;
    const { name } = this.about, mine = this.sql.exec<NoticeRow>('SELECT * FROM notices WHERE who = ? ORDER BY n DESC', who).toArray();
    return { ...said, rows: [...mine.map(({ subject, body, at }) => ({ kind: 'announcement', value: { name, subject, body, at } })), ...said.rows] };
  }
  /** What an operator announced was the board's, so it stays, under no name. In the BBS of a member it leaves with its author. */
  override forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const said = super.forget(id, who); if (isRefusal(said)) return said;
    const wrote = this.sql.exec('SELECT 1 FROM notices WHERE who = ?', who).toArray().length;
    if (wrote) this.write(() => {
      if (this.ctx.storage.kv.get<About>('about')?.home) this.sql.exec('DELETE FROM notices WHERE who = ?', who);
      else this.sql.exec('UPDATE notices SET who = NULL, name = ? WHERE who = ?', FORMER, who);
      this.touch(false);
    });
    return { ...said, gone: said.gone + wrote };
  }
}

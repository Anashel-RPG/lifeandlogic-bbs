// follows: simple, proof
// The letters of a run. In the practice place the stand-in gives them. Live, a script cannot open a mail box:
// it writes what it waits for in the private folder, the answer comes as a file, and the run goes on.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { wait } from './ask.mjs';

const MINUTE = 61_000, PATIENCE = 10 * 60_000;
/** The link of a letter: the first address that ends in a secret after the « # ». */
export const linkIn = (text) => /https?:\/\/[^\s"'<>()]+#[^\s"'<>()]+/.exec(text ?? '')?.[0]?.replaceAll('&amp;', '&') ?? null;
/** The runner queues requests by address so simultaneous requests respect the same waiting period. */
export class Letters {
  #next = new Map(); #count = 0; #turn = new Map();
  asked = 0; seen = [];
  /** `practice`: the running practice place, or null for the live one. `most`: the run stops asking there. */
  constructor({ folder, run, practice = null, most = 29, say }) { Object.assign(this, { folder, run, practice, most, say }); }

  /** After a request finishes, wait at least 61 seconds. Allow up to 16 minutes for the board's retry time, plus five seconds on a live run. */
  async turn(address, act) {
    const before = this.#turn.get(address) ?? Promise.resolve();
    const mine = before.catch(() => {}).then(async () => {
      const left = (this.#next.get(address) ?? 0) - this.now();
      if (left > 0 && this.practice) await this.practice.clock.move(left);
        else if (left > 0) { this.say(`waits ${Math.ceil(left / 1000)} s before the next letter to the same address`); await wait(left); }
      if (!this.practice && this.asked >= this.most) throw new Error(`this run already asked ${this.asked} letters, and its limit is ${this.most}`);
      const since = this.now(); this.asked += 1;
      let answer;
      // A question that failed on the screen may have reached the board all the same: the next one waits its minute too.
      try { answer = await act(since); } finally {
        // The board says when, by its own clock. The clock of this computer may be ahead of it, and a question that comes too early sends nothing.
        this.#next.set(address, Math.max(this.now() + MINUTE, Math.min(Number(answer?.again) || 0, this.now() + 16 * 60_000) + (this.practice ? 0 : 5000)));
      }
      return { since, answer };
    });
    this.#turn.set(address, mine);
    return mine;
  }
  now() { return this.practice?.clock.now?.() ?? Date.now(); }

  /** The letter that came to `address` since that moment. `want`: « link » or « words », with `about` = what the letter speaks of. */
  async receive(address, { since, want = 'link', about = 'sign-in', patience = PATIENCE }) {
    const letter = this.practice ? await this.#standIn(address, since, want, Math.min(patience, 60_000))
      : await this.wanted(want, { address, since: new Date(since).toISOString(), about, holds: '{ "link": "https://…#…", "subject": "…", "text": "…" }' }, patience);
    if (want === 'link' && !letter.link) throw new Error('the letter came with no link that ends in a secret');
    this.seen.push({ about, subject: letter.subject ?? '', text: letter.text ?? '', address });
    return letter;
  }
  async #standIn(address, since, want, patience) {
    for (const end = Date.now() + patience; Date.now() < end; await wait(250)) {
      const found = (await this.practice.letters(address, { since })).map((l) => ({ ...l, link: linkIn(l.text) ?? linkIn(l.html) })).filter((l) => want !== 'link' || l.link)
        .at(-1);
      if (found) return found;
    }
    throw new Error(`no letter came to ${address} in ${patience / 1000} s`);
  }
  /** What a script cannot do or read: the wish is a file, one line on the screen says so, and the answer is another file. */
  async wanted(want, wish, patience = PATIENCE) {
    const id = `${this.run}-${String(++this.#count).padStart(2, '0')}`, wants = join(this.folder, 'accept/wants'), links = join(this.folder, 'accept/links');
    const answer = join(links, `${id}.json`);
    mkdirSync(wants, { recursive: true }); mkdirSync(links, { recursive: true });
    writeFileSync(join(wants, `${id}.json`), `${JSON.stringify({ id, want, ...wish, answer }, null, 2)}\n`);
    this.say(`WANTS ${id} ${want} · ${wish.about}${wish.address ? ` · ${wish.address} since ${wish.since}` : ''}`);
    for (const end = Date.now() + patience; Date.now() < end; await wait(1500)) {
      if (!existsSync(answer)) continue;
      try { return JSON.parse(readFileSync(answer, 'utf8')); } catch { /* half written: the next look reads it whole */ }
    }
    throw new Error(`the wish ${id} was not answered in ${patience / 60_000} minutes`);
  }
}

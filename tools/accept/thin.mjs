// follows: simple, door
// People with no browser: a session held by the bare client. And the comparison of two answers that must look the same.
import { ask, openLine } from './ask.mjs';
import { Fault } from './seat.mjs';

const cookiesOf = (answer, held) => {
  for (const line of [answer.headers['set-cookie'] ?? []].flat()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(line) ?? []; if (name) held.set(name, value); }
  return held;
};
/** One caller. `net`: how the practice place shows its network, its country and its score. Live, a caller has its own network and nothing to choose. */
export class Thin {
  cookies = new Map();
  constructor(place, email, name, net) { Object.assign(this, { place, email, name, site: place.site, net: net && place.practice?.as(net) }); }
  get cookie() { return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '); }
  async call(method, path, body, more = {}) {
    const headers = { cookie: this.cookie, origin: this.site, 'sec-fetch-site': 'same-origin', ...more.headers };
    if (this.net) {
      const start = performance.now(),
        answer = await this.net.fetch(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await answer.text(),
        seen = { status: answer.status, headers: { ...Object.fromEntries(answer.headers), 'set-cookie': answer.headers.getSetCookie?.() ?? [] }, text, bytes: Buffer.from(text),
          ms: performance.now() - start };
      try { seen.json = JSON.parse(text); } catch { seen.json = null; }
      cookiesOf(seen, this.cookies); return seen;
    }
    const answer = await ask(this.site + path, { method, body, ...more, headers }); cookiesOf(answer, this.cookies); return answer;
  }
  async must(method, path, body) { const a = await this.call(method, path, body);
    if (a.status >= 400) throw new Fault(`${method} ${path} answered ${a.status} ${a.text.slice(0, 80)}`); return a.json; }
  askLink(lang = 'en') { return this.call('POST', '/sign-in/ask', { email: this.email, lang, next: '/' }); }
  open(link) { return this.call('POST', '/sign-in', { link: link.split('#')[1] }); }
  /** The whole way in, with a real letter of the stand-in. `lang`: the language that this person chooses. */
  async enter(lang = 'en') {
    const since = this.place.letters.now(), asked = await this.askLink(lang); if (asked.status >= 400) throw new Fault(`the letter for ${this.email} was refused: ${asked.status}`);
    const { link } = await this.place.letters.receive(this.email, { since }), opened = await this.open(link);
    if (opened.status >= 400) throw new Fault(`the link of ${this.email} was refused: ${opened.status}`);
    this.me = await this.must('POST', '/api/join', { name: this.name, listed: true, online: true, sixteen: true, rules: true, lang, zone: 'America/Toronto' });
    return this;
  }
  line(path, hear, over) { return openLine(this.site + path, { hear, over, headers: { cookie: this.cookie, origin: this.site } }); }
}

const PASSING = /^(date|cf-ray|x-request-id|server-timing|report-to|nel|alt-svc|age|connection|keep-alive|cf-cache-status|expires)$/;
/** What a stranger could compare: the status, the headers that stay, and the bytes, with the asked id taken out. */
export const face = (answer, id) =>
  JSON.stringify([answer.status, Object.entries(answer.headers).filter(([k]) => !PASSING.test(k)).sort(), id ? answer.text.replaceAll(id, '<id>') : answer.text]);

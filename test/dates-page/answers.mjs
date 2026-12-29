// follows: simple, proof
// The invented calendar of the pictures and of the walk: the five meetings of the model, an invitation, and a board that keeps what the page sends.
import { ME, NOW, PEOPLE } from '../../tools/stage/world.mjs';

const HOUR = 3_600_000, DAY = 24 * HOUR, MONDAY = Date.UTC(2026, 11, 14, 5), LEA = { id: 'p_leaklein00000000000000000000000', name: 'Lea Klein' };
const at = (day, hour) => MONDAY + day * DAY + hour * HOUR;
const row = (id, title, starts, hours, colour, by, note, more = {}) => ({ id, title, place: 'The clubhouse', note, starts, ends: starts + hours * HOUR, day: null, zone: 'America/Toronto', colour,
  by, mine: by.id === ME, answer: 'yes', guests: [], conference: null, ...more });
export const invited = `d-net.${PEOPLE.jon.id}`;
const first = () => [
  row('d-radio', 'Radio net', at(0, 9), 1, 0, PEOPLE.anna, 'Check the eastern aerial on channel 3.', { guests: [{ who: PEOPLE.mara, answer: 'no' }, { who: LEA, answer: 'waiting' }] }),
  row('d-beacon', 'Beacon test', at(1, 12), 1, 1, PEOPLE.jon, 'Listen for the beacon from the old wharf.', { zone: 'America/Los_Angeles' }),
  row('d-mail', 'Mail call', at(2, 10), 1, 2, LEA, 'Sort the messages from the overnight exchange.'),
  row('d-wharf', 'Wharf visit', at(3, 13), 1, 3, PEOPLE.jon, 'Meet at the foot of the pier with the tide chart.'),
  row('d-club', 'Club meeting', at(4, 11), 1, 4, PEOPLE.mara, 'Bring this week’s signal reports to the clubhouse.', { conference: 'c-harbour', id: 'd-club.c-harbour' }),
];
const more = () => [
  row('d-late', 'Night watch', at(2, 23.5), 1, 3, PEOPLE.anna, ''), row('d-long', 'Aerial repair', at(3, 9.5), 3, 0, PEOPLE.anna, 'Bring gloves.\nThe ladder is there.'),
    row('d-over', 'Tide chart', at(3, 11), 1, 2, PEOPLE.anna, ''),
  row('d-fair', 'Harbour fair', 0, 0, 1, PEOPLE.anna, '', { day: '2026-12-18', starts: Date.UTC(2026, 11, 18), ends: Date.UTC(2026, 11, 20) }),
  row('d-code', '<img src=x onerror=alert(1)>', at(8, 15), 1, 4, PEOPLE.anna, '<script>alert(1)</script>'),
];
const waiting = () => row(invited, 'Lamp night', at(3, 18), 2, 3, PEOPLE.jon, 'Dress warmly.', { answer: 'waiting', zone: 'Asia/Seoul', guests: [{ who: PEOPLE.anna, answer: 'waiting' }] });
const refused = (status, error, why) => ({ status, body: { error, ...(why ? { why } : {}) } });

/** `full`: the week of the model alone, or one with everything that can happen to a date. */
export function calendar({ full = false } = {}) {
  let rows = [...first(), ...(full ? more() : [])], others = [waiting()];
  const sent = [];
  const answer = (method, path, input) => {
    if (path === '/api/dates') return { rows: rows.filter((r) => r.starts < Number(input.to) && r.ends > Number(input.from)), next: null };
    if (path === '/api/address') return { rows: [PEOPLE.mara, PEOPLE.jon, LEA,
      { id: 'p_marabell000000000000000000000000', name: 'Mara Bell' }].filter((p) => p.name.toLowerCase().startsWith(input.q.toLowerCase())).map((p) =>
      ({ kind: 'person', ...p, hint: 'Harbour Point' })), next: null };
    if (path.startsWith('/api/conferences/') && !path.slice(17).includes('/')) return { can: { approve: path.endsWith('c-harbour'), remove: false } };
    const [, id, act] = /^\/api\/dates\/([^/]+)(\/answer)?$/.exec(path) ?? [];
    if (!id) return undefined;
    if (method !== 'GET') sent.push({ method, id, input });
    const found = [...rows, ...others].find((r) => r.id === id);
    if (act) {
      const now = { ...found, answer: input.answer, guests: [{ who: PEOPLE.anna, answer: input.answer }] };
      rows = rows.filter((r) => r.id !== id); others = others.filter((r) => r.id !== id);
      (input.answer === 'yes' ? rows : others).push(now);
      return now;
    }
    if (method === 'DELETE') { rows = rows.filter((r) => r.id !== id); return { ok: true }; }
    if (method === 'PUT') {
      if (input.title === 'Refused') return refused(403, 'CLOSED', 'full');
      const { invite, ...rest } = input, now = { ...rest, by: PEOPLE.anna, mine: true, answer: 'yes', conference: input.conference ?? null,
        guests: invite.map((p) => ({ who: [PEOPLE.mara, PEOPLE.jon, LEA].find((w) => w.id === p), answer: 'waiting' })) };
      rows = [...rows.filter((r) => r.id !== id), now];
      return now;
    }
    return found ?? refused(404, 'NOT_FOUND');
  };
  return { answer, sent, rows: () => rows };
}
export { NOW };
/** The one of this run: the walk reads what the page sent to it. */
export const board = calendar({ full: process.env.CALENDAR === 'full' });
export default board.answer;

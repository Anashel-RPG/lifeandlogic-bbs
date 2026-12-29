// follows: proof
// Invented answers for the copy of the account, its end and the receipt. A number ending with X is a receipt whose visits go on, then end.
import { NOW } from '../../tools/stage/world.mjs';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR, NONE = { state: 'none', at: null, size: null, until: null, path: null };
const READY = { state: 'ready', at: NOW - 2 * MIN, size: 48_310_224, until: NOW + 7 * DAY, path: '/files/export/0b8f6c1e-6a53-4a0e-9a53-1d2c3b4a5f60' };
let copy = NONE, looks = 0;
const STORES = ['prints', 'files', 'letters-files', 'conferences', 'rooms', 'people', 'directory', 'words', 'desk', 'exports', 'account'], GONE = [2, 14, 9, 61, 230, 37, 1, 58, 0, 3, 412];
const stays = [['visit-list', 'second-visit'], ['letters', 'reader'], ['answered-posts', 'conference'], ['receipt', 'no-end'], ['log', 'no-end'], ['counts', 'days-31'],
  ['barred', 'operator'], ['sealed-for-the-law', 'legal-end'], ['copies', 'days-30']]
  .map(([what, until]) => ({ what, until }));
const paper = (number, done) => ({ number, asked: NOW - 2 * MIN, ended: done === STORES.length ? NOW - MIN : null, stays,
  stores: STORES.map((store, i) => ({ store, removed: i < done ? GONE[i] : 0, left: 0, visited: i < done ? NOW - MIN : null, again: i < done ? NOW + DAY - MIN : null })) });

export default function answers(method, path, input) {
  if (path === '/api/export' && method === 'POST') { looks = 0; copy = { ...NONE, state: 'making', at: NOW }; return copy; }
  if (path === '/api/export') { if (copy.state === 'making' && ++looks > 1) copy = READY; return copy; }
  if (path === '/api/leave') return input?.sure === undefined ? undefined : { number: 'K7QM-4TWP-9XHD-R2VX' };
  const number = /^\/api\/receipts\/([A-Z2-9-]{19})$/.exec(path)?.[1];
  return number ? paper(number, number.endsWith('X') ? Math.min(STORES.length, 4 * ++looks) : STORES.length) : undefined;
}

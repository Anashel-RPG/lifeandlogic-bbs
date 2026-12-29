// follows: proof, view
// The keyboard of a phone takes lines from the talk of a room. A person who was at its end stays there, and one who reads older lines keeps them.
import { moment, scrolled, sized } from '../kit/screen';
import { opened, windowNow } from '../kit/open';
import { beforeAll, expect, it } from 'vitest';
import type { RoomView } from '../../workers/bbs/src/shapes/chat';
import { open } from '../../workers/bbs/app/shell';

const room: RoomView = { id: 'r-1', name: 'Night watch', about: '', hidden: false, here: [], mine: false, lines: [], more: false, last: 0 };
let talk: HTMLElement;
beforeAll(async () => {
  await opened({ doors: { 'GET /api/rooms/r-1': () => room } });
  open('room', { id: 'r-1' }); await moment(20);
  talk = windowNow().querySelector<HTMLElement>('.chatlog')!;
  sized(talk, { clientHeight: 600, scrollHeight: 2000 });
});

it('the talk goes back to its last line when the keyboard opens and when it closes', () => {
  scrolled(talk, 1400);
  for (const clientHeight of [200, 600]) { sized(talk, { clientHeight }); expect(talk.scrollTop + clientHeight).toBeGreaterThan(1999); }
});
it('a person who reads older lines keeps their place', () => {
  scrolled(talk, 300);
  for (const clientHeight of [200, 600]) { sized(talk, { clientHeight }); expect(talk.scrollTop).toBe(300); }
});

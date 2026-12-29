// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { fullPlace, itemOf, opensOf, sameWindow, shortPlace, stepFrom } from '../../workers/bbs/app/search/trail';
import type { Hit } from '../../workers/bbs/src/shapes/search';

const hit = (target: Hit['target']): Hit => ({ target, who: 'Ada', subject: '', place: '', at: 1, piece: '' });
const letter = hit({ kind: 'letter', id: 'l1' }), post = hit({ kind: 'post', conference: 'c-one1', n: 2 }), file = hit({ kind: 'file', file: 'f1', in: { conference: 'c-one1', n: 2 } }),
  mailed = hit({ kind: 'file', file: 'f1', in: { letter: 'l1' } });

describe('from one result to the next', () => {
  it('each result has its name and its window, and a file opens the message that holds it', () => {
    expect([letter, post, file, mailed].map(itemOf)).toEqual(['letter:l1', 'post:c-one1:2', 'attached:f1:c-one1:2', 'attached:f1:l1']);
    expect([letter, post, file, mailed].map(opensOf)).toEqual([{ kind: 'read', given: { id: 'l1' } }, { kind: 'post', given: { id: 'c-one1', n: '2' } },
      { kind: 'post', given: { id: 'c-one1', n: '2' } }, { kind: 'read', given: { id: 'l1' } }]);
  });
  it('Next in a message passes the files of that same message, and ends at the last one', () => {
    const hits = [post, file, letter];
    expect([stepFrom({ q: '', hits, at: 0 }, 1, true), stepFrom({ q: '', hits, at: 0 }, 1), stepFrom({ q: '', hits, at: 2 }, 1, true), stepFrom({ q: '', hits, at: 0 }, -1)]).toEqual([2, 1, null,
      null]);
  });
  it('another message is not the result that was opened', () => {
    expect(sameWindow(opensOf(post), { kind: 'post', given: { id: 'c-one1', n: '3' } })).toBe(false);
    expect(sameWindow(opensOf(post), { kind: 'post', given: { id: 'c-one1', n: '2' } })).toBe(true);
    expect(sameWindow(null, { kind: 'post', given: {} })).toBe(false);
  });
  it('a row shows the last name of the way', () => {
    expect(fullPlace('Conferences › Harbour › Buoys')).toBe('Bulletin Boards › Harbour › Buoys');
    expect(['Conferences › Harbour › Buoys', 'Bulletin Boards › Language Rooms › English', 'MailBox › Boats'].map(shortPlace)).toEqual(['Buoys', 'English', 'MailBox › Boats']);
  });
});

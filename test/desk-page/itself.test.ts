// follows: proof, view
// A window that shows one thing never offers to open that thing: « Open » is unavailable there, and it still opens the thing from a list.
import { opened } from '../kit/open';
import { beforeAll, describe, expect, it } from 'vitest';
import { isItself, targetOf } from '../../workers/bbs/app/desk/rules';
import { canRun } from '../../workers/bbs/app/shell/commands';

/** Each window of one thing, and what it is opened with. The window of a person says that this person is chosen, and the others choose nothing before the person does. */
const WINDOWS: readonly (readonly [kind: string, given: Readonly<Record<string, string>>, chosen: readonly string[]])[] = [
  ['person', { id: 'p_ben' }, ['person:p_ben']], ['read', { id: 'l-1' }, []], ['post', { id: 'c-1', n: '4' }, []], ['room', { id: 'r-1' }, []], ['date', { id: 'd-1' }, []],
  ['case', { id: 'k-1' }, []], ['conf', { id: 'c-1' }, []], ['folder', { id: 'f-1' }, []], ['compose', { id: 'w-1' }, []],
];
const LISTS = [['directory', 'person:p_ben'], ['board', 'conf:c-1'], ['chat', 'room:r-1'], ['mail', 'letter:l-1'], ['mail', 'folder:f-1']] as const;
const opens = (kind: string, given: Readonly<Record<string, string>>, chosen: readonly string[]): boolean => canRun('open', { win: null, kind, given, chosen, from: null });
beforeAll(async () => { await opened(); });

describe('« Open »', () => {
  it('is unavailable in the window of the thing itself, for each kind of thing', () => {
    expect(WINDOWS.filter(([kind, given, chosen]) => opens(kind, given, chosen)).map(([kind]) => kind)).toEqual([]);
  });
  it('opens the same things from the lists that hold them', () => {
    expect(LISTS.filter(([kind, item]) => !opens(kind, {}, [item])).map(([kind, item]) => `${kind} ${item}`)).toEqual([]);
  });
  it('opens another thing of the same kind, and the same name in another kind', () => {
    expect([opens('person', { id: 'p_ada' }, ['person:p_ben']), opens('room', { id: 'p_ben' }, ['person:p_ben'])]).toEqual([true, true]);
  });
});
describe('the thing and its window', () => {
  it('are the same by the kind and by the name', () => {
    for (const [item, kind] of [['conf:x', 'conf'], ['room:x', 'room'], ['person:x', 'person'], ['folder:x', 'folder']] as const) {
      const to = targetOf(item)!;
      expect([isItself(to, { kind, given: { id: 'x' } }), isItself(to, { kind, given: { id: 'y' } }), isItself(to, { kind: 'board', given: { id: 'x' } })], item).toEqual([true, false, false]);
    }
  });
});

// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { guardOf, printOf } from '../../workers/bbs/app/kit/unsaved';

/** A window with one text and one box. `answer`: what the person presses. */
function opened(answer: boolean): { fields: Record<string, string | boolean>; asked: () => number; guard: ReturnType<typeof guardOf> } {
  const fields: Record<string, string | boolean> = { about: 'Boats', closed: false };
  let count = 0;
  return { fields, asked: () => count, guard: guardOf(() => printOf(fields), () => { count += 1; return Promise.resolve(answer); }) };
}

describe('what was typed and is not saved', () => {
  it('a window where something was typed asks before it closes, and « Go Back » keeps it', async () => {
    const { fields, asked, guard } = opened(false);
    expect([await guard.leaving(), asked(), guard.changed()]).toEqual([true, 0, false]);
    fields['about'] = 'Boats and nets';
    expect([await guard.leaving(), asked(), guard.changed()]).toEqual([false, 1, true]);
    fields['about'] = 'Boats'; fields['closed'] = true;
    expect([await guard.leaving(), asked()]).toEqual([false, 2]);
  });
  it('« Do Not Save » closes it', async () => {
    const { fields, asked, guard } = opened(true);
    fields['about'] = '';
    expect([await guard.leaving(), asked()]).toEqual([true, 1]);
  });
  it('a text put back as it was, or a space around it, asks nothing', async () => {
    const { fields, asked, guard } = opened(false);
    fields['about'] = 'Nets'; fields['about'] = 'Boats';
    expect(await guard.leaving()).toBe(true);
    fields['about'] = ' Boats\n';
    expect([await guard.leaving(), asked()]).toEqual([true, 0]);
  });
  it('two ways to close at the same moment make one question', async () => {
    const { fields, asked, guard } = opened(false);
    fields['about'] = 'Nets';
    expect(await Promise.all([guard.leaving(), guard.leaving()])).toEqual([false, false]);
    expect([asked(), await guard.leaving(), asked()]).toEqual([1, false, 2]);
  });
  it('after a save nothing is asked', async () => {
    const { fields, asked, guard } = opened(false);
    fields['about'] = 'Nets';
    guard.done();
    expect([await guard.leaving(), asked(), guard.changed()]).toEqual([true, 0, false]);
  });
  it('what is chosen outside the fields counts too', () => { expect(printOf({ a: '1' }, 'p-1')).not.toBe(printOf({ a: '1' }, 'p-1,p-2')); });
});

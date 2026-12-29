// follows: proof, view
// The click of a finger, as each browser tells it. Safari writes « mouse » on it, and gives it the number of the press.
import { Act, moment } from './screen';
import { front, home, opened } from './open';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

beforeAll(async () => { await opened(); });
afterEach(async () => { await home(); });
/** One press and its click on the icon of the Directory, and the window that is in front after it. A window that opens is waited for, up to two seconds. One that must not open has 200 ms to show itself. */
async function tap(press: { readonly pointerType: string; readonly pointerId: number }, click: { readonly pointerType?: string | undefined; readonly pointerId?: number | undefined }, opens = true): Promise<string> {
  const icon = document.querySelector('[data-win=desktop] [data-item*=directory]')! as unknown as { dispatchEvent(act: Act): boolean };
  icon.dispatchEvent(new Act('pointerdown', press));
  icon.dispatchEvent(new Act('click', click));
  const end = Date.now() + (opens ? 2_000 : 200);
  while (front() !== 'directory' && Date.now() < end) await moment(10);
  return front();
}

describe('one tap on an icon', () => {
  const finger = { pointerType: 'touch', pointerId: 7 };
  it('opens it, in every browser', async () => {
    expect(await tap(finger, { pointerType: 'touch', pointerId: 7 })).toBe('directory');
    await home();
    expect(await tap(finger, { pointerType: 'mouse', pointerId: 7 }), 'Safari').toBe('directory');
    await home();
    expect(await tap(finger, { pointerType: undefined, pointerId: undefined }), 'a browser whose click names no pointer').toBe('directory');
  });
  it('one click of a mouse chooses the icon, and opens nothing, even after a finger', async () => {
    expect(await tap({ pointerType: 'mouse', pointerId: 1 }, { pointerType: 'mouse', pointerId: 1 }, false)).toBe('desktop');
    await tap(finger, finger); await home();
    expect(await tap({ pointerType: 'mouse', pointerId: 1 }, { pointerType: 'mouse', pointerId: 1 }, false)).toBe('desktop');
  });
});

// follows: proof, quiet
// The answer to « send me a link » leaves before anybody looks for the address, so the time that it takes says nothing of it.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import { Board, Person } from '../../workers/bbs/src/index';
import { browser, neighbours, numOf, rows, someone } from './help';

beforeEach(() => { neighbours(); });
afterEach(() => { vi.restoreAllMocks(); });

it('the work for an address begins well after the answer', async () => {
  const expects = Person.prototype.expects;
  let looked = 0;
  vi.spyOn(Person.prototype, 'expects').mockImplementation(function expected(this: Person, ...given) { looked ||= Date.now(); return expects.apply(this, given); });
  const { status } = await browser().ask(someone(), { wait: false }), answered = Date.now();
  expect([status, looked]).toEqual([200, 0]);
  await vi.waitFor(() => { expect(looked).toBeGreaterThan(0); }, { timeout: 20_000 });
  expect(looked - answered).toBeGreaterThanOrEqual(250);
}, 30_000);

it('somebody new still gets a letter when the board is silent for a moment after the answer', async () => {
  await forgetCopies();
  const address = someone();
  vi.mocked(Board.prototype.face).mockReturnValueOnce({ refused: 'TRY_AGAIN' });
  expect((await browser().ask(address)).status).toBe(200);
  expect(await rows((await numOf(address))!, "owed WHERE kind = 'link'")).toBe(1);
}, 30_000);

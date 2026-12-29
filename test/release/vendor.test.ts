// follows: proof, release
import { describe, expect, it } from 'vitest';
import { vendorOf } from '#hub-core/release/gate';

const ONE = { class: 'Person', script: 'll-bbs', use_sqlite: true }, other = (i: number): object => ({ id: i, class: 'Other', script: 'another-worker', use_sqlite: true });
/** The vendor with one list, given by pages of a hundred. `said`: what an answer tells about the whole list. */
function vendor(list: readonly object[], said: (page: number) => object): { asked: string[]; classes: () => Promise<object> } {
  const asked: string[] = [];
  const fetch = (input: RequestInfo | URL): Promise<Response> => {
    const at = new URL(String(input)), page = Number(at.searchParams.get('page'));
    asked.push(at.search);
    return Promise.resolve(Response.json({ success: true, result: list.slice((page - 1) * 100, page * 100), result_info: { page, per_page: 100, ...said(page) } }));
  };
  return { asked, classes: () => vendorOf({ account: 'a', signIn: () => Promise.resolve('invented'), fetch: fetch as typeof globalThis.fetch }).classes('ll-bbs', []) };
}
const LIST = [...Array.from({ length: 329 }, (_, i) => other(i)), ONE], FOUND = { Person: { storage: 'sqlite' } };

describe('the lists of the vendor', () => {
  it('are read to the end when they give only the count of what they hold', async () => {
    const { asked, classes } = vendor(LIST, () => ({ total_count: LIST.length }));
    expect(await classes()).toEqual(FOUND);
    expect(asked.length).toBe(4);
  });
  it('are read to the end when they give the number of their pages, or a mark for the next one', async () => {
    expect(await vendor(LIST, () => ({ total_pages: 4 })).classes()).toEqual(FOUND);
    expect(await vendor(LIST, (page) => ({ cursor: page < 4 ? `after-${page}` : '' })).classes()).toEqual(FOUND);
  });
  it('are one page when they say nothing more, and stop everything when what they say cannot be read', async () => {
    const { asked, classes } = vendor([ONE], () => ({ per_page: undefined }));
    expect(await classes()).toEqual(FOUND);
    expect(asked.length).toBe(1);
    await expect(vendor([ONE], () => ({ total_pages: 'many' })).classes()).rejects.toThrow('no number of pages');
  });
});

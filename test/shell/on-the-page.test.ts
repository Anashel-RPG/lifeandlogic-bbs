// follows: proof, view
// What the keys, the menus and the settings do in the windows that a person sees.
import { key, moment, press } from '../kit/screen';
import { front, home, opened, windowNow } from '../kit/open';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

beforeAll(async () => { await opened(); });
afterEach(async () => { key('Escape'); await home(); });
const menu = (): HTMLElement => document.querySelector<HTMLElement>('#menu')!;
/** The command that has the focus. */
const lit = (): string => (document.activeElement as HTMLElement | null)?.dataset['go'] ?? '';

describe('the letter keys', () => {
  it('L opens the Directory, and with the letters switched off in the menu View it does nothing', async () => {
    const opens = async (): Promise<string> => { key('l'); await moment(20); return home(); };
    const turn = async (): Promise<string | null> => {
      const now = (): string | null => menu().querySelector('[data-go=letter-keys]')!.getAttribute('aria-checked');
      press('[data-menu=View]'); const was = now(); press('#menu [data-go=letter-keys]'); await moment(); return was;
    };
    expect(await opens()).toBe('directory');
    expect([await turn(), await opens(), await turn(), await opens()]).toEqual(['true', 'desktop', 'false', 'directory']);
  });
  it('a letter that is typed in a field, or with Ctrl, opens nothing', async () => {
    key('l', { ctrlKey: true }); await moment(20);
    expect(front()).toBe('desktop');
    key('l'); await moment(20);
    expect([document.activeElement?.localName, front()]).toEqual(['input', 'directory']);
    key('c'); await moment(20);
    expect(front()).toBe('directory');
  });
});

describe('the menus', () => {
  it('one Escape closes a menu, and the person is back where they were', () => {
    const was = document.activeElement;
    press('[data-menu=File]');
    expect(menu().hidden).toBe(false);
    key('ArrowDown');
    expect([menu().contains(document.activeElement), lit()]).toEqual([true, 'open']);
    key('Escape');
    expect([menu().hidden, document.activeElement === was, front()]).toEqual([true, true, 'desktop']);
  });
  it('inside an open menu, the arrow at the right leads to the next menu, open', () => {
    press('[data-menu=File]');
    key('ArrowDown'); key('ArrowRight');
    expect([menu().getAttribute('aria-label'), menu().hidden, menu().contains(document.activeElement)]).toEqual(['Edit', false, true]);
    key('ArrowLeft'); key('ArrowLeft');
    expect(menu().getAttribute('aria-label')).toBe('Help');
    key('Escape');
    expect(menu().hidden).toBe(true);
  });
});

describe('the size of the text', () => {
  it('is the one that a person chose in Settings, once it is saved, and 100 % is the size of the board', async () => {
    const stage = document.querySelector<HTMLElement>('#stage')!, size = (): string => stage.style.getPropertyValue('--read');
    async function choose(per: string): Promise<void> {
      press('[data-menu=Service]'); press('#menu [data-go=settings]'); await moment(20);
      expect(front()).toBe('settings');
      windowNow().querySelectorAll<HTMLElement>('[data-go=more-settings]')[0]!.click();
      windowNow().querySelector<HTMLSelectElement>('select[name=textSize]')!.value = per;
      expect(size()).toBe(was);
      press('.window.active [data-go=save-settings]'); await moment(20);
      expect(front()).toBe('desktop');
    }
    let was = '';
    expect(size()).toBe('');
    await choose('130');
    expect(size()).toBe('16.9px');
    was = '16.9px';
    await choose('100');
    expect(size()).toBe('');
  });
});

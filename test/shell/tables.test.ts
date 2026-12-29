import { describe, expect, it } from 'vitest';
import { LOOKS } from '../../workers/bbs/src/shapes/base';
import { commandOfKey, commandsOf, CONTEXT_KINDS, contextOf, KEYS, menusOf, ONLY_WHEN, OPENS, PALETTE, WINDOW_MENU } from '../../workers/bbs/app/shell/tables';
import { WORDS } from '../../workers/bbs/app/shell/words';

const member = { member: true, staff: false }, staff = { member: true, staff: true };

describe('the menus', () => {
  it('keep Bulletin Boards, Help and Service in the same places in all looks', () => {
    for (const look of LOOKS) {
      const list = menusOf(look, member);
      const menu = (name: string) => list.find((m) => m.name === name)?.rows;
      expect(menu('Bulletin Boards')).toContain('board');
      expect(menu('Help')).toContain('sysop');
      expect(menu('Service')).toContain('offline');
      expect([WORDS.board, WORDS.sysop]).toEqual(['Bulletin Boards', 'Support']);
    }
  });
  it('have the same commands in the three looks, but for roll up and minimize', () => {
    const [stripes, office, early] = LOOKS.map((look) => [...commandsOf(menusOf(look, member))].sort());
    expect(office).toEqual(early);
    expect(stripes!.filter((n) => !office!.includes(n))).toEqual(['shade']);
    expect(office!.filter((n) => !stripes!.includes(n))).toEqual(['min']);
  });
  it('name every command, and no name is used twice in one menu', () => {
    for (const look of LOOKS) for (const menu of menusOf(look, staff)) {
      const words = menu.rows.filter((n) => n !== '-').map((n) => WORDS[n]);
      expect(words.filter((w) => !w), menu.name).toEqual([]);
      expect(new Set(words).size).toBe(words.length);
    }
  });
  it('lead to every window that opens by its own name', () => {
    const all = [staff, { member: false, staff: false }].flatMap((who) => [...commandsOf(menusOf('office', who))]);
    expect(OPENS.filter((n) => !all.includes(n))).toEqual(['splash']);
  });
  it('of the right button offer to put back a post that was removed', () => {
    expect(contextOf('post:c-1:4', true)).toEqual(expect.arrayContaining(['approve', 'refuse', 'remove', 'restore']));
  });
  it('of the right button hold only what the menu bar has too', () => {
    // The background offers « Customize This Board… » to an operator alone, and their menu bar has it too.
    const bar = commandsOf(menusOf('office', member)), staffBar = commandsOf(menusOf('office', staff));
    const found = [...CONTEXT_KINDS.map((kind) => contextOf(`${kind}:1`, true)), contextOf(null, true), contextOf(null, false), WINDOW_MENU, PALETTE].flat().filter((n) => n !== '-' && !bar.has(n));
    expect([found, staffBar.has('edit-board'), ONLY_WHEN.has('edit-board')]).toEqual([['edit-board'], true, true]);
  });
  it('show the acts of the operator to nobody else', () => {
    const [mine, theirs] = [commandsOf(menusOf('stripes', member)), commandsOf(menusOf('stripes', staff))];
    expect([...theirs].filter((n) => !mine.has(n)).sort()).toEqual(['console', 'edit-board', 'log', 'members', 'notice', 'suspend', 'unsuspend']);
  });
  it('offer the sign-in to a visitor, and the sign-out to a member', () => {
    const [out, inside] = [commandsOf(menusOf('early', { member: false, staff: false })), commandsOf(menusOf('early', member))];
    expect([out.has('login'), out.has('sign-out'), inside.has('login'), inside.has('sign-out')]).toEqual([true, false, false, true]);
  });
});
describe('the letter keys', () => {
  it('are one letter each, never the same twice, and each one is a command of the menus', () => {
    const letters = Object.values(KEYS), bar = commandsOf(menusOf('early', member));
    expect(letters.every((k) => /^[A-Z]$/.test(k))).toBe(true);
    expect(new Set(letters).size).toBe(letters.length);
    expect(Object.keys(KEYS).filter((n) => !bar.has(n))).toEqual([]);
    expect([commandOfKey('m'), commandOfKey('M'), commandOfKey('1')]).toEqual(['mail', 'mail', null]);
  });
});

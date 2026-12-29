// follows: simple, need
// One message as a line of a list. The list by date and the discussions draw it with the same words, the same badges and the same pennant.
import type { PostRow } from '../../src/shapes/conf';
import { h, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import type { Row } from '../kit/lists';
import { titleOf } from '../kit/sayings';
import { isBlocked, isUnread } from '../kit/store';
import { nameOf, number, size, when } from '../kit/words';
import { itemOf, whoAt } from './known';
import { opens } from './order';
import { threadOf, type TalkFeed } from './talks';
import { LIST, TALK } from './words';

const badge = (state: string, words: string): HTMLElement => h('span', { class: 'badge', data: { state } }, words);
function subjectOf(row: PostRow): Kid {
  const title = h('span', { class: 'cut' }, titleOf(row) || LIST.untitled);
  if (row.state === 'pending') return [badge('pending', LIST.waiting), title];
  if (row.state === 'refused') return [badge('unsent', LIST.refused), title];
  if (row.state === 'removed' && row.size > 0) return [badge('unsent', LIST.removed), title];
  // For everybody else the board gives the words of the place itself.
  return row.state === 'folded' && isBlocked(row.from.id) ? h('span', { class: 'cut' }, LIST.folded) : title;
}
/** Something that this person can open, and has not opened. */
export const isFresh = (id: string, row: PostRow): boolean => opens(row, whoAt(id)) && row.state !== 'removed' && row.state !== 'refused' && isUnread(id, row.n);
const iconOf = (row: PostRow): string => (row.files > 0 && row.state === 'live' ? 'attached' : 'message');
export function lineOf(id: string, row: PostRow): Row {
  const unread = isFresh(id, row), state = [row.state === 'live' ? '' : row.state, unread ? 'unread' : ''].filter(Boolean).join(' ');
  return {
    id: itemOf(id, row.n), icon: iconOf(row), unread, cells: [nameOf(row.from), row.size ? size(row.size) : '', subjectOf(row), when(row.at)],
    ...(state ? { state } : {}), ...(row.state === 'removed' || row.state === 'folded' ? { class: 'gone' } : {}),
  };
}

// ── The discussions ──
const MORE = 'more:', OLDER = 20;
/** The discussion of a « more » line. Null: the line is a message. */
export const moreOf = (item = ''): number | null => (item.startsWith(MORE) ? Number(item.slice(MORE.length)) : null);
/** The quiet line that brings older messages, in the list and under a message. */
export const olderLine = (words: string): Kid[] => [h('i', { class: 'plus', 'aria-hidden': 'true' }), h('span', { class: 'words' }, words)];
const stem = (joint: boolean, through: boolean): HTMLElement => h('i', { class: 'stem', 'aria-hidden': 'true', data: { joint: joint ? '' : null, through: through ? '' : null } });

/** What the person opened or folded in this window. */
export type Folds = Map<number, boolean>;
/** A discussion is its first message, its newest answers one step in, and one line for the rest. `learn`: what this reader sees of a row. */
export function talkLines(id: string, feed: TalkFeed, folds: Folds, learn: (row: PostRow) => PostRow): readonly Row[] {
  const rows: Row[] = [], { down } = feed;
  const hang = (line: Row, row: PostRow, before: Kid): Kid => h('div', { class: 'branch' }, before, glyph(iconOf(row), { flag: Boolean(line.unread) }), h('span', { class: 'cut' }, line.cells[0]));
  for (const [i, talk] of feed.list().entries()) {
    const thread = threadOf(talk), topic = learn(talk.topic), all = feed.loaded(thread).map(learn), here = new Map(all.map((row) => [row.n, row]));
    const fresh = isFresh(id, topic) || talk.newest.some((n) => { const row = here.get(n); return row ? isFresh(id, row) : isUnread(id, n); });
    const spread = talk.answers > 0 && (folds.get(thread) ?? ((down && i === 0) || fresh)), folded = talk.answers > 0 && !spread;
    // What was open because something was unread stays open once it is read.
    if (spread) folds.set(thread, true);
    const { icon: _, ...line } = lineOf(id, topic), unread = folded ? fresh : Boolean(line.unread), [, weight, subject, at] = line.cells;
    const head = { ...line, unread, ...(unread && !line.unread ? { state: [line.state, 'unread'].filter(Boolean).join(' ') } : {}) };
    rows.push({
      ...head, ...(talk.answers ? { spread } : {}),
      cells: [hang(head, topic, h('i', { class: talk.answers ? 'twist arrow' : 'indent', 'aria-hidden': 'true' })), weight,
        folded ? h('div', { class: 'answers' }, subject, h('em', {}, TALK.answers(number(talk.answers), talk.answers))) : subject,
        // The list is in the order of the newest answers, so a folded discussion shows the hour of its own.
        folded ? when(all[0]?.at ?? topic.at) : at],
    });
    if (!spread) continue;
    const left = feed.left(thread), shown = down ? all : [...all].reverse();
    const lines = shown.map((row, place): Row => {
      const { icon: __, ...one } = lineOf(id, row);
      return { ...one, say: TALK.answer, cells: [hang(one, row, stem(true, place < shown.length - 1 || (down && left > 0))), ...one.cells.slice(1)] };
    });
    if (left > 0) {
      const words = feed.hasHistory(thread) ? TALK.older(Math.min(OLDER, left)) : TALK.history(number(talk.answers));
      const line: Row = { id: `${MORE}${thread}`, class: 'older', cells: [h('div', { class: 'twist older-line' }, stem(true, !down), olderLine(words))] };
      if (down) lines.push(line); else lines.unshift(line);
    }
    rows.push(...lines);
  }
  return rows;
}

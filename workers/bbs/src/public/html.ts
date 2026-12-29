// follows: rule, simple
// Words become markup here and nowhere else. Every word of a person or of a paper passes by `words`, so code that somebody wrote shows as plain text.
import { blocksOf, type Piece } from '../../app/kit/pieces';
import { forText } from '#hub-core/page/headers';
import { FORMER, type At, type Lang, type PersonRef } from '../shapes/base';
import type { Branch, Post, PostRow } from '../shapes/conf';
import { veil } from '../veil';
import { isFact, saysOf, type Block, type Paper, type ReadBlock, type ReadPaper } from '../words/say';

export const words = forText;

/** What a person wrote, as everybody may read it. */
export const shown = veil;
const wrote = (text: string): string => words(shown(text));

/** An address of ours, or one of the web. Anything else opens nothing. */
const link = (to: string, says: string, more = ''): string => (/^(?:\/(?!\/)|https?:\/\/)/.test(to) ? `<a href="${words(to)}"${more}>${says}</a>` : says);

const dayOf = (day: string, lang: Lang): string => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day));
/** The key of each sentence of a block that says something about data, written on its own element, so that a check finds the sentence and its line of code. */
function blockHtml(block: ReadBlock, source?: Block): string {
  const keys = source ? saysOf(source).map((one) => (isFact(one) ? ` data-fact="${words(one.id)}"` : '')) : [];
  if (block.kind === 'text') {
    if (!keys.some(Boolean)) return `<p>${words(block.says.join(' '))}</p>`;
    const each = block.says.map((one, i) => `<p${keys[i] ?? ''}>${words(one)}</p>`);
    return each.length > 1 ? `<div class="says">${each.join(' ')}</div>` : each.join('');
  }
  if (block.kind === 'list') return `<ul>${block.items.map((item, i) => `<li${keys[i] ?? ''}>${words(item)}</li>`).join('')}</ul>`;
  return `<p>${link(block.to, words(block.say))}</p>`;
}
/** A paper of `src/words`, whole: its title, its date, its parts. `source` is the same paper before it was read in one language: it has the keys of its facts. */
export function paperHtml(paper: ReadPaper, lang: Lang, source?: Paper): string {
  const changed = lang === 'fr' ? 'Dernière modification\u00a0:' : 'Last changed:', idOf = (id: string): string => words(lang === 'en' ? id : `${id}-${lang}`);
  const dated = paper.dated ? `<p class="dated">${changed} <time datetime="${words(paper.dated)}">${words(dayOf(paper.dated, lang))}</time></p>` : '';
  const parts = paper.parts.map((part, p) => {
    const blocks = part.blocks.map((block, i) => blockHtml(block, source?.parts[p]?.blocks[i]));
    return `<section id="${idOf(part.id)}"><h2>${words(part.title)}</h2>${blocks.join('')}</section>`;
  });
  return `<h1>${words(paper.title)}</h1>${dated}${parts.join('\n')}`;
}

/** The hour of a page that everybody gets is the same for everybody. The app writes it in the reader's own zone. */
const WHEN = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' });
const time = (at: At): string => `<time datetime="${new Date(at).toISOString()}">${words(WHEN.format(at))} UTC</time>`;
/** The board itself has a name and no number. Somebody who left has « Former member » in the row. */
const nameOf = (who: PersonRef): string => wrote(who.name || FORMER);

/** The open conferences, each one under the one that holds it. */
export function treeHtml(open: readonly Branch[]): string {
  const known = new Set(open.map((c) => c.id)), under = (parent: string | null): string => {
    const here = open.filter((c) => (c.parent !== null && known.has(c.parent) ? c.parent : null) === parent).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
    return here.length ? `<ul>${here.map((c) => `<li><p>${link(`/c/${c.id}`, `<b>${wrote(c.name)}</b>`)}</p><p>${wrote(c.about)}</p>${under(c.id)}</li>`).join('')}</ul>` : '';
  };
  return under(null);
}

/** The titles of one page of a conference, the newest first. Only what is live: a message that waits, or that was taken away, is told in the board alone. */
export function rowsHtml(id: string, rows: readonly PostRow[]): string {
  const live = rows.filter((row) => row.state === 'live').sort((a, b) => b.n - a.n);
  const items = live.map((row) => `<li value="${row.n}">${link(`/c/${id}/${row.n}`, wrote(row.subject) || 'No title')} <span>${nameOf(row.from)}</span> ${time(row.at)}</li>`);
  return items.length ? `<ol class="posts" reversed>${items.join('')}</ol>` : '';
}

const pieceHtml = (piece: Piece): string => (piece.kind === 'text' || shown(piece.to) !== piece.to ? wrote(piece.text) : link(piece.to, wrote(piece.text), ' rel="noopener noreferrer nofollow ugc"'));
/** The body of a message, cut as the app cuts it. */
export function bodyHtml(body: string): string {
  return blocksOf(body).map(({ depth, pieces }) => {
    const deep = Math.min(depth, 5), open = '<blockquote class="quote">'.repeat(deep);
    return `${open}<p dir="auto">${pieces.map(pieceHtml).join('')}</p>${'</blockquote>'.repeat(deep)}`;
  }).join('\n');
}
export function postHtml(id: string, post: Post): string {
  const files = post.files ? `<p>${post.files === 1 ? 'One file comes' : `${post.files} files come`} with this message. Files are for members.</p>` : '';
  const answers = post.parent === null ? '' : `<p>${link(`/c/${id}/${post.parent}`, `In answer to message ${post.parent}`)}</p>`;
  return `<h1 dir="auto">${wrote(post.subject) || 'No title'}</h1><p class="byline">${nameOf(post.from)} · ${time(post.at)}</p>${answers}<div class="text">${bodyHtml(post.body)}</div>${files}`;
}

/** The beginning of a text on one line, for a search engine. It is cut between two words. */
export function brief(text: string, most = 160): string {
  const line = shown(text).replace(/\s+/g, ' ').trim();
  return line.length <= most ? line : `${line.slice(0, most).replace(/\s+\S*$/, '')}…`;
}

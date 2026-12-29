// follows: rule
// The body of a message, cut in paragraphs, quotes and links. It reads text and gives text: the page makes the nodes.

export type Piece = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'link'; readonly text: string; readonly to: string };
export interface Block { readonly kind: 'text' | 'quote'; readonly depth: number; readonly pieces: readonly Piece[] }

// No space, no quote mark, and none of the signs that turn a line around and could show another address.
const LINK = /\bhttps?:\/\/[^\s<>"'`\u200b-\u200f\u202a-\u202e\u2060-\u2069]+/gi, TAIL = /[.,;:!?…]+$/, MOST = 2_000;

/** The address as it was written, without the full stop of the sentence. Null when it is not a plain web address. */
function linkIn(found: string): { text: string; to: string } | null {
  let text = found.replace(TAIL, '');
  // « (see https://example.com/a_(b)) » : a bracket that was not opened in the address belongs to the sentence.
  while (text.endsWith(')') && text.split(')').length > text.split('(').length) text = text.slice(0, -1).replace(TAIL, '');
  if (text.length > MOST) return null;
  try {
    const url = new URL(text);
    // « https://bank.example@other.example » shows one name and opens another.
    if (url.username || url.password || !/^https?:$/.test(url.protocol)) return null;
    const host = /^https?:\/\/([^/?#]*)/i.exec(text)?.[1]?.toLowerCase() ?? '';
    // A name with foreign letters can look like another one: the page then writes the name that the browser really asks.
    return { text: host === url.host ? text : url.href, to: url.href };
  } catch { return null; }
}
export function piecesOf(text: string): readonly Piece[] {
  const out: Piece[] = [];
  let at = 0;
  const words = (to: number): void => { if (to > at) out.push({ kind: 'text', text: text.slice(at, to) }); };
  for (const found of text.matchAll(LINK)) {
    const link = linkIn(found[0]);
    if (!link) continue;
    const start = found.index, shown = found[0].startsWith(link.text) ? link.text.length : found[0].replace(TAIL, '').length;
    words(start);
    out.push({ kind: 'link', ...link });
    at = start + shown;
  }
  words(text.length);
  return out;
}

const QUOTE = /^((?:>\s?)+)/;
const depthOf = (line: string): number => (QUOTE.exec(line)?.[1] ?? '').replace(/\s/g, '').length;
/** A blank line ends a paragraph, and more blank lines stay in the text. Lines that begin with « > » are a quote. */
export function blocksOf(body: string): readonly Block[] {
  const lines = body.replace(/\r\n?/g, '\n').replace(/\s+$/, '').split('\n'), out: { kind: 'text' | 'quote'; depth: number; lines: string[] }[] = [];
  let open = false, blank = 0;
  for (const line of lines) {
    const depth = depthOf(line), text = depth ? line.replace(QUOTE, '') : line, last = out.at(-1);
    if (!depth && !text.trim()) { blank++; open = false; continue; }
    if (last && open && last.depth === depth) last.lines.push(text);
    // The space between two paragraphs is worth one blank line. The others are written.
    else out.push({ kind: depth ? 'quote' : 'text', depth, lines: [...Array.from({ length: last ? Math.max(0, blank - 1) : blank }, () => ''), text] });
    open = true; blank = 0;
  }
  return out.map(({ kind, depth, lines: of }) => ({ kind, depth, pieces: piecesOf(of.join('\n')) }));
}
/** The address of a message that says nothing else, or null. */
export function onlyLink(body: string): string | null {
  const [block, more] = blocksOf(body.trim()), [piece, rest] = block?.pieces ?? [];
  return block?.kind === 'text' && !more && !rest && piece?.kind === 'link' ? piece.to : null;
}

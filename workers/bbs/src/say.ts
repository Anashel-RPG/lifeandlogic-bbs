// follows: edge, owner
// Our own words on a line. The library's `Lines` opens it and knows who is there. The words are those of `shapes/lines.ts`.
import type { Lines, Seat } from '#hub-core/object/lines';

/** Sends one message to the open lines of this object, or to those with a tag, once `lines.of` has said that the session and the right still hold. Gives how many. */
export function say<T extends { readonly say: string }>(ctx: DurableObjectState, lines: Lines, words: T, to: { tag?: string; who?: (seat: Seat) => boolean } = {}): number {
  const text = JSON.stringify(words);
  let told = 0;
  for (const line of ctx.getWebSockets(to.tag)) {
    const seat = lines.of(line);
    if (!seat || (to.who && !to.who(seat))) continue;
    try { line.send(text); told++; } catch { /* it closed at this moment: its page will ask again when it is back */ }
  }
  return told;
}

// follows: proof
// The neighbours of the search, played: what a conference says when the Index asks it for its words again.
import type { Refusal } from '#hub-core/door/refusal';
import { vi, type Mock } from 'vitest';
import type { Words } from '../../workers/bbs/src/inside';
import { Conference } from '../../workers/bbs/src/leave/conference';

type Page = { rows: readonly Words[]; more: boolean } | Refusal;
type Tell = (id: string, after: number) => Page | Promise<Page>;
export function tells(say: Tell): Mock<Tell> {
  const made = Conference.prototype as unknown as { wordsFor: Tell };
  if (!('wordsFor' in made)) Object.defineProperty(made, 'wordsFor', { value: say, writable: true, configurable: true });
  return vi.spyOn(made, 'wordsFor').mockImplementation(say) as unknown as Mock<Tell>;
}

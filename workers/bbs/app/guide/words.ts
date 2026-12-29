// follows: simple
// The words around the User Guide. The pages of the guide itself are in English.
import { speak } from '../tongues/speak';

export const GUIDE = {
  pdf: 'Download PDF', opening: 'Opening the User Guide… ', failed: 'The guide could not open. Try again or save a copy. ',
  back: 'Previous page', next: 'Next page', contents: 'Table of contents', contentsShort: 'Contents', index: 'Index', cover: 'Title page', goTo: 'Go to page', title: 'User Guide',
  return: 'Return to page', close: 'Close', at: (n: number, all: number, title: string): string => `${n} of ${all} · ${title}`,
} as const;
speak('guide', { GUIDE });

// follows: simple
// The three marks of a vote: a round one with a check, a round one with a cross, a square one with an arrow. The shape says it before the colour.
import type { Marked } from '../../src/shapes/agent';
import { h } from '../kit/dom';
import no from './art/no.svg';
import up from './art/up.svg';
import yes from './art/yes.svg';

export const SEALS: Readonly<Record<Marked, string>> = { yes, no, up };
export const seal = (way: Marked): HTMLElement => h('i', { class: 'seal', 'aria-hidden': 'true', data: { way } }, h('img', { src: SEALS[way], alt: '', draggable: 'false' }));

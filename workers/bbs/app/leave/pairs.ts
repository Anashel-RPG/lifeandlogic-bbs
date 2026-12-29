// follows: simple
import { h, type Kid } from '../kit/dom';

/** Some facts, each one with its name. */
export const pairs = (...rows: readonly (readonly [name: string, value: Kid] | null)[]): HTMLElement =>
  h('dl', { class: 'pairs' }, rows.flatMap((row) => (row ? [h('dt', {}, row[0]), h('dd', {}, row[1])] : [])));

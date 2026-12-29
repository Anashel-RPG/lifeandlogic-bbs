// follows: simple
// What a language must have: each word, each sentence and each function of the English tables, under the same name.
import type * as chat from '../chat/words';
import type * as conf from '../conf/words';
import type * as dates from '../dates/words';
import type * as desk from '../desk/words';
import type * as files from '../files/words';
import type * as guide from '../guide/words';
import type * as home from '../home/words';
import type * as kit from '../kit/sayings';
import type * as leave from '../leave/words';
import type * as mail from '../mail/words';
import type * as opening from '../desk/opening';
import type * as ops from '../ops/words';
import type * as people from '../people/words';
import type * as portal from '../portal/words';
import type * as search from '../search/words';
import type * as shell from '../shell/words';
import type * as sign from '../sign/words';

/** The same shape, with any words in it. */
type Same<T> = T extends string ? string : T extends (...given: infer G) => infer R ? (...given: G) => Same<R> : T extends object ? { readonly [K in keyof T]: Same<T[K]> } : T;
/** The tables of an area. Its functions, its figures and its single words stay where they are. */
type Tables<T> = { readonly [K in keyof T as T[K] extends string | number | ((...given: never[]) => unknown) ? never : K]: Same<T[K]> };
export interface Pack {
  readonly chat: Tables<typeof chat>; readonly conf: Tables<typeof conf>; readonly dates: Tables<typeof dates>; readonly desk: Tables<typeof desk>; readonly files: Tables<typeof files>;
  readonly guide: Tables<typeof guide>; readonly home: Tables<typeof home>; readonly kit: Tables<typeof kit>; readonly leave: Tables<typeof leave>; readonly mail: Tables<typeof mail>;
  readonly ops: Tables<typeof ops>; readonly people: Tables<typeof people>; readonly portal: Tables<typeof portal>; readonly search: Tables<typeof search>; readonly shell: Tables<typeof shell>; readonly opening: Tables<typeof opening>; readonly sign: Pick<Tables<typeof sign>, 'SESSION'>;
}

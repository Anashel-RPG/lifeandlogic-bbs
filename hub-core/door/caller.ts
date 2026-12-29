// follows: binding, apart, door
import { answer, type Answer } from '#hub-core/door/private';
import { Refused } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';

/**
 * The owner's list: each Worker that may call, by its name, and what it may ask. `More` is what the project adds to a line, such as the part of the store.
 * Written `as const satisfies Callers<FolderDoor, { part: Part }>`, so a method that does not exist does not compile.
 */
export type Callers<Door, More = object> = Readonly<Record<string, { readonly may: readonly (keyof Door & string)[] } & More>>;
type Line = { readonly may: readonly string[] };
/** The caller's line, and its name. */
export type Caller<L extends Line = Line> = L & { readonly name: string };

/** The name that the binding gives, when the list has it. Only the configuration of the calling Worker writes it: `"props": { "caller": "show" }`. */
function nameIn(props: unknown, callers: object): string | undefined {
  const name = typeof props === 'object' && props !== null && 'caller' in props ? props.caller : undefined;
  return typeof name === 'string' && Object.hasOwn(callers, name) ? name : undefined;
}

/** Who calls and what it may do, or CLOSED. A name that is missing, empty or unknown is a mistake in a configuration, and our log says so. */
export function rights<L extends Line>(props: unknown, callers: Readonly<Record<string, L>>, method: L['may'][number]): Caller<L> {
  const name = nameIn(props, callers), line = name === undefined ? undefined : callers[name];
  if (name === undefined || !line) {
    failed('SETTING_MISSING', null, { kind: 'caller' });
    throw new Refused('CLOSED');
  }
  if (!line.may.includes(method)) throw new Refused('CLOSED');
  return { ...line, name };
}

/**
 * Makes the first line of each method of a class: `return asked(this.ctx.props, 'put', number, (who) => …)`.
 * The work starts only when the binding has the right, and it receives the caller from here and from nowhere else.
 */
export const gate = <L extends Line>(door: string, callers: Readonly<Record<string, L>>) =>
  <T>(props: unknown, method: L['may'][number], number: unknown, work: (who: Caller<L>) => T | Promise<T>): Answer<T> =>
    answer(`${door}.${method}`, number, () => work(rights(props, callers, method)), nameIn(props, callers) ?? 'unknown');

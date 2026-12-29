// follows: vault, record, edge
// A file that was sealed for the law opens nowhere again. The seal hangs on the print of the bytes, so every other copy of the same file closes in the same moment, wherever it went.
// Only the one copy for the police reads such a file: ops/sealed.ts.
import type { Stored } from '../inside';

/** One empty mark for each print, in the bucket of the files. It names nobody. */
const SHUT = 'shut/';
/** The same call twice is one. */
export async function shut(files: R2Bucket, sealed: readonly Pick<Stored, 'print'>[]): Promise<void> {
  for (const print of new Set(sealed.map((one) => one.print).filter(Boolean))) await files.put(`${SHUT}${print}`, '');
}
/** The report was a mistake: these bytes open again. */
export async function openAgain(files: R2Bucket, prints: readonly string[]): Promise<void> {
  if (prints.length) await files.delete([...new Set(prints)].map((print) => `${SHUT}${print}`));
}
/** Asked at each download, and before a new file is taken. */
export const isShut = async (files: R2Bucket, print: string): Promise<boolean> => print !== '' && await files.head(`${SHUT}${print}`) !== null;
/** All of them, for a copy that holds many files at once. */
export async function allShut(files: R2Bucket): Promise<ReadonlySet<string>> {
  const all = new Set<string>();
  for (let after: string | undefined; ;) {
    const { objects, truncated } = await files.list({ prefix: SHUT, ...(after && { startAfter: after }) });
    for (const { key } of objects) all.add(key.slice(SHUT.length));
    if (!truncated) return all;
    after = objects.at(-1)!.key;
  }
}

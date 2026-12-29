// follows: intake, need
// Who holds a file. One file is kept once, and each thing that has it puts a small mark beside it. The last one that lets go takes the file away.
// A new holder is always marked by somebody who holds the file, before the letter or the post leaves: so a file that travels is never without a mark.
// The marks hang on the key, which the server makes, and never on the id, which a page makes: two members can send the same id.
import type { Stored } from '../inside';

/** The place of a new file. It says nothing about who sent it. */
export const newKey = (): string => `files/${crypto.randomUUID()}`;
const marksOf = (key: string): string => `holds/${key}/`;
type Held = Pick<Stored, 'id' | 'key'>;

/** `holder` names one thing: `<member>.<letter>`, `<conference>.<post>`, `<member>.uploads`. Two letters of one member are two holders, or the end of the first would take the file of the second. */
export async function hold(files: R2Bucket, held: readonly Held[], holder: string): Promise<void> {
  for (const { key } of held) await files.put(`${marksOf(key)}${holder}`, '');
}
/** The same call twice changes nothing. Two last holders who leave together may both take the file away, which is the same end. */
export async function letGo(files: R2Bucket, held: readonly Held[], holder: string): Promise<void> {
  for (const { key } of held) {
    await files.delete(`${marksOf(key)}${holder}`);
    if (!(await files.list({ prefix: marksOf(key), limit: 1 })).objects.length) await files.delete(key);
  }
}
/** Whether a holder of this kind has the file now. */
export async function heldBy(files: R2Bucket, key: string, is: (holder: string) => boolean): Promise<boolean> {
  const prefix = marksOf(key);
  for (let after: string | undefined; ;) {
    const { objects, truncated } = await files.list({ prefix, ...(after && { startAfter: after }) });
    if (objects.some((o) => is(o.key.slice(prefix.length)))) return true;
    if (!truncated) return false;
    after = objects.at(-1)!.key;
  }
}

// ── An upload that was stopped ──

const DAY = 86_400_000, FOLDER = 'files/', placeOf = (num: string): string => `late/${num}/`;
/** The last call of a stopped upload can still land. This list is in the bucket, since the object of a member who ends their account is empty before the second visit. Its time is in the name. */
export const late = async (files: R2Bucket, num: string, key: string): Promise<void> => void await files.put(`${placeOf(num)}${String(Date.now()).padStart(14, '0')}.${key.slice(FOLDER.length)}`, '');
const lines = async (files: R2Bucket, num: string, limit: number): Promise<{ name: string; key: string; at: number }[]> =>
  (await files.list({ prefix: placeOf(num), limit })).objects.map(({ key: name }) => {
    const [at = '', id = ''] = name.slice(placeOf(num).length).split('.');
    return { name, key: `${FOLDER}${id}`, at: Number(at) };
  });
export const nextLate = async (files: R2Bucket, num: string): Promise<number | null> => { const [first] = await lines(files, num, 1); return first ? first.at + DAY : null; };
/** Takes away what landed, and says how many files that was. Half a day is enough: the second visit of an end can come a little before the day is over. */
export async function landed(files: R2Bucket, num: string, holder: string, signal: AbortSignal): Promise<number> {
  for (let found = 0; ;) {
    const due = (await lines(files, num, 100)).filter((one) => one.at <= Date.now() - DAY / 2);
    if (!due.length) return found;
    for (const { name, key } of due) {
      signal.throwIfAborted();
      if (await files.head(key)) found++;
      await letGo(files, [{ id: '', key }], holder);
      await files.delete(name);
    }
  }
}

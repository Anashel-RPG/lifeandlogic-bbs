// follows: simple
// Lays the words of a language over the English ones. No page, no network and no storage here, so a test reads any `words.ts` as it is.

type Tables = Readonly<Record<string, object>>;
let pack: Tables | null = null;
/** The areas read so far. A pack may itself need a file of the kit, and the words of the kit are then read before the pack is here. */
const read: (readonly [area: string, tables: Tables])[] = [];
function lay(area: string, tables: Tables): void {
  const own = pack?.[area] as Tables | undefined;
  if (own) for (const [name, english] of Object.entries(tables)) if (own[name]) Object.defineProperties(english, Object.getOwnPropertyDescriptors(own[name]));
}
/** The words of this page. They are given once, before any window exists, and they also reach the areas that were read before them. */
export function use(words: object): void {
  pack = words as Tables;
  for (const [area, tables] of read) lay(area, tables);
}
/** The last line of each `words.ts`: every table of its words, by its name. A sentence with a hole and a getter come whole. What the language lacks stays in English. */
export function speak(area: string, tables: Tables): void {
  read.push([area, tables]);
  lay(area, tables);
}

// follows: simple, proof
// Each kind of window that the page can open, read in the code of the page: node tools/accept/kinds.mjs gives { kind: who } as JSON.
// It runs alone, because the modules of the page ask for a document while they open. Here it is a stand-in that holds nothing.
import { join } from 'node:path';
import { build } from 'esbuild';

const { outputFiles: [made] } = await build({ stdin: { contents: "export { parts } from './workers/bbs/app/parts.ts';", resolveDir: join(import.meta.dirname, '../..'), loader: 'ts' },
  bundle: true, format: 'esm', write: false, logLevel: 'error', loader: Object.fromEntries(['.png', '.webp', '.jpg', '.svg', '.woff2', '.css'].map((end) => [end, 'empty'])) });
const any = new Proxy(function none() {}, { apply: () => any, construct: () => any, set: () => true,
  get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === Symbol.iterator ? function* nothing() {} : any) });
for (const name of ['document', 'window', 'location', 'addEventListener', 'matchMedia', 'HTMLElement']) globalThis[name] ??= any;
const { parts } = await import(`data:text/javascript;base64,${Buffer.from(made.contents).toString('base64')}`);
console.log(JSON.stringify(Object.fromEntries(parts.flatMap((part) => part.screens.map(({ kind, who = 'member' }) => [kind, who])))));

// follows: proof
// 62 · The README tells a stranger the whole of it, and its pictures are there.
// Red when: README.md loses a part or gives a command that package.json does not have, or one of its pictures is missing, is empty or has no words beside it.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './kit.mjs';
export const line = 62, place = 'code', needs = [], letters = {}, after = [], minutes = 0.1;
const PARTS = [['what it is', /what (it|this) is|about/i, 300], ['how to run it', /run|start|your (own )?computer/i, 80], ['how to deploy it', /deploy|your own account/i, 200],
  ['a map of the code', /map|code|folders/i, 200], ['the model of the data', /data/i, 200], ['the security page', /security/i, 60], ['how to contribute', /contribut/i, 60]];
export async function run(t) {
  const file = join(ROOT, 'README.md'); t.must(existsSync(file), 'the README exists'); const text = readFileSync(file, 'utf8');
  const parts = text.split(/^#{1,3} /m).slice(1).map((p) => { const at = p.indexOf('\n'); return { title: p.slice(0, at).trim(), body: p.slice(at).trim() }; });
  for (const [name, form, least] of PARTS) { const part = parts.find((p) => form.test(p.title));
    t.must(part && part.body.length >= least, `it says ${name}${part ? `, under « ${part.title} »` : ''}`); }
  const links = [...text.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)].map(([, image, name, to]) => ({ image: !!image, name, to })),
    pictures = links.filter((l) => l.image && !/badge|shields/.test(l.to));
  t.must(pictures.length > 1, 'it shows the board'); for (const { name, to } of pictures)
    t.must(name.length > 10 && existsSync(join(ROOT, to)) && statSync(join(ROOT, to)).size > 20_000, `${to} is there, and the page says what is on it: « ${name} »`);
  const near = links.filter((l) => !/^(https?:|mailto:|#)/.test(l.to));
  t.same(near.filter((l) => !existsSync(join(ROOT, l.to.split('#')[0]))).map((l) => l.to), [], `each of its ${near.length} links to a file leads somewhere`);
  for (const name of ['LICENSE', 'NOTICE', 'SECURITY.md', 'CONTRIBUTING.md']) t.must(existsSync(join(ROOT, name)) && statSync(join(ROOT, name)).size > 200, `${name} is there`);
  const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts; const told = [...text.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
  t.same([...new Set(told)].filter((s) => !scripts[s]), [], 'each command that it gives exists');
  return `${parts.length} parts, ${pictures.length} pictures, ${links.length} links, none broken`;
}

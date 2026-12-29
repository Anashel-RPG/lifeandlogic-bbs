// follows: simple
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = import.meta.dirname, OUT = join(HERE, 'public');
rmSync(OUT, { recursive: true, force: true });
cpSync(join(HERE, 'pages'), OUT, { recursive: true });
writeFileSync(join(OUT, 'release.json'), JSON.stringify({ how: process.argv.slice(2) }));

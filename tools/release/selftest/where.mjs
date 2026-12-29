// follows: place
// The folder of the played vendor stands beside the copy of the repository that the self test makes. Anywhere else there is none, and nothing here works.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const STATE = resolve(import.meta.dirname, '../../../../vendor');
export const { TOKEN, ACCOUNT, HOSTS } = JSON.parse(readFileSync(join(STATE, 'where.json'), 'utf8'));

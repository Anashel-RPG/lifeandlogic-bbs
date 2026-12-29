// follows: proof, place
// Plays the deploy tool in the self test. A dry run goes to the real tool, which asks no network. A deploy is written in the folder of the played vendor.
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { STATE, TOKEN } from './where.mjs';

const args = process.argv.slice(2), value = (name) => args[args.indexOf(name) + 1], file = join(STATE, 'vendor.json');
if (args[0] === 'auth') console.log(JSON.stringify({ type: 'oauth', token: TOKEN }));
else if (args.includes('--dry-run')) {
  if (process.env.CLOUDFLARE_API_TOKEN) throw new Error('a dry run received a sign-in');
  process.exitCode = spawnSync(process.execPath, [readFileSync(join(STATE, 'real-tool'), 'utf8'), ...args], { stdio: 'inherit' }).status ?? 1;
} else {
  if (process.env.CLOUDFLARE_API_TOKEN !== TOKEN) throw new Error('the tool received no sign-in');
  const at = value('--config'), vendor = JSON.parse(readFileSync(file, 'utf8')), config = createRequire(import.meta.url)('wrangler').experimental_readRawConfig({ config: at }).rawConfig,
    id = crypto.randomUUID();
  // A Worker that nobody made yet comes to life with its first version.
  const worker = vendor.workers[config.name] ??= { secrets: [], versions: [] };
  worker.versions.push({ id, tag: value('--tag'), config, classes: Object.keys(config.exports ?? {}) });
  worker.serving = id;
  if (config.assets) cpSync(join(dirname(at), config.assets.directory), join(STATE, 'public', id), { recursive: true });
  writeFileSync(file, JSON.stringify(vendor));
  appendFileSync(process.env.WRANGLER_OUTPUT_FILE_PATH, `${JSON.stringify({ type: 'deploy', version_id: id })}\n`);
  console.log(`deployed with ${process.env.CLOUDFLARE_API_TOKEN}`);
}

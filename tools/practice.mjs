// follows: place, simple
// The local board starts with sample members and messages. Mail stays here. Once polling starts, the terminal shows each new letter's recipients, subject and any local sign-in link it finds.
//   node tools/practice.mjs            until Ctrl+C
//   node tools/practice.mjs --empty    with nobody in it
//   node tools/practice.mjs --port 8443 · --fixture (the small board of the self test) · --once (starts, fills, stops)
import { startPlace } from './practice/index.mjs';
import { INVITED, linkIn, PEOPLE } from './practice/samples.mjs';

const has = (word) => process.argv.includes(`--${word}`), port = has('port') ? Number(process.argv[process.argv.indexOf('--port') + 1]) : undefined;
const from = has('fixture') ? `${import.meta.dirname}/practice/fixture` : undefined;
console.log('The practice place is starting. It takes a few seconds.');
const place = await startPlace({ from, port, secrets: { INVITED } });
let over = null;
const stop = () => (over ??= place.stop().then(() => { console.log('The practice place has stopped, and its files are deleted.'); }));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) { process.removeAllListeners(signal); process.on(signal, () => { stop().finally(() => process.exit(0)); }); }

try {
  if (!has('empty')) {
    const { people, conferences, room, missing, refused } = await place.sample();
    console.log(`Inside: ${Object.keys(people).length} members, ${Object.keys(conferences).length} conferences, ${room ? 'one chat room' : 'no chat room'}.`);
    if (missing.length) console.log(`This version does not have these doors yet, so their samples are missing: ${missing.join(', ')}.`);
    for (const r of refused) console.log(`Refused: ${r}`);
  }
  console.log(`\nOpen ${place.url}\nYour browser will say that it does not know the certificate. The runtime made it on this computer a moment ago.`);
  console.log(`You can sign in as ${PEOPLE.map((p) => p.email).join(', ')}. The first one is an operator. Each letter shows below.`);
  if (has('once')) await stop();
  else {
    console.log('Press Ctrl+C to stop.\n');
    const seen = new Set((await place.letters()).map((l) => l.id));
    while (!over) {
      await new Promise((go) => { setTimeout(go, 1000); });
      const all = over ? [] : await place.letters().catch(() => []);
      for (const l of all) if (!seen.has(l.id)) { seen.add(l.id); console.log(`A letter to ${l.to.join(', ')}: ${l.subject}${linkIn(l) ? `\n  ${place.url}${/\/sign-in(?:\?app=\w+)?#/.exec(l.text)?.[0] ?? '/sign-in#'}${linkIn(l)}` : ''}`); }
    }
  }
} catch (e) { console.error(e); process.exitCode = 1; await stop(); }

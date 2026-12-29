// follows: rule, simple
// The small rules of the check: one row for each mistake that a search of the text finds. `rules.ts` makes a rule of each row. One more
// mistake to refuse is one more row here, and nothing else.

/** The code that ships, the scripts that somebody runs on a computer, the pages with their code, or the configuration of each Worker. */
export type Where = 'code' | 'scripts' | 'pages' | 'config';
export interface Row {
  name: string;
  /** What to do. It ends the line that the coder reads. */
  says: string;
  where: Where;
  /** Some code, or a whole configuration, that breaks this rule and no other. */
  sample: string;
  /** What must not be there. The inside of a text does not count, unless `texts` says so. */
  never?: RegExp;
  texts?: true;
  /** What each file must hold. */
  must?: readonly RegExp[];
  /** Only the files where this is found, and not those where that is found. */
  only?: RegExp;
  unless?: RegExp;
  /** The files whose job it is. */
  home?: RegExp;
}

const VENDORS = 'resend|mailgun|sendgrid|postmarkapp|openai|anthropic';

export const ROWS: readonly Row[] = [
  {
    name: 'own log line', where: 'code', says: 'writes a line by itself. `log` and `failed` of #hub-core/log refuse an address, a key and an error’s text (log-lines).',
    sample: "export const a = (x: string) => console.log(x);\n", never: /\bconsole\.\w+\s*\(/g,
  },
  {
    name: 'module variable', where: 'code', says: 'keeps a value from one request to the next, and the next may be another client. Hand it on, or keep it in the object (client-apart).',
    sample: 'let last = 0;\nexport const a = () => (last += 1);\n', never: /^(?:export\s+)?(?:let|var)\s/gm,
  },
  {
    name: 'error to the platform', where: 'code', says: 'gives the error to the platform, which goes on as if this Worker were not there. The one handler answers (quiet-errors).',
    sample: 'export const a = (ctx: ExecutionContext) => ctx.passThroughOnException();\n', never: /\bpassThroughOnException\b/g,
  },
  {
    name: 'door outside the table', where: 'code', says: 'opens a door outside the table. Add a line to the table, with its class (door-list).',
    sample: "export const a = (url: URL) => url.pathname === '/admin';\n",
    never: /\bpathname\s*={2,3}|={2,3}\s*(?:\w+\.)*pathname\b|\bpathname\.startsWith\(|\bapp\.(?:get|post|put|patch|delete|all)\(/g,
  },
  {
    name: 'unread input', where: 'code', says: 'takes what came as it is. `readSmall` and `readRaw` have a limit, and a shape (checked-input).',
    sample: 'export const a = (request: Request) => request.json();\n', never: /\b(?:request|req|c\.req)\.(?:json|text|formData|arrayBuffer|blob)\(/g,
  },
  {
    name: 'own page header', where: 'code', says: 'writes a safety header by hand. `headersFor` writes them all (page-headers).', texts: true,
    sample: "export const a = { 'content-security-policy': \"default-src 'self'\" };\n", never: /content-security-policy|x-frame-options|strict-transport-security/gi,
  },
  {
    name: 'other sites', where: 'code', says: 'lets the page of another site act here. `crossOrigin` names each one that may (same-site).', texts: true,
    sample: "export const a = 'id=1; Secure; SameSite=None';\n", never: /samesite=none|access-control-allow-origin/gi,
  },
  {
    name: 'own cipher', where: 'code', says: 'seals, signs or compares by itself. `secretRing` and `same` do it, and know the spare of a secret (own-secret).',
    sample: "export const a = (k: CryptoKey, b: Uint8Array) => crypto.subtle.sign('HMAC', k, b);\n",
    never: /\bsubtle\.(?:importKey|deriveKey|deriveBits|generateKey|encrypt|decrypt|sign|verify)\(|\b(?:createHmac|createCipheriv|createDecipheriv|timingSafeEqual)\(/g,
  },
  {
    name: 'model in the code', where: 'code', says: 'names a model in the code. Its name is a setting, so it changes with no release (prompt-files).', texts: true,
    sample: "export const a = 'gpt-0-invented';\n", never: /['"`](?:claude-|gpt-|gemini-|eleven_|@cf\/)[\w./-]+['"`]/g,
  },
  {
    name: 'words nobody found', where: 'code', says: 'declares as a quote some words that nobody found in the text. `locate` gives them (quotes-and-figures).',
    sample: 'type Words = string & { found: true };\nexport const a = (x: string) => x as Words;\n', never: /\bas\s+Words\b/g,
  },
  {
    name: 'vendor outside its file', where: 'code', says: 'speaks to a vendor outside its own file, src/vendor/<name>.ts (vendor-key).', texts: true, home: /(?:^|\/)vendor\//,
    sample: "export const a = 'https://api.openai.com/v1';\n",
    never: new RegExp(`https://(?:[\\w-]+\\.)*(?:${VENDORS})\\.[a-z]+|https://generativelanguage\\.googleapis\\.com|https://gateway\\.ai\\.cloudflare\\.com`, 'g'),
  },
  {
    name: 'clock in an object', where: 'code', says: 'keeps a clock of its own: the object stays awake, or another job loses its hour. Use `wakeFor`, and `within` for a limit (object-base).',
    sample: "import { DurableObject } from 'cloudflare:workers';\nexport class A extends DurableObject { a() { setTimeout(() => 0, 9); } }\n",
    only: /\bextends\s+\w*Object\b/, never: /\b(?:setTimeout|setInterval|setAlarm|deleteAlarm)\s*\(|\bAbortSignal\.timeout\(|^\s+(?:(?:override|async)\s+)*alarm\s*\([^)]*\)\s*(?::[^{;]+)?\{/gm,
  },
  {
    name: 'object held shut', where: 'code', says: 'holds every caller of the object. The base does it once, when the object wakes (change-between-waits).',
    sample: 'export const a = (state: DurableObjectState) => state.blockConcurrencyWhile(async () => 0);\n', never: /\bblockConcurrencyWhile\(/g,
  },
  {
    name: 'lines in memory', where: 'code', says: 'keeps open lines in memory, so the object never sleeps and a restart loses them. Use `Lines` (lines-that-sleep).',
    sample: 'export const a = new Map<string, WebSocket>();\n', never: /\b(?:Map|Set)<[^>()]*\bWebSocket\b|\b(?:server|socket|ws)\.accept\(\s*\)/g,
  },
  {
    name: 'vendor key on a computer', where: 'scripts', says: 'reads the key of a vendor on a computer. A script never holds one (issued-key).', texts: true,
    sample: 'export const a = process.env.OPENAI_API_KEY;\n',
    never: new RegExp(`\\b(?:process\\.env|environ|getenv)\\b[^\\n]{0,12}?\\b(?:${VENDORS}|google|gemini)_?\\w*(?:key|token)|https://(?:[\\w-]+\\.)*(?:${VENDORS})\\.[a-z]+/`, 'gi'),
  },
  {
    name: 'delete by a variable', where: 'scripts', says: 'deletes the folder that a variable names. When it is empty, it names another folder (computer-script).', texts: true,
    sample: 'export const a = (x: string) => `rm -rf ${x}`;\n', never: /\brm\s+-\w*r\w*\s+(?:--\s+)?["']?\$|\brmtree\(/g,
  },
  {
    name: 'session in the page', where: 'pages', says: 'keeps a session where any script of the page can read it. The cookie holds it (person-session).', texts: true,
    sample: "export const a = (x: string) => localStorage.setItem('session', x);\n", never: /\b(?:local|session)Storage\.setItem\(\s*['"`][^'"`]*(?:token|session|jwt|auth)/gi,
  },
  {
    name: 'script from outside', where: 'pages', says: 'loads a script from another site, which can then change our page. Keep the file with ours (page-headers).', texts: true,
    sample: "export const a = '<script src=\"https://cdn.example.org/a.js\"></script>';\n", never: /<script\b[^>]*\bsrc=["'](?:https?:)?\/\//gi,
  },
  {
    name: 'second address', where: 'config', says: 'leaves another address open beside ours. Write workers_dev and preview_urls, both false (door-list).', texts: true,
    sample: '{ "main": "src/index.ts", "version_metadata": { "binding": "VERSION" }, "preview_urls": false }',
    must: [/["']?workers_dev["']?\s*[:=]\s*false/, /["']?preview_urls["']?\s*[:=]\s*false/], never: /["']?(?:workers_dev|preview_urls)["']?\s*[:=]\s*true/g,
  },
  {
    name: 'version unknown', where: 'config', says: 'does not let the Worker say which version runs. Bind version_metadata (version-and-check).', texts: true,
    sample: '{ "main": "src/index.ts", "workers_dev": false, "preview_urls": false }', must: [/["']?version_metadata["']?\s*[:=\]]/],
  },
  {
    name: 'secret in a setting', where: 'config', says: 'puts a secret in a file that everybody reads. It lives in the vault, or with the Worker’s own secrets (vendor-key, own-secret).', texts: true,
    sample: '{ "main": "src/index.ts", "workers_dev": false, "preview_urls": false, "version_metadata": { "binding": "VERSION" }, "vars": { "DESK_TOKEN": "x" } }',
    never: /(?<![\w-])["']?(?!\w*(?:SITE|PUBLIC|PUBLISHABLE)_KEY)[A-Z][A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)(?:_\d+)?["']?\s*[:=]\s*["'](?![^"'\n]*\.[a-z][a-z0-9]{1,3}["'])[^"'\n]+["']/g,
  },
  {
    name: 'neighbour with no class', where: 'config', says: 'binds a neighbour and names no class, so every method of it is open here. Write its `entrypoint` (private-door).', texts: true,
    sample: '{ "main": "src/index.ts", "workers_dev": false, "preview_urls": false, "version_metadata": { "binding": "VERSION" }, "services": [{ "binding": "STOCK", "service": "stock" }] }',
    never: /(?<=["']services["']\s*:\s*\[(?:[^\]]*,)?\s*)\{(?!(?:[^{}]|\{[^{}]*\})*["']entrypoint["'])|\[\[(?:env\.[\w-]+\.)?services\]\](?![^[]*\bentrypoint\b)/g,
  },
  {
    name: 'person in a setting', where: 'config', says: 'names a person in a setting, so a release is needed to let them in or out. Use the access list (access-list).', texts: true,
    sample: '{ "main": "src/index.ts", "workers_dev": false, "preview_urls": false, "version_metadata": { "binding": "VERSION" }, "vars": { "ADMINS": "ada@example.com" } }',
    never: /(?<![\w-])["']?(?!addresses\b|\w*(?:FROM|SENDER|REPLY|SUPPORT|CONTACT|(?:destination|sender)_address))[A-Za-z_]\w*["']?\s*[:=]\s*(?:\[\s*)?["'][^"'\n]*\w@[\w-]+\.\w/g,
  },
];

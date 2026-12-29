// follows: door, need, edge
// The countries where the board is closed, and Tor, the network that hides its country. This file keeps and counts nothing, and the label of a request omits the country.
import { env } from 'cloudflare:workers';
import { dress } from '#hub-core/page/headers';
import { held } from '../policy';
import { closedCountry } from '../words/pages';
import { paperHtml, words } from './html';

/** Russia, Belarus, Iran, North Korea, Cuba, Syria, and `T1`, the name that the network gives to Tor. */
export const CLOSED: ReadonlySet<string> = new Set(['RU', 'BY', 'IR', 'KP', 'CU', 'SY', 'T1']);
/** What answers everywhere: the version that runs. */
const EVERYWHERE: ReadonlySet<string> = new Set(['/health']);
const PROGRAM = /^\/(api|files)\//;

/** src/index.ts checks the country before routing. This returns a refusal for a blocked country or null immediately if the request may proceed.
 * The country comes from the network. The caller cannot supply it in a header. */
export function refused(request: Request): Promise<Response> | null {
  const { pathname } = new URL(request.url), country = (request as Request<unknown, IncomingRequestCfProperties>).cf?.country;
  if (!country || !CLOSED.has(country) || EVERYWHERE.has(pathname)) return null;
  return refusal(request);
}
async function refusal(request: Request): Promise<Response> {
  const { pathname, host } = new URL(request.url);
  // A program gets the word that it knows, and a person gets the page.
  const program = PROGRAM.test(pathname) || !['GET', 'HEAD'].includes(request.method) || request.headers.has('upgrade');
  const body = program ? JSON.stringify({ error: 'CLOSED' }) : page(await sheet(host));
  const answer = new Response(body, { status: 403, headers: { 'content-type': program ? 'application/json' : 'text/html; charset=utf-8' } });
  return held(dress(answer, [], pathname), host);
}

/** The link of the style sheet, read in our own « not found » page. The edge gives the sheet itself to every country, without this code. When nothing answers, the words come alone. */
async function sheet(host: string): Promise<string> {
  const own = await env.ASSETS.fetch(new URL('/404', `https://${host}`)).then((r) => r.text(), () => '');
  return /<link rel="stylesheet"[^>]*>/.exec(own)?.[0] ?? '';
}
function page(look: string): string {
  const papers = closedCountry({ board: env.BOARD }), title = `${papers.map((p) => p.title).join(' · ')} · ${env.BOARD}`;
  const both = papers.map((p) => `<div lang="${p.lang}">${paperHtml(p, p.lang)}</div>`).join('\n');
  return `<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${words(title)}</title>${look}</head>\n`
    + `<body class="small"><main class="paper">\n${both}\n</main></body>\n</html>\n`;
}

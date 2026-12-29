// follows: door
import { RELEASE } from '#hub-core/door/release';
import { HEADERS } from '#hub-core/page/request';

/** What our own pages and apps add to a request. The browser asks for each header by its name, and the yes names no other. */
const OURS = ['authorization', RELEASE, HEADERS.release, HEADERS.once];

/** What changes something: every method but the reading ones, and the opening of a WebSocket. */
export const writes = (request: Request): boolean =>
  !['GET', 'HEAD', 'OPTIONS'].includes(request.method) || request.headers.get('upgrade')?.toLowerCase() === 'websocket';

/** A write that a cookie opens must come from our own page, or from one of the exact origins of the settings. Silence is a no. */
export function fromOurPage(request: Request, also: readonly string[] = []): boolean {
  const from = request.headers.get('origin');
  if (from && from !== 'null') return from === new URL(request.url).origin || also.includes(from);
  // A page that sends no referrer posts its form with « null ». The browser itself writes this second header, and no page can.
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

/** For the rare page of ours on another host. The answer names that one origin, and says that it changes with it. */
export function crossOrigin(request: Request, list: readonly string[], answer: Response): Response {
  if (!list.length || answer.status === 101) return answer;
  const from = request.headers.get('origin'), out = new Response(answer.body, answer);
  out.headers.append('vary', 'Origin');
  if (from && from !== 'null' && list.includes(from)) {
    out.headers.set('access-control-allow-origin', from);
    out.headers.set('access-control-allow-credentials', 'true');
  }
  return out;
}

/** Before a write with JSON from another host, the browser asks whether it may. The yes goes to an origin of the list, for the one method it named. */
export function mayAsk(request: Request, list: readonly string[]): Response | undefined {
  const method = request.headers.get('access-control-request-method');
  if (request.method !== 'OPTIONS' || !method || !list.includes(request.headers.get('origin') ?? '')) return undefined;
  const asked = (request.headers.get('access-control-request-headers') ?? '').toLowerCase().split(',').map((h) => h.trim());
  const yes = { 'access-control-allow-methods': method, 'access-control-allow-headers': ['content-type', ...OURS.filter((h) => asked.includes(h))].join(', '), 'access-control-max-age': '600' };
  return crossOrigin(request, list, new Response(null, { status: 204, headers: yes }));
}

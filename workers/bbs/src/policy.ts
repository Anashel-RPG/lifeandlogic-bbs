// follows: edge, door
// The policy of every page of ours. It is stricter than the library's: no style written in the page, and no text ever becomes markup.

/** The page writes its nodes one by one, so the browser may refuse any text given as markup. `blob:` is a file of the person's own computer, open on that device only. */
const HELD = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' blob:", "media-src 'self' blob:", "font-src 'self'", "connect-src 'self'", "manifest-src 'self'",
  "form-action 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'",
].join('; ');

/** `host` is ours: older browsers do not count a line, `wss:`, as « self ». */
export const policyOf = (host: string): string => HELD.replace("connect-src 'self'", `connect-src 'self' wss://${host}`);

/** The same answer under our policy. A file that a person sent keeps the stricter one it came with. */
export function held(answer: Response, host: string): Response {
  if (!answer.headers.get('content-type')?.startsWith('text/html')) return answer;
  const out = new Response(answer.body, answer);
  out.headers.set('content-security-policy', policyOf(host));
  return out;
}

/** The text of `_headers` under the same policy, for the files that the edge gives without our code. */
export const heldText = (text: string): string => text.replace(/^(\s*Content-Security-Policy: ).*$/gim, `$1${HELD}`);

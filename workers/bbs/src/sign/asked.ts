// follows: door, vault
// The mark of the browser that asked for a link. It lets that browser in with this link when it looks like a mail robot, and it opens nothing by itself.
import { sha256, type Ring } from '#hub-core/vault/ring';

const NAME = '__Host-bbs_asked', MARK = /^(a1\.[\w-]{43})\.(v\d{1,4}\.[\w-]{43})$/, DAY = 86_400;
const plain = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** The mark that this browser holds, with our signature on it. Null when it has none, or one that we did not make. */
async function held(request: Request, ring: Ring): Promise<{ value: string; print: string } | null> {
  const all = (request.headers.get('cookie') ?? '').split(';').map((one) => one.trim()).filter((one) => one.startsWith(`${NAME}=`)).slice(0, 4);
  for (const value of all.map((one) => one.slice(NAME.length + 1))) {
    const [, signed, signature] = MARK.exec(value) ?? [];
    if (signed && signature && (await ring.verify('asked', signed, signature))) return { value, print: await sha256(signed) };
  }
  return null;
}
/** The print of the mark, for the click. */
export const markOf = async (request: Request, ring: Ring): Promise<string | null> => (await held(request, ring))?.print ?? null;

/** For the request of a link: the browser keeps its mark for one more day, or receives one. The cookie is there whatever the address is. */
export async function giveMark(request: Request, ring: Ring): Promise<{ readonly print: string; readonly cookie: string }> {
  let mark = await held(request, ring);
  if (!mark) {
    const signed = `a1.${plain(crypto.getRandomValues(new Uint8Array(32)))}`;
    mark = { value: `${signed}.${await ring.sign('asked', signed)}`, print: await sha256(signed) };
  }
  return { print: mark.print, cookie: `${NAME}=${mark.value}; Max-Age=${DAY}; Path=/; Secure; HttpOnly; SameSite=Lax` };
}

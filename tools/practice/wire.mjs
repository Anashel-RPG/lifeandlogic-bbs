// follows: simple, shape
// How a value travels between the test and the hand: JSON, with a mark on what JSON cannot say. Both sides import this file.
const MARK = '$practice';
const b64 = (bytes) => { let raw = ''; for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(raw); };
const mark = (kind, value) => ({ [MARK]: kind, value });

/** Practice calls use tags for values JSON cannot represent. Functions and symbols travel as descriptions and array views as bytes. */
export function pack(value) {
  const walk = (x) => {
    if (x === undefined) return mark('undefined');
    if (typeof x === 'bigint') return mark('bigint', String(x));
    if (typeof x === 'number' && !Number.isFinite(x)) return mark('number', String(x));
    if (typeof x === 'function' || typeof x === 'symbol') return mark('unsaid', typeof x);
    if (x === null || typeof x !== 'object') return x;
    if (x instanceof Date) return mark('date', x.getTime());
    if (x instanceof ArrayBuffer) return mark('buffer', b64(new Uint8Array(x)));
    if (ArrayBuffer.isView(x)) return mark('bytes', b64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)));
    if (x instanceof Map) return mark('map', [...x].map(walk));
    if (x instanceof Set) return mark('set', [...x].map(walk));
    if (x instanceof Error) return mark('error', { name: x.name, message: x.message });
    if (Array.isArray(x)) return x.map(walk);
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
  };
  return JSON.stringify(walk(value));
}

const MADE = {
  undefined: () => undefined, bigint: (v) => BigInt(v), number: Number, unsaid: (v) => `(${v})`, date: (v) => new Date(v),
  buffer: (v) => bytesOf(v).buffer, bytes: (v) => bytesOf(v), map: (v) => new Map(v.map(open)), set: (v) => new Set(v.map(open)),
  error: ({ name, message }) => Object.assign(new Error(message), { name }),
};
const bytesOf = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
function open(x) {
  if (x === null || typeof x !== 'object') return x;
  if (Array.isArray(x)) return x.map(open);
  if (Object.hasOwn(x, MARK) && Object.hasOwn(MADE, x[MARK])) return MADE[x[MARK]](x.value);
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, open(v)]));
}
/** The value that pack() wrote. */
export const unpack = (text) => open(JSON.parse(text));

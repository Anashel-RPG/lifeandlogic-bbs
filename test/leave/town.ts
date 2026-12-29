// follows: proof, place
// The whole board, with nobody played: people who arrive by a letter, the work that each object owes, and the inside of every store.
import type { DurableObject } from 'cloudflare:workers';
import { listDurableObjectIds, runInDurableObject } from 'cloudflare:test';
import { expect } from 'vitest';
import { insideBucket, insideObject, type Inside } from '#hub-core/check/kept';
import kept from '../../workers/bbs/stores.txt?raw';
import settings from '../../workers/bbs/wrangler.jsonc?raw';
import type { FileRef } from '../../workers/bbs/src/shapes/base';
import type { Draft } from '../../workers/bbs/src/shapes/mail';
import { caller, env, type Member } from '../kit';
import { browser, linkIn, lettersTo, numOf } from '../sign/help';

interface Settings {
  readonly durable_objects: { readonly bindings: readonly { readonly name: string; readonly class_name: string }[] };
  readonly r2_buckets: readonly { readonly binding: 'FILES' | 'COPIES'; readonly bucket_name: string }[];
}
export const config = JSON.parse(settings.replace(/^\s*\/\/.*$/gm, '')) as Settings;
/** The register, with the bucket under the name that the settings give it. */
export const register = kept.replace(/^FILES(?=[./])/gm, config.r2_buckets.find((one) => one.binding === 'FILES')!.bucket_name);
type Space = DurableObjectNamespace;
type Waker = DurableObject;
const spaces = config.durable_objects.bindings.map(({ name, class_name: cls }) => ({ cls, space: (env as unknown as Record<string, Space>)[name]! }));

async function* objects(): AsyncGenerator<{ readonly cls: string; readonly object: DurableObjectStub<Waker> }> {
  for (const { cls, space } of spaces) for (const id of await listDurableObjectIds(space)) yield { cls, object: space.get(id) as DurableObjectStub<Waker> };
}
/** The time goes on, from one alarm to the next, in every object of the board. */
export async function pass(ms: number, setTime: (at: number) => void, rounds = 4000): Promise<void> {
  const end = Date.now() + ms;
  for (let i = 0; i < rounds; i++) {
    const due: { at: number; object: DurableObjectStub<Waker> }[] = [];
    for await (const { object } of objects()) { const at = await runInDurableObject(object, (_, { storage }) => storage.getAlarm()); if (at !== null && at <= end) due.push({ at, object }); }
    if (!due.length) { setTime(end); return; }
    const first = Math.min(...due.map((one) => one.at));
    if (first > Date.now()) setTime(first);
    for (const { at, object } of due) if (at <= Date.now()) await runInDurableObject(object, async (it, { storage }) => {
      await storage.deleteAlarm();
      try { await it.alarm?.({ retryCount: 0, isRetry: false, scheduledTime: at }); } catch (e) {
        if (await storage.getAlarm() === null) await storage.setAlarm(Date.now() + 2_000);
        console.error(String(e));
      }
    });
  }
  throw new Error('the alarms do not end');
}
/** Every store of the board, by the names of the register. */
export async function everything(): Promise<Inside> {
  const out: Record<string, string> = {};
  for await (const { cls, object } of objects()) {
    const one = await runInDurableObject(object, (_, { storage }) => insideObject(cls, storage));
    for (const [name, text] of Object.entries(one)) out[name] = (out[name] ?? '') + text;
  }
  for (const { binding, bucket_name: name } of config.r2_buckets) Object.assign(out, await insideBucket(name, env[binding]));
  return out;
}

export interface Citizen extends Member { readonly address: string }
/** The letter, the click, the name. */
export async function citizen(name: string, address: string, settle: () => Promise<void>): Promise<Citizen> {
  const who = browser();
  expect((await who.ask(address)).status).toBe(200);
  await settle();
  const link = (await lettersTo(address)).findLast((one) => /#/.test(one.text ?? ''))!;
  expect((await who.click(linkIn(link))).status).toBe(200);
  const joined = await who.join(name, { listed: true, online: true });
  expect([joined.status, await joined.clone().text()]).toEqual([200, expect.any(String)]);
  await settle();
  const seat = caller({ cookie: [...who.jar].map(([k, v]) => `${k}=${v}`).join('; ') }, (await numOf(address))!, name);
  // A refusal says which door gave it.
  return { ...seat, address, ask: async (door, ...given) => ({ ...await seat.ask(door, ...given), door }) };
}
export const good = async <T>(asked: Promise<{ readonly status: number; readonly body: T; readonly door?: string }>): Promise<T> => {
  const { status, body, door = '' } = await asked;
  expect.soft(status, `${door} ${JSON.stringify(body)}`).toBe(200);
  return body;
};
export const newId = (): string => crypto.randomUUID();
export const draft = (to: Draft['to'], subject: string, body: string, more: Partial<Draft> = {}): Draft =>
  ({ id: newId(), rev: 0, to, cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject, body, files: [], parent: null, priority: 'normal', at: Date.now(), ...more });
export async function send(who: Member, it: Draft): Promise<void> {
  const { rev } = await good(who.ask('PUT /api/drafts/:id', { id: it.id }, it));
  await good(who.ask('POST /api/drafts/:id/send', { id: it.id }, { rev }));
}
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
export async function upload(who: Member, name: string, bytes = PNG): Promise<FileRef & { readonly up: string }> {
  const id = newId();
  await good(who.ask('POST /api/files', {}, { id, name, size: bytes.length }));
  const part = await who.fetch(`/api/files/${id}/parts/1`, { method: 'PUT', body: bytes, headers: { 'content-type': 'application/octet-stream' } });
  expect(part.status, await part.clone().text()).toBe(200);
  const done = await good(who.ask('POST /api/files/:id/finish', { id }));
  expect(done.state).toBe('ready');
  return { ...done.file!, up: id };
}
export const personRef = (who: Member) => ({ kind: 'person', id: who.num, name: who.name }) as const;

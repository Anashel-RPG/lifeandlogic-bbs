// follows: proof, binding
// Known requests go through a whole board in the local runtime, with the listener as its tail consumer. Each count is then compared with the list.
import { env as raw } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { env, HOST } from '../kit';
import type { TelemetryRequests } from '../../workers/bbs/src/shapes/ops';

const board = (raw as unknown as { HEARD: Fetcher }).HEARD;
const from = (country: string): RequestInit => ({ cf: { country } }) as RequestInit;
/** What is sent, how many times, what the board answers, and the door that must have it. */
const SENT = [
  { path: '/api/hello', times: 3, status: 200, door: 'GET /api/hello' },
  { path: '/api/conferences/c-nobody00/posts', times: 2, status: 404, door: 'GET /api/conferences/:id/posts' },
  { path: '/api/desk', times: 2, status: 401, door: 'GET /api/desk' },
  { path: '/api/no-such-address/a-word-of-somebody', times: 4, status: 404, door: 'none' },
  { path: '/', times: 5, status: 200, door: 'page' },
  { path: '/api/hello', times: 1, status: 403, door: 'GET /api/hello', init: from('RU') },
  { path: '/', times: 2, status: 403, door: 'page', init: from('RU') },
] as const satisfies readonly { path: string; times: number; status: number; door: string; init?: RequestInit }[];

const asked = async (): Promise<TelemetryRequests> => (await env.TELEMETRY!.view('requests', 'hour')) as TelemetryRequests;
/** The listener hears a run after its answer has left, so the test waits until the count stands still. */
async function counted(): Promise<TelemetryRequests> {
  let last = await asked();
  for (let still = 0, i = 0; still < 4 && i < 60; i++) {
    await new Promise((done) => setTimeout(done, 250));
    const now = await asked();
    still = now.total.n > 0 && now.total.n === last.total.n ? still + 1 : 0;
    last = now;
  }
  return last;
}

it('counts each known request once, under its own line, and no call to an object', async () => {
  const expected: Record<string, number> = {};
  for (const { path, times, status, door, ...more } of SENT) {
    expected[door] = (expected[door] ?? 0) + times;
    for (let i = 0; i < times; i++) {
      const answer = await board.fetch(HOST + path, 'init' in more ? more.init : {});
      await answer.arrayBuffer();
      expect([path, answer.status]).toEqual([path, status]);
    }
  }
  const got = await counted(), all = Object.values(expected).reduce((a, b) => a + b, 0);
  console.info(JSON.stringify({ expected, counted: Object.fromEntries(got.doors.map((d) => [d.door, d.n])), total: [all, got.total.n], errors: got.total.bad }));
  expect(Object.fromEntries(got.doors.map((d) => [d.door, d.n]))).toEqual(expected);
  expect([got.total.n, got.total.bad]).toEqual([all, 0]);
  expect(got.n.reduce<number>((a, b) => a + (b ?? 0), 0)).toBe(all);
  expect(JSON.stringify(got)).not.toMatch(/nobody00|a-word-of-somebody|example\.com/);
  expect(got.releases).toEqual([]);
});

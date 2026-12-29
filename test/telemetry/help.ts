// follows: proof
// Runs of the board as Cloudflare would tell them, made up here: locally, no run has a length and none fails by itself.
import { runInDurableObject } from 'cloudflare:test';
import type { DurableObject } from 'cloudflare:workers';
import { env } from '../kit';

export interface MadeUp { status?: number; outcome?: string; ms?: number; door?: string | null; tag?: string; said?: unknown; model?: string; event?: object; entry?: string | undefined; rows?: [number, number][] }
/** A request that was answered 200 in ten milliseconds, unless the test says something else. `door: null`: the run said nothing. */
export const run = ({ status = 200, outcome = 'ok', ms = 10, door = 'page', tag, said, model = 'stateless', event, entry, rows = [] }: MadeUp = {}): TraceItem => ({
  event: event ?? { request: { url: 'https://bbs.example.com/c/a-word-of-somebody', method: 'GET', headers: {}, cf: { country: 'CA' } }, response: { status } },
  outcome, wallTime: ms, cpuTime: 1, executionModel: model, scriptName: 'll-bbs', entrypoint: entry, scriptVersion: { id: 'invented', ...(tag && { tag }) }, exceptions: [], logs: [], truncated: false, eventTimestamp: 0,
  diagnosticsChannelEvents: rows.length ? rows.map((r) => ({ channel: 'll-bbs', timestamp: 0, message: { r } })) : said !== undefined ? [{ channel: 'll-bbs', timestamp: 0, message: said }] : door === null ? [] : [{ channel: 'll-bbs', timestamp: 0, message: { d: door } }],
}) as unknown as TraceItem;

/** An object of another class, made on a real storage that is empty: the tests have the objects of the board alone. */
export const onStorage = <T>(name: string, work: (state: DurableObjectState) => T | Promise<T>): Promise<T> =>
  runInDurableObject(env.TRIES.getByName(name) as unknown as DurableObjectStub<DurableObject>, (_, state) => work(state));

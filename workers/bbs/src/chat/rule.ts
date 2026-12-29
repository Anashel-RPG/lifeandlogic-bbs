// follows: rule, ceiling
// What decides in a room: how fast one person talks, who is still there, and what a line shows. No store, no network and no clock here.
import { take, type Level } from '../bucket';
import type { Bucket } from '../limits';
import { FORMER, type At, type PersonRef } from '../shapes/base';
import type { Line } from '../shapes/chat';

const DAY = 86_400_000;
export const TALK = {
  /** Lines in one view, in one answer to `after`, and in one message to a page that comes back. */
  view: 100, next: 200, message: 200,
  /** What a page that comes back hears by itself. After a longer absence it asks for the rest with `after`. */
  missed: 5000,
  /** Characters: a line of talk, the name of a room, what it is about. */
  text: 2000, name: 60, about: 200,
  /** People invited when a room is made. The others are invited one by one. */
  guests: 20,
  /** Lines (WebSockets) that one person may have on one room: a computer, a phone, some tabs. */
  screens: 5,
} as const;
/** A page gives its sign of life every ten seconds. After three that did not come, it is gone. */
export const SILENT = 35_000;
/** How long a place is kept for a page that comes back: a line that fell, and a window that closed or that is loaded again. */
export const FELL = 35_000, CLOSED = 5_000;
/** A page gives its first sign as soon as its line is open, and gives up an opening after ten seconds. An opening alone keeps a place this long and no longer. */
export const OPENING = 8_000;
/** Somebody who had fallen silent opens a line again: this long after it, the room looks whether the page gave a sign. */
export const SIGNED = 1_000;
/** A line of talk is kept 30 days, and so is an invitation that nobody answered. A room where nothing was said in that time ends. */
export const KEPT = 30 * DAY;
/** A room where people talk all day keeps its last lines only, as many as this, so that its copy of the night stays small. It counts them at each of these `STEP`. */
export const MOST = 200_000, STEP = 10_000;
/** An invitation that a page shows and that nobody answers goes to the MailBox after this time. */
export const PATIENCE = 120_000;

/**
 * One line of talk goes in the bucket. `wait`: milliseconds before the next one. Two pages of the same person can cross, so a debt of one whole burst is let in.
 * Null: the caller does not wait at all. The page keeps the line and sends it again.
 */
export function pace(level: Level | null, bucket: Bucket, now: number): { readonly level: Level; readonly wait: number } | null {
  const { level: next } = take(level, bucket, now);
  return next.left < -bucket.burst ? null : { level: next, wait: waitOf(next, bucket) };
}
export const waitOf = (level: Level, { seconds }: Bucket): number => Math.max(0, Math.ceil((1 - level.left) * seconds * 1000));

/**
 * Where somebody stands. `beats`: the last sign of life of each of their lines. `opened`: when each line that gave none yet was opened.
 * `leaves`: when their place ends if nobody gives a sign. A page whose network only sends opens one line after the other and hears nothing: no opening is a sign.
 */
export interface Stand { readonly beats: readonly number[]; readonly opened: readonly number[]; readonly leaves: number | null }
/** `gone`: they leave now. Otherwise when to look again, and the end of their place, if any. */
export function standOf({ beats, opened, leaves }: Stand, now: number): { readonly gone: boolean; readonly look: number; readonly leaves: number | null } {
  const alive = beats.filter((beat) => now - beat < SILENT);
  if (alive.length) return { gone: false, look: Math.min(...alive) + SILENT, leaves: null };
  // Its lines are there and say nothing: the laptop is closed. No line at all and no word of its end: the machine that held them stopped, and the page is on its way back.
  const end = leaves ?? (beats.length ? now : opened.length ? Math.max(...opened) + SILENT : now + FELL);
  return { gone: end <= now, look: end, leaves: end };
}

/** One line as it is kept. `shut`: what the operator decided. `who` is empty on a line whose author left the board. */
export interface Kept extends Record<string, SqlStorageValue> { n: number; id: string; who: string | null; name: string; text: string; at: number; kind: string; shut: string | null }
/** A line that was taken away keeps its number and nothing else. */
export function lineOf({ n, id, who, name, text, at, kind, shut }: Kept): Line {
  if (kind === 'gone' || shut) return { n, id: '', who: { id: null, name: who === null ? FORMER : '' }, text: '', at, kind: 'gone' };
  return { n, id, who: { id: who, name }, text, at, kind: kind as Line['kind'] };
}
/** A room, as it is written in its own entry. `ours`: the board made it, and nobody ends it. `by` made it and wrote what it is about: no door changes that text. */
export interface About { readonly name: string; readonly about: string; readonly hidden: boolean; readonly by: PersonRef; readonly ours: boolean; readonly made: At }
/**
 * The room after its maker left the board: the text that they wrote leaves with their name, and the name of the room stays for the people who are in it.
 * A room whose maker left under an earlier release still has the text, and nobody's number: it loses it too. The same room comes back when nothing had to leave.
 */
export function without(room: About, who: string): About {
  const orphan = room.by.id === null && !room.ours && room.about !== '';
  return room.by.id === who || orphan ? { ...room, about: '', by: { id: null, name: FORMER } } : room;
}

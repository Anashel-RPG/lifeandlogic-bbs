// follows: simple
import type { At, FileRef, IconSet, Lang, Look, Num, PersonRef } from './base';
import type { HomeCard } from './home';

/** A window's place, for one look and one size of screen. `rect` is `[left, top, width, height]`. */
export interface Box {
  readonly rect: readonly [number, number, number, number]; readonly zoomed: boolean;
  /** The height of the icons above the divider. */
  readonly split?: number;
  /** Its rank from the back while it is open. Absent: it is closed, and only its place is kept. */
  readonly open?: number;
  readonly kind?: string; readonly given?: Readonly<Record<string, string>>; readonly small?: boolean;
}
/** The windows of one look on one size of screen, by their key. 80 windows and 16 KB at most. */
export type Layout = Readonly<Record<string, Box>>;
/** A square of the background: how many from the left, how many from the top. */
export type Square = readonly [col: number, row: number];
/** The icons as the hand put them on one size of grid, `9x5`. An item is `desk:<key>` or `shortcut:<id>`. */
export interface IconLayout { readonly size: string; readonly places: Readonly<Record<string, Square>> }
/** What a person put on the background. `thing`: one of the twelve objects of the board, by its key. */
export interface Shortcut { readonly id: string; readonly kind: 'conference' | 'room' | 'person' | 'folder' | 'thing'; readonly target: string; readonly name: string; readonly icon: string }
export interface Settings { readonly look: Look; readonly icons: IconSet; readonly lang: Lang; readonly remember: boolean; readonly single: boolean;
  /** The colours of a BBS, and those of the board, never change this person's windows. */
  readonly ownLook: boolean; readonly autoplay: boolean; readonly sound: boolean; readonly textSize: number; readonly zone: string; readonly listed: boolean; readonly online: boolean;
  readonly chat: boolean; readonly deskIcons: Readonly<Record<string, string>> }
export interface DeskView { readonly settings: Settings;
  /** By look and size of screen: `stripes-wide`, `early-phone`. Nine at most. */
  readonly layouts: Readonly<Record<string, Layout>>;
  /** The one arranged last comes first. Twelve sizes at most. Absent from a board that does not know them yet. */
  readonly icons?: readonly IconLayout[];
  readonly shortcuts: readonly Shortcut[]; readonly mail: { readonly unread: number }; readonly dates: { readonly today: number }; readonly marks: readonly Mark[];
  readonly seats: readonly Seat[];
  /** The BBS that this person made, or null. */
  readonly home?: string | null;
  /** The BBSes of members where this person is in, their own included. `runs`: they may change it. */
  readonly homes?: readonly { readonly id: string; readonly runs: boolean }[];
  /** The people whose posts and lines of talk this person does not see. The page folds them. */
  readonly blocked: readonly Num[] }
/** How far this person has read one conference. Everything up to `upto` is read, but for `unread`. After it nothing is, but for `read`. */
export interface Mark { readonly conference: string; readonly upto: number; readonly read: readonly number[]; readonly unread: readonly number[] }
export interface MarkChange { readonly conference: string; readonly all?: number; readonly read?: readonly number[]; readonly unread?: readonly number[] }
/** A closed conference where this person has a place. The open ones are in the board's tree. */
export interface Seat { readonly conference: string; readonly name: string; readonly parent: string | null; readonly last: number;
  /** It is the BBS of a member. */
  readonly card?: { readonly about: string; readonly icon: string; readonly home?: HomeCard } }

export interface Profile { readonly id: Num; readonly name: string; readonly location: string; readonly about: string; readonly picture: FileRef | null;
  readonly since: At; readonly online: boolean | null; readonly chat: boolean; readonly blocked: boolean }
export interface ProfileChange { readonly name: string; readonly location: string; readonly about: string; readonly picture?: string | null }
export interface Listed extends PersonRef { readonly location: string; readonly online: boolean | null; readonly chat: boolean }
export interface Blocked extends PersonRef { readonly at: At }

// follows: simple
import type { At, IconSet, Lang, Look, Num, Standing } from './base';

/** Who is at this page. A visitor has `me: null` and reads the open conferences. */
export interface Hello { readonly board: BoardFace; readonly me: Me | null; readonly release: number; readonly now: At }
export interface BoardFace { readonly name: string; readonly signUps: boolean; readonly contact: string;
  /** A folder of a BBS can show the portal here: what people call it, and its page where an agent accepts new terms. */
  readonly portal?: { readonly name: string; readonly home: string };
  /** The invitation to the Discord server of whoever runs the board. */
  readonly discord?: string; readonly notice: { readonly id: string;
  readonly text: string; readonly at: At } | null }
export interface Me { readonly id: Num; readonly name: string; readonly standing: Standing; readonly operator: boolean; readonly lang: Lang; readonly look: Look;
  readonly icons: IconSet; readonly session: string; readonly signedIn: At; readonly suspended?: { readonly why: string; readonly until: At | null } }

export interface AskLink { readonly email: string; readonly lang: Lang; readonly next: string }
/** The same answer for a known and an unknown address. `again`: when the next letter may leave. `now`: the hour of the board, since the clock of a computer may be wrong. */
export interface LinkSent { readonly sent: true; readonly again: At; readonly now: At }
export interface UseLink { readonly link: string }
export interface SignedIn { readonly next: string; readonly fresh: boolean }
/** `why` of a refused name: « taken », « letters », « short », « kept » (a name of the board). */
export interface Join { readonly name: string; readonly listed: boolean; readonly online: boolean; readonly sixteen: boolean; readonly rules: boolean;
  readonly lang: Lang; readonly zone: string }
export interface Joined { readonly id: Num; readonly name: string }
export interface SessionRow { readonly id: string; readonly device: string; readonly signedIn: At; readonly seen: At; readonly ends: At; readonly here: boolean }
export interface SessionStatus { readonly rows: readonly SessionRow[]; readonly mail: { readonly unread: number; readonly waiting: number };
  readonly storage: { readonly used: number; readonly most: number } }

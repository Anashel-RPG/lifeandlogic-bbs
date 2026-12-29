// follows: simple, setting
// The words that the server and the page share. No code here, only shapes and short lists.

/** A member's number, `p_` and 32 random letters and figures (`newPerson` of the library). It says nothing about the person. */
export type Num = string;
/** null once the account is gone: the page then writes « Former member ». */
export interface PersonRef { readonly id: Num | null; readonly name: string }
export const FORMER = 'Former member';
export const REMOVED = 'Message removed by its author';

export const LOOKS = ['stripes', 'office', 'early'] as const;
export type Look = (typeof LOOKS)[number];
export const ICON_SETS = ['workshop', 'enamel', 'deepspace', 'sodapop', 'commands'] as const;
export type IconSet = (typeof ICON_SETS)[number];
/** The order of a whole list, made by the server. A press on a heading asks for it, and the same press again turns it over with `down`. Absent: the newest first. */
export type SortBy = 'who' | 'size' | 'subject' | 'at';
export interface Sorted { readonly sort?: SortBy; readonly down?: boolean }
/** The languages of the windows and of the letters. The terms and the privacy page exist in English and in French. */
export const LANGS = ['en', 'fr', 'ko'] as const;
export type Lang = (typeof LANGS)[number];
/** Each language in its own words, and the way it writes its dates. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = { en: 'English', fr: 'Français', ko: '한국어' };
export const LOCALES: Readonly<Record<Lang, string>> = { en: 'en-CA', fr: 'fr-CA', ko: 'ko-KR' };

/** What somebody may do in one conference, from the least to the most. `none` finds no trace of it. */
export const ROLES = ['none', 'browser', 'reader', 'contributor', 'approver', 'moderator', 'controller'] as const;
export type Role = (typeof ROLES)[number];
/** The acts that a role opens. The server decides them and the page only shows them. */
export interface Can { readonly list: boolean; readonly read: boolean; readonly download: boolean; readonly post: boolean; readonly approve: boolean;
  readonly remove: boolean; readonly rights: boolean }

export type Standing = 'new' | 'member' | 'suspended' | 'leaving';

/** A date and time is a number of milliseconds, always. The page writes it in the reader's own zone. */
export type At = number;

/** One file, wherever it hangs. `path` is the door that checks the right, never the place in the bucket. */
export interface FileRef { readonly id: string; readonly name: string; readonly size: number; readonly type: FileType; readonly path: string; readonly print: string;
  readonly about?: string }
export const FILE_TYPES = ['png', 'jpeg', 'gif', 'webp', 'txt', 'pdf', 'zip', 'mp3', 'wav', 'mp4'] as const;
export type FileType = (typeof FILE_TYPES)[number];

/** To whom a message goes. A conference is an address like a person. */
export interface Addressee { readonly kind: 'person' | 'conference'; readonly id: string; readonly name: string;
  /** The folder of a home where the message goes. */
  readonly folder?: string }

/** What a report, a search result or a link can point to. */
export type Target =
  | { readonly kind: 'post'; readonly conference: string; readonly n: number }
  | { readonly kind: 'letter'; readonly id: string }
  | { readonly kind: 'line'; readonly room: string; readonly n: number }
  | { readonly kind: 'profile'; readonly person: Num }
  | { readonly kind: 'file'; readonly file: string; readonly in: { readonly conference: string; readonly n: number } | { readonly letter: string } };

/** A page of a list. `next` is what the page sends back to have the rest. */
export interface Page<T> { readonly rows: readonly T[]; readonly next: string | null }

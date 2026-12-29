// follows: simple
import type { Addressee, At, FileRef, PersonRef } from './base';

export const FOLDERS = ['mailbox', 'trash'] as const;
export type Priority = 'normal' | 'urgent' | 'bulk';
/** One line of the MailBox. `way`: what I received, what I sent, what I am writing. */
export interface LetterRow { readonly id: string; readonly way: 'in' | 'out' | 'draft'; readonly who: string; readonly subject: string; readonly at: At;
  readonly size: number; readonly unread: boolean; readonly files: number; readonly priority: Priority; readonly folder: string; readonly gone?: At;
  /** What I sent and has not left yet. Its time, or null when it waits for its files. */
  readonly leaves?: At | null }
export interface Letter extends LetterRow { readonly from: PersonRef; readonly to: readonly Addressee[]; readonly cc: readonly Addressee[];
  readonly bcc: readonly Addressee[]; readonly body: string; readonly attached: readonly FileRef[]; readonly parent: Parent | null;
  readonly invitation?: { readonly kind: 'date' | 'room'; readonly id: string; readonly answered: 'yes' | 'no' | 'maybe' | null } }
/** What this message answers. */
export type Parent = { readonly kind: 'letter'; readonly id: string } | { readonly kind: 'post'; readonly conference: string; readonly n: number };

/** What the person is writing. It is saved while they type. `id` is made by the page, and sending the same id twice sends once. */
export interface Draft { readonly id: string; readonly rev: number; readonly to: readonly Addressee[]; readonly cc: readonly Addressee[];
  readonly bcc: readonly Addressee[]; readonly typed: { readonly to: string; readonly cc: string; readonly bcc: string }; readonly subject: string;
  readonly body: string; readonly files: readonly string[]; readonly parent: Parent | null; readonly priority: Priority; readonly at: At }
export interface DraftView extends Draft { readonly attached: readonly (FileRef & { readonly ready: boolean })[]; readonly returned?: string }
/** `slow`: the message waits its turn and leaves at that time. */
export interface Sent { readonly id: string; readonly at: At; readonly state: 'sent' | 'waiting'; readonly leaves?: At }
export type Audience = 'sender' | 'conference' | 'all';

export type Act = 'created' | 'sent' | 'delivered' | 'read' | 'downloaded' | 'replied' | 'forwarded' | 'unsent' | 'approved' | 'refused' | 'removed' | 'restored';
export interface HistoryRow { readonly act: Act; readonly who: PersonRef; readonly at: At; readonly note?: string }
/** What became of each copy after an unsend. */
export interface UnsentRow { readonly who: Addressee; readonly result: 'gone' | 'kept' | 'waiting' }
/** `parent` is « trash » for a folder that was deleted, until it is put back. The trash itself comes last, with the id « trash ». */
export interface Folder { readonly id: string; readonly name: string; readonly parent: string | null; readonly count: number; readonly unread: number; readonly gone?: At }
export interface Suggestion extends Addressee { readonly hint: string }

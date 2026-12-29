// follows: simple
import type { At, FileRef, FileType } from './base';

/** An upload goes by parts, so that it takes up again where it stopped. */
export interface StartFile { readonly id: string; readonly name: string; readonly size: number }
export interface Upload { readonly id: string; readonly name: string; readonly size: number; readonly part: number; readonly have: readonly number[];
  readonly state: 'open' | 'ready' | 'refused'; readonly file?: FileRef; readonly why?: 'type' | 'size' | 'room' }
export interface Space { readonly used: number; readonly most: number; readonly each: number; readonly types: readonly FileType[] }
export interface LibraryRow { readonly n: number; readonly file: FileRef; readonly about: string; readonly by: string; readonly at: At; readonly downloads: number;
  readonly pending: boolean }

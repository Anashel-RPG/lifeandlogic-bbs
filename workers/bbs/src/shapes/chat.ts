// follows: simple
import type { At, PersonRef } from './base';

export interface Line { readonly n: number; readonly id: string; readonly who: PersonRef; readonly text: string; readonly at: At; readonly kind: 'said' | 'came' | 'left' | 'gone' }
export interface RoomView { readonly id: string; readonly name: string; readonly about: string; readonly hidden: boolean; readonly here: readonly PersonRef[];
  readonly lines: readonly Line[]; readonly last: number; readonly more: boolean; readonly mine: boolean }
export interface NewRoom { readonly name: string; readonly about?: string; readonly hidden: boolean; readonly invite?: readonly string[] }
export interface Say { readonly id: string; readonly text: string }
/** `wait`: milliseconds before the next line may leave. The page keeps the line and sends it then. */
export interface Said { readonly n: number; readonly wait: number }
export interface Invitation { readonly id: string; readonly room: string; readonly name: string; readonly from: PersonRef; readonly at: At }

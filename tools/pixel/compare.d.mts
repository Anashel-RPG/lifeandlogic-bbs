// follows: simple
export interface Reason {
  readonly scene: string; readonly look: string; readonly rect: readonly [number, number, number, number]; readonly kind: string; readonly reason: string; readonly sheets?: boolean;
}
export interface Picture { readonly width: number; readonly height: number; readonly data: Uint8Array }
export interface Found {
  readonly different: number; readonly outside: number; readonly covered: number; readonly idle: readonly Reason['rect'][]; readonly box: readonly number[] | null; readonly picture: Picture;
}
export interface Figure { readonly scene: string; readonly most: number; readonly why: string }
export interface Redrawn { readonly scene: string; readonly redrawn: string; readonly why: string }
export const MOST: number, HIGHEST: number, KINDS: readonly string[];
export function redrawnOf(reasons: readonly (Reason | Figure | Redrawn)[], scene: string): Redrawn | null;
export function mostOf(reasons: readonly (Reason | Figure | Redrawn)[], scene: string): number;
export function reasonsFor(reasons: readonly (Reason | Figure | Redrawn)[], scene: string, look: string): Reason[];
export function faultsOf(reasons: readonly unknown[], scenes: readonly string[], looks: readonly string[], size: readonly [number, number]): string[];
export function compare(before: Picture, after: Picture, rects?: readonly Reason['rect'][]): Found;

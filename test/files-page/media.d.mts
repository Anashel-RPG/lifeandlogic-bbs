// follows: simple
type Bytes = Uint8Array<ArrayBuffer>;
interface How { readonly camera?: string; readonly gps?: boolean; readonly turn?: number; readonly datum?: number }
export function tiff(how?: How): number[];
export function exif(how?: How): number[];
export function xmp(words: string): number[];
export function block(kind: number, words: string): number[];
export function jpeg(...blocks: readonly (readonly number[])[]): Bytes;
export function png(width?: number, height?: number): Bytes;
export function intoPng(photo: Bytes, ...blocks: readonly (readonly [string, readonly number[]])[]): Bytes;
export function piece(kind: string, body: readonly number[]): number[];
export function webp(...pieces: readonly (readonly number[])[]): Bytes;
export function gif(more?: readonly number[]): Bytes;

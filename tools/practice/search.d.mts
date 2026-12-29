// follows: simple
export interface Dump {
  readonly objects: readonly { readonly worker: string; readonly class: string; readonly id: string; readonly name: string | null; readonly tables: Readonly<Record<string, readonly object[]>>; readonly entries: Readonly<Record<string, unknown>>; readonly alarm: number | null }[];
  readonly files: readonly { readonly bucket: string; readonly key: string; readonly bytes: Uint8Array | null; readonly about?: object }[];
}
export function search(dump: Dump, what: string | RegExp): { where: string; piece: string; object?: string; table?: string; bucket?: string; key?: string }[];

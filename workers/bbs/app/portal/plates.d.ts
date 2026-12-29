// follows: simple
// The room of the projector, once its plates are here.
export interface Room { readonly id: string; release(): void }
export function load(dir: string, signal: AbortSignal): Promise<Room>;

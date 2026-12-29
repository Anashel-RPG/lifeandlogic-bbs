// The one name of Node that the count of the board uses. It is on by itself at our compatibility date, and the runtime's own types leave it out.
declare module 'node:diagnostics_channel' {
  export function channel(name: string): { publish(message: unknown): void };
}

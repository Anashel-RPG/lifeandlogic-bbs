// follows: door, simple

/** The zone of a clock, as « America/Toronto ». A browser that gives none reads its hours in UTC. */
export function zoneFrom(given: string): string {
  try { return given ? new Intl.DateTimeFormat('en', { timeZone: given }).resolvedOptions().timeZone : 'UTC'; } catch { return 'UTC'; }
}
/** What the Session Status calls the place of a session. The browser's own long name is never kept. */
export function deviceOf(agent: string | null): string {
  const text = agent ?? '';
  return /ipad|tablet|android(?!.*mobile)/i.test(text) ? 'A tablet' : /mobi|iphone|android/i.test(text) ? 'A phone' : 'A computer';
}
/** « phone », « tablet » or « computer » when an app of the board asks, and that app can open the link of its letter: 1.1 is the first that can. Nothing for a browser. */
export const appOf = (agent: string | null): string => (/ LifeAndLogicBBS\/(?:1\.[1-9]|[2-9])/.test(agent ?? '') ? deviceOf(agent).slice(2) : '');
/** The link as the letter writes it. The page that it opens learns that an app waits, and hands the secret to it. The secret stays after the « # », which no server receives. */
export const linkFor = (link: string, app = ''): string => (app ? link.replace('#', `?app=${app}#`) : link);

// follows: setting, release, edge
import type { Page } from '#hub-core/page/headers';

/** The release that this code is, and the oldest one that we still want on a screen. A person raises both. */
export const RELEASE = 1;
export const OLDEST = 1;
/** The addresses that the app draws. */
export const APP: readonly string[] = ['/'];
/** Every address that is a file. The build writes `_headers` from this list. */
export const PAGES: readonly Page[] = [
  { path: '/', kind: 'app', cache: 'ask', search: true },
  { path: '/404', kind: 'small', cache: 'ask' },
  { path: '/first.js', kind: 'part', cache: 'ask' },
  { path: '/release.json', kind: 'part', cache: 'ask' },
  // A name in assets/ holds the print of its content, so a browser never asks for it twice.
  { path: '/assets/*', kind: 'part', cache: 'forever' },
  { path: '/icons/*', kind: 'part', cache: 86_400 },
  ...['/favicon.ico', '/apple-touch-icon.png', '/social.jpg', '/letter.jpg'].map((path): Page => ({ path, kind: 'part', cache: 86_400 })),
];

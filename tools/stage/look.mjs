// follows: simple, proof
// What the tool reads in the page: what the policy refused, what is wider than its place, what is too small to press, what has no name.

/** Runs before the first script of the page. */
export function witness() {
  window.__refused = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__refused.push(`${e.effectiveDirective} ${e.blockedURI || e.sample || 'in the page'} (${(e.sourceFile
    || '').split('/').pop()}:${e.lineNumber})`));
}
export function measured() {
  // A small button may keep the room of a finger around it: a layer of its own, which answers for it. The headings of a list are small on a phone, so that the list has the place.
  const reach = (n) => { const b = n.getBoundingClientRect(), more = ['::before', '::after'].map((part) => getComputedStyle(n, part)).filter((s) => s.content !== 'none' && s.position === 'absolute' && s.pointerEvents !== 'none')
    .map((s) => [Number.parseFloat(s.width), Number.parseFloat(s.height)]); return { width: Math.max(b.width, ...more.map(([w]) => w || 0)), height: Math.max(b.height, ...more.map(([, h]) => h || 0)) }; };
  const wide = document.documentElement.clientWidth, front = document.querySelector('dialog[open] .window') ?? document.querySelector('.window.active') ?? document.body;
  const name = (n) => `${n.tagName.toLowerCase()}${[...n.classList].map((c) => `.${c}`).join('')}${n.dataset.item ? `[${n.dataset.item}]`
    : ''} « ${(n.getAttribute('aria-label') ?? (n.labels?.[0]?.textContent || n.textContent) ?? '').trim().slice(0, 40)} »`;
  const seen = (n) => n.checkVisibility() && n.getClientRects().length > 0 && !n.closest('.sr,[inert]'), over = [], small = [], nameless = [];
  if (document.documentElement.scrollWidth > wide) over.push(`the page: ${document.documentElement.scrollWidth} px in ${wide}`);
  for (const n of front.querySelectorAll('*')) {
    if (!seen(n)) continue;
    const style = getComputedStyle(n);
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth && style.overflowX !== 'visible' && style.textOverflow !== 'ellipsis'
      && !n.matches('input,textarea,select')) over.push(`${name(n)}: ${n.scrollWidth} px in ${n.clientWidth}`);
    if (n.getBoundingClientRect().right > wide + 1 && !n.closest('.content,.pane,[role=tablist]')) over.push(`${name(n)}: ends at ${Math.round(n.getBoundingClientRect().right)} px`);
  }
  for (const n of front.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=treeitem]>.leaf')) {
    if (!seen(n) || n.disabled) continue;
    const place = n.matches('input[type=checkbox],input[type=radio]') ? n.closest('label') ?? n : n, { width, height } = reach(place), least = wide >= 700 ? 24 : n.matches('.sort') ? 36 : 44;
    if (Math.min(width, height) < least - 0.5 && !(n.tagName === 'A' && n.closest('p')) && !n.matches('.titlebutton')) small.push(`${name(n)}: ${Math.round(width)} × ${Math.round(height)}`);
    if (!n.matches('.leaf') && !(n.getAttribute('aria-label') || n.getAttribute('aria-labelledby') || n.textContent.trim() || n.labels?.length)) nameless.push(name(n));
  }
  return { over, small, nameless, refused: window.__refused ?? [] };
}

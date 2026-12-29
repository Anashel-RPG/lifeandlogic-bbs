// follows: simple, proof
// Runs in the page. Says what a person could not read, press or see whole. Each line names the node and gives the figure.
export function measure({ finger }) {
  const said = new Set(), least = finger ? 44 : 24;
  const shown = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility === 'visible' && !el.closest('.sr,.skip,#say') && Number(s.opacity) > 0; };
  const classes = (el) => (el.getAttribute('class') ? `.${el.getAttribute('class').trim().split(/\s+/).join('.')}` : '');
  const name = (el) => `${el.tagName.toLowerCase()}${classes(el)} « ${(el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 24)} »`;
  const numbers = (c) => { const [r, g, b, a = 1] = (/\(([^)]+)\)/.exec(c)?.[1] ?? '0,0,0,0').split(/[ ,/]+/).map(Number); return [r, g, b, a]; };
  const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => { const n = v / 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  /** The first plain colour behind a node. A picture or a ribbed ground gives null: a person looks at those. */
  const ground = (el) => { for (let at = el; at; at = at.parentElement) { const s = getComputedStyle(at), c = numbers(s.backgroundColor); if (s.backgroundImage !== 'none') return null;
    if (c[3] === 1) return c; } return [255, 255, 255, 1]; };
  const walk = document.createTreeWalker(document.querySelector('#stage'), NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());) {
    const el = t.parentElement; if (!t.data.trim() || !shown(el) || el.closest('option,:disabled,[aria-disabled=true],.wordmark')) continue;
    const back = ground(el); if (!back) continue;
    const ink = over(numbers(getComputedStyle(el).color), back), [a, b] = [light(ink), light(back)].sort((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05),
      big = parseFloat(getComputedStyle(el).fontSize) >= 24;
    if (ratio < (big ? 3 : 4.5)) said.add(`contrast ${ratio.toFixed(2)} on ${name(el)}`);
  }
  for (const el of document.querySelectorAll('#stage :is(button,a,input,select,textarea,[role=separator],[role=treeitem]>.leaf,[role=option])')) {
    if (!shown(el) || el.matches('.text a,.titlebutton,.flat,.month .event') || (el.matches('input') && el.closest('.choice,.file-action,.names'))) continue;
    const r = el.getBoundingClientRect(), long = el.matches('[role=separator]') ? Math.max(r.width, r.height) : r.height, more = ['::before', '::after'].map((p) => getComputedStyle(el,
      p)).filter((s) => s.position === 'absolute' && s.content !== 'none' && parseFloat(s.top) < 0).map((s) => -2 * parseFloat(s.top))[0] ?? 0;
    if (long + more < least - 0.5 || (r.width < least - 0.5 && !el.matches('[role=separator]'))) said.add(`target ${Math.round(r.width)} × ${Math.round(r.height + more)} on ${name(el)}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) said.add(`the page is ${document.documentElement.scrollWidth} wide for a screen of ${innerWidth}`);
  if (finger && innerWidth < 700) for (const el of document.querySelectorAll('.window.active *')) {
    if (!shown(el) || el.closest('.toolbar,.cols,.tabs,.media-body')) continue;
    const r = el.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) said.add(`out of the screen, ${Math.round(r.left)} to ${Math.round(r.right)}: ${name(el)}`);
    const size = parseFloat(getComputedStyle(el).fontSize); if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && size < 14 &&
      size > 0) said.add(`text of ${size} px: ${name(el)}`);
  }
  for (const el of document.querySelectorAll('#stage button,#stage .badge,#stage th')) if (shown(el) && !el.matches('.titlebutton,.tool') && getComputedStyle(el).textOverflow !== 'ellipsis' &&
    !el.matches('.row,.event,.sort') && el.scrollWidth > el.clientWidth + 1) said.add(`cut: ${name(el)} needs ${el.scrollWidth} and has ${el.clientWidth}`);
  return [...said];
}

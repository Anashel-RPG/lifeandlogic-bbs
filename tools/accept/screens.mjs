// follows: simple, proof
// What can be measured on a screen: sideways scroll, cut words, small targets, small letters, names of the controls.
/** Runs in the page. `places`: where the model shortens a text with « … », as selectors. */
const measure = ({ least, places }) => {
  const shown = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; },
    wide = innerWidth,
    say = (e) =>
      `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.dataset?.go ? `[${e.dataset.go}]`
        : ''} « ${(e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30)} »`;
  const all = [...document.body.querySelectorAll('*')].filter(shown),
    // No finger reaches the divider of a phone, which moves with the keyboard only, nor what stands over the top edge until the keyboard comes to it. They are no targets.
    controls = all.filter((e) => !(e.matches('[role=separator]') && getComputedStyle(e).pointerEvents === 'none') && e.getBoundingClientRect().bottom > 0 &&
      e.matches('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=menuitem], [role=checkbox], [tabindex="0"]'));
  // What only a reader of the screen says has no size for the eye. A box that shortens its text with « … » is judged whole: its text may be longer.
  const forReaders = (e) => !!e.closest('.sr, #say'), boxOf = (e) => {
    for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' && s.display !== 'inline') return s.textOverflow === 'ellipsis'
      ? p : e; }
    return e; };
  const inText = (e) => e.tagName === 'A' && e.closest('p, li, .text'),
    // A ::before that is laid over a control makes it larger for a finger, unless the control cuts what passes its edge.
    reach = (e) => {
      // A press on a label goes to its field, and never to a button that stands in it.
      const box = e.tagName === 'BUTTON' ? e : e.closest('label') ?? e, r = box.getBoundingClientRect(), s = getComputedStyle(box), b = getComputedStyle(box, '::before');
      const [top, right, bottom, left] = [b.top, b.right, b.bottom, b.left].map((v) => Math.max(0, -parseFloat(v) || 0));
      const laid = b.content !== 'none' && b.position === 'absolute' && b.pointerEvents !== 'none' && s.position !== 'static', free = (way) => laid && (s.display === 'inline' || way === 'visible');
      return [r.width + (free(s.overflowX) ? left + right : 0), r.height + (free(s.overflowY) ? top + bottom : 0)];
    };
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  /** A box that hides what passes its edge, and more text in it than it shows: in its width, or in its height. A letter keeps some air over it and under it, and nobody misses that. */
  const cuts = (e) => { const s = getComputedStyle(e), hides = (way) => /^(hidden|clip)$/.test(way); if (s.display === 'inline') return false;
    const top = e.getBoundingClientRect().top + e.clientTop, lines = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => {
      const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; });
    return (hides(s.overflowX) && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) ||
      (hides(s.overflowY) && lines.some((r) => r.bottom > top + e.clientHeight + 2 || r.top < top - 3)); };
  /** « … » stands where the end of the words should be: the sheet shortens them, or the page wrote them so. A command that ends in « … » opens a window, and nothing of it is missing. */
  const shortens = (e) => { const s = getComputedStyle(e), words = document.createRange(); words.selectNodeContents(e);
    if (own(e) && /…$/.test(e.textContent.trim()) && !e.closest('button, a, label, .cmd, option')) return true;
    // A ::before that is laid over a name for a finger passes its edge, and shortens nothing.
    const b = getComputedStyle(e, '::before'), laid = b.content !== 'none' && b.position === 'absolute' ? Math.max(0, -parseFloat(b.right) || 0) : 0;
    return s.textOverflow === 'ellipsis' && s.overflowX !== 'visible' && s.display !== 'inline' && e.textContent.trim() !== '' &&
      (e.scrollWidth > e.clientWidth + laid + 1 || words.getBoundingClientRect().width > e.getBoundingClientRect().width + 1); };
  const way = (e) => { const out = []; for (let p = e; p && p !== document.body && out.length < 5; p = p.matches('.window') ? null : p.parentElement)
    out.unshift(`${p.tagName.toLowerCase()}${p.dataset.win ? `[${p.dataset.win}]` : [...p.classList].map((c) => `.${c}`).join('')}`); return out.join('>'); };
  return {
    short: all.filter((e) => !forReaders(e) && shortens(e)).map((e) => ({ place: places.find((css) => e.matches(css)) ?? null, what: `${way(e)} ${say(e)}` })),
    sideways: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth,
      windows: all.filter((e) => e.matches('.window')).map((e) => e.id.slice(2).replace(/^(compose|picture|movie|sound|text)-.*/, '$1')),
    out: all.filter((e) => own(e) && !forReaders(e)).filter((e) => { const r = boxOf(e).getBoundingClientRect(); return r.right > wide + 1 || r.left < -1; }).map(say)
      .slice(0,
      5),
    cut: all.filter((e) => own(e) && !forReaders(e) && cuts(e)).map(say).slice(0, 5),
    small: controls.filter((e) => !inText(e)).filter((e) => { const [w, h] = reach(e); return w < least - 0.5 || h < least - 0.5; }).map((e) =>
      `${say(e)} ${reach(e).map(Math.round).join('×')}`)
      .slice(0,
      8),
      controls: controls.length,
    letters: Math.min(...all.filter((e) => own(e) && e.closest('.text, .content p, textarea, input')).map((e) => parseFloat(getComputedStyle(e).fontSize)), 99),
      scale: getComputedStyle(document.querySelector('#stage') ?? document.body).transform,
  };
};
export const screen = (seat, least = 24, places = []) => seat.page.eval(measure, { least, places });
/** Runs in the page: what no scroll brings whole on the screen, in the window at the front. A box that hides what passes its edge cuts it, and so does the edge of the screen. */
const beyond = () => {
  const root = document.querySelector('.window.active') ?? document.body;
  // The field that chooses a file is laid over its button and nobody sees it. The button is judged in its place.
  const shown = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), said = (e) => (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30);
  const room = (e) => {
    let box = [0, 0, innerWidth, innerHeight];
    for (let p = e.parentElement; p; p = p.parentElement) {
      if (/^visible/.test(getComputedStyle(p).overflow)) continue;
      const r = p.getBoundingClientRect(), left = r.left + p.clientLeft, top = r.top + p.clientTop;
      box = [Math.max(box[0], left), Math.max(box[1], top), Math.min(box[2], left + p.clientWidth), Math.min(box[3], top + p.clientHeight)];
    }
    return box;
  };
  // A box that shortens its text with « … » is judged whole.
  const boxOf = (e) => { for (let p = e; p && p !== root; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' && s.display !== 'inline')
    return s.textOverflow === 'ellipsis' ? p : e; }
  return e; };
  const all = [...new Set([...root.querySelectorAll('*')].filter((e) => shown(e) && !e.closest('.sr, #say') &&
    (own(e) || e.matches('button, a[href], input:not([type=hidden]), select, textarea, img, video, audio'))).map(boxOf))];
  /** Higher than a box that hides the rest and does not scroll: no scroll brings its end. */
  const held = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const { overflowY } = getComputedStyle(p); if (/auto|scroll/.test(overflowY)) return false;
    if (/hidden|clip/.test(overflowY) && e.getBoundingClientRect().height > p.clientHeight + 1.5) return true; }
  return false; };
  /** What stays in view at the top of the box that scrolls: the names of the days over the hours. A row that is higher than the rest of it is read by scrolling through it. */
  const kept = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY)) return parseFloat(s.scrollPaddingTop) || 0; } return 0; };
  /** Another box of the page over an edge of a control. A menu stands over the window on purpose, and what enlarges a control for a finger lies outside its own box and paints nothing. */
  const over = (e, r) => {
    if (!e.matches('button, input, select, textarea, .file-action') || getComputedStyle(e).display === 'inline') return null;
    for (const [x, y] of [[r.left + 5, r.top + 4], [r.right - 5, r.top + 4], [r.left + 5, r.bottom - 4], [r.right - 5, r.bottom - 4]]) {
      const on = document.elementFromPoint(x, y), b = on?.getBoundingClientRect();
      if (on && !on.contains(e) && !e.contains(on) && !e.closest('label')?.contains(on) && !on.closest('#menu') && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return on;
    }
    return null;
  };
  const name = (e) => `${e.tagName.toLowerCase()} « ${said(e)} »`;
  /** The hours of a week stop on a whole row: a scroll that is too short for the next one goes back. A person scrolls further, so the second try asks for the thing at the top. */
  const lost = all.flatMap((e) => {
    for (const block of ['nearest', 'start']) {
      e.scrollIntoView({ block, inline: 'nearest' });
      const r = e.getBoundingClientRect(), [left, top, right, bottom] = room(e), tall = r.height > bottom - top - kept(e) + 1, wide = r.width > right - left + 1;
      if (wide || held(e) || r.left < left - 1.5 || r.right > right + 1.5 || (!tall && (r.top < top - 1.5 || r.bottom > bottom + 1.5))) continue;
      const on = tall ? null : over(e, r);
      return on ? [`${name(e)}, under ${name(on)}`] : [];
    }
    return [name(e)];
  });
  for (const e of [root, ...root.querySelectorAll('*')]) { e.scrollTop = 0; e.scrollLeft = 0; }
  return lost.slice(0, 5);
};
export const outOfReach = (seat) => seat.page.eval(beyond);
/** A screen of a phone: one window, normal letters, nothing sideways, targets of 44 points. */
export async function narrow(t, seat, name) {
  await seat.window(name); const s = await screen(seat, 44);
  t.same(s.windows, [name], `${name}: one screen at a time`); t.must(s.sideways <= 0 && !s.out.length, `${name}: no sideways scroll ${s.out.join(', ')}`);
  t.same(s.small, [], `${name}: each of the ${s.controls} targets has 44 points`);
  t.must(s.letters >= 16, `${name}: ${s.letters === 99 ? 'no paragraph on this screen' : `the text has letters of ${s.letters} px`}`);
  t.must(!/matrix\(0\.\d/.test(s.scale), `${name}: the page is not shrunk`);
}
/** Runs in the page: the letters of the window at the front. A phone enlarges the page by itself when a field that is touched has letters under 16 points. */
const letters = () => {
  const all = [...(document.querySelector('.window.active') ?? document.body).querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 &&
    getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr, #say'); }), size = (e) => parseFloat(getComputedStyle(e).fontSize);
  const words = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  return { fields: Math.min(99, ...all.filter((e) => e.matches('input:not([type=checkbox],[type=radio],[type=file]), select, textarea')).map(size)), words: words.length,
    small: words.filter((e) => size(e) < 14).map((e) => `${size(e)} px « ${e.textContent.trim().slice(0, 30)} »`).slice(0, 5) };
};
/** The text of a phone is of normal size: what is written in a field, and each word of the window. */
export async function normal(t, seat, name) {
  const { fields, words, small } = await seat.page.eval(letters); t.must(fields >= 16, `${name}: what is written in a field has 16 points at least`);
  t.same([words > 0, small], [true, []], `${name}: no word is under 14 points`);
}
const ACTS = /^(button|link|textbox|searchbox|checkbox|radio|combobox|listbox|option|menuitem|menuitemcheckbox|slider|tab|spinbutton|row|treeitem|switch)$/;
/** The lines of the tree that a screen reader receives, that act and have no name. */
export const unnamed = (tree) => tree.split('\n').map((l) => l.trim()).filter((l) => ACTS.test(l.split(' ')[0]) && !/^\S+ "[^"]*\S/.test(l));
const SAYS = [[/^(checkbox|radio|switch|menuitemcheckbox|menuitemradio)$/, 'checked'], [/^(option|tab|treeitem|row)$/, 'selected'], [/^combobox$/, 'expanded']],
  deep = (l) => l.length - l.trimStart().length, roleOf = (l) => l.trim().split(' ')[0], wordsOf = (l) => /\[([^\]]*)\](?: = | · |$)/.exec(l)?.[1] ?? '';
/** The lines of the tree that act and do not say their state: ticked or not, chosen or not, open or closed. A row of headings has no state, and a branch with others under it is open. */
export function stateless(tree) {
  const all = tree.split('\n'), under = (i) => { const out = []; for (let j = i + 1; j < all.length && deep(all[j]) > deep(all[i]); j++) out.push(roleOf(all[j])); return out; };
  return all.filter((l, i) => { const role = roleOf(l), say = SAYS.find(([like]) => like.test(role)); if (!say || (role === 'row' && under(i).includes('columnheader'))) return false;
    return !wordsOf(l).includes(say[1]) || (role === 'treeitem' && under(i).includes('treeitem') && !wordsOf(l).includes('expanded')); }).map((l) => l.trim());
}
/** Whether a screen reader says these words by itself: they stand in a part of the page that is announced. */
export function announced(tree, words) {
  const all = tree.split('\n');
  return all.some((l, i) => { if (!l.includes(words)) return false;
    for (let j = i, at = Infinity; j >= 0 && at > 0; j--) if (deep(all[j]) < at) { at = deep(all[j]); if (/\blive=(polite|assertive)\b/.test(wordsOf(all[j]))) return true; }
    return false; });
}

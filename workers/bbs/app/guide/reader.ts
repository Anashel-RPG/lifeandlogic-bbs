// follows: simple, edge
// Typeset pages from this edition. Only the open page has nodes and asks for pictures.
import { h, on, type Props } from '../kit/dom';
import type { Drawn, Win } from '../kit/types';
import contents from './pages.json';
import { pictures } from './pictures';
import { GUIDE } from './words';
import './paper.css';
import './reader.css';

type Print = string | [keyof HTMLElementTagNameMap, Props & { src?: string }, ...Print[]];
const pages = contents as unknown as readonly { title: string; page: Print }[];
const WIDTH = 816, HEIGHT = 1056;
function draw(part: Print): string | HTMLElement {
  // The guide gives the address of the board that shows it.
  if (typeof part === 'string') return part.replace('%host%', location.host);
  const [tag, props, ...inside] = part;
  const src = props.src;
  const attrs = src ? { ...props, src: pictures[src] ?? src, draggable: 'false' } : props;
  return h(tag, attrs, ...inside.map(draw));
}

export function read(win: Win, save: HTMLAnchorElement): Drawn {
  const { signal } = win;
  let current = 1, enlarged: HTMLButtonElement | null = null;
  const key = (label: string, text: string, run: () => void) => h('button', { type: 'button', 'aria-label': label, on: { click: run } }, text);
  const back = key(GUIDE.back, '◀', () => turn(current - 1)), next = key(GUIDE.next, '▶', () => turn(current + 1));
  const first = key(GUIDE.contents, GUIDE.contentsShort, () => turn(2)), index = key(GUIDE.index, GUIDE.index, () => turn(pages.length));
  const options = pages.map((p, i) => h('option', { value: i + 1 }, (i + 1) + '   ' + (i === 0 ? GUIDE.cover : p.title)));
  const choice = h('select', { 'aria-label': GUIDE.goTo }, options);
  const tools = h('nav', { class: 'guide-tools', 'aria-label': GUIDE.title }, first, index, back, choice, next, save);
  const paper = h('div', { class: 'manual' }), leaf = h('div', { class: 'guide-leaf' }, paper);
  const viewport = h('div', { class: 'guide-viewport', tabindex: 0, role: 'document' }, leaf);
  const close = key(GUIDE.return, GUIDE.close, () => dismiss());
  const photo = h('img', { alt: '' });
  const caption = h('span', {});
  const image = h('div', { class: 'guide-picture', hidden: true }, h('div', { class: 'guide-tools' }, caption, close), h('div', { class: 'guide-zoom' }, photo));
  const wrapper = h('div', { class: 'guide-reader' }, tools, viewport, image);

  function fit(): void {
    const w = viewport.clientWidth, height = viewport.clientHeight;
    if (!w || !height) return;
    const fluid = w < 660 && current !== 1;
    const scale = Math.min(1, Math.max(0.1, (w - 24) / WIDTH), current === 1 ? Math.max(.35, (height - 24) / HEIGHT) : 1);
    paper.classList.toggle('reading', fluid);
    leaf.style.width = fluid ? '100%' : WIDTH * scale + 'px';
    leaf.style.height = fluid ? 'auto' : HEIGHT * scale + 'px';
    paper.style.transform = fluid ? 'none' : 'scale(' + scale + ')';
  }
  function dismiss(): void {
    image.hidden = true;
    wrapper.classList.remove('magnified');
    photo.classList.remove('actual');
    photo.removeAttribute('src');
    enlarged?.focus({ preventScroll: true });
    enlarged = null;
  }
  function turn(n: number): void {
    const page = pages[n - 1];
    if (!page) return;
    if (enlarged) dismiss();
    current = n;
    choice.value = String(n);
    back.disabled = n === 1;
    next.disabled = n === pages.length;
    paper.replaceChildren(draw(page.page));
    viewport.setAttribute('aria-label', GUIDE.at(n, pages.length, page.title));
    fit();
    viewport.scrollTo(0, 0);
    if (document.activeElement !== choice && win.frame.classList.contains('active')) viewport.focus({ preventScroll: true });
  }
  on(choice, 'change', () => turn(Number(choice.value)), signal);
  on(paper, 'click', (event) => {
    const el = event.target;
    if (!(el instanceof Element)) return;
    const anchor = el.closest<HTMLAnchorElement>('a[href^="#manual-p"]');
    if (anchor) { event.preventDefault(); turn(Number(anchor.hash.slice('#manual-p'.length))); return; }
    const button = el.closest<HTMLButtonElement>('.cut'), shot = button?.querySelector('img');
    if (!button || !shot) return;
    enlarged = button;
    photo.src = shot.src;
    photo.alt = caption.textContent = shot.alt;
    image.hidden = false;
    wrapper.classList.add('magnified');
    close.focus();
  }, signal);
  on(photo, 'click', () => photo.classList.toggle('actual'), signal);
  on(wrapper, 'keydown', (e) => {
    if (e.target === choice || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.key === 'Escape' && enlarged) { e.stopPropagation(); e.preventDefault(); dismiss(); return; }
    if (enlarged || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.stopPropagation(); e.preventDefault(); turn(current + (e.key === 'ArrowLeft' ? -1 : 1));
  }, signal);
  win.body.replaceChildren(wrapper);
  win.brief('');
  const size = new ResizeObserver(fit);
  size.observe(viewport);
  signal.addEventListener('abort', () => size.disconnect(), { once: true });
  turn(Math.min(pages.length, Number(win.given['n']) || 1));
  return { focus: () => (enlarged ? close : viewport).focus({ preventScroll: true }) };
}

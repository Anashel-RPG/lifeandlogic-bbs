// follows: simple, quiet
// The name of a tool, under it, once the pointer rests there or the keyboard reaches it. One label for the whole board: a tool bar may be drawn again while its window stays open.
import { h, on } from '../kit/dom';

export function labels(frame: HTMLElement, signal: AbortSignal): void {
  const tip = h('div', { class: 'tool-label', 'aria-hidden': 'true', popover: 'manual' });
  let timer = 0, over: HTMLElement | null = null;
  const tool = (at: EventTarget | null) => at instanceof Element ? at.closest<HTMLElement>(':is(.toolbar,.order,#palette) button[aria-label]') : null;
  function hide(): void {
    clearTimeout(timer);
    over = null;
    tip.remove();
  }
  function show(node: HTMLElement): void {
    const name = node.getAttribute('aria-label');
    if (!name || !frame.contains(node) || signal.aborted) return;
    tip.textContent = name;
    frame.append(tip);
    tip.showPopover();
    const box = node.getBoundingClientRect(), w = tip.offsetWidth, height = tip.offsetHeight;
    const top = box.bottom + 6 + height <= innerHeight ? box.bottom + 6 : box.top - height - 6;
    tip.style.setProperty('--left', Math.max(0, Math.min(box.left, innerWidth - w)) + 'px');
    tip.style.setProperty('--top', Math.max(0, Math.min(top, innerHeight - height)) + 'px');
  }
  function rest(e: PointerEvent): void {
    const node = tool(e.target);
    if (!node || e.pointerType === 'touch' || e.buttons || (over === node && tip.isConnected)) return;
    hide();
    over = node;
    timer = window.setTimeout(() => show(node), 400);
  }
  on(frame, 'pointerover', rest, signal);
  on(frame, 'pointermove', rest, signal);
  on(frame, 'pointerout', (e) => { if (tool(e.target) !== tool(e.relatedTarget)) hide(); }, signal);
  on(frame, 'focusin', (e) => {
    hide();
    const node = tool(e.target);
    if (node?.matches(':focus-visible')) show(node);
  }, signal);
  on(frame, 'focusout', hide, signal);
  on(frame, 'keydown', (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) hide(); }, signal, { capture: true });
  on(frame, 'pointerdown', hide, signal, { capture: true });
  on(frame, 'click', hide, signal, { capture: true });
  on(window, 'scroll', hide, signal, { capture: true });
  on(window, 'resize', hide, signal);
  signal.addEventListener('abort', hide, { once: true });
}

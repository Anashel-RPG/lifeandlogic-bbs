// follows: simple, proof
// Every computed value of every node, its two pseudo nodes included. When a picture differs, this says which value made it.

/** Runs in either page. Nodes are named by their place in the stage, so the two pages can be laid side by side. */
function read() {
  const stage = document.querySelector('#stage'), all = [stage, ...stage.querySelectorAll('*')], names = [...getComputedStyle(stage)].filter((n) => !n.startsWith('--'));
  const of = (el, what) => { const s = getComputedStyle(el, what); return what && s.content === 'none' ? null : names.map((n) => s.getPropertyValue(n)); };
  return {
    names,
    nodes: all.map((el) => ({
      name: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.getAttribute('class') ? `.${el.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}`,
      own: of(el), before: of(el, '::before'), after: of(el, '::after'),
    })),
  };
}
export const computed = (page) => page.evaluate(read);

/** Values that show nothing by themselves, or that repeat another one: a colour that follows « color », a logical name of a side, where a turn would start. */
const SILENT = new RegExp('^(transform|transform-origin|perspective-origin|(min-|max-)?(block|inline)-size|(margin|padding|inset|border|scroll).*-(block|inline).*'
  + '|border-(start|end).*|font-family|background-.*|(caret|column-rule|row-rule|outline|text-decoration|text-emphasis|-webkit-text-.*|border-.*)-color|(row|column)-gap)$');
/** Two that we wrote on purpose: a menu taller than the screen scrolls, and the flag has no second node. */
const MEANT = /^(div#menu (max-height|overflow)|i\.signal after)/;
export function unlike(a, b) {
  if (a.nodes.length !== b.nodes.length) return [`${a.nodes.length} nodes against ${b.nodes.length}`];
  const found = new Map();
  a.nodes.forEach((one, i) => {
    const two = b.nodes[i];
    for (const part of ['own', 'before', 'after']) {
      if (!one[part] !== !two[part]) { found.set(`${one.name} ${part}: is there in one page only`, 1); continue; }
      one[part]?.forEach((value, n) => {
        const name = a.names[n], other = two[part][n];
        if (value === other || SILENT.test(name)) return;
        const line = `${two.name}${part === 'own' ? '' : `::${part}`} ${name}: ${value} → ${other}`; found.set(line, (found.get(line) ?? 0) + 1);
      });
    }
  });
  return [...found].filter(([line]) => !MEANT.test(line)).map(([line, n]) => (n > 1 ? `${line} (${n})` : line));
}
